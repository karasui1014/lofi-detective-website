/* ============================================================
   シーダンス2.5 プロンプト工房 ── AIにおまかせ（ChatGPT・Claude連携）
   ============================================================
   ■ 何をするか
   「かんたん」は台本の行を機械的にカットへ分けるだけで、意味は読み取らない。
   ここでは意味の理解を ChatGPT や Claude に任せる。
     ① やりたいことを自由に書く
     ② 工房のルールを全部詰めた「頼む文」をコピーして、AIに貼る
     ③ AIの返事（JSON）を貼り戻すと、こだわりモードが全部埋まった状態になる
   ■ APIは使わない（コピペで橋渡しする）
   APIキーを預からずに済み、利用者がふだん使っているAIの有料・無料プランを
   そのまま使える。工房はプロンプトを作るだけで、生成はしないという設計も変わらない。
   このファイルから外へ通信する処理を足さないこと。
   ■ 読み込みの約束
   ・全部読み終わってから、まとめて書き込む（途中で失敗しても、いまの作品は変わらない）
   ・使わなかった指定・直したところは、黙って捨てずに伝える
   ============================================================ */
"use strict";

/* 返事の形の見本。キーの名前は内部データと揃えてある */
function aiSchemaExample(s, hasImg) {
  const ex = {
    purpose: "用途（MV・CMなど短く）",
    summary: "主役・場所・起きることを一文で",
    characters: [
      { label: "人物1", build: "体格・年齢感", hair: "髪型と色", face: "顔立ち", wardrobe: "服装（色・素材）", props: "持ち物" }
    ],
    opening: "最初の画の状態（人物と物がどこにあるか）",
    closing: "最後の画の状態",
    beats: [
      { sec: 3, event: "目に見える出来事を具体的に1〜2文", move: "dolly in", sfx: "そのカットで鳴る音（なければ空）" }
    ],
    look: {
      startSize: "wide shot", endSize: "close-up", height: "eye level", pace: "slow",
      lighting: ["golden hour"], textures: texturesFor("mv", s.meta.style, ["cinematic"]), colors: ["warm tone"]
    },
    audio: {
      ambience: "環境音",
      music: "",
      dialogues: [{ speaker: "人物1", at: 4, text: "せりふ", manner: "quietly" }]
    },
    avoid: ["jitter", "identity drift"],
    locks: ["顔立ち・髪型は最後まで同一に保つ"]
  };
  if (hasImg) ex.characters[0].images = [1];
  return ex;
}

function aiEnList(list) {
  return list.map(x => (typeof x === "string" ? x : x.en)).join(", ");
}

/* カットの数は長さに見合う範囲にする（詰めすぎると1カットに動きが溢れて崩れる） */
function aiBeatRange(dur) {
  const max = maxBeatsFor(dur);
  const min = Math.max(1, Math.min(max, Math.round(dur / 8)));
  return { min: min, max: max };
}

/* AIに渡す「頼む文」を組み立てる */
function buildAiRequest(s) {
  const a = s.ai;
  const o = optionsFor(s);
  const dur = Number(a.duration) || 15;
  const range = aiBeatRange(dur);
  const imgs = s.refs.filter(r => r.kind === "image");
  const style = Builder.styleOf(s);
  const texs = TEXTURES.filter(t => !s.meta.style || !t.for || t.for.indexOf(s.meta.style) !== -1);
  const imgLines = imgs.map((r, i) => {
    const role = IMAGE_ROLES.find(x => x.v === r.role);
    return "- 画像" + (i + 1) + "：" + (r.unused ? "今回は使わない" : (role ? role.l : (r.uses || "役割は未設定")));
  }).join("\n");

  return [
    "あなたは、動画生成AI「" + o.model.l + "」用のプロンプトを設計する映像ディレクターです。",
    "次の「やりたいこと」を、1本の動画の香盤表（カット割り）に組み立ててください。",
    "",
    "# やりたいこと",
    (a.idea || "").trim() || "（未記入）",
    "",
    "# 条件",
    "- 長さ：" + dur + "秒 ／ 画面比：" + (a.aspect === "auto" ? "おまかせ" : a.aspect || "16:9"),
    "- 画風：" + (style.lead ? style.l + "（" + style.lead.ja + "）" : "指定なし。やりたいことから読み取る"),
    "- 参考画像：" + (imgs.length ? "\n" + imgLines : "なし（文章だけで作る）"),
    s.audio.noBgm
      ? "- 曲はあとで載せるので、music は必ず空にする。環境音と動作の音だけを書く"
      : "- 音楽を付けたいときだけ music に書く",
    s.audio.noSubs ? "- 画面に文字や字幕は出さない" : "",
    "",
    "# カットの書き方",
    "- カットは " + range.min + "〜" + range.max + " 個。sec は整数で、合計をちょうど " + dur + " にする",
    "- event は、目に見える動きを具体的に書く。「悲しい」のような気持ちの言葉ではなく、表情・体の動き・物の変化で表す",
    "- 「美しい」「かっこいい」「すごい」のような評価の言葉は使わない。光・色・形・動きで書く",
    "- 1カットに入れる動きは1つか2つまで。カメラの動き（move）は1カットに1つだけで、event にはカメラの動きを書かない",
    "- 「〜しない」ではなく、見せたい状態を「〜する」で書く",
    "- 口を開けて歌う姿は、頼まれたときだけ入れる（歌に口が合わないことがあるため）。歌の場面は後ろ姿・遠景・手元で見せる",
    "- 両手で物を握る、涙が流れる、絵の中に文字を出す場面は崩れやすいので、なるべく別の見せ方にする",
    "",
    "# 選択肢（英語のまま、この中から選ぶ）",
    "- move：" + aiEnList(CAMERA_MOVES),
    "- startSize と endSize：" + aiEnList(SHOT_SIZES),
    "- height：" + aiEnList(CAMERA_HEIGHTS),
    "- pace：" + aiEnList(PACES),
    "- lighting（1〜2個）：" + aiEnList(LIGHTING),
    "- textures（1〜2個）：" + aiEnList(texs),
    "- colors（1〜2個）：" + aiEnList(COLORS),
    "- avoid（防ぎたい崩れ。3〜5個）：" + aiEnList(AVOID_TAGS),
    "- locks（文言はそのまま）：" + LOCKS.join(" ／ "),
    "- manner（せりふの話し方）：" + aiEnList(DIALOG_MANNERS),
    "",
    "# 人物とせりふ",
    "- 人物が出るなら characters に、毎回同じ見た目で出せるよう具体的に書く。event や speaker では「人物1」のような呼び名で書く。人物が出ないなら空の配列",
    imgs.length ? "- characters の images には、その人物が写っている画像の番号を入れる（例：[1, 2]）。わからなければ空の配列" : "",
    "- せりふは、頼まれたときだけ入れる。at は何秒目に話すか（整数）",
    "- 長さ・画面比・解像度は、event や summary に書かない",
    "- 文章は日本語で書く",
    "",
    "# 返事の形",
    "説明は要りません。次の形の JSON だけを ```json で囲んで返してください。",
    "```json",
    JSON.stringify(aiSchemaExample(s, imgs.length > 0), null, 2),
    "```"
  ].filter((l, i, arr) => l !== "" || arr[i - 1] !== "").join("\n");
}

/* ============================================================
   返事を読む
   AIの返事は、スマホやワープロを通ると引用符が曲がったり、途中で切れたりする。
   ふつうの JSON.parse がだめなら、下のゆるい読み取りで拾えるだけ拾う。
   ============================================================ */
function aiLooseParse(src) {
  const t = String(src);
  let i = 0;
  const info = { cut: false };
  const FULL = { "｛": "{", "｝": "}", "［": "[", "］": "]", "：": ":", "，": "," };
  const at = () => { const c = t[i]; return FULL[c] || c; };
  const QUOTE = /["“”„‟＂«»]/, SINGLE = /['‘’‛]/;

  function ws() {
    for (;;) {
      while (i < t.length && /[\s\u3000\u00a0\u200b\ufeff]/.test(t[i])) i++;
      if (t[i] === "/" && t[i + 1] === "/") { while (i < t.length && t[i] !== "\n") i++; continue; }
      if (t[i] === "/" && t[i + 1] === "*") { const e = t.indexOf("*/", i); i = e === -1 ? t.length : e + 2; continue; }
      return;
    }
  }
  /* 引用符が文字列の終わりかどうか。次に来るのが区切り（, } ] :）か、おしまいなら終わり。
     そうでなければ、文の中で使われた引用符として読み続ける */
  function closes(from, isKey) {
    let k = from + 1;
    while (k < t.length && /[\s\u3000]/.test(t[k])) k++;
    if (k >= t.length) return true;
    const c = FULL[t[k]] || t[k];
    if (isKey) return c === ":";
    if (c === "}" || c === "]") return true;
    if (c === "/" && (t[k + 1] === "/" || t[k + 1] === "*")) return true;
    if (c !== ",") return QUOTE.test(t[k]) && /\n/.test(t.slice(from, k));   /* カンマ忘れで次の行へ */
    /* カンマのあとに、次の値かキーが来るか */
    k++;
    while (k < t.length && /[\s\u3000]/.test(t[k])) k++;
    return k >= t.length || /["“”„‟＂'‘’{}\[\]｛｝［］\d\-]/.test(t[k]) || /^[A-Za-z_]+\s*[:：]/.test(t.slice(k, k + 30)) || /^(?:true|false|null)\b/.test(t.slice(k, k + 6)) || t[k] === "/";
  }
  function string(isKey) {
    const single = SINGLE.test(t[i]);
    const end = single ? SINGLE : QUOTE;
    i++;
    let out = "";
    while (i < t.length) {
      const c = t[i];
      if (c === "\\") {
        const n = t[i + 1];
        const map = { n: "\n", t: " ", r: "", b: "", f: "", "/": "/", "\\": "\\", '"': '"' };
        if (n === "u" && /^[0-9a-fA-F]{4}$/.test(t.slice(i + 2, i + 6))) { out += String.fromCharCode(parseInt(t.slice(i + 2, i + 6), 16)); i += 6; continue; }
        out += map[n] !== undefined ? map[n] : (n || "");
        i += 2;
        continue;
      }
      if (end.test(c) && closes(i, isKey)) { i++; return out; }
      out += c;
      i++;
    }
    info.cut = true;
    return out;
  }
  function value() {
    ws();
    const c = at();
    if (c === "{") return object();
    if (c === "[") return array();
    if (c !== undefined && (QUOTE.test(t[i]) || SINGLE.test(t[i]))) return string(false);
    let w = "";
    while (i < t.length && ",}]\n".indexOf(at()) === -1) { w += t[i]; i++; }
    w = w.replace(/\/\/.*$/, "").trim();
    if (w === "true") return true;
    if (w === "false") return false;
    if (w === "null" || w === "undefined" || w === "") return null;
    return w !== "" && isFinite(Number(w)) ? Number(w) : w;
  }
  function object() {
    const o = {};
    i++;
    for (;;) {
      ws();
      if (i >= t.length) { info.cut = true; return o; }
      const c = at();
      if (c === "}") { i++; return o; }
      if (c === ",") { i++; continue; }
      if (c === "]") return o;            /* 閉じ忘れ。外側の [ ] に任せる */
      let k = "";
      if (QUOTE.test(t[i]) || SINGLE.test(t[i])) k = string(true);
      else { while (i < t.length && ":,}\n".indexOf(at()) === -1) { k += t[i]; i++; } }
      ws();
      if (at() === ":") { i++; const before = i; o[k.trim()] = value(); if (i === before) i++; }
      else if (i < t.length && at() !== "}" && at() !== ",") i++;
    }
  }
  function array() {
    const a = [];
    i++;
    for (;;) {
      ws();
      if (i >= t.length) { info.cut = true; return a; }
      const c = at();
      if (c === "]") { i++; return a; }
      if (c === ",") { i++; continue; }
      if (c === "}") return a;
      const before = i;
      a.push(value());
      if (i === before) i++;
    }
  }
  const v = value();
  return { value: v, cut: info.cut };
}

/* カットの入れ物の名前。AIがよく言い換える */
const AI_BEAT_KEYS = ["beats", "shots", "cuts", "scenes", "timeline", "カット", "ビート"];
function aiBeatsOf(j) {
  if (Array.isArray(j)) return j;
  if (!j || typeof j !== "object") return null;
  for (const k of AI_BEAT_KEYS) if (Array.isArray(j[k])) return j[k];
  return null;
}

/* 返事から JSON を取り出す。前後の説明文や ``` があっても読めるようにする。
   ``` がいくつもあるときは、カットが入っているもの（あとに書かれた方＝直したあとの案）を使う */
function aiExtractJson(text) {
  const t = String(text || "");
  const blocks = [];
  const re = /```[^\n`]*\n?([\s\S]*?)(?:```|$)/g;
  let m;
  while ((m = re.exec(t))) { if (m[1].trim()) blocks.push(m[1]); }
  blocks.reverse();
  blocks.push(t);

  let sawBrace = false;
  for (const b of blocks) {
    const starts = [b.search(/[{｛]/), b.search(/[\[［]\s*[{｛]/)].filter(x => x !== -1);
    if (!starts.length) continue;
    sawBrace = true;
    const body = b.slice(Math.min.apply(null, starts));
    let got = null;
    try {
      const e = Math.max(body.lastIndexOf("}"), body.lastIndexOf("]"));
      got = { value: JSON.parse(body.slice(0, e + 1)), cut: false };
    } catch (err) {
      got = aiLooseParse(body);
    }
    const v = got.value && !Array.isArray(got.value) && !aiBeatsOf(got.value)
      ? Object.values(got.value).find(x => x && !Array.isArray(x) && aiBeatsOf(x)) || got.value   /* {"result":{…}} の形 */
      : got.value;
    if (aiBeatsOf(v)) return { data: Array.isArray(v) ? { beats: v } : v, cut: got.cut };
  }
  if (!sawBrace) throw new Error("返事の中に、カット割りのデータ（{ で始まる部分）が見つかりませんでした。AIの返事を最初から最後まで全部コピーして、貼り直してください。");
  throw new Error("カット（beats）が見つかりませんでした。AIに「さっきの形の JSON だけを、もう一度全部出して」と頼んでください。");
}

function aiStr(v, max) {
  if (Array.isArray(v)) v = v.filter(x => typeof x !== "object").join("、");
  if (v === null || v === undefined || typeof v === "object") return "";
  const t = String(v).replace(/\s+/g, " ").trim();
  /* 「なし」と書いてくるものは空として扱う */
  if (/^(?:なし|無し|特になし|none|n\/a|null|-|ー)[。.]?$/i.test(t)) return "";
  return t.slice(0, max || 300);
}
/* "3" "3秒" "3.5s" "0-3s"（＝3秒間）"0:00-0:03" */
function aiSec(b) {
  const v = b.sec !== undefined ? b.sec : b.seconds !== undefined ? b.seconds : b.duration !== undefined ? b.duration : b.秒 !== undefined ? b.秒 : b.time;
  if (typeof v === "number") return v;
  const t = String(v === undefined || v === null ? "" : v).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));
  const r = t.match(/(?:(\d+):)?(\d+(?:\.\d+)?)\s*(?:s|秒)?\s*[-〜~–—～]\s*(?:(\d+):)?(\d+(?:\.\d+)?)/);
  if (r) return (Number(r[3] || 0) * 60 + Number(r[4])) - (Number(r[1] || 0) * 60 + Number(r[2]));
  const n = t.match(/\d+(?:\.\d+)?/);
  if (n) return Number(n[0]);
  if (isFinite(b.start) && isFinite(b.end)) return Number(b.end) - Number(b.start);
  return NaN;
}

/* AIがよく使う言い換えを、工房の選択肢に寄せる */
const AI_MOVE_ALIASES = [
  [/push(?:es|ing)?[ -]?in|zoom[ -]?in|move in|dolly forward|ドリーイン|ズームイン|寄る|寄り/i, "dolly in"],
  [/pull(?:s|ing)?[ -]?(?:out|back)|zoom[ -]?out|move (?:out|back)|dolly back|ドリーアウト|ズームアウト|引く|引き/i, "dolly out"],
  [/static|fixed|still|locked|tripod|固定|フィックス/i, "locked-off"],
  [/pan.*left|左.*パン/i, "pan left"], [/pan.*right|右.*パン/i, "pan right"],
  [/tilt.*up|上.*ティルト|ティルトアップ/i, "tilt up"], [/tilt.*down|下.*ティルト|ティルトダウン/i, "tilt down"],
  [/truck.*left|slide.*left|左.*(?:平行|横)移動/i, "truck left"], [/truck.*right|slide.*right|右.*(?:平行|横)移動/i, "truck right"],
  [/follow|track|追従|追う/i, "tracking"],
  [/orbit.*left|arc.*left|左.*回り込/i, "arc left"],
  [/orbit|arc|回り込/i, "arc right"],
  [/hand[ -]?held|shaky|手持ち/i, "handheld"],
  [/drone|aerial|bird|空撮/i, "aerial"],
  [/focus|フォーカス|ピント/i, "rack focus"],
  [/pedestal up|boom up|rise|crane up|クレーンアップ/i, "crane up"],
  [/pedestal down|boom down|crane down|クレーンダウン/i, "crane down"]
];
function aiMove(v) {
  const direct = aiPick(v, CAMERA_MOVES);
  if (direct) return direct;
  const t = aiStr(v);
  const hit = t && AI_MOVE_ALIASES.find(a => a[0].test(t));
  return hit ? hit[1] : "";
}

/* 選択肢にあるものだけ残す（AIが勝手に作った言葉で画面が壊れないように）。
   大文字・小文字の違いと、日本語で返ってきたものは同じ選択肢として読む */
function aiPick(v, list) {
  const t = aiStr(v).toLowerCase().replace(/[。.]$/, "");
  if (!t) return "";
  const hit = list.find(x => typeof x === "string" ? x.toLowerCase() === t : x.en.toLowerCase() === t || x.ja === t || x.ja.replace(/（.*$/, "") === t);
  return hit ? (typeof hit === "string" ? hit : hit.en) : "";
}
/* skipped には、選択肢に無くて使わなかった言葉を入れる */
function aiPickMany(arr, list, max, skipped) {
  const out = [];
  const src = Array.isArray(arr) ? arr : aiStr(arr) ? aiStr(arr).split(/[,、]\s*/) : [];
  src.forEach(v => {
    const p = aiPick(v, list);
    if (!p) { if (aiStr(v)) skipped.push(aiStr(v, 40)); return; }
    if (out.indexOf(p) !== -1) return;
    if (max && out.length >= max) { skipped.push(aiStr(v, 40)); return; }
    out.push(p);
  });
  return out;
}

/* 呼び名は「人物1」の形にそろえる。< > は効果音の記号と同じ形なので外す */
function aiName(v, max) {
  return aiStr(v, max || 24).replace(/^[<＜〈《]+|[>＞〉》]+$/g, "").trim();
}

/* 返事を内部データへ書き込む。
   戻り値：{ message, notes[] }  notes は、直したところ・使わなかった指定 */
function importAiReply(s, text) {
  const got = aiExtractJson(text);
  const j = got.data;
  const dur = Number(s.ai.duration) || 15;
  const notes = [], skipped = [];

  /* ---------- ここから先は、全部そろうまで s に触らない ---------- */
  const raw = aiBeatsOf(j).map(b => (typeof b === "string" ? { event: b } : b)).filter(b => b && typeof b === "object");
  const read = raw.map(b => ({
    sec: aiSec(b),
    event: aiStr(b.event || b.action || b.description || b.content || b.visual || b.内容 || b.出来事, 600),
    move: b.move !== undefined ? b.move : b.camera,
    sfx: aiStr(b.sfx || b.sound, 160)
  })).filter(b => b.event);
  if (!read.length) throw new Error("カットの中身が空でした。AIに「event に出来事を書いて、もう一度 JSON を出して」と頼んでください。");
  if (read.length > dur) throw new Error("カットが " + read.length + "個あり、" + dur + "秒には入りません。AIに「カットを " + maxBeatsFor(dur) + "個以内にして」と頼むか、長さを伸ばしてください。");

  const given = read.map(b => b.sec);
  const secs = fitSeconds(given.map(x => (isFinite(x) && x > 0 ? x : dur / read.length)), dur);
  if (given.some((x, i) => x !== secs[i])) notes.push("秒数の合計が " + dur + "秒になるように、カットの長さを整えました");
  const range = aiBeatRange(dur);
  if (read.length > range.max) notes.push("カットが多めです（" + read.length + "個。" + dur + "秒なら " + range.max + "個までが目安）。全部残してあるので、要らないものを消してください");

  const beats = read.map((b, i) => {
    const nb = newBeat(secs[i]);
    nb.event = b.event;
    nb.move = aiMove(b.move);
    nb.sfx = b.sfx;
    if (!nb.move && aiStr(b.move)) skipped.push(aiStr(b.move, 40));
    return nb;
  });

  /* 人物。呼び名を直したら、本文とせりふの呼び名も同じに直す */
  const rename = [];
  const imgs = s.refs.filter(r => r.kind === "image");
  const people = (Array.isArray(j.characters) ? j.characters : []).filter(c => c && typeof c === "object");
  const characters = people.map((c, i) => {
    const old = aiStr(c.label || c.name, 30);
    const label = aiName(old) || "人物" + (i + 1);
    if (old && old !== label) rename.push([old, label]);
    return {
      id: nid(), label: label,
      build: aiStr(c.build || c.age, 120), hair: aiStr(c.hair, 120), face: aiStr(c.face, 120),
      wardrobe: aiStr(c.wardrobe || c.outfit || c.clothes, 160), props: aiStr(c.props, 120)
    };
  });
  characters.forEach((c, i) => {
    if (characters.findIndex(x => x.label === c.label) !== i) c.label = "人物" + (i + 1);
  });
  const fixNames = v => {
    let t = v;
    rename.forEach(p => { t = t.split(p[0]).join(p[1]); });
    return t.replace(/[<＜]\s*(人物\s*\d+)\s*[>＞]/g, "$1");
  };
  beats.forEach(b => { b.event = fixNames(b.event); });

  /* 画像と人物の結びつけ。番号を書いてくれたらそれを使い、人物が1人なら残りの画像はその人のもの */
  const bind = {};
  people.forEach((c, i) => {
    const list = Array.isArray(c.images) ? c.images : c.image !== undefined ? [c.image] : [];
    list.forEach(n => {
      const k = Number(String(n).replace(/\D/g, ""));
      if (k >= 1 && k <= imgs.length && !bind[imgs[k - 1].id]) bind[imgs[k - 1].id] = characters[i].label;
    });
  });
  const usedImgs = imgs.filter(r => !r.unused);
  const NOT_PERSON = ["product", "place", "tone", "compose"];
  if (characters.length === 1) {
    usedImgs.forEach(r => {
      if (!bind[r.id] && NOT_PERSON.indexOf(r.role) === -1 && !r.specialty) bind[r.id] = characters[0].label;
    });
  }

  const look = j.look && typeof j.look === "object" ? j.look : {};
  const audio = j.audio && typeof j.audio === "object" ? j.audio : {};
  const pick = (v, list) => { const p = aiPick(v, list); if (!p && aiStr(v)) skipped.push(aiStr(v, 40)); return p; };
  const newLook = {
    startSize: pick(look.startSize, SHOT_SIZES), endSize: pick(look.endSize, SHOT_SIZES),
    height: pick(look.height, CAMERA_HEIGHTS), pace: pick(look.pace, PACES),
    lighting: aiPickMany(look.lighting, LIGHTING, 3, skipped),
    textures: aiPickMany(look.textures, TEXTURES, 3, skipped),
    colors: aiPickMany(look.colors, COLORS, 3, skipped)
  };
  const dlg = (Array.isArray(audio.dialogues) ? audio.dialogues : Array.isArray(j.dialogues) ? j.dialogues : [])
    .filter(d => d && typeof d === "object" && aiStr(d.text || d.line))
    .map(d => {
      const at = Number(String(d.at === undefined ? "" : d.at).replace(/[^\d.]/g, ""));
      return {
        id: nid(), speaker: fixNames(aiName(d.speaker, 24)),
        lang: pick(d.lang || d.language, DIALOG_LANGS) || "Japanese",
        manner: pick(d.manner, DIALOG_MANNERS),
        at: Math.max(0, Math.min(dur - 1, Math.round(at) || 0)),
        text: aiStr(d.text || d.line, 200).replace(/^[「『]|[」』]$/g, "")
      };
    });

  let music = aiStr(audio.music, 200);
  if (music && s.audio.noBgm) { notes.push("「BGMなし」にしているので、音楽の指定（" + music.slice(0, 24) + "）は使いませんでした"); music = ""; }
  let caps = Array.isArray(audio.captions) ? audio.captions.map(x => aiStr(x, 60)).filter(Boolean).join("\n") : aiStr(audio.captions, 200);
  if (caps && s.audio.noSubs) { notes.push("「字幕なし」にしているので、字幕の指定は使いませんでした"); caps = ""; }

  const avoid = aiPickMany(j.avoid, AVOID_TAGS, 0, skipped);
  const locks = aiPickMany(j.locks, LOCKS, 0, skipped);
  const opening = fixNames(aiStr(j.opening, 300));
  const closing = fixNames(aiStr(j.closing, 300));

  /* ---------- ここから書き込む ---------- */
  s.beats = beats;
  s.characters = characters;
  s.refs.forEach(r => {
    if (r.kind !== "image") return;
    r.boundTo = bind[r.id] || (r.boundTo === "全体" ? "全体" : "");
  });
  s.look = newLook;
  s.audio.ambience = aiStr(audio.ambience, 200);
  s.audio.music = music;
  s.audio.captions = caps;
  s.audio.dialogues = dlg;
  s.guards.avoid = avoid;
  s.guards.locks = locks;
  s.opening = opening;
  s.closing = closing;
  s.meta.summary = fixNames(aiStr(j.summary, 300));
  s.meta.purpose = aiStr(j.purpose, 30);
  setDuration(s, dur);
  setAspect(s, s.ai.aspect || "16:9");
  /* 前の作品の「最初と最後の絵」「編集」「延長」が残っていると、別の動画の指示が混ざる */
  const blank = blankState();
  s.frames = blank.frames;
  s.edit = blank.edit;
  dropAutoRefs(s);
  s.extend = blank.extend;
  s.stage2 = blank.stage2;
  s.mode = usedImgs.length || s.refs.some(r => !r.unused) ? (opening || closing) && dur >= 20 ? "lv2" : "lv1" : "lv0";
  s.source = "ai";

  if (got.cut) notes.unshift("返事が途中で切れているようです。読めたところまで入れました。最後のカットを確かめてください");
  if (skipped.length) notes.push("選択肢に無かった指定は使いませんでした：" + Array.from(new Set(skipped)).slice(0, 6).join("、"));

  const parts = [beats.length + "カット"];
  if (characters.length) parts.push("人物 " + characters.length + "人");
  if (dlg.length) parts.push("せりふ " + dlg.length + "個");
  return { message: "AIの案を読み込みました（" + parts.join("・") + "）", notes: notes };
}
