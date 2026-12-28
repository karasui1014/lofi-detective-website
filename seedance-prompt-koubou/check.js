/* ============================================================
   シーダンス2.5 プロンプト工房 ── 貼って点検（よそで書いた文を読む）

   validator.js は、この工房の欄に入れた内容を点検する。
   ここは、ただの文（ChatGPT などで作ったもの）を読んで、同じ決まりと照らす。

   約束：
   ・文はこの端末の中でだけ読む。どこにも送らない。
   ・数字（長さ・枚数）は data.js の版の表から引く。
   ・直すときは、文のその場所だけを替える。ほかの言葉は1字も変えない。
   ・どちらが正しいか決められないもの（BGMなしと音楽の両方がある、など）は、
     勝手に選ばず、ボタンを2つ出す。「まとめて直す」にも入れない。
   直すときは tests/check.test.mjs に例を足してから。
   ============================================================ */
"use strict";

const TextCheck = (function () {

  /* ---------- 文字の形をそろえる（1字を1字に。位置がずれないので、元の文をそのまま直せる） ---------- */
  const SAME = { "〜": "-", "～": "-", "–": "-", "—": "-", "−": "-", "－": "-", "‐": "-", "―": "-", "→": "-", "~": "-", "：": ":", "（": "(", "）": ")", "［": "[", "］": "]", "＠": "@", "　": " ", "＜": "<", "＞": ">", "｛": "{", "｝": "}", "，": ",", "．": "." };
  function flat(text) {
    let out = "";
    for (let i = 0; i < text.length; i++) {
      const c = text[i], n = text.charCodeAt(i);
      if (n >= 0xff10 && n <= 0xff19) out += String.fromCharCode(n - 0xfee0);
      /* 「0ー3秒」の長音も、数字にはさまれていれば「から」の意味 */
      else if (c === "ー" && /[0-9０-９秒s]\s*$/.test(text.slice(Math.max(0, i - 3), i)) && /^\s*[0-9０-９]/.test(text.slice(i + 1, i + 4))) out += "-";
      else out += SAME[c] || c;
    }
    return out;
  }
  const isInt = n => Math.floor(n) === n;
  const r2 = n => Math.round(n * 100) / 100;
  const cut = (s, n) => { const t = String(s).replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; };

  /* ============================================================
     時刻を読む
     ============================================================ */
  const UNIT = "(?:seconds?|secs?|s|秒目?)";
  const RANGE = new RegExp(
    "(\\d{1,2}):(\\d{2})(?!\\d)\\s*(?:-|to|から)\\s*(\\d{1,2}):(\\d{2})(?!\\d)" +                                   /* 0:00-0:05 */
    "|(\\d{1,3}(?:\\.\\d+)?)\\s*" + UNIT + "?\\s*(?:-|to|から)\\s*(\\d{1,3}(?:\\.\\d+)?)\\s*-?" + UNIT + "(?![a-z])" +  /* 0-5s 0秒から5秒 */
    "|(\\d{1,3}(?:\\.\\d+)?)\\s*-\\s*(\\d{1,3}(?:\\.\\d+)?)(?=\\s*[\\])】]?\\s*:)", "gi");                          /* 0-5: */
  /* 「5〜10秒かけて」「2-3秒間隔で」は、長さの話で、時刻の区切りではない */
  const NOT_TIME = /^\s*(?:かけて|程度|くらい|ぐらい|ほど|間隔|ごと|おき|以内|後に|later\b|long\b|each\b|apart\b|per\b|or so\b|video\b|clip\b|の(?:動画|映像|クリップ|カット|短い|長い)|で(?:作|お願い|生成))/i;
  /* 行の先頭と見なせるもの：箇条書きの記号・番号・「カット1」「Shot 2」など */
  const LEAD = /^[\s>*#\-・●■◆▶\[({【_`|"「]*(?:\d{1,2}[.)]\s*)?(?:第?\s*(?:shot|scene|cut|clip|part|section|segment|カット|シーン|ショット|場面|パート)?\s*\d{0,2}\s*(?:カット|シーン|場面)?)?[\s:.\-\])】([,、*|]*(?:from\s+|during\s+|time\s*:?\s*|時間\s*:?\s*)?$/i;

  /* 数字の範囲ではないが、続きの時間を書いている言葉。「0〜3秒は歩く、次の5秒で走る」 */
  const NEXT_TIME = /(?:次の|つぎの|残りの?|続く|そのあと|その後|さらに|\bnext|\bremaining|\bthen(?: for)?)\s*\d{1,3}\s*(?:秒|s\b|secs?\b|seconds?\b)/i;

  /* 返す配列の unread＝時刻らしいのに、区切りとして読み取れなかったもの */
  function readTimes(T) {
    const list = [];
    list.unread = [];
    RANGE.lastIndex = 0;
    let m;
    while ((m = RANGE.exec(T))) {
      const at = m.index, end = at + m[0].length;
      const clock = m[1] !== undefined;
      const raw = clock ? null : m[5] !== undefined ? [m[5], m[6]] : [m[7], m[8]];
      const a = clock ? Number(m[1]) * 60 + Number(m[2]) : Number(raw[0]);
      const b = clock ? Number(m[3]) * 60 + Number(m[4]) : Number(raw[1]);
      const lineAt = T.lastIndexOf("\n", at - 1) + 1;
      const pre = T.slice(lineAt, at), post = T.slice(end, end + 24);
      if (/\d[:.]?$/.test(pre)) continue;
      if (NOT_TIME.test(post)) continue;
      const head = LEAD.test(pre);
      const boxed = /[\[(【]\s*$/.test(pre) && /^\s*[\])】]/.test(post);
      const colon = /^\s*[\])】]?\s*(?:\([^)\n]{0,40}\)\s*)?:/.test(post);
      const fresh = /[。.!！?？;；…]\s*["「]?\s*(?:from\s+|during\s+)?$/i.test(pre);
      /* 「0〜3秒は歩く、3〜5秒は走る」のように、1行に続けて書いた2つ目から。
         前の終わりから続いているか、「、」のあとに「3〜5秒は」とあれば区切りと見る */
      const before = list[list.length - 1];
      const chain = !!before && before.lineAt === lineAt && a >= before.b &&
        (a === before.b || (/[、,]\s*$/.test(pre) && /^\s*(?:の間)?(?:は|に|で|[\])】:、])/.test(post)));
      if (!head && !boxed && !colon && !fresh && !chain) { list.unread.push({ a, b, at, end }); continue; }
      /* 替えるときのために、数字だけの場所を控える */
      let p1, p2;
      if (clock) {
        p1 = [at, at + m[1].length + 1 + m[2].length];
        p2 = [end - m[4].length - 1 - m[3].length, end];
      } else {
        p1 = [at, at + raw[0].length];
        const from = T.indexOf(raw[1], p1[1]);
        p2 = [from, from + raw[1].length];
      }
      const tail = T.slice(end).match(/^[ \t]*[\])】]?[ \t]*(?:\*\*)?[ \t]*(?:(?:の間)?(?:には|では|は)[、,]?|[:|,、]?)[ \t]*(?:\*\*)?[ \t]*/)[0].length;
      list.push({ a, b, p1, p2, clock, at, end, body: end + tail, block: head ? lineAt : at, head: head || (boxed && !pre.trim().replace(/[\[(【]\s*$/, "")), lineAt });
    }
    return list;
  }

  /* 「0秒：」「3s:」のように、始まりの時刻だけを書いた形 */
  function readPoints(T) {
    const out = [], re = new RegExp("^([ \\t>*#\\-・\\[(【]*)(?:(\\d{1,2}):(\\d{2})|(\\d{1,3}(?:\\.\\d+)?)\\s*" + UNIT + ")\\s*[\\])】]?\\s*[:\\-]\\s*", "gim");
    let m;
    while ((m = re.exec(T))) {
      const at = m.index + m[1].length;
      out.push({ a: m[2] !== undefined ? Number(m[2]) * 60 + Number(m[3]) : Number(m[4]), at, body: m.index + m[0].length, block: m.index, lineAt: m.index, point: true });
    }
    return out.length >= 2 && out.every((x, i) => !i || x.a > out[i - 1].a) ? out : [];
  }

  /* 音と文字の「なし」の言い方 */
  const NO_BGM = /\b(?:no|without(?: any)?)\s+(?:bgm|background music|music)\b|\b(?:do not|don'?t|never)\s+(?:add|use|generate|include|play)\s+(?:any\s+)?(?:bgm|background music|music)\b|(?:BGM|音楽|曲)\s*(?:は|を|も)?\s*[:：]?\s*(?:なし|無し|無|入れない|入れず|流さない|つけない|付けない|不要|いらない|禁止|OFF|オフ)|無音楽/gi;
  const NO_SUBS = /\b(?:no|without(?: any)?)\s+(?:subtitles?|captions?|on-?screen text|text(?: overlays?)?)\b|\b(?:do not|don'?t|never)\s+(?:add|use|generate|include|show|display)\s+(?:any\s+)?(?:subtitles?|captions?|text)\b|(?:字幕|テロップ|文字|テキスト)\s*(?:は|を|も)?\s*[:：]?\s*(?:なし|無し|(?:勝手に)?(?:入れない|入れず|出さない|出さず|表示しない|つけない|付けない)|不要|いらない|禁止|OFF|オフ)/gi;
  const TAIL_ALL = new RegExp("(?:\\n|[。.!！;；]\\s*|\\s\\s)\\s*[\\-・*※(]?\\s*(?:全体(?:に|的に|を通して)?[、:]?\\s*)?(?:" + NO_BGM.source + "|" + NO_SUBS.source + ")", "i");

  /* 映像と音で、別々に時間割が書いてあることがある。1つの流れに混ぜると、重なりだらけに見える */
  const OTHER_PART = /^\s*(?:音|効果音|環境音|BGM|曲|せりふ|セリフ|台詞|字幕|カメラ|se\b|sfx\b|audio\b|sounds?\b|music\b|dialogue\b|camera\b)/i;
  function tracksOf(list, T) {
    const tracks = [];
    let cur = null;
    list.forEach(x => {
      const prev = cur && cur[cur.length - 1];
      /* 同じ行の中で、前の区切りの内側に入っている細かい時刻は、区切りに数えない */
      if (prev && x.lineAt === prev.lineAt && x.a >= prev.a && x.b <= prev.b && !(x.a === prev.a && x.b === prev.b)) return;
      const back = prev && (x.a < prev.a || (x.a === 0 && prev.b > 0));
      const newPart = prev && (/\n\s*\n|\n\s*(?:\[|【|#|\*\*)/.test(T.slice(prev.end, x.block)) ||
        /* 同じ区切りがもう一度出てきたら、別の時間割のくり返し。
           ただし、すぐ前とまったく同じ時刻なら書きまちがいなので、同じ流れに入れて点検で知らせる */
        (cur.some(y => y.a === x.a && y.b === x.b) && (!(x.a === prev.a && x.b === prev.b) || OTHER_PART.test(T.slice(x.body, x.body + 12)))));
      if (!cur || (back && newPart)) { cur = [x]; tracks.push(cur); }
      else cur.push(x);
    });
    return tracks;
  }

  /* それぞれの区切りの中身。最後の区切りは、次の見出しか空行まで */
  function fillBodies(track, text, T) {
    track.forEach((x, i) => {
      const next = track[i + 1];
      let to = next ? next.block : text.length;
      const rest = T.slice(x.body, to);
      const stop = rest.search(next ? /\n\s*\n\s*(?:\[(?!\s*\d)|【(?!\s*\d)|#)/ : /\n\s*\n|\n\s*(?:\[(?!\s*\d)|【(?!\s*\d)|#|\*\*)/);
      if (stop !== -1) to = x.body + stop;
      /* 最後の区切りのあとに続けて書いた「BGMなし」「字幕なし」は、最後の区切りだけの話ではなく、全体の指定 */
      if (!next) {
        const all = T.slice(x.body, to).search(TAIL_ALL);
        if (all > 0) to = x.body + all;
      }
      if (next && !next.head) to = x.body + T.slice(x.body, to).replace(/(?:from|during)\s*$/i, "").length;
      while (to > x.body && /[\s\[(【"|]/.test(text[to - 1])) to--;
      x.to = Math.max(to, x.body);
      x.text = text.slice(x.body, x.to);
    });
    return track;
  }

  /* 「カット1：」「Shot 2」だけで区切った文（時刻なし） */
  function readShots(text, T) {
    const re = /^[ \t>*#\-・\[(【]*(?:第)?(?:shot|scene|cut|カット|シーン|ショット)\s*(\d{1,2})\s*(?:カット|シーン)?[\])】]?\s*[:.\-]?\s*/gim;
    const out = [];
    let m;
    while ((m = re.exec(T))) out.push({ no: Number(m[1]), at: m.index, body: m.index + m[0].length, block: m.index, lineAt: m.index });
    return fillBodies(out, text, T);
  }

  /* ============================================================
     参照の素材を読む（@Image 1・画像1・Images 1 to 7）
     ============================================================ */
  const KIND_WORD = {
    image: "images?|img|pic(?:ture)?|photo|画像|写真|图片|图像|图",
    video: "videos?|clip|動画|映像|视频",
    audio: "audios?|sound|音声|音源|音频"
  };
  const COUNTER = "(?!\\s*(?:枚|つ|点|個|本|秒|人|回|年|月|日|分|番目|件|曲|台|x\\b|×|s\\b|secs?\\b|seconds?\\b|fps|p\\b|k\\b|frames?\\b|people|persons?)|\\d|[:.]\\d)";
  function readRefs(T) {
    const found = { image: {}, video: {}, audio: {} }, odd = [], spots = [];
    Object.keys(KIND_WORD).forEach(k => {
      const w = KIND_WORD[k];
      const re = new RegExp("(@\\s*)?(?<![a-z])(" + w + ")(\\s*#?\\s*)(\\d{1,2})" + COUNTER + "(?!\\.(?:png|jpe?g|webp|mp4|mov|wav|mp3))", "gi");
      let m;
      while ((m = re.exec(T))) {
        const n = Number(m[4]);
        if (!n) continue;
        const end = m.index + m[0].length;
        const nums = [n];
        /* 「1 to 7」「1〜7」と、「1 と 2」「1, 2 and 3」 */
        const range = T.slice(end).match(new RegExp("^\\s*(?:-|to|through|から)\\s*(?:@?\\s*(?:" + w + ")\\s*)?(\\d{1,2})" + COUNTER, "i"));
        if (range && Number(range[1]) > n) for (let i = n + 1; i <= Number(range[1]); i++) nums.push(i);
        else {
          let rest = T.slice(end), more;
          while ((more = rest.match(new RegExp("^\\s*(?:,\\s*(?:and\\s+)?|and\\s+|&\\s*|と|・|、)\\s*(\\d{1,2})" + COUNTER + "(?=\\s*(?:$|[,&、・。.)\\]\\n]|and\\b|as\\b|for\\b|are\\b|in\\b|is\\b|to\\b|と|は|を|の|に|が|から|で))", "i")))) {
            nums.push(Number(more[1]));
            rest = rest.slice(more[0].length);
          }
        }
        nums.forEach(x => { found[k][x] = true; });
        spots.push({ kind: k, n, at: m.index, end });
        if (/[^\x00-\x7f]/.test(m[2])) odd.push({ at: m.index, end, to: "@" + { image: "Image", video: "Video", audio: "Audio" }[k] + " " + n + (/[^\s、。,.\]):]/.test(T[end] || " ") ? " " : ""), was: T.slice(m.index, end) });
      }
    });
    /* 「1枚目の画像」 */
    const nth = /([1-9]\d?)\s*枚目の(?:画像|絵|写真|イラスト)/g;
    let m;
    while ((m = nth.exec(T))) {
      found.image[Number(m[1])] = true;
      odd.push({ at: m.index, end: m.index + m[0].length, to: "@Image " + m[1] + (/[^\s、。,.]/.test(T[m.index + m[0].length] || " ") ? " " : ""), was: m[0] });
    }
    const nums = k => Object.keys(found[k]).map(Number).sort((a, b) => a - b);
    return { image: nums("image"), video: nums("video"), audio: nums("audio"), odd: odd.sort((a, b) => a.at - b.at), spots };
  }

  /* ---------- 文に分ける（位置つき） ---------- */
  function sentencesOf(text) {
    const out = [];
    const re = /[^。.!！?？\n]+(?:[。.!！?？]+|\n|$)/g;
    let m;
    while ((m = re.exec(text))) if (m[0].trim()) out.push({ at: m.index, end: m.index + m[0].length, text: m[0] });
    return out;
  }

  /* ============================================================
     何をする文か（編集・延長・参照・文章だけ）
     ============================================================ */
  const REFER = /参考|参照|見本|まね|真似|\brefer|\breference|\binspired|\bsame as\b/i;
  const EDIT_EN = /\b(?:edit(?:ing)?|add|delete|remove|modify|replace|change|redraw|repair|swap)\b/i;
  const EDIT_JA = /編集|置き換え|差し替え|入れ替え|取り除|削除|消(?:す|し|去)|(?:に|を)(?:変え|替え)(?!な|ず)|変更(?!な|し(?:な|ず))|(?:を)(?:足|追加)/;
  const NOT_EDIT = /\b(?:not|never|don'?t|without)\s+(?:edit|add|delete|remove|modify|replace|change)\b|\bcut to\b/gi;
  const EXT_EN = /\bextend(?:s|ed|ing)?\b|\bcontinue(?:s|d)?\b\s+(?:the\s+(?:story|video|scene|\d)|from|@)/i;
  const EXT_JA = /延長|続き(?:を|の|から)|(?:前|後ろ|後|先)(?:へ|に|を|方向に)[^。\n]{0,6}(?:伸ば|延ば)|(?:始まり|冒頭)より前|手前の場面/;
  const V_WORD = /@?\s*(?:videos?|動画|映像)\s*\d|(?:この|元の|前の|渡した|添付の)(?:動画|映像)|\b(?:the|this|original|input|source) video\b/i;

  function kindOf(T, refs) {
    let edit = null, extend = null, en = false;
    sentencesOf(T).forEach(s => {
      const t = s.text.replace(NOT_EDIT, " ");
      if (!V_WORD.test(t) && !/^\s*[\[(【]?\s*(?:編集|延長)(?:指示)?\b/.test(t)) {
        /* 「Extend the video」が無くても、動画を渡していて「continue the story」なら延長 */
        if (refs.video.length && !extend) {
          if (/\bcontinue the (?:story|scene)\b/i.test(t)) { extend = s; en = true; }
          else if (/続き(?:を|の場面を)/.test(t)) extend = s;
        }
        return;
      }
      if (EXT_EN.test(t) || EXT_JA.test(t)) { if (!extend) extend = s; if (EXT_EN.test(t)) extend.en = true; return; }
      const strong = /\bedit(?:ing)?\b|編集/i.test(t);
      if ((strong || !REFER.test(t)) && (EDIT_EN.test(t) || EDIT_JA.test(t))) { if (!edit) edit = s; if (EDIT_EN.test(t)) edit.en = true; }
    });
    if (extend && en) extend.en = true;
    const kind = edit && extend ? "both" : edit ? "edit" : extend ? "extend"
      : refs.image.length || refs.video.length || refs.audio.length ? "ref" : "text";
    return { kind, edit, extend };
  }
  const KIND_NAMES = {
    both: "編集と延長が混ざった文", edit: "動画の一部を直す文（編集）", extend: "動画を伸ばす文（延長）",
    ref: "素材を参照して作る文", text: "文章だけで作る文"
  };

  /* ============================================================
     音と文字の指定
     ============================================================ */
  const EXCEPT = /except|other than|以外|のほか|の他/i;
  const MUSIC_IN = /music|melod|piano|guitar|strings|synth|beat|drum|orchestr|bgm|song|音楽|曲|ピアノ|ギター|ストリングス|シンセ|ドラム|オーケストラ|メロディ|ビート|バイオリン|チェロ/i;
  const NOT_MUSIC = /持|弾|背負|抱え|手に|置|触|playing|holding|carry|鍵盤|ケース/i;
  /* 【】の中がこの言葉なら、画面に出したい文字ではなく見出しのつもりで書いている */
  const HEADWORD = /^(?:映像|画像|動画|カメラ|ワーク|音声|音響|音楽|音|BGM|サウンド|効果|シーン|カット|割り|ショット|場面|スタイル|画風|世界観|設定|キャラ(?:クター)?|登場|人物|主人公|主役|概要|要約|全体|時間割?|タイムライン|秒数|構図|照明|ライティング|光|色|色味|雰囲気|ムード|トーン|禁止|事項|注意|制約|条件|指示|指定|参照|参考|素材|背景|場所|舞台|衣装|服装|動き|動作|演技|表情|展開|内容|目的|用途|テーマ|構成|台本|プロンプト|ネガティブ|編集|延長|変更|一貫性|補足|その他|せりふ|セリフ|台詞|字幕|冒頭|終わり|最後|最初|最終|出力|style|camera|scene|shot|sound|audio|visuals?|summary|overview|characters?|setting|mood|lighting|notes?|negative|prompt|timeline|music|cut|[\s\d・/:&＆とやの、.()（）〜～\-–秒s])+$/i;

  const PAIRS = [
    { o: "{", c: "}", name: "せりふの記号 { }", level: "error" },
    { o: "<", c: ">", name: "効果音の記号 < >", level: "error" },
    { o: "【", c: "】", name: "画面の文字の記号 【 】", level: "error" },
    { o: "(", c: ")", name: "かっこ ( )", level: "warn" },
    { o: "[", c: "]", name: "かっこ [ ]", level: "warn" },
    { o: "「", c: "」", name: "かぎかっこ「 」", level: "warn" }
  ];
  function brokenPairs(T) {
    const out = [];
    PAIRS.forEach(p => {
      const open = [];
      for (let i = 0; i < T.length; i++) {
        if (T[i] === p.o) {
          if (p.o === "<" && /^<\s*[\d=-]/.test(T.slice(i, i + 3))) continue;           /* 3 < 5 、<- */
          open.push(i);
        } else if (T[i] === p.c) {
          if (p.c === ">" && (/[-=]$/.test(T.slice(0, i)) || /(?:^|\n)\s*$/.test(T.slice(0, i)))) continue;   /* 矢印と引用の印 */
          if (open.length) open.pop();
          else if (p.c === ")" && /(?:^|[\s、,。:(])[\da-z]{1,2}$/i.test(T.slice(0, i))) continue;            /* 「1)」 */
          else if (p.c === ")" && /[:;]-?$/.test(T.slice(0, i))) continue;                                 /* 顔文字 */
          else out.push({ pair: p, at: i, missing: "open" });
        }
      }
      open.forEach(i => out.push({ pair: p, at: i, missing: "close" }));
    });
    return out;
  }

  /* ---------- カメラの動きが、文のどこに書いてあるか ---------- */
  function cameraSpots(text) {
    const re = SAFE_WORDS.camera;
    const t = String(text).replace(re, m => "　".repeat(m.length));
    const seen = {};
    CAMERA_RULES.forEach(r => {
      const m = t.match(r.re);
      if (m && (seen[r.move] === undefined || m.index < seen[r.move])) seen[r.move] = m.index;
    });
    return Object.keys(seen).map(k => seen[k]).sort((a, b) => a - b);
  }
  const STILL = /固定カメラ|カメラ(?:は|を)?(?:完全に)?固定|フィックス|\blocked[- ]off\b|\bstatic (?:camera|shot)\b|\bcamera (?:is |stays |remains )?(?:static|still|fixed)\b/i;

  /* ---------- 直す：文のその場所だけを替える ---------- */
  function applyEdits(text, edits) {
    return edits.slice().sort((a, b) => b[0] - a[0] || b[1] - a[1]).reduce((t, e) => t.slice(0, e[0]) + e[2] + t.slice(e[1]), text);
  }
  const timeText = (x, n) => x.clock ? Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0") : String(n);
  const startTo = (x, n) => [x.p1[0], x.p1[1], timeText(x, n)];
  const endTo = (x, n) => [x.p2[0], x.p2[1], timeText(x, n)];
  const nameOf = x => x.point ? x.a + "秒〜" : r2(x.a) + "〜" + r2(x.b) + "秒";

  /* 消す範囲：その言葉が入っている一区切り（行の中の文）。前後の空白も整える */
  function sentenceRange(text, at, end) {
    let a = at, b = end;
    while (a > 0 && !/[。.!！?？;；\n]/.test(text[a - 1])) a--;
    while (b < text.length && !/[。.!！?？;；\n]/.test(text[b])) b++;
    if (b < text.length && text[b] !== "\n") b++;
    while (b < text.length && text[b] === " ") b++;
    return [a, b];
  }

  /* ============================================================
     点検の本体
     opts: { model:"2.6", sec:作る画面で選ぶ長さ（空なら未定） }
     ============================================================ */
  function run(text, opts) {
    text = String(text === null || text === undefined ? "" : text);
    const M = MODELS.find(m => m.v === (opts && opts.model)) || MODELS.find(m => m.v === DEFAULT_MODEL);
    const rawSec = opts && opts.sec !== undefined && opts.sec !== null ? String(opts.sec).trim() : "";
    const sec = rawSec === "" ? null : Number(rawSec);
    const issues = [];
    /* fixes: { label, edits } 文を直す ／ { label, model } 版を替える ／ { label, sec } 長さを替える ／ { label, go } 別の入口へ
       safe=true は、意味が変わらないので「まとめて直す」に入れてよいもの */
    const add = (id, level, msg, hint, more) => issues.push(Object.assign({ id, level, msg, hint: hint || "", fixes: [], at: null, safe: false }, more || {}));
    if (!text.trim()) return { empty: true, issues, model: M };

    const T = flat(text);

    /* AIの返事（JSON）を、そのままここへ貼ったとき */
    if (/"beats"\s*:/.test(T) && /\{/.test(T)) {
      add("T0", "warn", "これは、この工房の「AIにおまかせ」に貼る返事のようです。", "AIにおまかせの3番に貼ると、カット割りまで読み込めます。このままでは、動画を作る画面に貼っても使えません。",
        { fixes: [{ label: "AIにおまかせに貼り替える", go: "ai" }] });
      return { model: M, issues, kind: "json", kindName: "AIの返事（読み込み用のデータ）", segs: [], shots: [], refs: { image: [], video: [], audio: [] }, sound: [], end: null };
    }

    const refs = readRefs(T);
    const K = kindOf(T, refs);
    const isEdit = K.kind === "edit", isExtend = K.kind === "extend";

    /* ============ 時刻 ============ */
    const times = readTimes(T);
    let tracks = tracksOf(times, T);
    if (!tracks.length) { const p = readPoints(T); if (p.length) tracks = [p]; }
    tracks.forEach(t => fillBodies(t, text, T));
    /* 主な流れ＝区切りがいちばん多いもの。同じ数なら先に書いてあるもの */
    const main = tracks.slice().sort((a, b) => b.length - a.length)[0] || [];
    const points = main.length > 0 && !!main[0].point;
    if (points) main.forEach((x, i) => { x.b = main[i + 1] ? main[i + 1].a : sec !== null && sec > x.a ? sec : null; });
    const shots = main.length ? [] : readShots(text, T);
    const ends = tracks.reduce((all, t) => all.concat(t.map(x => x.b)), []).filter(n => n !== null && isFinite(n));
    const end = !isEdit && ends.length ? r2(Math.max.apply(null, ends)) : null;
    const ranged = !points && !isEdit;
    /* 続きの時間が書いてあるのに読み取れていないなら、「短すぎる」「足りない」とは言い切れない。
       直すボタンも出さない（読めなかった時刻と食い違う文にしてしまうので） */
    const unread = end === null || points ? null : times.unread.filter(x => x.b > end)[0] ||
      (NEXT_TIME.test(T) ? { at: T.search(NEXT_TIME), end: T.search(NEXT_TIME) + T.match(NEXT_TIME)[0].length } : null);
    const cannotRead = () => add("T5", "warn", "「" + text.slice(unread.at, unread.end) + "」を、時間割の区切りとして読み取れませんでした。",
      "カットごとに行を分けて「0〜3秒：」「3〜8秒：」のように書くと、全部の長さを確かめられます。", { at: [unread.at, unread.end] });

    if (ranged) tracks.forEach(track => {
      const decimals = track.filter(x => !isInt(x.a) || !isInt(x.b));
      if (decimals.length) {
        const r = track.map(x => [Math.round(x.a), Math.round(x.b)]);
        const ok = r.every((x, i) => x[1] > x[0] && (!i || x[0] >= r[i - 1][1]));
        const edits = [];
        track.forEach((x, i) => { if (x.a !== r[i][0]) edits.push(startTo(x, r[i][0])); if (x.b !== r[i][1]) edits.push(endTo(x, r[i][1])); });
        add("T3", "warn", "小数の秒があります（" + decimals.slice(0, 3).map(nameOf).join("・") + (decimals.length > 3 ? " など" : "") + "）。",
          "公式の書き方は、1秒きざみの整数です。" + (ok ? "" : "丸めると0秒になる区切りがあるので、手で割り直してください。"),
          { at: [decimals[0].at, decimals[0].end], safe: ok, fixes: ok ? [{ label: "いちばん近い整数の秒にする", edits }] : [] });
      }
      track.forEach((x, i) => {
        if (x.b <= x.a) {
          add("T2", "error", nameOf(x) + "：始まりと終わりの時刻が逆か、同じです。", "時刻を書き直してください。",
            { at: [x.at, x.end], fixes: x.b < x.a ? [{ label: r2(x.b) + "〜" + r2(x.a) + "秒に入れ替える", edits: [startTo(x, x.b), endTo(x, x.a)] }] : [] });
          return;
        }
        const next = track[i + 1];
        if (!next || next.b <= next.a) return;
        if (next.a > x.b) {
          add("T1", "warn", r2(x.b) + "〜" + r2(next.a) + "秒の間が、空いています。",
            "書いていない時間は、AIが勝手に埋めます。すき間は作らないのが公式の案内です。",
            { at: [x.at, next.end], safe: true, fixes: [{ label: "前のカットを " + r2(next.a) + "秒まで伸ばす", edits: [endTo(x, next.a)] }] });
        } else if (next.a < x.b) {
          const later = next.b > x.b;
          const back = next.a < x.a || (next.a === x.a && !later);
          const same = next.a === x.a && next.b === x.b;
          add("T2", "error", same ? "同じ時刻（" + nameOf(x) + "）が、2回書かれています。" : nameOf(x) + " と " + nameOf(next) + " が" + (back ? "、時間の順に並んでいません。" : "重なっています。"),
            "同じ時間に2つの指示があると、どちらを使うかをAIが勝手に決めます。",
            { at: [x.at, next.end], safe: !back && later, fixes: back ? [] : later ? [{ label: "あとの方を " + r2(x.b) + "秒からにする", edits: [startTo(next, x.b)] }]
              : next.a > x.a ? [{ label: "前のカットを " + r2(next.a) + "秒までにする", edits: [endTo(x, next.a)] }] : [] });
        }
      });
    });

    if (!isEdit && main.length) {
      const first = main[0], broken = issues.some(x => x.id === "T2");
      /* 公式の例にも [1s-4s] から始まるものがあるので、1秒のずれは言わない */
      if (first.a >= 2 && !broken) {
        add("T1", "warn", "0〜" + r2(first.a) + "秒の間に、何が起きるかが書かれていません。", "動画は必ず0秒から始まります。書いていない時間は、AIが勝手に埋めます。",
          { at: [first.at, first.end || first.body], safe: ranged, fixes: ranged ? [{ label: "最初のカットを0秒からにする", edits: [startTo(first, 0)] }] : [] });
      }
      if (points && sec === null) {
        add("T8", "info", "始まりの時刻だけが書かれています。", "最後のカットが何秒までかを決めるため、下の「作る長さ」に秒数を入れてください。「0-5s:」のように終わりも書くと、より確実です。", { at: [first.at, first.body] });
      }
      main.forEach(x => {
        if (!/[^\s。、.,:;*_\-\])】]/.test(x.text)) {
          add("T4", "warn", nameOf(x) + "：中身が書かれていません。", "この時間に何が起きるかを、見える動きで書いてください。", { at: [x.at, x.end || x.body] });
        }
      });
    }

    /* ============ 長さ ============ */
    if (sec !== null && !isEdit && (!isInt(sec) || sec < M.minSec || sec > M.maxSec)) {
      const to = Math.min(M.maxSec, Math.max(M.minSec, Math.round(sec) || M.minSec));
      add("T5", "error", "長さ " + rawSec + "秒は作れません（" + M.minSec + "〜" + M.maxSec + "秒の整数だけ）。", "", { fixes: [{ label: "長さを " + to + "秒にする", sec: to }] });
    }
    if (end !== null && !points) {
      if (end > M.maxSec) {
        const last = main.filter(x => x.b <= M.maxSec).pop();
        add("T5", "error", "時間割が " + end + "秒まであります。1回で作れるのは " + M.maxSec + "秒までです。",
          last && last.b >= M.minSec ? "0〜" + r2(last.b) + "秒を1本目、残りを2本目に分けてください。2本目の時刻は、0秒から書き直します。" : "2本に分けて、それぞれ0秒から書き直してください。",
          { at: main.length ? [main[main.length - 1].at, main[main.length - 1].end] : null });
      } else if (unread && (end < M.minSec || (sec !== null && sec > end))) {
        cannotRead();
      } else if (end < M.minSec) {
        add("T5", "error", "時間割が " + end + "秒で終わっています。いちばん短くても " + M.minSec + "秒です。", "最後のカットを伸ばして作り、使うところだけ編集で切るのが確実です。",
          { at: [main[0].at, main[main.length - 1].end], fixes: main.length && isInt(end) ? [{ label: "最後のカットを " + M.minSec + "秒まで伸ばす", edits: [endTo(main[main.length - 1], M.minSec)] }] : [] });
      } else if (sec !== null && isInt(sec) && sec >= M.minSec && sec <= M.maxSec && sec !== end) {
        const l = main[main.length - 1];
        const fixes = isInt(end) ? [{ label: "長さを " + end + "秒にする", sec: end }] : [];
        if (sec > l.a && l.b === end) fixes.push({ label: "最後のカットを " + sec + "秒までにする", edits: [endTo(l, sec)] });
        add("T5", "error", "時間割は " + end + "秒で終わりますが、作る長さは " + sec + "秒です。",
          sec > end ? "残りの " + r2(sec - end) + "秒を、AIが勝手に作ります。" : "後ろの " + r2(end - sec) + "秒ぶんが入りきりません。", { at: [l.at, l.end], fixes });
      }
    }

    /* 文の中に書いた長さ・画面比・解像度 */
    const flags = Array.from(T.matchAll(/(?:^|\s)--?(ar|aspect|duration|dur|resolution|res|fps|seed|v|style|motion|no)\s+[^\s,。]+/gi)).filter(m => /--/.test(m[0]));
    if (flags.length) {
      add("T9", "warn", "「" + flags.map(m => m[0].trim()).join(" ") + "」のような書き方は、Seedance の公式の書き方にありません。", "ほかのAIの書き方です。長さ・画面比・解像度は、作る画面の設定欄で選んでください。",
        { at: [flags[0].index, flags[0].index + flags[0][0].length], safe: true, fixes: [{ label: "この書き方を文から消す", edits: flags.map(m => [m.index, m.index + m[0].length, ""]) }] });
    }
    const said = T.match(/(\d{1,3})\s*秒(?:間)?の(?:動画|映像|MV|クリップ|アニメ|ショート)|(?:長さ|尺|duration|length)\s*[:=]\s*(\d{1,3})\s*(?:秒|s\b|sec)|(\d{1,3})[- ]?seconds?[- ](?:long )?(?:\w+ )?(?:video|clip|animation)/i);
    const saidSec = said ? Number(said[1] || said[2] || said[3]) : null;
    if (saidSec !== null && !isEdit) {
      const where = { at: [said.index, said.index + said[0].length] };
      if (saidSec > M.maxSec) add("T5", "error", "「" + said[0] + "」とありますが、1回で作れるのは " + M.maxSec + "秒までです。", "2本以上に分けて作り、編集でつないでください。", where);
      else if (end !== null && saidSec !== end) add("T5", "warn", "文には「" + said[0] + "」とありますが、時間割は " + end + "秒で終わります。", "どちらかにそろえてください。", where);
      else if (sec !== null && saidSec !== sec) add("T5", "warn", "文には「" + said[0] + "」とありますが、作る長さは " + sec + "秒です。", "実際の長さは、作る画面の設定で決まります。", where);
    }
    const resWord = T.match(/\b(480p|720p|1080p|1440p|2K|4K|8K)\b(?!\s*(?:high detail|detail|quality|画質|質感|textures?))/i);
    if (resWord) {
      const r = RES_ORDER.find(x => x.toLowerCase() === resWord[1].toLowerCase());
      add("T9", r && M.res.indexOf(r) !== -1 ? "info" : "warn", "文に「" + resWord[1] + "」とありますが、解像度は文では決まりません。",
        "作る画面の設定欄で選びます。" + M.l + " で選べるのは " + M.res.join("・") + " です。", { at: [resWord.index, resWord.index + resWord[0].length] });
    }

    /* ============ 参照の数 ============ */
    const NAME = { image: "画像", video: "動画", audio: "音声" }, EN = { image: "@Image ", video: "@Video ", audio: "@Audio " };
    const biggest = k => refs[k].length ? refs[k][refs[k].length - 1] : 0;
    let over = false;
    [["image", "images"], ["video", "videos"], ["audio", "audios"]].forEach(a => {
      const n = biggest(a[0]);
      if (n <= M.lim[a[1]]) return;
      over = true;
      const other = MODELS.filter(m => n <= m.lim[a[1]] && ["image", "video", "audio"].every(k => biggest(k) <= m.lim[k + "s"]))[0];
      const spot = refs.spots.filter(s => s.kind === a[0] && s.n > M.lim[a[1]])[0];
      add("T6", "error", NAME[a[0]] + "を " + n + "番まで使っています。" + M.l + " に入れられる" + NAME[a[0]] + "は " + M.lim[a[1]] + "までです。",
        other ? other.l + " なら " + other.lim[a[1]] + "まで入れられます。" : "どの版でも入りきりません。使う数を減らしてください。",
        { at: spot ? [spot.at, spot.end] : null, fixes: other ? [{ label: "版を " + other.l + " にする", model: other.v }] : [] });
    });
    const total = biggest("image") + biggest("video") + biggest("audio");
    if (!over && total > M.lim.total) {
      const other = MODELS.find(m => total <= m.lim.total && ["image", "video", "audio"].every(k => biggest(k) <= m.lim[k + "s"]));
      add("T6", "error", "素材が全部で " + total + "あります。" + M.l + " は合計 " + M.lim.total + "までです。", "",
        { fixes: other ? [{ label: "版を " + other.l + " にする", model: other.v }] : [] });
    }
    ["image", "video", "audio"].forEach(k => {
      const list = refs[k], miss = [];
      for (let i = 1; i < biggest(k); i++) if (list.indexOf(i) === -1) miss.push(i);
      if (miss.length) add("T7", "info", EN[k] + miss.join("・") + " が、文に出てきません。",
        "番号は、作る画面に入れた順番で決まります。入れないなら番号を詰め、入れるなら「" + EN[k] + miss[0] + " は今回使わない」と書くと、混ざりにくくなります。");
    });
    if (refs.odd.length) {
      add("T7", "info", "素材の呼び方が「" + refs.odd[0].was + "」になっています。", "公式の書き方は「" + refs.odd[0].to.trim() + "」です。作る画面で @ を打つと素材を選べる場合は、その画面に出る名前に合わせてください。",
        { at: [refs.odd[0].at, refs.odd[0].end], safe: true, fixes: [{ label: "「" + refs.odd[0].to.trim() + "」の形にそろえる", edits: refs.odd.map(o => [o.at, o.end, o.to]) }] });
    }
    refs.spots.filter((s, i, all) => all.findIndex(x => x.kind === s.kind && x.n === s.n) === i).forEach(s => {
      const lines = refs.spots.filter(x => x.kind === s.kind && x.n === s.n).map(x => {
        const a = T.lastIndexOf("\n", x.at - 1) + 1, b = T.indexOf("\n", x.at);
        return T.slice(a, b === -1 ? T.length : b);
      });
      const bare = l => l.replace(/@?\s*(?:images?|videos?|audios?|画像|写真|動画|映像|音声)\s*\d{1,2}/gi, "").replace(/[\s,、。.・:;*()\[\]<>\-]/g, "");
      if (lines.every(l => !bare(l))) add("T7", "warn", EN[s.kind] + s.n + " を何に使うかが、書かれていません。", "「" + EN[s.kind] + s.n + " は、女の子の顔立ちと髪型の参考」のように、使うところを書いてください。", { at: [s.at, s.end] });
    });
    if (refs.video.length + refs.audio.length && !isEdit && !isExtend) {
      add("T7", "info", "参照の動画と音声は、1本" + REF_RULES.clipMin + "〜" + REF_RULES.clipMax + "秒、種類ごとに合わせて" + REF_RULES.clipTotal + "秒までです。");
    }
    if (/(?:本人|自分|私|実在|実写)の(?:顔)?(?:写真|動画|顔)|顔写真|自撮り|\bselfie\b|\bphoto of (?:me|myself)\b/i.test(T)) {
      add("T7", "warn", FACE_RULE.short, "代わりの方法：" + FACE_RULE.ways.join("／"));
    }

    /* ============ 編集・延長のことば ============ */
    const v1 = "@Video " + (refs.video[0] || 1);
    if (K.kind === "both") {
      add("T10", "error", "「直す」と「伸ばす」が、1つの文に入っています。", "1回に頼めるのは、どちらか片方です。先に直して、できた動画を伸ばしてください。", { at: [K.extend.at, K.extend.end] });
    } else if (isEdit && !K.edit.en) {
      add("T10", "warn", "編集だと分かる英語の言葉が入っていません。", "公式の条件は、edit the video・add・remove・replace・change などの言葉を入れることです。日本語だけでも伝わることはありますが、先頭に1文足すと確実です。",
        { safe: true, fixes: [{ label: "先頭に「Edit the video …」を足す", edits: [[0, 0, "Edit the video " + v1 + " and change only what is described below. Keep everything else unchanged.\n"]] }] });
    } else if (isExtend && !K.extend.en) {
      const before = /(?:始まり|冒頭)より前|手前の場面|前(?:へ|に|を|の場面)/.test(K.extend.text) && !/続き|後ろ/.test(K.extend.text);
      const line = before ? "Extend the video backward: generate what comes right before the start of " + v1 + ".\n" : "Extend the video: continue from the end of " + v1 + ".\n";
      add("T10", "warn", "延長だと分かる英語の言葉が入っていません。", "公式の条件は、extend や continue などの言葉を入れることです。先頭に1文足すと、向きもはっきりします。",
        { safe: true, fixes: [{ label: "先頭に「" + (before ? "Extend the video backward …" : "Extend the video …") + "」を足す", edits: [[0, 0, line]] }] });
    }
    if (isEdit || isExtend) {
      if (!refs.video.length) add("T10", "warn", "元の動画の番号（@Video 1）が書かれていません。", "「@Video 1 の背景を夜に変える」のように、どの動画かを書いてください。");
      add("T10", "info", isEdit ? "作る画面では、長さも画面比も「自動」を選びます。" : "作る画面では、画面比は「自動」を選びます。",
        isEdit ? "元の動画と同じになります。元の動画は " + REF_RULES.editMin + "〜" + REF_RULES.editMax + "秒のものだけ使えます（" + REF_RULES.editStable + "秒までが安定）。" : "元の動画と同じになります。長さは、伸ばす部分の秒数です。");
    }

    /* ============ 音と文字 ============ */
    const inSeg = i => tracks.some(t => t.some(x => i >= x.at && i < x.to));
    const noBgm = Array.from(T.matchAll(NO_BGM)).map(m => ({ at: m.index, end: m.index + m[0].length, part: inSeg(m.index) }));
    const noBgmAll = noBgm.filter(x => !x.part);
    const noSubs = Array.from(T.matchAll(NO_SUBS)).map(m => ({ at: m.index, end: m.index + m[0].length, part: inSeg(m.index) }));
    const noSubsAll = noSubs.filter(x => !x.part);
    const music = [];
    Array.from(T.matchAll(/\(([^()\n]{2,120})\)/g)).forEach(m => { if (MUSIC_IN.test(m[1]) && !NOT_MUSIC.test(m[1]) && !new RegExp(NO_BGM.source, "i").test(m[1])) music.push({ at: m.index, end: m.index + m[0].length, whole: true }); });
    Array.from(T.matchAll(/(?:BGM|音楽|background music|music)\s*[:：]\s*(?!なし|無|none|no\b|off|オフ|不要|入れない)[^\n。]{2,}/gi)).forEach(m => music.push({ at: m.index, end: m.index + m[0].length, whole: true }));
    Array.from(T.matchAll(/(?:BGM|音楽|曲)が(?:流れ|鳴り|かか|始ま)|\b(?:background music|bgm|music) (?:plays|continues|swells|starts|builds)\b|\b(?:upbeat|soft|gentle|calm|cinematic|epic|emotional|orchestral) (?:\w+ )?music\b/gi)).forEach(m => {
      if (!music.some(x => m.index >= x.at && m.index < x.end)) music.push({ at: m.index, end: m.index + m[0].length });
    });
    /* 「BGMを流す」「add upbeat music」のような頼み方。
       「曲はあとで入れる」という断り書きと、登場人物が音楽をかける場面は、音楽の指定ではない */
    Array.from(T.matchAll(/(?:BGM|音楽|曲)(?:を|も)(?:流(?:す|し|れ)|入れ|つけ|付け|足す|足し)(?!ない|なく|ず|ません)|BGM(?:を|も)かけ(?!ない|なく|ず|ません)|\b(?:add|play|use|include)\s+(?!no\b)(?:[\w-]+\s+){0,3}?(?:background music|bgm|music)\b(?!\s+(?:video|box|stand|sheet|room|store|notes?)\b)/gi)).forEach(m => {
      const r = sentenceRange(T, m.index, m.index + m[0].length), line = T.slice(r[0], r[1]);
      if (/あとで|後で|あとから|後から|編集で|\blater\b|\bin post\b|\bedit/i.test(line)) return;
      if (/\b(?:do not|don'?t|never|no|without)\b[^,]*$/i.test(T.slice(r[0], m.index)) || personOf(T.slice(r[0], m.index))) return;
      if (!music.some(x => m.index < x.end && m.index + m[0].length > x.at)) music.push({ at: m.index, end: m.index + m[0].length });
    });
    if (noBgmAll.length && music.length && !isEdit) {
      const fixes = [{ label: "「BGMなし」のほうを消す", edits: noBgmAll.map(x => sentenceRange(T, x.at, x.end).concat([""])) }];
      if (music.every(x => x.whole)) fixes.unshift({ label: "音楽の指定を消す", edits: music.map(x => [x.at, x.end, ""]) });
      add("T11", "error", "「BGMなし」と、音楽の指定（" + cut(text.slice(music[0].at, music[0].end).replace(/^[(（]|[)）]$/g, ""), 24) + "）が、両方あります。",
        "曲をあとで載せるなら、音楽の指定を消してください。AIに曲も作ってもらうなら、「BGMなし」を消してください。", { at: [music[0].at, music[0].end], fixes });
    }
    const boxes = Array.from(T.matchAll(/【([^【】\n]{1,60})】/g)).map(m => ({ at: m.index, end: m.index + m[0].length, text: m[1], head: HEADWORD.test(m[1].trim()) }));
    const heads = boxes.filter(b => b.head), captions = boxes.filter(b => !b.head);
    if (heads.length) {
      add("T12", "warn", "見出しに【 】を使っています（" + heads.slice(0, 3).map(b => "【" + b.text + "】").join("") + (heads.length > 3 ? " など" : "") + "）。",
        "公式の書き方では、【 】は画面に出す文字の印です。見出しの言葉が、字幕として出てしまうことがあります。",
        { at: [heads[0].at, heads[0].end], safe: true, fixes: [{ label: "見出しを [ ] に替える", edits: heads.reduce((all, b) => all.concat([[b.at, b.at + 1, "["], [b.end - 1, b.end, "]"]]), []) }] });
    }
    const capLine = T.match(/(?:字幕|テロップ|caption|subtitle)s?\s*[:：]\s*(?!なし|無|none|no\b|off|不要)[^\n]{1,}/i);
    if (noSubsAll.length && (captions.length || capLine) && !EXCEPT.test(noSubsAll.map(x => { const r = sentenceRange(T, x.at, x.end); return T.slice(r[0], r[1]); }).join(" "))) {
      const c = captions[0] || { at: capLine.index, end: capLine.index + capLine[0].length };
      const x = noSubsAll[0], ja = /[^\x00-\x7f]/.test(T.slice(x.at, x.end));
      add("T11", "warn", "「字幕なし」と、画面に出す文字（" + cut(text.slice(c.at, c.end), 24) + "）が、両方あります。", "その文字だけを出したいなら、「ほかの字幕は出さない」と書き分けてください。",
        { at: [c.at, c.end], safe: true, fixes: [{ label: "「この文字のほかに字幕は出さない」にする", edits: [[x.at, x.end, ja ? "指定した文字のほかに字幕は出さない" : "No subtitles except the text specified in this prompt"]] }] });
    }
    brokenPairs(T).slice(0, 4).forEach(b => {
      let to = T.indexOf("\n", b.at);
      if (to === -1) to = T.length;
      while (to > b.at + 1 && /[\s。.]/.test(T[to - 1])) to--;
      const wide = text[b.at] !== b.pair.o ? { "(": "）", "[": "］", "{": "｝", "<": "＞" }[b.pair.o] : b.pair.c;
      add("T13", b.pair.level, b.pair.name + " が、" + (b.missing === "close" ? "閉じられていません。" : "片方しかありません（始まりが無い）。"),
        (b.pair.level === "error" ? "どこまでがその指定かが伝わらず、後ろの文まで巻きこまれることがあります。" : "読み違いのもとになるので、そろえておくと安全です。") + "　…" + cut(text.slice(Math.max(0, b.at - 4), b.at + 18), 24),
        { at: [b.at, Math.min(text.length, b.at + 1)], fixes: b.missing === "close" ? [{ label: "行の終わりで閉じる", edits: [[to, to, wide]] }] : [] });
    });

    /* せりふ */
    const lines = [];
    let pos = 0;
    text.split("\n").forEach(l => { lines.push({ at: pos, text: l }); pos += l.length + 1; });
    const quotes = [];
    lines.forEach(l => {
      const got = takeSaid(l.text.replace(/^[\s>*#\-・\[(【]*[\d:.\-〜～–—s秒\])】\s：:]*/, m => " ".repeat(m.length)).replace(/\{[^{}]*\}/g, m => "　".repeat(m.length)));
      got.said.forEach(d => {
        let i = l.text.indexOf("「" + d.text), o = "」";
        if (i === -1) { i = l.text.indexOf("『" + d.text); o = "』"; }
        if (i === -1) return;
        const e = l.text.indexOf(o, i);
        if (e !== -1) quotes.push({ at: l.at + i, end: l.at + e + 1, text: d.text });
        /* 「少女「行こう」」は「少女が…と話す」に、「少年「またな」と手を振る」は「少年が…と手を振る」にする */
        const name = (/([^\s「」『』、。：:]{1,10})\s*$/.exec(l.text.slice(0, i)) || [])[1] || "";
        if (e !== -1 && talkerOf(name, d.text).kind === "who") Object.assign(quotes[quotes.length - 1], { bare: true, goesOn: /^と/.test(l.text.slice(e + 1)) });
      });
      /* 「女の子が言う。「行こう」」のように、文の切れ目に置いたかぎかっこ */
      Array.from(l.text.matchAll(/(^|[。！？!?]\s*)([「『])([^「」『』]{1,160})[」』](?=\s*(?:$|[。、「『]))/g)).forEach(m => {
        const at = l.at + m.index + m[1].length;
        if (!quotes.some(q => q.at === at)) quotes.push({ at, end: at + m[3].length + 2, text: m[3] });
      });
      /* 「少女「行こう」」のような台本の書き方。{ } に替えるときに「が…と話す」を補う */
      Array.from(l.text.matchAll(/([^\s「」『』、。：:]{1,10})\s*[「『]([^「」『』]{1,160})[」』](?=\s*(?:$|[。、]|[^\sとをがはの、。「『]{1,10}[「『]))/g)).forEach(m => {
        const at = l.at + m.index + m[0].length - m[2].length - 2;
        if (PERSON_END.test(m[1]) && !quotes.some(q => q.at === at)) quotes.push({ at, end: at + m[2].length + 2, text: m[2], bare: true });
      });
    });
    const braces = Array.from(T.matchAll(/\{([^{}\n]{1,300})\}/g)).map(m => ({ at: m.index, end: m.index + m[0].length, text: m[1].trim() }));
    if (quotes.length) {
      add("T14", "info", "せりふが、かぎかっこで書かれています（" + quotes.slice(0, 2).map(q => "「" + cut(q.text, 14) + "」").join("") + "）。",
        "公式の書き方は、せりふを { } で囲み、その前に何語かを書く形です。話してほしい言葉と、それ以外の文が、はっきり分かれます。",
        { at: [quotes[0].at, quotes[0].end], safe: true, fixes: [{ label: "「…」を { } の形に替える", edits: quotes.map(q => [q.at, q.end, (/[ぁ-んァ-ヶ一-龠]/.test(q.text) && !/(?:日本語|Japanese)[^。\n]{0,12}$/i.test(text.slice(Math.max(0, q.at - 16), q.at)) ? "日本語で" : "") + "{" + q.text + "}" + (q.bare && !q.goesOn ? "と話す" + (/^\s*[^\s。、]/.test((text.slice(q.end).split("\n")[0])) ? "。" : "") : "")]).map((e, i) => quotes[i].bare ? [e[0], e[1], "が" + e[2]] : e) }] });
    }
    const straight = /["“][^"“”\n]{2,160}["”]/.test(T);
    const body = main.length ? main.map(x => x.text).join("\n") : text;
    if (mentionsSpeech(body) && !quotes.length && !braces.length && !straight && !isEdit) {
      const at = text.search(SPEECH_RE);
      add("T14", "warn", "話している場面がありますが、せりふの言葉が書かれていません。", "言葉を決めないと、AIが勝手にせりふを作ります。話す言葉を { } で書くか、口の動きや表情だけで表してください。", { at: at === -1 ? null : [at, at + 2] });
    }
    if (mentionsSinging(text) && !isEdit) {
      const at = text.search(SING_RE);
      add("T15", M.singing === "partial" ? "info" : "warn", "歌うカットがあります。" + M.l + " は、" + M.singingNote + "。", SINGING_ALTERNATIVES, { at: at === -1 ? null : [at, at + 2] });
    }
    /* 何も書いていないときの案内。編集では元の動画の音を使うので出さない */
    if (!isEdit && !/\bno audio\b|無音|音なし/i.test(T)) {
      if (!noBgm.length && !music.length && !refs.audio.length) {
        const talk = quotes.length || braces.length;
        add("T16", "info", "BGMを入れるかどうかが書かれていません。", "書かないと、AIが曲を付けることがあります。自分の曲をあとで載せるなら、公式の例文を足しておくと安全です。",
          { fixes: [{ label: "「BGMなし」の英文を最後に足す", edits: [[text.replace(/\s+$/, "").length, text.length, "\nNo BGM; generate only " + (talk ? "dialogue, " : "") + "environmental sounds and action sounds."]] }] });
      }
      if (!noSubs.length && !captions.length && !capLine) {
        add("T16", "info", "字幕を出すかどうかが書かれていません。", "字幕が勝手に入ることがあります。いらなければ、ひとこと足しておいてください。",
          { fixes: [{ label: "「No subtitles.」を最後に足す", edits: [[text.replace(/\s+$/, "").length, text.length, "\nNo subtitles."]] }] });
      }
    }

    /* ============ カメラ・動き ============ */
    const parts = main.length ? main.map(x => ({ x, name: nameOf(x), text: x.text, at: x.body, sec: x.b === null ? 0 : x.b - x.a }))
      : shots.length ? shots.map(x => ({ x, name: "カット" + x.no, text: x.text, at: x.body, sec: 0 }))
      : [{ x: null, name: "", text, at: 0, sec: 0 }];
    if (!isEdit) parts.forEach(p => {
      const c = cameraMoves(p.text, "");
      const lead = p.name ? p.name + "：" : "";
      if (c.moves.length >= 2) {
        const fixes = [];
        /* 2つめの動きの前で文が切れていれば、そこでカットを2つに分ける */
        if (p.x && !p.x.point && p.x.p1 && p.x.head && isInt(p.x.a) && isInt(p.x.b) && p.sec >= 4 && c.sure) {
          const spots = cameraSpots(p.text);
          const until = p.text.slice(0, spots[1]).search(/[。.;；](?=[^。.;；]*$)/);
          if (until > spots[0]) {
            const share = Math.min(p.sec - 2, Math.max(2, Math.round(p.sec * (until + 1) / p.text.length)));
            const mid = p.x.a + share;
            const headText = text.slice(p.x.at, p.x.body), pre = text.slice(p.x.lineAt, p.x.at);
            /* 「カット2 (5-10s)」のように番号が付いている形は、番号がずれるので手で分けてもらう */
            if (!/[\d|]/.test(pre) && !/[\d|]/.test(headText.slice(p.x.end - p.x.at))) {
              const rel = [p.x.p1[0] - p.x.at, p.x.p1[1] - p.x.at];
              const second = pre + headText.slice(0, rel[0]) + timeText(p.x, mid) + headText.slice(rel[1]);
              let cutAt = p.at + until + 1, skip = cutAt;
              while (/[ 　]/.test(text[skip] || "")) skip++;
              fixes.push({ label: r2(p.x.a) + "〜" + mid + "秒と " + mid + "〜" + r2(p.x.b) + "秒の、2つのカットに分ける", edits: [endTo(p.x, mid), [cutAt, skip, "\n" + second]] });
            }
          }
        }
        add("T17", c.sure && p.name ? "error" : "warn", lead + "カメラの動きが2つ以上あります（" + c.moves.map(m => m.label).join(" と ") + "）。",
          c.sure ? (p.name ? "1つの区切りに、カメラの動きは1つだけにすると崩れにくくなります。区切りを分けるか、片方を消してください。" : "「0-4s:」のように時刻で区切って、1つの区切りに動きを1つずつ書いてください。")
            : "人の動きなら、このままで大丈夫です。カメラの動きなら、1つに絞ってください。", { at: p.name ? [p.x.at, p.x.end || p.x.body] : null, fixes });
      } else if (c.moves.length === 1 && c.sure === false && STILL.test(p.text) && c.moves[0].sure) {
        add("T17", "warn", lead + "「カメラは固定」と「" + c.moves[0].label + "」が、両方あります。", "反対の指示になっています。どちらかを消してください。", { at: p.name ? [p.x.at, p.x.end || p.x.body] : null });
      }
      const acts = actionsIn(p.text);
      if (p.sec && acts.length >= Math.max(3, Math.ceil(p.sec / 3) + 1)) {
        add("T18", "warn", lead + r2(p.sec) + "秒に動きが" + acts.length + "つ入っています（" + acts.slice(0, 4).join("・") + (acts.length > 4 ? "…" : "") + "）。",
          "詰め込むと、動きが飛んだり、余計なカットが増えたりします。区切りを分けるか、動きを減らしてください。", { at: [p.x.at, p.x.end || p.x.body] });
      }
    });
    if (!isEdit && !main.length && !shots.length) {
      const many = actionsIn(text).length;
      if (many >= 4 || (sec !== null && sec >= 12) || text.length > 400) {
        add("T8", "info", "時刻の区切りがありません。", "長めの動画では、「0-4s:」「4-9s:」のように区切って書くと、起きる順番と間合いが伝わりやすくなります。上の「かんたん」に1行ずつ書くと、時間割にできます。");
      }
    }
    const often = T.match(/(?:1|一)?\s*秒(?:間)?に\s*[2-9二三四五六]\s*(?:回|度|往復)|\b(?:\w+ )?times (?:per|a|every) second\b/i);
    if (often) add("T18", "info", "「" + often[0].trim() + "」のような細かい回数の指定は、公式がすすめていません。", "「小刻みに首を振る」のように、様子で書いてください。", { at: [often.index, often.index + often[0].length] });

    /* ============ 言葉 ============ */
    vagueWords(text).forEach(v => { const at = text.search(v.re); add("T19", "warn", "「" + v.l + "」は、AIには伝わりにくい言葉です。", v.hint, { at: at === -1 ? null : [at, at + 2] }); });
    if (onlyAbstractEmotion(text)) add("T19", "info", "気持ちの言葉だけで、体の様子が書かれていません。", "目・眉・呼吸・肩・口元など、見える変化に置き換えると、表情が伝わりやすくなります。");
    if (!isEdit) mvPitfalls(text).forEach(p => add("T20", "info", p.msg, p.hint));

    /* 「avoid: …」の並び。知っている言葉だけを、こうあってほしい姿に替える */
    const av = T.match(/(?:^|[\s.。\n])((?:avoid|negative(?: prompts?)?|ネガティブ(?:プロンプト)?)\s*[:：]\s*)([^\n。]+)/i);
    if (av) {
      const start = av.index + av[0].indexOf(av[1]);
      const items = av[2].replace(/\.\s*$/, "").split(/[,、]/).map(x => x.trim()).filter(Boolean);
      const known = items.map(x => AVOID_TAGS.find(a => a.en === x.toLowerCase() || a.ja === x));
      const pos = known.filter(Boolean).map(a => a.pos.en), rest = items.filter((x, i) => !known[i]);
      const line = pos.join(", ");
      add("T21", "info", "「" + av[1].trim() + "」で、起きてほしくないことを並べています。", "打ち消しの言い方が効くと公式に書かれているのは、字幕と音だけです。ほかは「こうあってほしい姿」で書くほうが伝わります（例：jitter → smooth, steady footage）。",
        { at: [start, start + av[1].length], safe: pos.length > 0, fixes: pos.length ? [{ label: "分かる言葉を、あってほしい姿に替える", edits: [[start, start + av[1].length + av[2].length, line.charAt(0).toUpperCase() + line.slice(1) + "." + (rest.length ? " " + av[1].trim() + " " + rest.join(", ") : "")]] }] : [] });
    }
    if (text.length > 3500) add("T22", "info", "文が長めです（" + text.length + "字）。", "映像に関係のない説明を削ると、大事な指示が伝わりやすくなります。");

    const rank = { error: 0, warn: 1, info: 2 };
    const sorted = issues.map((x, i) => [x, i]).sort((a, b) => rank[a[0].level] - rank[b[0].level] || a[1] - b[1]).map(x => x[0]);

    /* ============ 読み取った内容（読み違いに気づけるように、画面に出す） ============ */
    const sound = [];
    if (noBgmAll.length) sound.push("BGMなし");
    noBgm.filter(x => x.part).slice(0, 1).forEach(() => sound.push("一部だけBGMなし"));
    if (music.length && !isEdit) sound.push("音楽あり（" + cut(text.slice(music[0].at, music[0].end).replace(/^[(（]|[)）]$/g, ""), 20) + "）");
    if (noSubsAll.length) sound.push(captions.length ? "指定した文字のほかに字幕なし" : "字幕なし");
    if (captions.length) sound.push("画面の文字 " + captions.length + "つ");
    if (quotes.length + braces.length) sound.push("せりふ " + (quotes.length + braces.length) + "つ");
    return {
      model: M, issues: sorted, kind: K.kind, kindName: KIND_NAMES[K.kind], end, points,
      segs: main.map(x => ({ name: nameOf(x), from: x.a, to: x.b, text: cut(x.text, 60), camera: cameraMoves(x.text, "").moves.map(m => m.label) })),
      shots: shots.map(x => ({ name: "カット" + x.no, text: cut(x.text, 60), camera: cameraMoves(x.text, "").moves.map(m => m.label) })),
      refs: { image: refs.image, video: refs.video, audio: refs.audio }, sound
    };
  }

  /* 1つ直す。{ text, sec, model } のうち、変わったものだけが変わる */
  function apply(cur, fix) {
    const next = Object.assign({}, cur);
    if (!fix) return next;
    if (fix.edits) next.text = applyEdits(cur.text, fix.edits);
    if (fix.sec !== undefined) next.sec = String(fix.sec);
    if (fix.model) next.model = fix.model;
    return next;
  }

  /* 意味が変わらないものを、まとめて直す。直すたびに読み直す（位置がずれるため）。
     done＝直したことの一覧 */
  function applyAll(cur) {
    let now = Object.assign({}, cur);
    const done = [];
    for (let i = 0; i < 40; i++) {
      const x = run(now.text, now).issues.find(y => y.safe && y.fixes[0] && y.fixes[0].edits);
      if (!x) break;
      const next = apply(now, x.fixes[0]);
      if (next.text === now.text) break;
      now = next;
      done.push(x.fixes[0].label);
    }
    return { text: now.text, done };
  }

  /* 4つの版で、それぞれいくつ引っかかるか */
  function byModel(cur) {
    return MODELS.map(m => {
      const list = run(cur.text, { model: m.v, sec: cur.sec }).issues;
      return { v: m.v, l: m.l, error: list.filter(x => x.level === "error").length, warn: list.filter(x => x.level === "warn").length };
    });
  }

  return { run, apply, applyAll, byModel };
})();

/* 画面の「見本で試す」に入れる文。わざと、よくある間違いを入れてある */
const CHECK_SAMPLE = [
  "【映像】手描き風の2Dアニメ。夕方の屋上で、制服の女の子が振り返る。",
  "画像1の女の子を主役にする。",
  "0-3秒：女の子が手すりの前に立ち、風で髪が揺れる。カメラは固定。",
  "5-9秒：カメラがゆっくり寄る。女の子が顔を上げる。カメラが右へ回り込み、夕日が見える。",
  "9-12秒：女の子が「またね」と言って、小さく手を振る。",
  "BGMなし。（静かなピアノの曲）"
].join("\n");
