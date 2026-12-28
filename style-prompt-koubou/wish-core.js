/* ============================================================
   「どんな曲にしたい？」を読んで、選択の下書きにする（画面にはさわらない）
   ============================================================
   AI は使わない。wish-words.js の表と、文の形の決まりだけで読む。同じ文なら、いつも同じ答えになる。

   約束：
     1. 読めた言葉は、使ったか・使わなかった理由があるかの、どちらかを必ず返す（黙って捨てない）。
     2. 読めなかった言葉は unread に入れて返す。
     3. 書いていないことを推し量った分は weak を付ける。画面では「仮」と出す。
     4. 「サビで」「最後は」など一部の話は、曲全体の指定に広げない。 */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const V = node ? require("./wish-words.js") : root.KOUBOU_WISH_WORDS;
  const S = node ? require("./wish-sound.js") : root.KOUBOU_WISH_SOUND;
  const CORE = node ? require("./prompt-core.js") : root.KOUBOU_CORE;
  const W = node ? require("./prompt-words.js") : root.KOUBOU_WORDS;

  const KANJI = /[一-龠々]/, KATA = /[ァ-ヶー]/, ALNUM = /[a-z0-9]/;
  const nfkc = s => String(s || "").normalize("NFKC");
  const lower = s => { const l = s.toLowerCase(); return l.length === s.length ? l : [...s].map(c => (c.toLowerCase().length === c.length ? c.toLowerCase() : c)).join(""); };
  const uniq = l => [...new Set(l)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- 言葉の表を、探しやすい形にする ---------- */
  const parseEff = s => s.split(" ").filter(x => x && x !== "-" && x !== "!").map(x => {
    const at = x.indexOf(":"), k = x.slice(0, at), v = x.slice(at + 1);
    return { k: k.replace("?", ""), weak: k.endsWith("?"), v: k === "e" ? +v : v.replace(/_/g, " ") };
  });
  const ENTRIES = V.LEX.flatMap(([eff, words, loc]) => {
    const e = parseEff(eff), l = loc ? loc.slice(4).replace(/_/g, " ") : "";
    // 「3/4」「7/8」の / は区切りではないので、先に別の字へよけておく
    return words.replace(/(\d)\/(?=\d)/g, "$1\u0001").split("/").map(w => ({ w: lower(nfkc(w.replace(/\u0001/g, "/"))), eff: e, loc: l, blank: eff === "-" || eff === "!", other: eff === "!" })).filter(x => x.w);
  });
  const isKata = w => /^[ァ-ヶー]+$/.test(w);
  const KATA_MAP = new Map(), OTHERS = [];
  ENTRIES.forEach(x => { if (isKata(x.w)) { if (!KATA_MAP.has(x.w)) KATA_MAP.set(x.w, x); } else if (!OTHERS.some(o => o.w === x.w)) OTHERS.push(x); });
  OTHERS.sort((a, b) => b.w.length - a.w.length);

  const NEG_EN = /(?:^|[^a-z])(?:no|without|not)\s+$/;

  /** カタカナの並びを、知っている語だけに分ける。分けられなければ null */
  function cutKata(s) {
    const best = [[]];
    for (let i = 1; i <= s.length; i++) for (let j = 0; j < i; j++) { const w = s.slice(j, i); if (best[j] && KATA_MAP.has(w) && (!best[i] || best[j].length + 1 < best[i].length)) best[i] = best[j].concat([[j, i]]); }
    return best[s.length] || null;
  }

  /* 音の質感・流れ・音まね（wish-sound.js）を、探せる形にする */
  const QUALS = S.QUALITY.map(q => Object.assign({}, q, { find: new RegExp(q.re, "g") }));
  const PLAIN_NOUN = { hats: "hi-hats", guitar: "guitar", bass: "bass", drums: "drums", synth: "synth", piano: "piano", strings: "strings", brass: "brass", voice: "vocals" };
  const plainOf = w => { const o = isKata(w) ? KATA_MAP.get(w) : OTHERS.find(x => x.w === w), e = o && o.eff.find(x => x.k === "inst" || x.k === "free"); return e ? (e.k === "inst" ? V.PLAIN[e.v] || e.v : e.v) : ""; }; // 三味線 → shamisen
  const NOUNS = S.NOUNS.map(([k, w, gen]) => ({ k, gen: !!gen, find: new RegExp(w, "g") }));
  const CHANGES = S.CHANGE.map(c => Object.assign({}, c, { find: new RegExp(`(?:${S.GRADUAL})[、\\s]?(?:もっと|より)?(?:曲が|曲も|雰囲気が|全体が|音が(?!増|重|加|厚|減|少|消|遠))?(?:${c.re})|(?:${c.re})[ぁ-ん]{0,4}て(?:い|ゆ)く`, "g") }));
  const BURSTS = S.BURST.map(c => Object.assign({}, c, { find: new RegExp(c.re, "g") }));
  const TONES = S.TONE.map(t => Object.assign({}, t, { find: new RegExp(t.re, "g") })), TONE_ANY = S.TONE.map(t => t.re).join("|");
  const TONE_EN = { low: "deep", high: "high-pitched", thick: "full-bodied", thin: "delicate thin" };
  // 「背の高い男の子」「テンションの高い声」は、声の高さの話ではない
  const NOT_TONE = /(?:背|身長|鼻|温度|気温|意識|レベル|テンション|クオリティ|質|完成度|人気|速度|腰|志|格調|評価|テンポ|bpm)(?:の|が|も|は|を)?(?:少し|とても|すごく)?$/;

  /* ---------- 声 ---------- */
  const { G, VO } = S;
  /* 「歌はいりません」「歌詞はなしで」「ボーカルは要らない」。言い方が多いので、表に並べず、文の形で読む */
  const NO_SONG = /(歌詞|歌声|歌|うた|ボーカル|ヴォーカル|声)(は|が|も|を|の)?\s*(?:一切|いっさい|全部|特に)?(?:(?:いら|要ら)(?:ない|ず)|(?:いり|要り|入れ|入り|使い|あり)ません|不要|なし|無し|ナシ|抜き|(?:入れ|入ら|付け|つけ|使わ)(?:ない|なく|ず)|(?:入れ|付け|つけ|使い)たく(?:ない|なく)|(?:無|な)(?:い|くて|く))(?:で(?:ください|お願いします|お願い|いい|大丈夫)?|です|て)?|歌わないで(?:ください)?|歌わせたくない|歌わない(?=曲)|(?:楽器|演奏|伴奏|オケ)(?:だけ|のみ)/g;
  const singerOf = g => (/女の子|少女|girl/.test(g) ? "girl" : /男の子|少年|boy/.test(g) ? "boy" : /女|female|お姉|おば/.test(g) ? "female" : "male");

  /* ---------- 残った言葉を、切れ目を見つけて取り出す ----------
     日本語は語の間が空いていないので、助詞と送りがなの形から切れ目を決める。
     途中で切った文字（「子ど」「要りませ」）を見せないことと、黙って捨てないことを優先し、
     迷うときは長いほうを見せる。 */
  // 名詞のうしろに来る言葉
  const PARTICLE = "から|まで|より|だけ|など|って|っぽ|みたい|けれど|けど|なら|ので|のに|ような|ように|よう|ながら|さん|ちゃん|くん|たち|する|した|して|しな|しそう|され|させ|でき|らし|だった|です|だ|が(?!まし)|を|に|は|で|と|の|も|へ|や|な(?![くい])";
  const AFTER_NOUN = new RegExp(`^(?:${PARTICLE}|し(?:た|て|な|よ|ま))`), CUT = new RegExp(`^(?:${PARTICLE})`);
  // 助詞と同じ字で始まる送りがな（上がる・落とす・積もる・重なる・冷やす・撫でる）
  const OKURI = /^(?:が[るりっらろ]|と(?:す|さ|せ|し(?!て|た))|も[るりっ]|な[るりっ]|や[すしせさか]|で[るて]|ら(?:して|した|す|せ|さ|な))/;
  const WORD_END = /[るうくすつぬむぶぐいたてりみしさけえれかきちびぎめせもん]/;
  // ひらがなで書かれる、意味を持たない言い回し
  const PHRASE = new RegExp("^(?:" + "ください ちゃだめな ちゃだめ ちゃいやだ しかない おねがいします おねがい ほしいです ほしい みたいな みたいに みたい ような ように ようで っぽい っぽく っぽさ っぽ らしい らしく けれども けれど だけど けど だけれど だけ でも ても なれる なれ では には とは へは にも とも からの から まで より など なら ので のに って という といった として とか たい たくなる たく たくて ないで ない なくて なく なんか なんて なんとなく なんとか なん なる なって なった なり ながら する した して しない したい してる している してほしい しそう される された されて させる させて できる できた できれば できたら でき いいです いい よい よく よさ いる いて いた ある あって あった あり くる きて きた いく いって いった みて みたら とても とっても すごく すごい かなり ちょっと すこし もっと もう ずっと きっと やっぱり やはり みんなで みんなが みんなの みんな ひとりで ひとり ふたりで ふたり この その あの どの こんな そんな あんな どんな これ それ あれ ここ そこ どこ こう そう まず そして それから それと また あと とき ときの ころ ころの こと ことの もの ものを やつ ところ ほう うち たち さん ちゃん くん かんじ きもち つくって つくりたい つくる つくり きいて ききたい きける きく きこえる ながれる ながれそう ながして うたう うたって うたえる うたい うた おと きょく です ます でした ました ません だった である だから だと だし れる られる れて られて ている ていた てる てほしい そうな そうで そう すぎない すぎず すぎる すぎ なにか なに いつも いつ いっしょに いっしょ おまかせ かかりそう かかって かかる ありそう ありがち くれる くれ もらう もらえる もらい あげる あげたい しまう しまった やって やる やった わかる わから つかって つかう いれて いれる いれた いれたい あわせて あわせ あう あった むけ むけて むけた ため ための たり だり つつ まま ほど くらい ぐらい ばかり いらない いりません いらなく いらず じゃなくて じゃなく じゃない じゃありません ではなくて ではなく ではない ではありません ありません しません たくさん いっぱい ぜひ なるべく できるだけ あまり そんなに どちらか どっち どちら ただ でて でる でそう しまい ちゃん つける つけて おいて おく たら れば ば けれ ずに ず めの めな きみ ぼく わたし あなた ひと とって ついて ついた いえば いう いって いわゆる".split(" ").sort((x, y) => y.length - x.length).join("|") + ")");
  // 読めた言葉に続く送りがな（切な|くて　激し|い　盛り上|がれる）
  const TAIL = /^(?:しくて|しくない|しくなる|しく|しい|くない|くて|くなって|くなる|く|かった|かっ|いた|い|がれる|がって|がる|がり|げて|げる|げ|まる|まって|まり|める|めて|めない|め|んで|んだ|んだり|みたい(?!な|に)|み|さ(?!れ|せ)|れる|れて|れた|れば|れ|って|った|ってる|る|り|ろ|せる|せて|せ|きって|きる|き|け|けた|けて|え|えて|える|えた|う|す(?![る])|し(?=[、。\s\0]|$)|し(?=た|て)|じて|じる|じ|む|ぶ|べる|べて|ち|つ|わせる|わせ|われる|わ|ら|なす|かす|かし|かせ|か(?=[なにで]))/;
  function leftovers(rest, out, isStop) {
    const n = rest.length, HIRA = /[ぁ-んー]/, run = (i, re) => { let j = i; while (j < n && re.test(rest[j])) j++; return j; };
    for (let i = 0; i < n;) {
      const c = rest[i];
      if (/[a-z]/.test(c)) { // 英語の語が続くときは、1つにまとめる
        const m = /^[a-z][a-z0-9&'.\-]*(?:[ \t]+[a-z0-9&'.\-]+)*/.exec(rest.slice(i)); let a = i, b = i + m[0].length;
        for (let w; (w = /^(\S+)\s+/.exec(rest.slice(a, b))) && isStop(w[1]);) a += w[0].length;
        for (let w; (w = /\s+(\S+)$/.exec(rest.slice(a, b))) && isStop(w[1]);) b -= w[0].length;
        if (b - a > 1) out(a, b);
        i += m[0].length; continue;
      }
      if (KANJI.test(c) || (/[おご]/.test(c) && KANJI.test(rest[i + 1] || ""))) {
        let a = i, b = i;
        for (let joined = 0; ;) {
          const k = run(b + (KANJI.test(rest[b]) ? 0 : 1), KANJI), h = run(k, HIRA), t = rest.slice(k, h); let cut = 0;
          if (t && (!AFTER_NOUN.test(t) || OKURI.test(t))) { cut = t.length; for (let j = 1; j < t.length; j++) if (WORD_END.test(t[j - 1]) && CUT.test(t.slice(j))) { cut = j; break; } }
          b = k + cut;
          // 「白い花」「打ち込み」は、つなげて1つに見せる。前が「聴く」などの決まった言葉なら、つなげない
          if (!joined && cut && b === h && KANJI.test(rest[b] || "")) { if (isStop(rest.slice(a, b))) { a = b; continue; } joined = 1; continue; }
          break;
        }
        out(a, b); i = b;
        if (HIRA.test(rest[i] || "")) i = hira(i, true);
        continue;
      }
      if (/[ぁ-ん]/.test(c)) { i = hira(i, i > 0 && rest[i - 1] === "\0", i > 0 && rest[i - 1] === "\0"); continue; }
      i++;
    }
    /** glue：直前が言葉なので、1文字の助詞が来てもよい　tail：直前が読めた言葉なので、その送りがなかもしれない */
    function hira(i, glue, tail) {
      const end = run(i, HIRA);
      if (!glue && /^[でとに]/.test(rest[i]) && PHRASE.test(rest.slice(i + 1, end))) i++; // 「でちょっと」
      if (tail) { const m = TAIL.exec(rest.slice(i, end)); if (m && !PHRASE.test(rest.slice(i, end))) i += m[0].length; }
      while (i < end) {
        const s = rest.slice(i, end), p = PHRASE.exec(s);
        if (p) { i += p[0].length; glue = true; continue; }
        if (glue && /^[がをにはでとのもへやかなねよだてたんさし]/.test(s)) { i++; glue = false; continue; }
        const m = /^(?:[ぁ-ん][ゃゅょ]?[っん][ぁ-ん]り|([ぁ-ん]{2,3})\1)/.exec(s); let j = m ? m[0].length : 2;
        if (!m) while (j < s.length && !(j >= 3 ? CUT : /^(?:を|した|する|な(?!い|く|が|ん|っ))/).test(s.slice(j))) j++;
        const not = /^(?:く)?(?:は)?ない/.exec(s.slice(j)); if (not) j += not[0].length;
        if (j > 2 || /^(?:を|した|する|な)/.test(s.slice(j))) out(i, i + j);
        i += Math.max(j, 1); glue = true;
      }
      return end;
    }
  }

  function readWish(text) {
    const src = nfkc(text).slice(0, 600), low = lower(src), n = low.length;
    const used = new Array(n).fill(false), filler = new Array(n).fill(false), hits = [], names = [], unread = [], places = [], locals = [], denied = [];
    const free = (a, b) => { for (let i = a; i < b; i++) if (used[i]) return false; return true; };
    const take = (a, b) => { for (let i = a; i < b; i++) used[i] = true; };
    const each = (re, f) => { re.lastIndex = 0; for (let m = re.exec(low); m; m = re.exec(low)) { if (m[0] === "") { re.lastIndex++; continue; } f(m, m.index, m.index + m[0].length); } };
    const push = (a, b, eff, o) => { take(a, b); hits.push(Object.assign({ start: a, end: b, word: src.slice(a, b), eff, loc: "", neg: "" }, o)); };
    /** 知らない言葉。「ダサい」「エグく」は、カタカナの所で切らずに、送りがなまで見せる */
    const strange = (a, b) => { const tail = b - a <= 3 && KATA.test(low[b - 1]) ? /^(?:かった|くない|くて|い|く|さ(?!ん)|る|って|った|り(?=そう|たい|ま))/.exec(low.slice(b)) : null; if (tail && free(b, b + tail[0].length)) b += tail[0].length; take(a, b); refuse({ start: a, end: b, word: src.slice(a, b), why: "" }); };
    /** 知らない言葉を断っているとき。除外に入れられなかったことを伝える */
    const refuse = u => { const no = S.negation(low, u.start, u.end); if (no.kind === "no") { take(u.end, u.end + no.len); u.why = "「入れたくない」と読みましたが、知らない言葉なので、除外には入れていません"; } unread.push(u); };
    const okG = a => !/[彼美長次魔悪王天巫処男]/.test(low[a - 1] || ""); // 「彼女」の「女」を、女性の声と読まない

    /* 1. 作品や人の名前（「」つき）。中の言葉を読まないように、先にどける */
    each(/[「『"“]([^」』"”]{1,40})[」』"”]\s*(?:さん)?(?:みたい[なに]?|のような|っぽ[いく]|風の?|に似た|のカバー|の主題歌|を参考に?)/g, (m, a, b) => { names.push(src.slice(a + 1, a + 1 + m[1].length)); take(a, b); });

    each(/(^|[、\n])([^、\n]{2,24}。)(?:みたい|のよう|っぽ|風)[なのにい]*/g, (m, a, b) => { const c = a + m[1].length; if (free(c, b)) { names.push(src.slice(c, c + m[2].length)); take(c, b); } });

    // 「エド・シーラン」「テイラー スウィフト」。知らない語が混じるカタカナのつながりは、割らずに1つの名前とみなす
    const known = w => !!(isKata(w) ? cutKata(w) : OTHERS.some(o => o.w === w)), AS_NAME = "(?:さん)?(?:の(?:曲|歌|声|新曲|音楽|世界観|雰囲気))?(?:みたい[なに]?|風の?|っぽ[いく]|のような?|のように|に似た|のカバー|を参考に?|が好き)";
    each(/[ァ-ヶーa-z][ァ-ヶーa-z.]*(?:\s?[・=]\s?[ァ-ヶーa-z.]+)+/g, (m, a, b) => {
      const parts = m[0].split(/\s?[・=]\s?/), tail = new RegExp("^(?:" + AS_NAME + "|さん|の(?:曲|歌|声|新曲|音楽))").exec(low.slice(b));
      if (!free(a, b) || known(m[0]) || parts.every(known) || (known(parts[0]) && !tail)) return; // 「ギター・カホン」のような、並べただけの語は割って読む
      names.push(src.slice(a, b)); take(a, b + (tail ? tail[0].length : 0));
    });
    each(new RegExp("([ァ-ヶー]{2,}(?:\\s[ァ-ヶー]{2,}){1,2})" + AS_NAME, "g"), (m, a, b) => { if (free(a, b) && !m[1].split(/\s/).every(known)) { names.push(src.slice(a, a + m[1].length)); take(a, b); } });

    // 「藤井 風みたいな」。どちらかが知らない言葉なら、空白をはさんで1つの名前とみなす
    each(new RegExp("([一-龠々]{1,4}[ァ-ヶーぁ-ん]{0,2}\\s[一-龠々ァ-ヶーぁ-ん]{1,5}?)" + AS_NAME, "g"), (m, a, b) => { const [x, y] = m[1].split(/\s/), all = w => known(w) || OTHERS.some(o => w.startsWith(o.w)); if (free(a, b) && !(all(x)) && !/[、。]/.test(m[1]) && !/^(?:曲|歌|音)/.test(y)) { names.push(src.slice(a, a + m[1].length)); take(a, b); } });

    /* 1.5 歌なし。「演歌はいらない」「高い声は入れないで」「和楽器だけ」は、歌なしの話ではない */
    each(NO_SONG, (m, a, b) => {
      const before = low.slice(0, a), p = low[a - 1] || "";
      if (!free(a, b) || KANJI.test(p) || KATA.test(p) || (m[1] && /[いなたる]$/.test(before)) || (m[1] === "うた" && /[ぁ-ん]/.test(p)) || (m[1] === "歌" && /の$/.test(before) && !/人の$/.test(before)) || (m[1] === "声" && (m[2] === "も" || (/の$/.test(before) && !/人の$/.test(before)))) || new RegExp(`(?:${G})の?$`).test(before)) return;
      push(a, b, [{ k: "singer", v: "inst" }], { loc: "instrumental, no vocals" });
    });

    /* 2. 曲の中の場所と、その話がどこまで続くか */
    each(/(?:いきなり|最初から)?サビ(?:から|で)(?:始ま(?:る|って|り)|スタート|入る)/g, (m, a, b) => { push(a, b, [{ k: "free", v: "starts with the chorus" }], { loc: "starts with the chorus", label: "サビから始まる" }); places.push({ start: a, end: b, from: a, to: b, secs: ["intro"], label: "イントロ", word: src.slice(a, b), behind: true }); }); // どこもかしこも、ではなく、曲の頭の1か所だけの話
    each(/イントロ(?:は)?(?:なし|無し|いらない|無しで|なしで)/g, (m, a, b) => { if (free(a, b)) push(a, b, [{ k: "info", v: "intro" }]); });
    V.PLACES.forEach(p => each(p.re, (m, a, b) => {
      if (!free(a, b)) return;
      const before = low.slice(0, a), at = low.slice(b, b + 1);
      // 「一日の終わりに」「映画の最後に」は、曲の場所の話ではない
      if (/の$/.test(before) && !/(?:曲|歌)の$/.test(before) && /^(?:最後|ラスト|終わり|最初|はじめ|始|締め|終盤|序盤|前半|後半|入り|エンディング)/.test(m[0])) return;
      if (/^サビ/.test(m[0]) && at === "が" && /(?:な|る|い)$/.test(before)) return; // 「印象に残るサビが…」
      take(a, b); places.push({ start: a, end: b, secs: p.secs, label: p.label, word: src.slice(a, b), why: p.why });
    }));
    // 「静かに始まって」「ピアノで終わる」は、場所の言葉が後ろに来る
    each(/([^、。\n]{1,14}?)(?:に|く|から|で)(始ま|終わ)(?:って|っていく|り|る)/g, (m, a, b) => {
      if (m[2] === "終わ" && /(?:急|唐突)$/.test(m[1])) return; // 「急に終わる」は、終わり方の話（LOCAL で読む）
      if (places.some(p => p.start >= a - 12 && p.start < b) || !free(a + m[0].length - 2, b)) return;
      const at = low.indexOf(m[2], a + m[1].length), first = m[2] === "始ま"; take(at, b);
      places.push({ start: a, end: b, from: a, to: at, secs: first ? ["intro", "verse"] : ["last"], label: first ? "最初のほう" : "最後のほう", word: src.slice(at, b), ending: !first, behind: true });
    });
    places.sort((x, y) => x.start - y.start);
    places.forEach((p, i) => {
      if (p.behind) return;
      const stop = places[i + 1] ? places[i + 1].start : n;
      let from = p.end + /^(?:だけ|から|のうち|の方|のほう)?(?:は|で|に|が|を|から|の|も)?(?:は|も)?[、,\s]?/.exec(low.slice(p.end, stop))[0].length;
      let to = from; while (to < stop && !/[。.!?！？\n、,]/.test(low[to])) to++;
      const verb = /(?:する|なる|がる|入る|始まる|終わる|変わる|くる|来る|いく|響く|歌う)(?=[^、。\s])/.exec(low.slice(from, to));
      if (verb) to = from + verb.index + verb[0].length;
      // 「サビはうるさくしないで、静かに歌い上げる」。断ったあとの「、」の先も、同じ場所の話
      else if (/[、,]/.test(low[to] || "") && /(?:ないで|なくて|なく|ずに|ず)$/.test(low.slice(from, to))) {
        let end = to + 1; while (end < stop && !/[。.!?！？\n、,]/.test(low[end])) end++;
        const nxt = low.slice(to + 1, end); if (nxt.length <= 16 && !/ずっと|曲|ソング|ナンバー|全体|ボーカル|声|[女男]|歌$/.test(nxt) && !OTHERS.concat([...KATA_MAP.values()]).some(o => nxt.includes(o.w) && o.eff.some(e => e.k === "genre" && !e.weak) && !o.loc)) to = end;
      }
      p.from = from; p.to = to;
    });
    /** 「サックスソロを間奏に」のように、場所の言葉が後ろに来る形 */
    const placeAfter = b => places.find(q => q.start >= b && /^[をはが]?$/.test(low.slice(b, q.start)) && /^(?:に|で|へ|だけ|のみ|から)/.test(low.slice(q.end))) || null;
    const placeAt = a => places.find(p => a >= p.from && a < p.to) || null;
    /** 「どーんと来ないで」「狂っていかない」。断られた流れや勢いは、指示に入れず、入れなかったことを見せる */
    const deny = (a, b) => { take(a, b); denied.push({ start: a, place: placeAt(a), word: src.slice(a, b).replace(/[、\s]+$/, "") }); };

    /* 2.5 「後半だんだん狂っていく」のような、変わっていく話。「速い」「暗い」を、曲全体のことと読まないように、先に読む */
    CHANGES.forEach(c => each(c.find, (m, a, b) => {
      if (!free(a, b)) return;
      const t = /^[ぁ-ん]{0,6}?(?:て(?:い|ゆ)く|て(?:い|き)って|てくる|なる|なって|なり|する|して|がる|がって|げて|える|えて|まる|まって|れる|れて|った|う)/.exec(low.slice(b)), e = /[くう]$/.test(m[0]) && /て[いゆ]く$/.test(m[0]) ? b : b + (t && free(b, b + t[0].length) ? t[0].length : 0);
      const no = S.negationVerb(low, a, b); if (no.kind) return deny(a, b + no.len);
      push(a, e, c.rise ? [{ k: "dyn", v: "build" }] : [{ k: "free", v: c.en }], { loc: c.en, label: c.ja, change: true });
    }));

    /* 3. 速さの数字。「120から140に上がる」は、だんだん変わる話 */
    each(/(?:bpm|テンポ)?\s*(?:は|を|が|[:=])?\s*(\d{2,3})\s*(?:bpm)?\s*(?:から|→|->)\s*(?:bpm)?\s*(\d{2,3})\s*(?:bpm)?(?:まで|くらい|ぐらい)*(?:に|へ)?(?:だんだん|徐々に|少しずつ)?(?:上が(?:る|って|り)|上げ(?:る|て)?|下が(?:る|って|り)|下げ(?:る|て)?|落と(?:す|して)|落ち(?:る|て)|変わ(?:る|って)|変化(?:する|して)?|加速(?:する|して)?|減速(?:する|して)?|(?:速|早|遅)く(?:なる|なって|する|して)?)?/g, (m, a, b) => {
      const x = +m[1], y = +m[2], ok = v => v >= 40 && v <= 240; if (!/bpm|テンポ/.test(low) || !ok(x) || !ok(y) || x === y || !free(a, b)) return;
      push(a, b, [{ k: "bpm", v: x }, { k: "free", v: `gradually ${y > x ? "speeding up" : "slowing down"} to ${y} BPM` }]);
    });
    each(/(\d{2,3})(?:\s*[-~〜～]\s*(\d{2,3}))?\s*bpm|(?:bpm|テンポ)\s*(?:は|を|[:=])?\s*(\d{2,3})(?:\s*[-~〜～]\s*(\d{2,3}))?/g, (m, a, b) => {
      if (!free(a, b)) return; const x = +(m[1] || m[3]), y = +(m[2] || m[4] || x), v = Math.round((x + y) / 2);
      if (v >= 40 && v <= 240) push(a, b, [{ k: "bpm", v }]); else { take(a, b); unread.push({ start: a, word: src.slice(a, b), why: "速さは 40〜240 の数字で書いてください" }); }
    });
    each(/(?:bpm|テンポ)(?:は|が)?\s*(高め|低め)/g, (m, a, b) => { if (free(a, b)) push(a, b, [{ k: "tempo", v: m[1] === "高め" ? "upbeat" : "slow" }]); });

    /* 4. 声。「彼女に贈る」「男の子に向けた」の人は、歌う人ではない */
    const voice = (g, a, b, neg) => { if (!free(a, a + 1) || !okG(a)) return; hits.push({ start: a, end: b, word: src.slice(a, b), eff: [{ k: "singer", v: singerOf(g) }], loc: `${/^(?:girl|female)$/.test(singerOf(g)) ? "female" : "male"} vocal`, neg: neg || "", voice: true }); };
    /* 「低音の男性コーラス」「男声合唱」「子どもの高い声」は、主役の歌い手とは別に、英語の言葉で足す */
    const toneOf = w => { const t = TONES.find(x => { x.find.lastIndex = 0; return x.find.test(w || ""); }); return t ? TONE_EN[t.v] + " " : ""; };
    each(new RegExp(`(${TONE_ANY})?(男性|女性|男声|女声|男|女)の?(${TONE_ANY})?(混声合唱|合唱|コーラス隊|コーラス|クワイア)`, "g"), (m, a, b) => {
      if (!free(a, b) || !okG(m[1] ? a + m[1].length : a)) return;
      const who = /女/.test(m[2]) ? "female" : "male", big = !/^コーラス$/.test(m[4]), en = `${toneOf(m[1] || m[3])}${who} ${big ? "choir" : "backing vocals"}`;
      push(a, b, big ? [{ k: "singer", v: "choir" }, { k: "free", v: en }] : [{ k: "free", v: en }], { loc: en });
    });
    each(new RegExp(`(${S.KID})(?:たち|達)?(?:の([^、。\\nはが]{0,8}?)(歌声|声|ボーカル|コーラス|合唱)|が(?:一緒に|みんなで)?歌)`, "g"), (m, a, b) => {
      if (!free(a, b)) return;
      const en = /たち|達|コーラス|合唱|みんなで/.test(m[0]) ? "children's choir" : "child vocals", t = toneOf(m[2]);
      if (m[2] && !t) { take(a, a + m[1].length); take(b - m[3].length, b); hits.push({ start: a, end: b, word: src.slice(a, a + m[1].length) + "の" + m[3], eff: [{ k: "free", v: en }], loc: en, neg: "" }); return; }
      push(a, b, [{ k: "free", v: t + en }], { loc: t + en });
    });
    const spans = []; // 声の話をしている範囲。「優しい声」の「優しい」を、声質として読むため
    each(/(?:男女|男性でも女性でも|女性でも男性でも|男でも女でも|性別)(?:は|の)?(?:、)?(?:どちらでも|どっちでも|問わず|問わない|自由|おまかせ)?(?:いい|良い|よい|OK)?/g, (m, a, b) => { if (free(a, b) && /どちら|どっち|問わ|自由|おまかせ/.test(m[0])) push(a, b, [{ k: "info", v: "free" }]); });
    each(new RegExp(`(?:${G})(?:の声|の?ボーカル)?(?:でも|も)、?(?:${G})(?:の声|の?ボーカル)?でも(?:いい|良い|よい|OK|ok|大丈夫|かまわない|構わない)?`, "g"), (m, a, b) => { if (free(a, b)) push(a, b, [{ k: "info", v: "free" }]); });
    each(/男女(?:の)?(?:ボーカル|で歌|の声|が歌|掛け合い|かけあい|デュエット|ツイン|ふたり|二人)|(?:女性?|男性?)と(?:女性?|男性?)(?:の)?(?:ボーカル|声|デュエット)?(?:で歌|が歌|の掛け合い)?/g, (m, a, b) => { if (free(a, b) && (/男女/.test(m[0]) || (/女/.test(m[0]) && /男/.test(m[0])))) { push(a, b, [{ k: "singer", v: "duet" }], { voice: true, loc: "male and female vocals together" }); spans.push([a - 12, a]); } });
    each(new RegExp(`(${G})(?:性)?(?:どうし|同士|二人|2人)?の?デュエット`, "g"), (m, a, b) => {
      if (!free(a, b) || !okG(a)) return;
      // 「低い声の女性と高い声の男性のデュエット」は、男性ふたりではない
      const from = Math.max(low.lastIndexOf("。", a), low.lastIndexOf("\n", a)) + 1, women = g => /^(?:girl|female)$/.test(singerOf(g)), who = new RegExp(G, "g"), before = low.slice(from, a); let x, pair = false;
      while ((x = who.exec(before))) if (okG(from + x.index) && women(x[0]) !== women(m[1]) && !S.negation(low, from + x.index, from + x.index + x[0].length).kind) pair = true;
      if (pair) { push(a, b, [{ k: "singer", v: "duet" }], { voice: true, loc: "male and female vocals together" }); spans.push([a - 12, a]); return; }
      push(a, b, [{ k: "singer", v: singerOf(m[1]) }, { k: "free", v: /女/.test(m[1]) ? "two female vocalists" : "two male vocalists" }], { voice: true });
    });
    each(new RegExp(`(${G})(?:たち)?(?:に|へ)?(?:向けた|向けの|向けて|向け|贈る|捧げる|届けたい|届ける|送る)`, "g"), (m, a, b) => { if (!free(a, b) || !okG(a)) return; const w = /(?:[0-9一二三四五六七八九十]{1,3}代の?)?(?:働く|頑張る|がんばる|悩む|若い|大人の)?$/.exec(low.slice(0, a))[0].length; push(a - w, b, [{ k: "info", v: "who" }]); });
    each(new RegExp(`(${G})の?(?:${VO})?(?:より(?!の)|ではなく|じゃなく|でなく|ではない|じゃない|以外)`, "g"), (m, a, b) => {
      if (!free(a, b) || !okG(a)) return;
      const back = /以外$/.test(m[0]) && S.negation(low, a, b); // 「女性の声以外はいらない」は、女性の声がほしい話
      if (/以外$/.test(m[0]) && /^(?:の(?:楽器|音|パート)|は)/.test(low.slice(b)) && !(back && back.kind)) { voice(m[1], a, b); hits[hits.length - 1].negSure = true; take(a, b - 2); return; } // 「女性ボーカル以外の楽器は控えめ」
      if (back && back.kind) { voice(m[1], a, b); hits[hits.length - 1].negSure = true; take(a, b + back.len); return; }
      push(a, b, [{ k: "singer", v: singerOf(m[1]) }], { neg: "no", voice: true, word: src.slice(a, a + m[1].length) + (/(ボーカル|声)/.exec(m[0]) || [""])[0] });
    });
    each(new RegExp(`(${G})(の|っぽい|による|らしい)?((?:(?!${G})[^、。\\n]){0,12}?)(${VO})(?!優)`, "g"), (m, a, b) => {
      if (!free(a, a + m[1].length) || !okG(a) || /向け|贈|に対|のため/.test(m[3])) return;
      const neg = S.negation(low, a, b).kind ? "no" : "";
      voice(m[1], a, a + m[1].length, neg); hits[hits.length - 1].word = src.slice(a, a + m[1].length) + (m[2] === "っぽい" ? "っぽい" : "") + (m[2] && m[2] !== "っぽい" ? "の" : "") + src.slice(b - m[4].length, b);
      take(a, a + m[1].length); take(b - m[4].length, b); spans.push([a - 12, b]);
    });
    each(new RegExp(`(${G})(?:が|に)[^、。\\n]{0,6}?(?:歌う|歌って|歌わせ|歌い)`, "g"), (m, a, b) => { if (free(a, a + m[1].length) && okG(a)) { voice(m[1], a, b); take(a, a + m[1].length); spans.push([a - 12, b]); } });
    each(new RegExp(`(${VO})(?:は|が|を|:)\\s*、?\\s*([^、。\\n]{0,8}?)(${G})(?!漫画|マンガ)`, "g"), (m, a, b) => { if (free(b - m[3].length, b) && okG(b - m[3].length)) { voice(m[3], b - m[3].length, b, S.negation(low, a, b).kind ? "no" : ""); take(a, a + m[1].length); take(b - m[3].length, b); spans.push([a, b]); } });
    each(new RegExp(`(${G})(?:が(?:いい|良い|よい|希望)|で(?:お願い|いきたい|作りたい)|希望)`, "g"), (m, a, b) => { if (free(a, b) && okG(a)) { voice(m[1], a, b); take(a, b); } });
    each(/(?:^|[^a-z])(female|male|girl|boy)\s+(?:[a-z-]+\s+)?(?:vocals?|voice|singer|duet)/g, (m, a, b) => { const s = m[0].indexOf(m[1]) + a; if (free(s, b)) { voice(m[1], s, b, NEG_EN.test(low.slice(0, s)) ? "no" : ""); take(s, s + m[1].length); spans.push([s - 16, b]); } });
    // 「低い声の男性」「男性ラップ」
    each(new RegExp(`(?:${VO})(?:の|(?:では|じゃ|で)ない)(${G})(?!に向|へ|向け)`, "g"), (m, a, b) => { const c = b - m[1].length; if (free(c, b) && okG(c)) { voice(m[1], c, b); take(c, b); } });
    each(new RegExp(`(?:歌う|歌っている|歌ってる|叫ぶ|ささやく|囁く)(${G})(?!に向|へ|向け|の(?:姿|話|物語|曲))`, "g"), (m, a, b) => { const c = b - m[1].length; if (free(c, b) && okG(c)) { voice(m[1], c, b); take(c, b); } });
    each(new RegExp(`(${G})の?(?=ラップ|ラッパー|シャウト|ウィスパー|ウイスパー|コーラス|ソロ|ツイン|弾き語り)`, "g"), (m, a, b) => { if (free(a, a + m[1].length) && okG(a)) { voice(m[1], a, a + m[1].length); take(a, b); } });
    // 「シティポップ、女性」のように、ひとことで区切って書いた「女性」は、声の希望と読む
    each(new RegExp(`(?:^|[。、,\\n])\\s*(女性|男性)(?=\\s*(?:$|[。、,\\n]))`, "g"), (m, a, b) => { const c = b - m[1].length; if (free(c, b)) voice(m[1], c, b); });
    // 「女性ではなく男性」のように、声の話が出ているときだけ、ひとりで立つ「男性」も声と読む
    if (hits.some(h => h.voice)) each(new RegExp(`(${G})(?=$|[。、\\s]|で(?:$|[。、\\s]|お願い))`, "g"), (m, a, b) => { if (free(a, b) && okG(a)) { voice(m[1], a, b); take(a, b); } });
    each(new RegExp(VO, "g"), (m, a, b) => spans.push([a - 10, b]));

    /* 4.5 何の音に対して言ったのかを見て読む言葉（歪ませて・重たい・刻む・低め） */
    const nouns = [], marks = [];
    QUALS.forEach(q => each(q.find, (m, a, b) => {
      if (marks.some(x => x.a < b && x.b > a) || (q.notAfter && q.notAfter.test(low.slice(0, a)))) return;
      const p = low[a - 1] || "", f = low[a], l = low[b - 1], n1 = low[b] || "";
      if (KANJI.test(f) && KANJI.test(p) && !/[超激最大真]/.test(p)) return;
      if (/[ぁ-ん]/.test(f) && /[ぁ-ん]/.test(p) && !/[はをがにもとでのへ]/.test(p) && !/(?:あまり|あんまり|もっと|とても|すごく|かなり|少し|ちょっと|しっかり|がっつり|思いっ?きり)$/.test(low.slice(0, a))) return; // 「そうなる」の「うなる」、「あかるく」の「かるく」
      if (KATA.test(f) && KATA.test(p) && !NOUNS.some(x => { x.find.lastIndex = 0; const w = /[ァ-ヶー]+$/.exec(low.slice(0, a)); return w && new RegExp(`^(?:${x.find.source})$`).test(w[0]); })) return;
      if (KATA.test(l) && KATA.test(n1) && !NOUNS.some(x => new RegExp(`^(?:${x.find.source})(?![ァ-ヶー])`).test(low.slice(b)))) return;
      marks.push({ a, b, q });
    }));
    marks.sort((x, y) => x.a - y.a);
    NOUNS.forEach(x => each(x.find, (m, a, b) => {
      const p = low[a - 1] || "", c = low[b] || "";
      if (nouns.some(y => y.a < b && y.b > a) || (KATA.test(m[0][0]) && KATA.test(p) && !marks.some(y => y.b === a)) || (KATA.test(m[0][m[0].length - 1]) && KATA.test(c) && !marks.some(y => y.a === b))) return;
      if (KANJI.test(m[0][0]) && (KANJI.test(p) || (x.k === "all" && p === "の" && /[雨波鐘針風虫鈴川]の$/.test(low.slice(0, a))) || (m[0].length === 1 && KANJI.test(c)))) return;
      nouns.push({ a, b, k: x.k, gen: x.gen, w: m[0] });
    }));
    nouns.sort((x, y) => x.a - y.a);

    /* 声の高さと太さ。「低めの男性」「声は高めで」「女性の低い声」 */
    const toneHits = [];
    TONES.forEach(t => each(t.find, (m, a, b) => {
      if (!free(a, b) || NOT_TONE.test(low.slice(0, a)) || (KANJI.test(low[a]) && KANJI.test(low[a - 1] || ""))) return;
      // 「高くはない女性の声」。打ち消しが、うしろの「女性」より手前にあれば、断られたのは高さだけ。その先から相手を探す
      const inner = S.negation(low, a, b), b0 = b + (inner.kind ? inner.len : 0), after = low.slice(b0, b0 + 18), before = low.slice(0, a);
      const ahead = new RegExp(`^、?([^。、\\nはがをと]{0,9}?)((?:${G})(?:の(?:${VO}))?|(?:${VO})(?:の(?:${G}))?|歌い方)`).exec(after), other = nouns.some(x => x.k !== "voice" && x.a >= b0 && x.a <= b0 + (ahead ? ahead[1].length + 1 : 3));
      const okAhead = ahead && !other && okG(b0 + ahead[0].length - ahead[2].length) && !/テンポ|曲|ジャンル/.test(ahead[1]);
      // 「男女のツインボーカルで、男性は低め」のように、声の話をしている文なら、「男性は」だけでも声のことと読む
      const alone = /ボーカル|ヴォーカル|声|デュエット|ツイン|コーラス|歌/.test(low) && new RegExp(`(${G})()(は|が|も)([^。、\\n]{0,8})$`).exec(before), solo = alone && okG(alone.index) && [alone[0], alone[1], alone[3], alone[4]]; if (solo) solo.index = alone.index;
      const BACK = new RegExp(`((?:${G})(?:の)?)?(?:${VO}|キー|音程)(は|が|も|を|の|で|、|\\s)+((?:(?!${VO})[^。\\n]){0,8})$`), back = solo || BACK.exec(before), close = back && (/^(?:もう)?(?:少し|ちょっと|やや|とても|すごく|かなり|もっと|全体的に)?$/.test(back[3]) || new RegExp(`^(?:${TONE_ANY})(?:て|で|、)*$`).test(back[3]));
      const self = !okAhead && inner.kind && new RegExp(VO).test(low.slice(b, b0)); // 「高い声は苦手」
      // 「高い声は苦手、落ち着いた低めで」。断った声のすぐあとの高さは、代わりにほしい声
      const swap = !okAhead && !self && !other && new RegExp(`(?:${VO})(?:は|が|も)?(?:苦手|嫌(?!い?じゃ)|いや|きらい|じゃな|ではな|より|やめ|なし|いらな)[^。\\n、]{0,6}、?[^。、\\n]{0,6}$`).test(before) && !nouns.some(n2 => n2.k !== "voice" && n2.b <= a && a - n2.b <= 6);
      if (!okAhead && !self && !swap && !(close && !other)) return;
      const end = okAhead ? b0 + ahead[0].length : b, start = okAhead || self || swap ? a : back.index, zone = swap ? "" : low.slice(okAhead || self ? Math.max(0, a - 8) : start, end), who = new RegExp(G, "g");
      let g = "", x; while ((x = who.exec(zone))) g = singerOf(x[0]);
      // 「男性ボーカルが低め、女性ボーカルが高め」。すぐ前に「男性ボーカルが」とあれば、うしろの「女性」には付けない
      const mine = !self && !swap && close && back[1] && /^[はがも]/.test(back[2]); if (mine) g = singerOf(back[1]);
      const no = inner.kind ? inner : S.negation(low, a, okAhead ? Math.max(end, end + (/^の?(?:${VO})/.exec(low.slice(end)) || [""])[0].length) : b);
      const from = okAhead && !mine ? a : start, till = okAhead && !mine && !inner.kind ? end : b;
      toneHits.push({ start: from, end: till, a, b, word: src.slice(from, till), v: t.v, g, no, who: mine && back === solo ? [back.index, back.index + back[1].length] : null });
    }));
    toneHits.sort((x, y) => x.a - y.a).forEach(x => {
      if (!free(x.a, x.b)) return;
      if (x.who && free(...x.who)) { if (!hits.some(h => h.voice)) voice(low.slice(...x.who), ...x.who); take(...x.who); }
      take(x.a, x.b); if (x.no.kind) take(x.end, x.end + x.no.len);
      hits.push({ start: x.a, end: x.b, word: x.word, eff: [{ k: "tone", v: x.v }], loc: S.TONE_FREE[x.v], neg: x.no.kind, negSure: true, want: x.no.want, negWord: x.no.kind ? src.slice(x.start, x.end + x.no.len) : "", g: x.g, tone: true });
    });

    marks.forEach((k, i) => {
      const { a, b, q } = k; if (!free(a, b)) return;
      const cover = (x, y) => { let t = ""; for (let j = x; j < y;) { const n2 = marks.find(z => z.a === j && z !== k); if (n2) { t += "\u0001"; j = n2.b; } else t += low[j++]; } return t; };
      const next = nouns.find(x => x.a >= b && x.a - b <= 14), prev = [...nouns].reverse().find(x => x.b <= a && a - x.b <= 26);
      // 「歪んでいない｜クリーンなギター」「重くない｜ドラム」。打ち消しが楽器より手前にあるときは、断られたのは質感だけ。楽器は残す
      const inner = S.negation(low, a, b), cut = next && inner.kind && b + inner.len <= next.a ? b + inner.len : b;
      const gapB = prev ? cover(prev.b, a) : null, gapA = next ? (next.k === "voice" ? cover(cut, next.a).replace(new RegExp(`${TONE_ANY}|${G}|の`, "g"), "") : cover(cut, next.a)) : null;
      const direct = prev && /^(?:の(?:音色?|ソロ|リフ|フレーズ|部分))?(?:だけ|のみ)?(?:は|が|を|も)(?:あまり|あんまり|そんなに|そこまで|それほど|もっと|少し|ちょっと|すごく|かなり)?$/.test(gapB);
      // 「重い|ドラム」「歪ませ|た|ギター」。「重く、ベースは」の「重く」は、後ろの楽器の話ではない
      const attr = next && !(gapA === "" && cut === b && /[^響]く$/.test(low.slice(a, b))) && /^(?:(?:て|で|くて)?、?\u0001|い|な|の|た|だ|る|感じの|ような|よう|している|してる|した|と|めの|き|っとした|鳴る|鳴らす)*$/.test(gapA);
      const loose = prev && /[はがをもにでのだ]/.test(gapB[0] || "") && /^(?:の(?:音色?|ソロ|リフ|フレーズ|部分))?(?:だけ|のみ)?(?:は|を|が|も|に|には|にも|で|の)?(?:あまり|あんまり|そんなに|そこまで|それほど|もっと|もう少し|少し|ちょっと|すごく|とても|かなり|思いっ?きり|がっつり|ガッツリ|しっかり|全体的?に|ちゃんと|できるだけ|と|て|く|させて|させ|して|い|、|\s|\u0001)*$/.test(gapB);
      const n3 = direct ? prev : attr ? next : loose ? prev : null; let en = n3 ? (n3.k === "own" ? (plainOf(n3.w) && `${q.any} ${plainOf(n3.w)}`) : q.to[n3.k]) : q.to.none;
      if (!en) return; // 相手が無い「重たい曲」などは、ふつうの言葉として読む
      const from = n3 && n3 === prev ? prev.a : a, to = n3 && n3 === next && cut === b ? next.b : b; let no = cut === b ? S.negation(low, a, to) : inner;
      // 「ギターを歪ませすぎないで」は、少しだけ歪ませる話。ロックの定番の強い歪みには、しない
      if (no.kind === "soft" && !no.may && en === "inst:distg") { en = "lightly overdriven guitar"; take(to, to + no.len); no = { kind: "", len: 0 }; }
      const [, inst, v] = /^(?:(inst|quality):)?(.+)$/.exec(en);
      take(a, b); if (!no.kind && n3 && n3.gen) take(n3.a, n3.b); // 断られたときは、楽器そのものは残す
      if (no.kind) take(to, to + no.len);
      hits.push({ start: from, end: to, word: src.slice(from, to), eff: [{ k: inst || "free", v }].concat(q.e && !/^lightly/.test(v) ? [{ k: "e", v: q.e }] : []), loc: inst ? "" : v, label: n3 ? `${src.slice(n3.a, n3.b)}：${q.ja}` : q.ja, neg: no.kind, negSure: true, want: no.want, may: no.may, negWord: no.kind ? src.slice(from, to + no.len).replace(/[、\s]+$/, "") : "", sound: true, refuse: q.no ? `${q.no} ${(n3 && (n3.k === "own" ? plainOf(n3.w) : PLAIN_NOUN[n3.k])) || "sound"}` : "" });
    });

    /* 5. 一部の話のときだけ読む言葉 */
    each(/([ァ-ヶー一-龠]{1,8}?)の?ソロ(?:[はを](?:長め|長く)に?)?/g, (m, a, b) => {
      const inst = KATA_MAP.get(m[1]) || OTHERS.find(o => o.w === m[1]);
      const e = inst && inst.eff.find(x => x.k === "inst" || x.k === "gen");
      if (!e || !free(a, b)) return;
      const p = placeAt(a) || places.find(q => q.end <= a && a - q.end <= 2) || placeAfter(b);
      const no = S.negation(low, a, b); // 「ギターソロなし」
      if (no.kind) { const v = `${e.k === "gen" ? V.PLAIN_GEN[e.v] : V.PLAIN[e.v] || e.v} solo`; push(a, b, [{ k: "free", v }], { neg: "no", negSure: true, want: true, solo: v, negWord: src.slice(a, b + no.len) }); take(b, b + no.len); return; }
      take(a, b); locals.push({ start: a, place: p, word: src.slice(a, b), en: `${/長/.test(m[0]) ? "extended " : ""}${e.k === "gen" ? V.PLAIN_GEN[e.v] : V.PLAIN[e.v] || e.v} solo`, label: `${src.slice(a, a + m[1].length)}のソロ`, solo: true });
    });
    // 「どーん」「ぶわっと」。場所の話ならそこの指示に、そうでなければ曲全体の勢いに
    BURSTS.forEach(l => each(l.find, (m, a, b) => {
      if (!free(a, b) || (KATA.test(m[0][0]) && KATA.test(low[a - 1] || "")) || (/[ぁ-ん]/.test(m[0][0]) && /[ぁ-ん]/.test(low[a - 1] || "") && !/[はをがにもとでのへ]/.test(low[a - 1])) || (KATA.test(m[0][m[0].length - 1]) && KATA.test(low[b] || ""))) return;
      const p = placeAt(a), t = /^(?:っと|ッと|と|っ|ッ)?(?:来る|くる|広がる|広がって|広がり|開ける|開く|鳴る|鳴らす|入る|盛り上がる|盛り上がって|弾ける|上がる|いく)?/.exec(low.slice(b))[0].length, n1 = S.negationVerb(low, a, b), n2 = S.negationVerb(low, a, b + t);
      if (n1.kind || n2.kind) return deny(a, n1.kind ? b + n1.len : b + t + n2.len);
      if (p) { take(a, b + t); locals.push({ start: a, place: p, word: src.slice(a, b), en: l.en, label: l.ja, boom: true }); }
      else push(a, b + t, /soaring/.test(l.en) ? [{ k: "free", v: "wide soaring sound" }, { k: "e", v: .3 }] : [{ k: "dyn", v: "explosive" }, { k: "mood", v: "energetic", weak: true }, { k: "e", v: .6 }], { word: src.slice(a, b), label: l.ja });
    }));
    V.LOCAL.forEach(l => each(l.re, (m, a, b) => {
      if (!free(a, b)) return;
      const p = placeAt(a);
      if (l.fx === "acapella" && /[声歌ル](?:だけ|のみ)/.test(m[0]) && /と$/.test(low.slice(0, a))) return; // 「アコギと声だけで」
      if (l.fx === "acapella" && !p) return push(a, b, [{ k: "free", v: "a cappella with vocals only" }], { label: l.label });
      if (!p && !(l.fx === "keyup" || l.fx === "acapella" || l.loc === "fade out" || l.stop || l.abrupt)) return;
      if (l.ending) { if (p) p.ending = true; take(a, b); return; }
      const no = S.negationVerb(low, a, b); if (no.kind) return deny(a, b + no.len);
      if (l.stop && !p) return push(a, b, [{ k: "free", v: "sudden stops and brief silences" }], { label: l.label });
      if (l.abrupt) { if (!p) return push(a, b, [{ k: "free", v: "abrupt ending" }], { label: l.label }); p.ending = true; }
      take(a, b); locals.push({ start: a, place: p, word: src.slice(a, b), en: l.stop && p && /^(?:Bメロ|最後のサビの前)$/.test(p.label) ? "brief silence right before the chorus" : l.loc || "", fx: l.fx || "", label: l.label, boom: l.boom, rise: l.rise });
    }));

    /* 6. 言葉の表 */
    const okEdge = (w, a, b) => {
      const p = low[a - 1] || "", q = low[b] || "", f = w[0], l = w[w.length - 1];
      if (ALNUM.test(f) && ALNUM.test(p)) return false;
      if (ALNUM.test(l) && ALNUM.test(q) && !(/[a-z]/.test(l) && /^s(?![a-z])/.test(low.slice(b)))) return false;
      if (KATA.test(f) && KATA.test(p)) return false;
      if (KATA.test(l) && KATA.test(q)) return false;
      // 「初雪の夜」を「初｜雪の夜」、「失恋の歌」を「失｜恋の歌」と切らない。見るのは、語の長さではなく、頭の漢字の数
      if (KANJI.test(f) && KANJI.test(p) && /^[一-龠々]+/.exec(w)[0].length <= 2 && !used[a - 1] && !/[超激最大真]/.test(p)) return false;
      if (w.length === 1 && KANJI.test(w) && KANJI.test(q)) return false;
      return true;
    };
    OTHERS.forEach(o => { for (let a = low.indexOf(o.w); a >= 0; a = low.indexOf(o.w, a + 1)) { const b = a + o.w.length; if (free(a, b) && okEdge(o.w, a, b)) { if (o.other) strange(a, b); else if (o.blank) { take(a, b); filler.fill(true, a, b); } else push(a, b, o.eff, { loc: o.loc }); } } });
    // カタカナは、並びの全部が知っている語に分けられるときだけ読む
    each(/[ァ-ヶー]{2,}/g, (m, a, b) => {
      let i = a; while (i < b) { if (used[i]) { i++; continue; } let j = i; while (j < b && !used[j]) j++; if (j - i >= 2) readKata(i, j); else if (j - i) take(i, j); i = j; }
    });
    function readKata(a, b) {
      const s = low.slice(a, b), cut = cutKata(s);
      if (!cut) return strange(a, b);
      cut.forEach(([j, i]) => { const o = KATA_MAP.get(s.slice(j, i)); if (o.other) strange(a + j, a + i); else if (o.blank) take(a + j, a + i); else push(a + j, a + i, o.eff, { loc: o.loc }); });
    }

    /* 7. 打ち消し・「だけ」・声の話かどうか・曲のどこの話か */
    hits.sort((x, y) => x.start - y.start);
    /* 「ピアノ以外の楽器はいらない」は、ピアノだけがほしい話。「ピアノ以外の曲」は、どうしたいのか決めきれないので、入れずに知らせる */
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i], m = /^(?:の(?:音色?|声))?以外(?:の(?:楽器|音色?|もの|物|やつ|パート|サウンド|曲|ジャンル))?/.exec(low.slice(h.end)); if (!m || h.neg || h.voice) continue;
      const e = h.end + m[0].length, no = S.negation(low, h.start, e), list = [h];
      for (let j = i - 1; j >= 0 && /^(?:の音)?(?:と|や|、|・|,)\s*$/.test(low.slice(hits[j].end, list[0].start)); j--) list.unshift(hits[j]);
      const word = src.slice(list[0].start, e);
      if (no.kind) { take(h.end, e + no.len); list.forEach(x => { x.keep = true; x.word2 = `${x.word}以外${src.slice(e, e + no.len)}`; }); }
      else if (/^(?:は|を)?(?:なら|だったら|であれば)/.test(low.slice(e))) { take(h.end, e); list.forEach(x => { x.neg = "no"; x.negSure = true; x.negWord = word; }); }
      else { take(h.end, e); hits.splice(i - list.length + 1, list.length); i -= list.length - 1; unread.push({ start: list[0].start, end: e, word, why: `「以外」をどうしたいのか、読み取れませんでした。「${h.word}だけ」か「${h.word}なし」と書くと伝わります` }); }
    }
    each(/(?:ほか|他|その他|それ以外)(?:の(?:楽器|音|もの|パート))?/g, (m, a, b) => { const no = S.negation(low, a, b); if (no.kind && free(a, b) && (hits.some(h => h.keep) || /(?:だけ|のみ)/.test(low.slice(0, a)))) take(a, b + no.len); }); // 「ピアノだけで、ほかの楽器はいらない」
    hits.forEach(h => {
      const tail = low.slice(h.end, h.end + 18);
      if (h.keep) h.negSure = true;
      const pile = !h.neg && h.loc === "stacked harmonies" && /^(?:が|は|を)?重[ねな](?:っ|ら)?(?=[てなずま])/.exec(tail), nope = pile && S.negation(low, h.start, h.end + pile[0].length); // 「コーラスが重なっていない」
      if (nope && nope.kind) { h.neg = "no"; h.negSure = true; h.negWord = src.slice(h.start, h.end + pile[0].length + nope.len); take(h.end, h.end + pile[0].length + nope.len); }
      if (!h.neg && !h.negSure && !h.eff.some(e => e.k === "info")) {
        const no = S.negation(low, h.start, h.end);
        if (no.kind) { h.neg = no.kind; h.want = no.want; h.may = no.may; const mild = S.MILD.exec(low.slice(Math.max(0, h.start - 8), h.start)), from = mild ? h.start - mild[0].length : h.start; h.negWord = src.slice(from, h.end + no.len).replace(/[、\s]+$/, ""); take(from, h.start); take(h.end, h.end + no.len); }
        else if (NEG_EN.test(low.slice(0, h.start))) h.neg = "no";
      }
      // 「ギターだけ歪ませて」は、ギター1本の曲の話ではない
      h.only = !!h.keep || (!h.sound && /^(?:と(?:声|歌|ボーカル))?(?:だけ|のみ|一本|1本)(?=$|[、。\s\nでのにがをはとだ])/.test(tail));
      h.isVoice = spans.some(([a, b]) => h.start >= a && h.end <= b) && !/[、。\n]/.test(low.slice(h.end, (spans.find(([a, b]) => h.start >= a && h.end <= b) || [0, h.end])[1]));
      const p = placeAt(h.start) || (h.eff.some(e => e.k === "inst" || e.k === "gen") ? placeAfter(h.end) : null);
      if (p && p.start >= h.end && /^(?:だけ|のみ|から)/.test(low.slice(p.end)) && p.secs[0] !== "intro") h.late = true; // 「ドラムは後半だけ」
      if (h.eff.some(e => e.k === "info")) { h.at = p; return; }
      // 「サビで爆発するロック」のロックは曲全体の話。「サビはロックに」だけを一部の話とみなす
      // 「サビでオーケストラが入る」「後半からバンドが入る」は、その場所の楽器の話（英語は loc に置いてある）
      const world = h.eff.some(e => ["genre", "western", "bpm", "era", "info"].includes(e.k));
      if (p && !(world && !/^(?:に|で|っぽ|風|調)/.test(tail) && !(h.loc && !h.voice && /^(?:が|を|も|と|の音|、|。|$|から)/.test(tail)))) h.place = p;
    });

    // 「明るくも暗くもない」は、両方の打ち消し
    for (let i = hits.length - 2; i >= 0; i--) { const a = hits[i], b = hits[i + 1]; if (b.neg && !a.neg && !a.eff.some(e => e.k === "info") && /^(?:しく|るく|く|に|で)?も$/.test(low.slice(a.end, b.start)) && /^(?:しく|るく|く|に|で)?も/.test(low.slice(b.end))) { a.neg = b.neg; a.place = b.place; a.negWord = src.slice(a.start, b.start) + "ない"; } }

    // 「ギターとドラムはいらない」。並べて断られたものは、全部断られている
    for (let i = hits.length - 2; i >= 0; i--) { const a = hits[i], b = hits[i + 1]; if (b.neg === "no" && !a.neg && !a.sound && a.eff.some(e => ["inst", "gen", "genre"].includes(e.k) && !e.weak) && b.eff.some(e => ["inst", "gen", "genre", "free", "quality"].includes(e.k)) && /^(?:の音)?(?:と|や|とか|も|・|&|または|か)$/.test(low.slice(a.end, b.start))) { a.neg = "no"; a.want = b.want; a.negWord = src.slice(a.start, a.end) + "も" + src.slice(b.end, b.start + (b.negWord || "").length).replace(/^[はがも]/, ""); } }

    // 「うるさいロックは苦手」。断られた言葉にすぐ付いている「うるさい」も、ほしい音ではない
    for (let i = hits.length - 2; i >= 0; i--) { const a = hits[i], b = hits[i + 1]; if (b.neg === "no" && !b.sound && !b.solo && !a.neg && !a.voice && !a.sound && a.eff.some(e => ["mood", "tempo", "free", "quality", "tone", "prod", "era"].includes(e.k)) && b.eff.some(e => ["genre", "inst", "gen"].includes(e.k)) && /^(?:しい|い|な|的な|っぽい|ている|てる|した|の)?$/.test(low.slice(a.end, b.start))) { a.neg = "no"; a.negSure = true; a.want = b.want; a.negWord = src.slice(a.start, b.start) + (b.negWord || b.word); } }

    // 「花火大会」「夏期講習」の「大会」は、読めた言葉の続きとして見せる（途中で切れた言葉を、画面に出さない）
    hits.forEach(h => { const m = !h.voice && !h.neg && KANJI.test(low[h.end - 1]) && /^[一-龠々]{1,3}/.exec(low.slice(h.end)); if (m && free(h.end, h.end + m[0].length)) { h.word += src.slice(h.end, h.end + m[0].length); take(h.end, h.end + m[0].length); h.end += m[0].length; } });

    // 画面に出すときに「切な」「激し」で切れないよう、送りがなを足した形も持つ
    hits.forEach(h => { const m = /[一-龠々ぁ-ん]$/.test(h.word) && (!/[いくさるすて]$/.test(h.word) || (/い$/.test(h.word) && low[h.end] === "い")) && /^(?:いた|いて|がる|がり|げる|めない|める|れる|ない|い|く|さ(?!れ)|す(?![るぎ])|る|む|れ(?=ば))/.exec(low.slice(h.end, h.end + 4)); if (m && !h.voice && free(h.end, h.end + 1) && !(m[0] === "ない" && h.neg)) h.word += src.slice(h.end, h.end + m[0].length); });

    /* 8. 「○○みたいな」の ○○ が読めていなければ、名前かもしれない */
    each(/([一-龠々ァ-ヶーa-z0-9&'.\-]{2,24}|[一-龠々ァ-ヶー]{1,12}[ぁ-ん]{0,2}の[一-龠々])(?:さん|先生|様)?(?:の(?:曲|歌|世界観|雰囲気))?(?:みたい[なに]?|風(?![鈴景味船が])|っぽ[いく]|のような|に似た|のカバー|を参考)/g, (m, a, b) => {
      const e = a + m[1].length; if (hits.some(h => h.start < e && h.end > a)) return;
      // 「Mrs. GREEN APPLE」のように英語の語が続く名前は、まとめて1つの名前にする
      if (/^[a-z0-9]/.test(low[a])) for (let i = a; ;) {
        const w = /([a-z0-9&'.\-]+)\s+$/.exec(low.slice(0, i)); if (!w) break;
        i = w.index; const end = i + w[1].length;
        if (hits.some(h => h.start < end && h.end > i)) break;
        if (!filler[i]) a = i;
      }
      // 「となりのトトロ」「鬼滅の刃」。「の」の前も、知らない言葉なら名前の続き
      const w2 = /(^|[、。\s])([ぁ-ん]{2,8})の$/.exec(low.slice(0, a)) || /()([一-龠々ァ-ヶー]{1,12}[ぁ-ん]{0,2})の$/.exec(low.slice(0, a)), a2 = w2 ? w2.index + w2[1].length : a;
      if (w2 && !hits.some(h => h.start < a && h.end > a2) && !filler.slice(a2, a).some(Boolean) && !places.some(p => p.start < a && p.end > a2)) a = a2;
      if (free(a, e) || unread.some(u => u.start >= a && u.start < e)) { for (let i = unread.length - 1; i >= 0; i--) if (unread[i].start >= a && unread[i].start < b) unread.splice(i, 1); names.push(src.slice(a, e)); take(a, b); }
    });

    // 「ファイナルファンタジーのラスボスみたいな」。知らない長いカタカナ語に「〜みたいな」が続けば、作品の名前とみなす
    each(/([ァ-ヶー]{4,}[0-9]*)の[^、。\n]{1,10}?(?:みたい[なに]|っぽ[いく]|のような)/g, (m, a) => { const i = unread.findIndex(u => u.start === a && !u.why); if (i >= 0) { names.push(src.slice(a, a + m[1].length)); unread.splice(i, 1); take(a, a + m[1].length); } });

    // 「中島みゆきのような」「あいみょんみたいな」のように、ひらがなが入る名前
    each(/([一-龠々]{2,4}[ぁ-ん]{1,5}|[ぁ-ん]{4,8})(?:さん)?(?:みたいな|みたいに|のような|風の|っぽい)/g, (m, a, b) => { const e = a + m[1].length; if (free(a, e) && !/[一-龠々ぁ-ん]/.test(low[a - 1] || "")) { names.push(src.slice(a, e)); take(a, b); } });

    /* 9. 残った言葉 */
    const STOP = /^(?:お?願|曲|歌|音楽|音|楽曲|作品|感じ|感|系|風|調|的|雰囲気|気分|気持|聴|聞|流|作|書|欲|入|使|主体|主役|主|中心|全体|全部|少|多|強|弱|高|低|大き|小さ|良|好|思|出|合|似|参考|お願|用|私|僕|俺|自分|人|方|時|日|中|前|後|上|下|今|何|時間|一番|一曲|仕上|印象|世界観|響|鳴|効|混|言葉|声|歌声|年代|生|最初|最後|途中|番|一緒|目指|意識|展開|構成|的な|程度|可能|必要|以上|以下|ような|様|待|贈|捧|届|叩|食べ|飲|照ら|会|始ま|終わ|歌わ|踊|包|溢|込|持|見|知|行|来|帰|歩|走|乗|話|語|伝|寄|添|似合|過|頃|事|物|誰|何度|君|昼|僕ら|私達|締|変|進|飛|超|抱|触|続|選|決|直|付|着|取|増|減|弾|吹|打|鳴ら|奏|目立|使っ|混ぜ|走|掛|届|届け|回|本|的|風|気|別|他|色|形|具合|場合|場面|部分|名前|冒頭|主人公|雰|囲|加|消|置|広|閉|開|始|含|取り入|受|感じられ|感じさせ|向|用|刻|叩|好)[ぁ-ん]{0,8}$|^(?:in|of|to|a|an|is|it|on|at|i|my|me|be|or|as|so|no)$/;
    const NOPE = /^(?:苦手|嫌|避け|勘弁|控)/;
    const rest = low.split("").map((c, i) => (used[i] ? "\u0000" : c)).join("");
    leftovers(rest, (a, b) => { const w = src.slice(a, b); if (!STOP.test(lower(w)) && !/^(?:[っゃゅょぁぃぅぇぉん][ぁ-ん]*|[ぁ-ん]{1,2}よう)$/.test(w) && !(NOPE.test(w) && unread.some(u => u.why && u.end <= a && a - u.end < 8))) { const no = S.negation(low, a, b); unread.push({ start: a, end: b, word: w, why: no.kind === "no" ? "「入れたくない」と読みましたが、知らない言葉なので、除外には入れていません" : "" }); } }, w => STOP.test(w));
    // もう読めた言葉の一部は出さない（「男女の掛け合い」を読めているのに「男女」を出す、など）
    for (let i = unread.length - 1; i >= 0; i--) if (!unread[i].why && hits.some(h => !h.neg && h.word !== unread[i].word && h.word.includes(unread[i].word))) unread.splice(i, 1);
    unread.sort((x, y) => x.start - y.start);
    return { src, low, hits, locals, places, names: uniq(names), unread, denied };
  }

  /* ============================================================
     読んだものを、選択の下書きにする
     ============================================================ */
  const KIND = { genre: "ジャンル", mood: "ムード", singer: "声", tone: "声の高さ・太さ", quality: "声の感じ", tempo: "速さ", inst: "楽器", prod: "音の仕上がり", era: "年代感", dyn: "曲の展開", meter: "拍子", groove: "ノリ", free: "足した言葉", extra: "足した言葉" };
  const INST_GENRE = { shamisen: "wafu", koto: "wafu", shakuhachi: "wafu", taiko: "wafu", distg: "jrock", piano: "ballad", strings: "ballad", sax: "jazz", upright: "jazz", trumpet: "jazz", b808: "trap", aguitar: "acoustic", synthpad: "synthwave", synthlead: "edm", fourfloor: "house", slapb: "funk", funkg: "funk", vinyl: "lofi", musicbox: "lullaby", steel: "reggae", harmonica: "blues", accordion: "celtic", brass: "funk", epiano: "citypop", chipwave: "chiptune", ukulele: "acoustic" };
  /* 「暗くしたくない」のように、はっきり断られたムードのうち、除外欄に書いて意味が通るもの */
  const NO_MOOD = { dark: "dark", melancholic: "melancholic", haunting: "haunting", aggressive: "aggressive" };
  const BY_SOUND = { guitar: "jrock", synth: "synthwave", keys: "ballad", strings: "ballad", brass: "funk", bass: "funk", drums: "jrock" };
  const HALF = ["trap", "drumnbass", "dubstep"], DANCE = ["edm", "house", "techno", "disco"];
  const QUIET = ["ballad", "lofi", "ambient", "lullaby", "acoustic", "bossa", "classical"], LOUD = ["edm", "metal", "jrock", "rock", "punk", "anison", "dubstep", "drumnbass", "house", "disco"];

  function planWish(DB, text, opts) {
    const r = readWish(text), byId = (l, id) => l.find(x => x.id === id), I = CORE.allInst(DB);
    const sel = { genres: [], moods: [], singer: null, tones: [], quality: null, bpm: null, tempoWord: null, inst: [], prod: "none", era: "none", dyn: "none", meter: "44", groove: "none", extras: [], free: [], excludeExtra: [], sectionFX: {}, sectionNotes: {} };
    const rows = [], out = [], flow = [], unused = [], info = [];
    const short = CORE.shortLabel, mark = h => { h.used = true; };
    const LABEL = {
      genre: v => byId(DB.genres, v).label, mood: v => short(byId(DB.moods, v).label), singer: v => short(byId(DB.singers, v).label), tone: v => W.TONES.find(t => t.id === v).label, quality: v => byId(DB.voiceQualities, v).label, inst: v => short(byId(I, v).label),
      prod: v => byId(DB.productions, v).label, era: v => byId(DB.eras, v).label, dyn: v => byId(DB.dynamicsOpts, v).label, meter: v => byId(DB.meters, v).label, groove: v => byId(DB.grooves, v).label, free: (v, w) => w[0], extra: (v, w) => w[0]
    };
    const row = (kind, value, words, o) => {
      const old = rows.find(x => x.kind === kind && x.value === value);
      if (old) { words.forEach(w => { if (!old.words.includes(w)) old.words.push(w); }); return old; }
      const x = Object.assign({ kind, kindLabel: KIND[kind], value, label: LABEL[kind] ? LABEL[kind](value, words) : String(value), words: uniq(words), weak: false }, o);
      rows.push(x); return x;
    };
    const drop = (h, why) => { if (!h.used) { h.used = true; unused.push({ word: h.word, why }); } };

    const whole = r.hits.filter(h => !h.place && !h.neg), strong = (h, k) => h.eff.filter(e => e.k === k && !e.weak).map(e => e.v), soft = (h, k) => h.eff.filter(e => e.k === k && e.weak).map(e => e.v);
    whole.forEach(h => strong(h, "info").forEach(v => { mark(h); info.push({ word: h.word, why: V.INFO[v] }); }));

    /* 入れたくないもの。質感は、除外欄には「heavy drums」のように短く書く（refuse は readWish が付ける） */
    r.hits.filter(h => h.neg && !h.place).forEach(h => {
      mark(h);
      if (h.neg === "no") h.eff.filter(e => !e.weak).forEach(e => {
        const en = e.k === "inst" ? V.PLAIN[e.v] || byId(I, e.v).tag : e.k === "gen" ? V.PLAIN_GEN[e.v] : e.k === "genre" ? byId(DB.genres, e.v).tag : e.k === "quality" && e.v === "rap" ? "rap" : e.k === "tone" ? (h.want ? S.TONE_FREE[e.v] : "") : e.k === "mood" ? (h.want && NO_MOOD[e.v]) || "" : e.k === "free" ? (h.sound ? "" : e.v) : "";
        if (en && !h.sound && !sel.excludeExtra.includes(en)) { sel.excludeExtra.push(en); out.push({ word: h.word, en }); }
      });
      if (h.neg === "no" && h.refuse) { if (!sel.excludeExtra.includes(h.refuse)) sel.excludeExtra.push(h.refuse); out.push({ word: h.negWord, en: h.refuse }); return; }
      const names = h.eff.filter(e => ["mood", "singer", "tone", "tempo", "prod", "era", "quality", "dyn"].includes(e.k) && !e.weak);
      if (!out.some(o => o.word === h.word)) unused.push({ word: h.negWord || h.word, why: h.may ? "「なくてもよい」と読んだので、選んでいません。除外にも入れていません" : h.neg === "soft" ? "ほどほどに、という意味に読んだので、選んでいません" : h.want ? "「〜したくない」と読んだので、選んでいません" : names.length ? "「ではない」と読んだので、選んでいません" : "「なし」と読んだので、入れていません" });
    });

    /* 「きれいじゃないギター」。おまかせで選ぶ楽器が、断られた質感に戻らないようにする */
    const refusedInst = r.hits.filter(h => h.neg && !h.place && h.sound).flatMap(h => strong(h, "inst"));

    /* ジャンル。「ジャズっぽいヒップホップ」は、後ろが主役 */
    let gs = [];
    whole.forEach(h => strong(h, "genre").forEach(v => { if (!gs.some(g => g.v === v)) gs.push({ v, h }); else { mark(h); gs.find(g => g.v === v).also = (gs.find(g => g.v === v).also || []).concat(h.word); } }));
    const west = whole.find(h => strong(h, "western").length);
    if (west) {
      const g = gs.find(x => V.WEST[x.v]);
      if (g) { g.v = V.WEST[g.v]; g.also = [west.word]; mark(west); }
      else if (!gs.length) gs.push({ v: "pop", h: west });
      else { mark(west); info.push({ word: west.word, why: `${byId(DB.genres, gs[0].v).label}の英語には「日本の」という言葉が入らないので、そのまま使えます` }); }
      gs = gs.filter((x, i) => gs.findIndex(y => y.v === x.v) === i);
    }
    if (gs.length > 1 && gs[0].h !== gs[1].h) { const gap = r.low.slice(gs[0].h.end, gs[1].h.start); if (gap === "" || (V.MODIFIER.test(gap) && gap.length <= 6) || /っぽ[いく]?$|の$|風$|な$/.test(gs[0].h.word) || gs[0].h.end === gs[1].h.start) gs = [gs[1], gs[0], ...gs.slice(2)]; }
    gs.slice(2).forEach(g => drop(g.h, "ジャンルは2つまでなので、入れていません"));
    gs.slice(0, 2).forEach(g => { mark(g.h); sel.genres.push(g.v); row("genre", g.v, [g.h.word].concat(g.also || [])); });

    /* ムード。声の話（「優しい声」）は、声質として読む */
    whole.forEach(h => { const q = strong(h, "q")[0]; if (q && h.isVoice) { h.asVoice = true; h.eff = h.eff.filter(e => e.k !== "mood" && e.k !== "q").concat({ k: "quality", v: q }); } });
    // 「悲しくない別れの歌」の「別れ」のような場面の言葉から、断ったムードを選び直さない（「切ない」のように、はっきり書いてあれば選ぶ）
    const noMood = {}; r.hits.filter(h => h.neg && !h.place).forEach(h => h.eff.forEach(e => { if (e.k === "mood" && !e.weak) noMood[e.v] = h.word; }));
    const refused = (h, v) => !!noMood[v] && soft(h, "genre").length > 0;
    whole.forEach(h => strong(h, "mood").forEach(v => {
      if (refused(h, v)) { h.why = `「${noMood[v]}」を断る言葉があるので、合うムードは選んでいません`; return; }
      if (sel.moods.includes(v)) { mark(h); row("mood", v, [h.word]); }
      else if (sel.moods.length < 3) { mark(h); sel.moods.push(v); row("mood", v, [h.word]); }
      else drop(h, "ムードは3つまでなので、入れていません");
    }));
    const moodSure = sel.moods.length > 0;
    if (!moodSure) for (const h of whole) for (const v of soft(h, "mood")) {
      if (noMood[v]) continue;
      if (sel.moods.includes(v)) { mark(h); row("mood", v, [h.word]); continue; }
      if (sel.moods.length >= 2 || (r.locals.some(l => l.boom) && V.ENERGY[v] < -.8) || DB.moodConflicts.some(c => c.includes(v) && sel.moods.some(m => c.includes(m)))) continue;
      mark(h); sel.moods.push(v); row("mood", v, [h.word], { weak: true });
    }

    /* 勢い */
    const scene = clamp(whole.reduce((s, h) => s + h.eff.filter(e => e.k === "e").reduce((a, e) => a + e.v, 0), 0), -2, 2);
    const tilt = whole.some(h => soft(h, "tempo").includes("fast")) ? .3 : whole.some(h => soft(h, "tempo").includes("slow")) ? -.6 : 0;
    const mAvg = sel.moods.length ? sel.moods.reduce((s, m) => s + (V.ENERGY[m] || 0), 0) / sel.moods.length : 0;
    // 「激しくない」は、反対がわへ少しだけ寄せる
    const push2 = e => e.weak ? 0 : e.k === "mood" ? (V.ENERGY[e.v] || 0) * .5 : e.k === "tempo" ? (["upbeat", "fast", "veryfast"].includes(e.v) ? .6 : e.v === "mid" ? 0 : -.6) : 0;
    const refusedHits = r.hits.filter(h => h.neg && !h.place && h.eff.some(e => push2(e))), away = clamp(refusedHits.reduce((s, h) => s - h.eff.reduce((a, e) => a + push2(e), 0), 0), -.9, .9);
    const E = clamp(mAvg * (moodSure ? .85 : .5) + scene * .6 + tilt + away, -2, 2);
    const eWords = uniq(whole.filter(h => h.eff.some(e => e.k === "e" || e.k === "mood" || (e.k === "tempo" && e.weak))).map(h => h.word).concat(away ? refusedHits.map(h => h.negWord || h.word + "ではない") : []));

    /* 声 */
    const one = (k, apply) => {
      const s = whole.filter(h => strong(h, k).length);
      s.forEach(h => strong(h, k).forEach(v => apply(v, h)));
      return s.length;
    };
    const says = whole.filter(h => strong(h, "singer").length), kinds = uniq(says.flatMap(h => strong(h, "singer")));
    let singer = kinds[0] || null;
    if (kinds.includes("duet") || (kinds.some(k => k === "female" || k === "girl") && kinds.some(k => k === "male" || k === "boy"))) singer = "duet";
    else if (kinds.includes("inst") && kinds.length > 1) singer = kinds.find(k => k !== "inst");
    says.forEach(h => { if (singer === "duet" || strong(h, "singer").includes(singer)) { mark(h); row("singer", singer, [h.word]); } else drop(h, "声は1つだけ選べるので、入れていません"); });
    if (!singer) { const h = whole.find(x => soft(x, "singer").length); if (h) { singer = soft(h, "singer")[0]; mark(h); row("singer", singer, [h.word], { weak: true }); } }
    sel.singer = singer;
    whole.forEach(h => { if (!h.used && singer && soft(h, "singer").includes(singer)) { mark(h); row("singer", singer, [h.word]); } });
    /* 声の高さと太さ。声が決まっていれば声の言葉に付け（deep male vocals）、決まっていなければ「低い声」だけを足す */
    const tones = whole.filter(h => strong(h, "tone").length), PITCH = ["low", "high"], groups = uniq(tones.map(h => h.g).filter(Boolean));
    if (singer === "duet" && groups.length) groups.forEach(g => { // 「低い男性と高い女性」は、だれの声が低いのかも書く
      const mine = tones.filter(h => h.g === g), kindOf = h => PITCH.includes(strong(h, "tone")[0]), l = mine.filter((h, i) => { const first = mine.find(x => kindOf(x) === kindOf(h)); if (strong(first, "tone")[0] === strong(h, "tone")[0]) return true; drop(h, `「${first.word}」と逆なので、入れていません`); return false; }), en = `${W.TONES.filter(t => l.some(h => strong(h, "tone").includes(t.id))).map(t => t.tag).join(" ")} ${/^(?:female|girl)$/.test(g) ? "female" : "male"} voice`;
      l.forEach(mark); sel.free.push(en); row("free", en, l.map(h => h.word), { free: true });
    });
    if (singer === "duet" && groups.length) tones.filter(h => !h.used).forEach(h => drop(h, "どちらの声のことか、読み取れなかったので、入れていません"));
    tones.filter(h => !h.used).forEach(h => {
      const v = strong(h, "tone")[0], same = x => PITCH.includes(x) === PITCH.includes(v);
      if (singer === "inst") return drop(h, "歌なしの曲にしたので、入れていません");
      if (sel.tones.includes(v)) { mark(h); row("tone", v, [h.word]); return; }
      if (sel.tones.some(same)) return drop(h, `「${W.TONES.find(t => t.id === sel.tones.find(same)).label}」と逆なので、入れていません`);
      mark(h); sel.tones.push(v); if (singer) row("tone", v, [h.word]);
    });
    if (sel.tones.length && singer === "girl" && sel.tones.includes("low")) { sel.singer = singer = "female"; const r1 = rows.find(x => x.kind === "singer"); r1.value = "female"; r1.label = LABEL.singer("female"); } // 「少女」の英語には high-pitched が入っている
    if (sel.tones.length && !singer) { const en = sel.tones.length === 1 ? S.TONE_FREE[sel.tones[0]] : `${W.TONES.filter(t => sel.tones.includes(t.id)).map(t => t.tag).join(" ")} vocals`; sel.free.push(en); row("free", en, tones.filter(h => h.used).map(h => h.word), { free: true }); sel.tones = []; }
    let qHit = null;
    one("quality", (v, h) => {
      if (singer === "inst") return drop(h, "歌なしの曲にしたので、入れていません");
      if (sel.quality === v) { mark(h); row("quality", v, [h.word]); return; }
      if (qHit) return drop(h, "声の感じは1つだけ選べるので、入れていません");
      mark(h); qHit = h;
      if (singer) { sel.quality = v; row("quality", v, [h.word]); return; }
      // 男女が分からないと声質だけでは選べないので、英語の言葉で足す
      const en = v === "rap" ? "rhythmic rap vocals" : v === "vibrato" ? "deep kobushi vibrato vocals" : `${byId(DB.voiceQualities, v).tag} vocals`;
      sel.free.push(en); row("free", en, [h.word], { label: `${byId(DB.voiceQualities, v).label}の声`, free: true });
    });

    /* ジャンルが無いときは、場面・ムード・楽器から仮に決めて、ほかの案も出す */
    let alts = [];
    if (!sel.genres.length) {
      const score = {}, why = {}, add = (g, p, w) => { score[g] = (score[g] || 0) + p; if (w) (why[g] = why[g] || []).push(w); };
      whole.forEach(h => soft(h, "genre").forEach((g, i) => add(g, 3 - i * .9, h.word)));
      whole.forEach(h => strong(h, "inst").forEach(v => INST_GENRE[v] && add(INST_GENRE[v], 2, h.word)));
      // 「静かなピアノから始まって、サビでオーケストラ」のように、曲の途中の話しか書かれていないとき
      if (!Object.keys(score).length && !moodSure) r.hits.filter(h => h.place && !h.neg).forEach(h => {
        h.eff.filter(e => e.k === "genre").forEach(e => add(e.v, e.weak ? 1.6 : 1.8, h.word)); h.eff.filter(e => e.k === "inst" && INST_GENRE[e.v]).forEach(e => add(INST_GENRE[e.v], 2, h.word)); h.eff.filter(e => e.k === "gen" && e.v === "guitar").forEach(() => add("jrock", 1.6, h.word)); h.eff.filter(e => e.k === "gen" && e.v === "synth").forEach(() => add("edm", 1.6, h.word)); h.eff.filter(e => e.k === "free" && BY_SOUND[CORE.family(e.v)]).forEach(e => add(BY_SOUND[CORE.family(e.v)], 1.6, h.word));
      });
      if (!Object.keys(score).length && !moodSure) whole.filter(h => h.sound).forEach(h => strong(h, "free").forEach(v => { const g = BY_SOUND[CORE.family(v)]; if (g) add(g, 1.2, h.word); })); // 「シンセをキラキラさせて」だけのとき
      if (sel.quality === "rap" || (qHit && strong(qHit, "quality")[0] === "rap")) { add("hiphop", 4, qHit.word); add("trap", 3.5, qHit.word); }
      // 場面から見当がついていれば、ムードは控えめに見る。演歌や和風などは、書いていないのに急に出てくると驚くので、ムードだけからは選ばない
      const rare = ["idol", "enka", "kayoukyoku", "reggae", "wafu", "gospel", "techno", "drumnbass", "hiphop", "trap"], some = Object.keys(score).length ? .5 : 1;
      if (moodSure) DB.genres.slice(0, 30).forEach(g => { const n = rare.includes(g.id) || (["metal", "punk"].includes(g.id) && E < .6) ? 0 : some * g.moods.filter(m => sel.moods.includes(m)).length; if (n) add(g.id, n * .8 + (g.moods[0] === sel.moods[0] ? .5 : 0) + (["jpop", "ballad", "jrock"].includes(g.id) ? .6 * some : 0) + (g.id === "rnb" && singer && singer !== "inst" ? .6 : 0)); });
      const want = whole.filter(h => strong(h, "tempo").length || strong(h, "bpm").length)[0];
      if (want) { const num = strong(want, "bpm")[0], [lo, hi] = num ? [num, num] : byId(DB.tempoPresets, strong(want, "tempo")[0]).range.split("〜").map(Number); Object.keys(score).forEach(g => { const b = byId(DB.genres, g).bpm; score[g] += Math.max(lo, b[0]) <= Math.min(hi, b[1]) ? .5 : -2; }); }
      Object.keys(score).forEach(g => { if (E > .6 && QUIET.includes(g)) score[g] -= 2; if (E < -.5 && LOUD.includes(g)) score[g] -= 2; if (singer && singer !== "inst" && ["ambient", "lofi"].includes(g)) score[g] -= 1; });
      r.hits.filter(h => h.neg && !h.place).forEach(h => h.eff.forEach(e => { if (e.k === "genre" && !e.weak) delete score[e.v]; })); // 「三味線は入れるけど、和風にしすぎないで」から、和風を見当で選ばない
      const order = Object.keys(score).filter(g => score[g] > 0).sort((a, b) => score[b] - score[a]);
      if (order.length) {
        const g = order[0]; sel.genres = [g]; alts = order.slice(1, 4).filter(x => score[x] >= score[g] * .35);
        const words = uniq((why[g] || []).concat(why[g] ? [] : rows.filter(x => x.kind === "mood").flatMap(x => x.words)));
        whole.forEach(h => { if ((why[g] || []).includes(h.word)) mark(h); });
        row("genre", g, words, { weak: true });
      }
    }
    // 仮のジャンルや、ほかの案から選び直したとき。速さと楽器も、そのジャンルに合わせて決め直す
    const forced = opts && opts.genre && byId(DB.genres, opts.genre) && !gs.length ? opts.genre : null;
    if (forced) {
      const weak = rows.findIndex(x => x.kind === "genre"); if (weak >= 0) { alts = [rows[weak].value].concat(alts).filter(x => x !== forced); rows.splice(weak, 1); }
      sel.genres = [forced]; row("genre", forced, []);
    }
    if (!sel.genres.length && (rows.length || r.places.length)) alts = ["jpop", "jrock", "ballad", "edm"];
    const G0 = byId(DB.genres, sel.genres[0]);

    /* 速さ */
    const wordFor = v => { const t = DB.tempoPresets.filter(x => { const [a, b] = x.range.split("〜").map(Number); return v >= a && v <= b; }).pop(); return t ? t.id : null; };
    const setBpm = v => { sel.bpm = v; sel.tempoWord = wordFor(v); };
    const tempoRow = (words, weak) => row("tempo", sel.bpm, words, { label: `${sel.bpm} BPM${sel.tempoWord ? `（${byId(DB.tempoPresets, sel.tempoWord).label}）` : ""}`, weak });
    const num = whole.find(h => strong(h, "bpm").length), said = whole.filter(h => strong(h, "tempo").length);
    const own = whole.flatMap(h => strong(h, "free").map(v => [v, h])).find(x => W.OWN_TEMPO[x[0]]);
    if (num) { mark(num); setBpm(strong(num, "bpm")[0]); tempoRow([num.word], false); said.forEach(h => drop(h, "速さは数字のほうを使いました")); }
    else if (said.length) {
      const t = byId(DB.tempoPresets, strong(said[0], "tempo")[0]), [lo, hi] = t.range.split("〜").map(Number); let v = t.bpm;
      // ジャンルの定番の速さと重なる所があれば、そこへ寄せる
      if (G0) { const a = Math.max(lo, G0.bpm[0]), b = Math.min(hi, G0.bpm[1]); if (a <= b) v = clamp(v, a, b); }
      mark(said[0]); sel.bpm = v; sel.tempoWord = t.id; tempoRow([said[0].word], false);
      said.slice(1).forEach(h => (strong(h, "tempo")[0] === t.id ? (mark(h), tempoRow([h.word])) : drop(h, "速さは1つだけ選べるので、入れていません")));
    } else if (own) {
      setBpm(W.OWN_TEMPO[own[0]]); sel.tempoWord = null; tempoRow([own[1].word], true);
    } else if (G0 && Math.abs(E) >= .3) {
      const [lo, hi, best] = G0.bpm, k = clamp(E / 1.6, -1, 1);
      // 速いジャンルで静かな曲を頼まれたときは、定番の下限より遅くする。踊る曲は少しだけ、ドラムンベースなどは半分の数え方で
      const calm = E < -.45 || sel.moods.some(m => ["peaceful", "chill", "cozy"].includes(m));
      const low = !calm ? lo : HALF.includes(G0.id) ? best / 2 : DANCE.includes(G0.id) ? lo * .9 : Math.min(lo, 92);
      let v = best + k * .75 * (k > 0 ? hi - best : best - low); // いちばん端までは寄せない
      if (calm) v = HALF.includes(G0.id) ? low : DANCE.includes(G0.id) ? Math.min(v, lo) : Math.min(v, clamp(lo * .9, 96, 118), best);
      sel.bpm = Math.round(v / 2) * 2;
      // 「遅い」「速い」という言葉は、本人が速さを頼んだときだけ。見当で付けると「静かなロック」に「速い」と書いてしまう
      const t = byId(DB.tempoPresets, wordFor(sel.bpm)), asked = d => whole.some(h => soft(h, "tempo").includes(d)), slow = t && ["veryslow", "slow"].includes(t.id);
      sel.tempoWord = t && (slow ? E < 0 : asked("fast") && !calm && ["fast", "veryfast"].includes(t.id)) ? t.id : null;
      tempoRow(eWords, true); whole.forEach(h => { if (h.eff.some(e => e.k === "e" && Math.sign(e.v) === Math.sign(E)) || soft(h, "tempo").length) mark(h); });
    }
    whole.forEach(h => { if (soft(h, "tempo").length && (num || said.length) && !h.used) mark(h); });

    /* 楽器 */
    const lvl = E < -.45 || (singer === "choir" && E < .3) ? 0 : E > .7 ? 2 : 1, fam = id => CORE.family(byId(I, id).tag), asked = uniq(whole.flatMap(h => strong(h, "free")).map(CORE.family).filter(Boolean)), banned = id => refusedInst.includes(id) || (asked.includes(fam(id)) && !whole.some(h => strong(h, "inst").includes(id))) || sel.excludeExtra.some(x => { const t = byId(I, id).tag; return CORE.hasPhrase(t, x) || CORE.family(x) && CORE.family(x) === fam(id) && V.PLAIN_GEN[CORE.family(x)]; });
    const addInst = (v, h, o) => {
      if (sel.inst.includes(v)) { mark(h); row("inst", v, [h.word]); return; }
      if (sel.inst.length >= 5) return drop(h, "楽器は5つまでなので、入れていません");
      mark(h); sel.inst.push(v); row("inst", v, [h.word], o);
    };
    one("inst", (v, h) => addInst(v, h));
    whole.filter(h => strong(h, "gen").length).forEach(h => {
      const k = strong(h, "gen")[0], same = sel.inst.find(id => fam(id) === k);
      if (same) { mark(h); row("inst", same, [h.word]); return; }
      const t = V.GEN[k], by = (G0 && t.by[G0.id]) || t.def, no = v => refusedInst.includes(v) || sel.excludeExtra.some(x => CORE.hasPhrase(byId(I, v).tag, x));
      if (asked.includes(k)) { mark(h); const x = whole.find(y => strong(y, "free").some(v => CORE.family(v) === k)); info.push({ word: h.word, why: `「${x.word}」のほうに、まとめて入れました` }); return; } // 「重たいドラム」と「ドラム」が両方あるとき
      addInst(no(by[lvl]) ? (k === "guitar" && refusedInst.includes("cleang") && !no("eguitar") ? ["eguitar"] : [...by, ...t.def]).find(v => !no(v)) || by[lvl] : by[lvl], h); // 「ギターは歪ませないで」なら、歪んでいないギターにする
    });
    const only = whole.some(h => h.only && (strong(h, "inst").length || strong(h, "gen").length)), names = whole.filter(h => soft(h, "inst").length);
    if (only) { const en = sel.inst.length === 1 ? `solo ${V.PLAIN[sel.inst[0]] || byId(I, sel.inst[0]).tag}` : "stripped-down arrangement"; sel.free.push(en); row("free", en, whole.filter(h => h.only).map(h => h.word2 || `${h.word}だけ`), { label: "ほかの楽器を入れない", free: true }); }
    if (!sel.inst.length && G0) {
      const base = (lvl === 0 ? V.CALM_INST : E >= 1 ? V.HIGH_INST : {})[G0.id] || (names.length && (V.STAPLE[G0.id] || V.BASE[G0.id]));
      if (base) {
        const hint = names.flatMap(h => soft(h, "inst").map(v => ({ v, h }))).filter(x => !banned(x.v))[0], list = uniq((hint ? [hint.v] : []).concat(base)).filter(v => !banned(v) && !(singer === "inst" && v === "choirEl")).slice(0, 3);
        list.forEach(v => { sel.inst.push(v); row("inst", v, hint && hint.v === v ? [hint.h.word] : eWords, { weak: true }); }); if (hint) mark(hint.h);
        whole.forEach(h => { if (h.eff.some(e => e.k === "e")) mark(h); });
      }
    } else if (!sel.inst.length) names.forEach(h => soft(h, "inst").forEach(v => { if (!banned(v) && sel.inst.length < 2) { sel.inst.push(v); mark(h); row("inst", v, [h.word], { weak: true }); } }));
    else if (G0 && !only && sel.inst.every(v => V.TEXTURE.includes(v))) {
      const words = rows.filter(x => x.kind === "genre").flatMap(x => x.words);
      ((lvl === 0 && V.CALM_INST[G0.id]) || V.BASE[G0.id] || V.STAPLE[G0.id] || V.CALM_INST[G0.id] || []).slice(0, 3).forEach(v => { if (!banned(v) && !sel.inst.includes(v) && sel.inst.length < 5) { sel.inst.push(v); row("inst", v, words, { weak: true, staple: true }); } });
    } else if (G0 && !only && sel.inst.length <= 2 && lvl > 0) sel.genres.flatMap(g => V.STAPLE[g] || []).forEach(v => { if (sel.inst.length < 4 && !banned(v) && !sel.inst.some(x => fam(x) && fam(x) === fam(v))) { sel.inst.push(v); row("inst", v, rows.filter(x => x.kind === "genre").flatMap(x => x.words), { weak: true, staple: true }); } });

    /* 仕上がり・年代・展開・拍子・ノリ */
    [["prod", "none"], ["era", "none"], ["dyn", "none"], ["meter", "44"], ["groove", "none"]].forEach(([k, none]) => {
      one(k, (v, h) => { if (sel[k] === none) { mark(h); sel[k] = v; row(k, v, [h.word]); } else if (sel[k] === v) { mark(h); row(k, v, [h.word]); }
        else if (k === "prod") { const en = byId(DB.productions, v).tag; mark(h); if (!sel.free.includes(en)) sel.free.push(en); row("free", en, [h.word], { free: true, label: byId(DB.productions, v).label }); } // 「音数少なめで、リバーブ深め」は、両方の頼みを残す
        else drop(h, `${KIND[k]}は1つだけ選べるので、入れていません`); });
      if (sel[k] === none) { const h = whole.find(x => soft(x, k).length); if (h && !(k === "dyn" && soft(h, k)[0] === "explosive" && E < -.3)) { sel[k] = soft(h, k)[0]; mark(h); row(k, sel[k], [h.word], { weak: true }); } }
    });
    // 「うるさくないEDM」。断った激しさが、おまかせの仕上がり（massive など）で戻ってこないようにする
    if (sel.prod === "none" && away < -.2 && G0 && LOUD.includes(G0.id)) { sel.prod = "minimal"; row("prod", "minimal", eWords, { weak: true }); }
    whole.forEach(h => { strong(h, "free").forEach(v => {
      if (singer === "inst" && /vocal|sing-along|spoken|choir/.test(v)) return drop(h, "歌なしの曲にしたので、入れていません");
      mark(h); if (!sel.free.includes(v)) sel.free.push(v); row("free", v, [h.word], Object.assign({ free: true }, h.label ? { label: h.label } : {}));
    }); strong(h, "extra").forEach(v => {
      if (singer === "inst" && /vocal/.test(v)) return drop(h, "歌なしの曲にしたので、入れていません");
      mark(h); if (!sel.extras.includes(v)) sel.extras.push(v); row("extra", v, [h.word]);
    }); });

    /* 曲の一部の話 */
    const seen = new Map();
    const note = (p, secs, en, fx, label, word) => {
      if (!secs.length) { unused.push({ word: `${p.word}：${word}`, why: p.why || "「2番だけ」のような指定は、歌詞を入れてから、歌詞の区切りで選べます" }); return; }
      secs.forEach(s => {
        if (fx) { const l = sel.sectionFX[s] = sel.sectionFX[s] || []; if (!l.includes(fx) && l.length < 3) l.push(fx); }
        else if (en) { const l = sel.sectionNotes[s] = sel.sectionNotes[s] || []; if (!l.includes(en)) l.push(en); }
      });
      const key = p ? p.label : "g" + secs[0], f = seen.get(key) || { label: p ? p.label : (secs[0] === "outro" ? "アウトロ" : secs[0] === "bridge" ? "間奏" : "最後のサビ"), secs, items: [], weak: !p };
      f.secs = uniq(f.secs.concat(secs)); if (!f.items.some(i => i.label === label)) f.items.push({ word, label, en: en || fx }); if (!seen.has(key)) { seen.set(key, f); flow.push(f); }
    };
    // 「サビでオーケストラがどーん」。楽器が書かれている所では、「バンド全員で」とは書かない
    const orch = p => p && r.hits.some(h => h.place === p && !h.neg && (h.loc === "full orchestra" || h.eff.some(e => e.k === "inst" || e.k === "gen")));
    const boomEn = l => (l.boom && orch(l.place) && /full band|full force/.test(l.en) ? "powerful" : l.en);
    const secsOf = (p, l) => { if (!p) return l.fx === "keyup" ? ["lastchorus"] : l.en === "fade out" ? ["outro"] : l.solo ? ["bridge"] : ["bridge"]; if (p.secs[0] !== "last") return p.secs; return l.boom || l.rise || l.fx === "keyup" || l.solo ? ["lastchorus"] : p.ending || l.en === "fade out" ? ["outro"] : ["lastchorus", "outro"]; };
    r.hits.filter(h => h.place).forEach(h => {
      h.used = true; const p = h.place, secs = secsOf(p, {}), inst = h.eff.find(e => e.k === "inst" || e.k === "gen");
      if (h.neg) {
        if (h.solo) return note(p, secs, `no ${h.solo}`, "", `${h.word}なし`, h.word);
        const plain = inst && (inst.k === "gen" ? V.PLAIN_GEN[inst.v] : V.PLAIN[inst.v] || byId(I, inst.v).tag);
        if (h.neg === "no" && plain) return /drums?$/.test(plain) ? note(p, secs, "", "nodrums", "ドラムなし", h.word) : note(p, secs, `no ${plain}`, "", `${h.word}なし`, h.word);
        unused.push({ word: `${p.word}：${h.negWord || h.word}`, why: h.neg === "soft" ? "ほどほどに、という意味に読んだので、入れていません" : "「ではない」と読んだので、入れていません" }); return;
      }
      // 「後半からドラムが入る」
      const comes = !h.only && (h.late || /^(?:の音)?(?:が|も)?[^、。\n]{0,4}?(?:入って|入る|入り|加わ|登場|乗って|乗る)/.test(r.low.slice(h.end, p.to || h.end + 12))), enter = v => (comes ? `${v} ${/s$/.test(v) && !/bass$/.test(v) ? "come" : "comes"} in` : v), said2 = h.label || h.word;
      if (inst && comes) { const v = inst.k === "gen" ? V.PLAIN_GEN[inst.v] : V.PLAIN[inst.v] || byId(I, inst.v).tag; return note(p, secs, enter(v), "", `${said2}が入る`, h.word); }
      if (inst) { const v = inst.k === "gen" ? V.PLAIN_GEN[inst.v] : byId(I, inst.v).tag; return note(p, secs, h.only ? `${inst.k === "gen" ? v : V.PLAIN[inst.v] || v} only` : v, "", h.only ? `${h.word}だけ` : said2, h.word); }
      if (h.loc && h.eff.some(e => e.k === "genre")) return note(p, secs, h.loc === "full orchestra" && comes ? "full orchestra comes in" : h.loc, "", LOC_JA[h.loc] || h.word, h.word);
      const g = h.eff.find(e => e.k === "genre");
      if (g) return note(p, secs, `${byId(DB.genres, g.v).tag} feel`, "", `${byId(DB.genres, g.v).label}の感じ`, h.word);
      if (h.loc) {
        note(p, secs, h.loc, "", h.label || LOC_JA[h.loc] || h.word, h.word);
        // 「後半だんだん狂っていく」は曲ぜんたいの形でもあるので、スタイル欄にもひとこと書く
        if (h.change && p.label === "後半") { const en = `${h.loc} in the second half`; if (!sel.free.includes(en)) sel.free.push(en); row("free", en, [`後半${h.word}`], { free: true, label: `後半：${h.label}` }); }
        return;
      }
      const f = h.eff.find(e => e.k === "free" && !e.weak); if (f) return note(p, secs, f.v, "", h.word, h.word);
      unused.push({ word: `${p.word}：${h.word}`, why: "曲の一部だけには、うまく入れられませんでした" });
    });
    r.locals.forEach(l => {
      // 「サビで盛り上がる」は、曲の展開の選択肢がある
      if ((l.boom || l.rise) && l.place && l.place.label === "サビ") {
        const v = E < -.3 && moodSure && sel.moods.some(m => ["peaceful", "chill", "cozy"].includes(m)) ? "build" : "explosive";
        if (sel.dyn === "none") sel.dyn = v; row("dyn", sel.dyn, [`${l.place.word}で${l.word}`]);
        if (l.rise && !l.boom) return;
        // 「どーんと」のように、サビの鳴り方まで書いてあれば、歌詞の角かっこにも書く
      }
      if (singer === "inst" && l.fx === "acapella") { unused.push({ word: l.word, why: "歌なしの曲にしたので、入れていません" }); return; }
      note(l.place, secsOf(l.place, l), boomEn(l), l.fx, l.label, l.word);
    });
    // 「最初は静かで、最後のサビで爆発」は、曲全体の展開としても書いておく
    if (sel.dyn === "none" && r.locals.some(l => l.boom && l.place) && !(moodSure && sel.moods.some(m => ["peaceful", "chill", "cozy"].includes(m)))) { sel.dyn = "explosive"; row("dyn", "explosive", r.locals.filter(l => l.boom).map(l => l.word)); }
    const ORDER = ["intro", "verse", "prechorus", "chorus", "bridge", "lastchorus", "outro"]; flow.sort((a, b) => ORDER.indexOf(a.secs[0]) - ORDER.indexOf(b.secs[0]));
    r.denied.forEach(d => unused.push({ word: d.place && d.place.start < d.start ? `${d.place.word}：${d.word}` : d.word, why: "「しない」と読んだので、入れていません" }));
    r.places.forEach(p => { if (r.denied.some(d => d.place === p)) return; if (!flow.some(f => seen.get(p.label) === f) && !r.locals.some(l => l.place === p) && !r.hits.some(h => h.place === p || h.at === p) && !unused.some(u => u.word.startsWith(p.word))) unused.push({ word: p.word, why: "ここをどうしたいのかを、読み取れませんでした" }); });

    whole.forEach(h => { if (!h.used) drop(h, h.why ? h.why : h.eff.some(e => !e.weak && e.k !== "e") ? "ほかの言葉を先に使いました" : "ほかの言葉のほうが、はっきりしていたので、使っていません"); });
    /* 除外と頼みごとの見張り。「ギターはいらない。でもアコギはほしい」のように食い違うときは、
       せまい言い方に替えるか、除外をやめる。頼まれた音を消してしまうほうが、困るため */
    const wanted = sel.inst.map(v => byId(I, v).tag).concat(sel.free, sel.extras, sel.moods.map(v => byId(DB.moods, v).tag), Object.values(sel.sectionNotes).flat().filter(x => !/^no /.test(x)), sel.tones.map(t => S.TONE_FREE[t]));
    const NARROW = { guitar: ["electric guitar", "acoustic guitar"], drums: ["drum kit"], bass: ["bass guitar"], synth: ["synth lead"] };
    sel.excludeExtra = uniq(sel.excludeExtra.flatMap(x => {
      if (!wanted.some(w => CORE.clash(x, w))) return [x];
      const o = out.find(y => y.en === x), hit = wanted.find(w => CORE.clash(x, w)), alt = (NARROW[x] || []).find(y => !wanted.some(w => CORE.clash(y, w)));
      if (alt) { if (o) o.en = alt; return [alt]; }
      if (o) { out.splice(out.indexOf(o), 1); unused.push({ word: o.word, why: `ほかで頼まれている「${hit}」まで消えるおそれがあるので、除外には入れていません` }); }
      return [];
    }));

    const adds = uniq(whole.flatMap(h => strong(h, "add"))).filter(v => !sel.inst.includes(v) && sel.inst.length < 5);
    r.names.forEach(w => unused.push({ word: w, name: true, why: "人や作品の名前なら、Suno では曲が作れないことがあるので、入れません。「疾走感」「高い女性の声」のように、音の特徴で書いてください" }));
    const unread = r.unread.map(u => ({ word: u.word, why: u.why }));
    rows.sort((a, b) => Object.keys(KIND).indexOf(a.kind) - Object.keys(KIND).indexOf(b.kind));
    const seenU = []; const once = l => l.filter(u => { const k = u.word + u.why; if (seenU.includes(k)) return false; seenU.push(k); return true; });
    return { src: r.src, sel, rows, flow, out, unused: once(unused), unread: once(unread), info: once(info), alts, adds, energy: E, empty: !rows.length && !flow.length && !out.length };
  }
  const LOC_JA = { "starts with the chorus": "サビから始まる",
    melancholic: "切なく", "bright and uplifting": "明るく", "high energy": "激しく", "fast and driving": "疾走感を出す", powerful: "力強く", dreamy: "夢のように", "laid-back": "ゆったりと", dark: "暗く", "epic and soaring": "壮大に", romantic: "ロマンチックに",
    "sweet and tender": "甘く", mysterious: "ミステリアスに", hopeful: "希望を持たせて", "emotional and uplifting": "感動的に", triumphant: "高らかに", emotional: "感情をこめて", playful: "楽しく", "cute and playful": "かわいく", sparkling: "キラキラと", sensual: "色っぽく",
    aggressive: "攻めた感じに", "quiet and sparse": "静かに", "soft and gentle": "やさしく", euphoric: "開放的に", "warm and tender": "あたたかく", haunting: "怪しく", "choir joins in": "合唱が入る", "whispered vocals": "ささやく声で", "rap verse": "ラップにする", "shouted vocals": "叫ぶように歌う",
    "full band comes in": "バンドが入る", "full orchestra": "オーケストラ", "stripped-down solo performance": "弾き語りにする", ominous: "不穏に", "high-pitched vocals": "高い声で歌う", "deep low-register vocals": "低い声で歌う", "full-bodied vocals": "太い声で歌う", "delicate thin vocals": "細い声で歌う",
    "falsetto vocals": "裏声で歌う", "stacked harmonies": "ハモりを重ねる", "spoken word": "語りにする", "crowd sing-along": "みんなで歌う", "slower feel": "ゆっくりに", "faster feel": "速く", upbeat: "軽快に", "catchy hook": "耳に残るメロディに", "female vocal": "女性が歌う", "male vocal": "男性が歌う", "male and female vocals together": "男女で歌う"
  };

  const api = { readWish, planWish, ENTRIES, EXAMPLES: V.EXAMPLES };
  if (node) module.exports = api; else root.KOUBOU_WISH = api;
})(typeof window !== "undefined" ? window : globalThis);
