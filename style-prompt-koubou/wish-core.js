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
  const CORE = node ? require("./prompt-core.js") : root.KOUBOU_CORE;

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

  /* 打ち消し。「ピアノがないと寂しい」は、ほしいという話なので外す */
  const NEG = new RegExp("^(?:(?:い|く|に|な|しく|るく|さ|っぽく|感|系)?(?:は|が|も|を)?|(?:い|な|の)?(?:感じ|雰囲気|曲調|曲|音)(?:は|を|に|が)?)\\s*(?:(?:では|じゃ|で)な(?:い|く)|ならない|しない|入れない|使わない|ない(?!と(?:寂|さび|困))|いらない|要らない|不要|なくて|なく(?=$|[しも、。\\s])|なし|無し|抜き|抜いて|入れず|使わず|以外|禁止|ng|入れたくない|使いたくない|避けたい|避けて|苦手|嫌)");
  const NEG_SOFT = /^(?:い|く|に|な|さ)?(?:なりすぎ|し過ぎ|しすぎ|すぎ|過ぎ)(?:ない|ず|なく)|^(?:な曲|の曲|い曲|い)?より(?!の)/;
  const NEG_EN = /(?:^|[^a-z])(?:no|without|not)\s+$/;

  /* ---------- 声 ---------- */
  const G = "女の人|女の子|少女|女性|女子|女|男の人|男の子|少年|男性|男子|男";
  const VO = "ボーカル|ヴォーカル|ボイス|ヴォイス|シンガー|歌手|歌い手|歌声|声";
  const singerOf = g => (/女の子|少女|girl/.test(g) ? "girl" : /男の子|少年|boy/.test(g) ? "boy" : /女|female/.test(g) ? "female" : "male");

  function readWish(text) {
    const src = nfkc(text).slice(0, 600), low = lower(src), n = low.length;
    const used = new Array(n).fill(false), hits = [], names = [], unread = [], places = [], locals = [];
    const free = (a, b) => { for (let i = a; i < b; i++) if (used[i]) return false; return true; };
    const take = (a, b) => { for (let i = a; i < b; i++) used[i] = true; };
    const each = (re, f) => { re.lastIndex = 0; for (let m = re.exec(low); m; m = re.exec(low)) { if (m[0] === "") { re.lastIndex++; continue; } f(m, m.index, m.index + m[0].length); } };
    const push = (a, b, eff, o) => { take(a, b); hits.push(Object.assign({ start: a, end: b, word: src.slice(a, b), eff, loc: "", neg: "" }, o)); };
    const strange = (a, b) => { take(a, b); unread.push({ start: a, end: b, word: src.slice(a, b), why: "" }); };
    const okG = a => !/[彼美長次魔悪王天巫処男]/.test(low[a - 1] || ""); // 「彼女」の「女」を、女性の声と読まない

    /* 1. 作品や人の名前（「」つき）。中の言葉を読まないように、先にどける */
    each(/[「『"“]([^」』"”]{1,40})[」』"”]\s*(?:さん)?(?:みたい[なに]?|のような|っぽ[いく]|風の?|に似た|のカバー|の主題歌|を参考に?)/g, (m, a, b) => { names.push(src.slice(a + 1, a + 1 + m[1].length)); take(a, b); });

    each(/(^|[、\n])([^、\n]{2,24}。)(?:みたい|のよう|っぽ|風)[なのにい]*/g, (m, a, b) => { const c = a + m[1].length; if (free(c, b)) { names.push(src.slice(c, c + m[2].length)); take(c, b); } });

    /* 2. 曲の中の場所と、その話がどこまで続くか */
    each(/(?:いきなり|最初から)?サビ(?:から|で)(?:始ま(?:る|って|り)|スタート|入る)/g, (m, a, b) => push(a, b, [{ k: "free", v: "starts with the chorus" }]));
    each(/イントロ(?:は)?(?:なし|無し|いらない|無しで|なしで)/g, (m, a, b) => { if (free(a, b)) push(a, b, [{ k: "info", v: "intro" }]); });
    V.PLACES.forEach(p => each(p.re, (m, a, b) => {
      if (!free(a, b)) return;
      const before = low.slice(0, a), at = low.slice(b, b + 1);
      // 「一日の終わりに」「映画の最後に」は、曲の場所の話ではない
      if (/の$/.test(before) && !/(?:曲|歌)の$/.test(before) && /^(?:最後|ラスト|終わり|最初|はじめ|始|締め|終盤|序盤|前半|後半|入り|エンディング)/.test(m[0])) return;
      if (/^サビ/.test(m[0]) && at === "が" && /(?:な|る|い)$/.test(before)) return; // 「印象に残るサビが…」
      take(a, b); places.push({ start: a, end: b, secs: p.secs, label: p.label, word: src.slice(a, b) });
    }));
    // 「静かに始まって」「ピアノで終わる」は、場所の言葉が後ろに来る
    each(/([^、。\n]{1,14}?)(?:に|く|から|で)(始ま|終わ)(?:って|っていく|り|る)/g, (m, a, b) => {
      if (places.some(p => p.start >= a - 12 && p.start < b)) return;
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
      p.from = from; p.to = to;
    });
    const placeAt = a => places.find(p => a >= p.from && a < p.to) || null;

    /* 3. 速さの数字 */
    each(/(\d{2,3})(?:\s*[-~〜～]\s*(\d{2,3}))?\s*bpm|(?:bpm|テンポ)\s*(?:は|を|[:=])?\s*(\d{2,3})(?:\s*[-~〜～]\s*(\d{2,3}))?/g, (m, a, b) => {
      const x = +(m[1] || m[3]), y = +(m[2] || m[4] || x), v = Math.round((x + y) / 2);
      if (v >= 40 && v <= 240) push(a, b, [{ k: "bpm", v }]); else { take(a, b); unread.push({ start: a, word: src.slice(a, b), why: "速さは 40〜240 の数字で書いてください" }); }
    });
    each(/(?:bpm|テンポ)(?:は|が)?\s*(高め|低め)/g, (m, a, b) => { if (free(a, b)) push(a, b, [{ k: "tempo", v: m[1] === "高め" ? "upbeat" : "slow" }]); });

    /* 4. 声。「彼女に贈る」「男の子に向けた」の人は、歌う人ではない */
    const voice = (g, a, b, neg) => { if (!free(a, a + 1) || !okG(a)) return; hits.push({ start: a, end: b, word: src.slice(a, b), eff: [{ k: "singer", v: singerOf(g) }], loc: `${/^(?:girl|female)$/.test(singerOf(g)) ? "female" : "male"} vocal`, neg: neg || "", voice: true }); };
    const spans = []; // 声の話をしている範囲。「優しい声」の「優しい」を、声質として読むため
    each(/(?:男女|男性でも女性でも|女性でも男性でも|男でも女でも|性別)(?:は|の)?(?:、)?(?:どちらでも|どっちでも|問わず|問わない|自由|おまかせ)?(?:いい|良い|よい|OK)?/g, (m, a, b) => { if (free(a, b) && /どちら|どっち|問わ|自由|おまかせ/.test(m[0])) push(a, b, [{ k: "info", v: "free" }]); });
    each(new RegExp(`(?:${G})(?:の声|の?ボーカル)?(?:でも|も)、?(?:${G})(?:の声|の?ボーカル)?でも(?:いい|良い|よい|OK|ok|大丈夫|かまわない|構わない)?`, "g"), (m, a, b) => { if (free(a, b)) push(a, b, [{ k: "info", v: "free" }]); });
    each(/男女(?:の)?(?:ボーカル|で歌|の声|が歌)|(?:女性?|男性?)と(?:女性?|男性?)(?:の)?(?:ボーカル|声|デュエット)?(?:で歌|が歌|の掛け合い)?/g, (m, a, b) => { if (free(a, b) && (/男女/.test(m[0]) || (/女/.test(m[0]) && /男/.test(m[0])))) { push(a, b, [{ k: "singer", v: "duet" }], { voice: true, loc: "male and female vocals together" }); spans.push([a - 12, a]); } });
    each(new RegExp(`(${G})(?:性)?(?:どうし|同士|二人|2人)?の?デュエット`, "g"), (m, a, b) => { if (free(a, b) && okG(a)) push(a, b, [{ k: "singer", v: singerOf(m[1]) }, { k: "free", v: /女/.test(m[1]) ? "two female vocalists" : "two male vocalists" }], { voice: true }); });
    each(new RegExp(`(${G})(?:たち)?(?:に|へ)?(?:向けた|向けの|向けて|向け|贈る|捧げる|届けたい|届ける|送る)`, "g"), (m, a, b) => { if (free(a, b) && okG(a)) push(a, b, [{ k: "info", v: "who" }]); });
    each(new RegExp(`(${G})の?(?:${VO})?(?:より(?!の)|ではなく|じゃなく|でなく|ではない|じゃない|以外)`, "g"), (m, a, b) => { if (free(a, b) && okG(a)) push(a, b, [{ k: "singer", v: singerOf(m[1]) }], { neg: "no", voice: true, word: src.slice(a, a + m[1].length) + (/(ボーカル|声)/.exec(m[0]) || [""])[0] }); });
    each(new RegExp(`(${G})(の|っぽい|による|らしい)?((?:(?!${G})[^、。\\n]){0,12}?)(${VO})(?!優)`, "g"), (m, a, b) => {
      if (!free(a, a + m[1].length) || !okG(a) || /向け|贈|に対|のため/.test(m[3])) return;
      const neg = NEG.test(low.slice(b, b + 16)) ? "no" : "";
      voice(m[1], a, a + m[1].length, neg); hits[hits.length - 1].word = src.slice(a, a + m[1].length) + (m[2] === "っぽい" ? "っぽい" : "") + (m[2] && m[2] !== "っぽい" ? "の" : "") + src.slice(b - m[4].length, b);
      take(a, a + m[1].length); take(b - m[4].length, b); spans.push([a - 12, b]);
    });
    each(new RegExp(`(${G})(?:が|に)[^、。\\n]{0,6}?(?:歌う|歌って|歌わせ|歌い)`, "g"), (m, a, b) => { if (free(a, a + m[1].length) && okG(a)) { voice(m[1], a, b); take(a, a + m[1].length); spans.push([a - 12, b]); } });
    each(new RegExp(`(${VO})(?:は|が|を|:)\\s*、?\\s*([^、。\\n]{0,8}?)(${G})(?!漫画|マンガ)`, "g"), (m, a, b) => { if (free(b - m[3].length, b) && okG(b - m[3].length)) { voice(m[3], b - m[3].length, b, NEG.test(low.slice(b, b + 10)) ? "no" : ""); take(a, a + m[1].length); take(b - m[3].length, b); spans.push([a, b]); } });
    each(new RegExp(`(${G})(?:が(?:いい|良い|よい|希望)|で(?:お願い|いきたい|作りたい)|希望)`, "g"), (m, a, b) => { if (free(a, b) && okG(a)) { voice(m[1], a, b); take(a, b); } });
    each(/(?:^|[^a-z])(female|male|girl|boy)\s+(?:[a-z-]+\s+)?(?:vocals?|voice|singer|duet)/g, (m, a, b) => { const s = m[0].indexOf(m[1]) + a; if (free(s, b)) { voice(m[1], s, b, NEG_EN.test(low.slice(0, s)) ? "no" : ""); take(s, s + m[1].length); spans.push([s - 16, b]); } });
    // 「低い声の男性」「男性ラップ」
    each(new RegExp(`(?:${VO})の(${G})(?!に向|へ|向け)`, "g"), (m, a, b) => { const c = b - m[1].length; if (free(c, b) && okG(c)) { voice(m[1], c, b); take(c, b); } });
    each(new RegExp(`(${G})の?(?=ラップ|ラッパー|シャウト|ウィスパー|ウイスパー|コーラス|ソロ|ツイン)`, "g"), (m, a, b) => { if (free(a, a + m[1].length) && okG(a)) { voice(m[1], a, a + m[1].length); take(a, b); } });
    // 「女性ではなく男性」のように、声の話が出ているときだけ、ひとりで立つ「男性」も声と読む
    if (hits.some(h => h.voice)) each(new RegExp(`(${G})(?=$|[。、\\s]|で(?:$|[。、\\s]|お願い))`, "g"), (m, a, b) => { if (free(a, b) && okG(a)) { voice(m[1], a, b); take(a, b); } });
    each(new RegExp(VO, "g"), (m, a, b) => spans.push([a - 10, b]));

    /* 5. 一部の話のときだけ読む言葉 */
    each(/([ァ-ヶー一-龠]{1,8}?)の?ソロ/g, (m, a, b) => {
      const inst = KATA_MAP.get(m[1]) || OTHERS.find(o => o.w === m[1]);
      const e = inst && inst.eff.find(x => x.k === "inst" || x.k === "gen");
      if (!e || !free(a, b)) return;
      const p = placeAt(a) || places.find(q => q.end <= a && a - q.end <= 2) || null;
      take(a, b); locals.push({ start: a, place: p, word: src.slice(a, b), en: `${e.k === "gen" ? V.PLAIN_GEN[e.v] : V.PLAIN[e.v] || e.v} solo`, label: `${src.slice(a, a + m[1].length)}のソロ`, solo: true });
    });
    V.LOCAL.forEach(l => each(l.re, (m, a, b) => {
      if (!free(a, b)) return;
      const p = placeAt(a);
      if (!p && !(l.fx === "keyup" || l.fx === "acapella" || l.loc === "fade out")) return;
      if (l.ending) { if (p) p.ending = true; take(a, b); return; }
      if (NEG.test(low.slice(b, b + 12)) || /^しない/.test(low.slice(b, b + 3))) { take(a, b); unread.push({ start: a, word: src.slice(a, b), why: "「しない」と読んだので、入れていません" }); return; }
      take(a, b); locals.push({ start: a, place: p, word: src.slice(a, b), en: l.loc || "", fx: l.fx || "", label: l.label, boom: l.boom, rise: l.rise });
    }));

    /* 6. 言葉の表 */
    const okEdge = (w, a, b) => {
      const p = low[a - 1] || "", q = low[b] || "", f = w[0], l = w[w.length - 1];
      if (ALNUM.test(f) && ALNUM.test(p)) return false;
      if (ALNUM.test(l) && ALNUM.test(q) && !(/[a-z]/.test(l) && /^s(?![a-z])/.test(low.slice(b)))) return false;
      if (KATA.test(f) && KATA.test(p)) return false;
      if (KATA.test(l) && KATA.test(q)) return false;
      if (KANJI.test(f) && KANJI.test(p) && w.length <= 2 && !used[a - 1] && !/[超激最大真]/.test(p)) return false;
      if (w.length === 1 && KANJI.test(w) && KANJI.test(q)) return false;
      return true;
    };
    OTHERS.forEach(o => { for (let a = low.indexOf(o.w); a >= 0; a = low.indexOf(o.w, a + 1)) { const b = a + o.w.length; if (free(a, b) && okEdge(o.w, a, b)) { if (o.other) strange(a, b); else if (o.blank) take(a, b); else push(a, b, o.eff, { loc: o.loc }); } } });
    // カタカナは、並びの全部が知っている語に分けられるときだけ読む
    each(/[ァ-ヶー]{2,}/g, (m, a, b) => {
      let i = a; while (i < b) { if (used[i]) { i++; continue; } let j = i; while (j < b && !used[j]) j++; if (j - i >= 2) readKata(i, j); else if (j - i) take(i, j); i = j; }
    });
    function readKata(a, b) {
      const s = low.slice(a, b), best = [[]];
      for (let i = 1; i <= s.length; i++) for (let j = 0; j < i; j++) { const w = s.slice(j, i); if (best[j] && KATA_MAP.has(w) && (!best[i] || best[j].length + 1 < best[i].length)) best[i] = best[j].concat([[j, i]]); }
      const cut = best[s.length];
      if (!cut) return strange(a, b);
      cut.forEach(([j, i]) => { const o = KATA_MAP.get(s.slice(j, i)); if (o.other) strange(a + j, a + i); else if (o.blank) take(a + j, a + i); else push(a + j, a + i, o.eff, { loc: o.loc }); });
    }

    /* 7. 打ち消し・「だけ」・声の話かどうか・曲のどこの話か */
    hits.sort((x, y) => x.start - y.start);
    hits.forEach(h => {
      const tail = low.slice(h.end, h.end + 18);
      if (!h.neg && !h.eff.some(e => e.k === "info")) { if (NEG_SOFT.test(tail)) h.neg = "soft"; else if (NEG.test(tail) || NEG_EN.test(low.slice(0, h.start))) h.neg = "no"; }
      h.only = /^(?:だけ|のみ|一本|1本)/.test(tail);
      h.isVoice = spans.some(([a, b]) => h.start >= a && h.end <= b) && !/[、。\n]/.test(low.slice(h.end, (spans.find(([a, b]) => h.start >= a && h.end <= b) || [0, h.end])[1]));
      const p = placeAt(h.start);
      // 「サビで爆発するロック」のロックは曲全体の話。「サビはロックに」だけを一部の話とみなす
      if (p && !(h.eff.some(e => ["genre", "western", "bpm", "era", "info"].includes(e.k)) && !/^(?:に|で|っぽ|風|調)/.test(tail))) h.place = p;
    });

    // 画面に出すときに「切な」「激し」で切れないよう、送りがなを足した形も持つ
    hits.forEach(h => { const m = /[一-龠々ぁ-ん]$/.test(h.word) && (!/[いくさるすて]$/.test(h.word) || (/い$/.test(h.word) && low[h.end] === "い")) && /^(?:いた|いて|がる|がり|げる|めない|める|れる|ない|い|く|さ(?!れ)|す(?![るぎ])|る|む|れ(?=ば))/.exec(low.slice(h.end, h.end + 4)); if (m && !h.voice && free(h.end, h.end + 1) && !(m[0] === "ない" && h.neg)) h.word += src.slice(h.end, h.end + m[0].length); });

    /* 8. 「○○みたいな」の ○○ が読めていなければ、名前かもしれない */
    each(/([一-龠々ァ-ヶーa-z0-9&'.\-]{2,24})(?:さん|先生|様)?(?:みたい[なに]?|風(?![鈴景味船が])|っぽ[いく]|のような|に似た|のカバー|を参考)/g, (m, a, b) => {
      const e = a + m[1].length; if (hits.some(h => h.start < e && h.end > a)) return;
      if (free(a, e) || unread.some(u => u.start >= a && u.start < e)) { for (let i = unread.length - 1; i >= 0; i--) if (unread[i].start >= a && unread[i].start < b) unread.splice(i, 1); names.push(src.slice(a, e)); take(a, b); }
    });

    // 「中島みゆきのような」「あいみょんみたいな」のように、ひらがなが入る名前
    each(/([一-龠々]{2,4}[ぁ-ん]{1,5}|[ぁ-ん]{4,8})(?:さん)?(?:みたいな|みたいに|のような|風の|っぽい)/g, (m, a, b) => { const e = a + m[1].length; if (free(a, e) && !/[一-龠々ぁ-ん]/.test(low[a - 1] || "")) { names.push(src.slice(a, e)); take(a, b); } });

    /* 9. 残った言葉 */
    const STOP = /^(?:曲|歌|音楽|音|楽曲|作品|感じ|感|系|風|調|的|雰囲気|気分|気持|聴|聞|流|作|書|欲|入|使|主体|主役|主|中心|全体|全部|少|多|強|弱|高|低|大き|小さ|良|好|思|出|合|似|参考|お願|用|私|僕|俺|自分|人|方|時|日|中|前|後|上|下|今|何|時間|一番|一曲|仕上|印象|世界観|響|鳴|効|混|言葉|声|歌声|年代|生|最初|最後|途中|番|一緒|目指|意識|展開|構成|的な|程度|可能|必要|以上|以下|ような|様|待|贈|捧|届|叩|食べ|飲|照ら|会|始ま|終わ|歌わ|踊|包|溢|込|持|見|知|行|来|帰|歩|走|乗|話|語|伝|寄|添|似合|過|頃|事|物|誰|何度|君|昼|僕ら|私達|締|変|進|飛|超|抱|触|続|選|決|直|付|着|取|増|減|弾|吹|打|鳴ら|奏)[ぁ-ん]{0,5}$|^(?:in|of|to|a|an|is|it|on|at|i|my|me|be|or|as|so|no)$/;
    const rest = low.split("").map((c, i) => (used[i] ? "\u0000" : c)).join("");
    for (const m of rest.matchAll(/お?[一-龠々]+[ぁ-ん]{0,3}|[a-z][a-z0-9&'-]+/g)) {
      const w = src.slice(m.index, m.index + m[0].length).replace(/(?:が|を|に|は|で|と|の|も|へ|から|まで|した|して|する|される|された|され)+$/, "");
      if (w && !STOP.test(lower(w)) && !STOP.test(m[0])) unread.push({ start: m.index, word: w, why: "" });
    }
    // ひらがなだけの言葉（うどん・さくらんぼ）。助詞と区別しにくいので、文の切れ目から始まるものだけ
    for (const m of rest.matchAll(/(^|[、。\s\u0000])([ぁ-ん]{3,7}?)(?=を|が|の|と|みたい|$|[、。\s])/g)) if (!/^(?:これ|それ|あれ|この|その|あの|どの|どこ|とても|すごく|かなり|ちょっと|もっと|ずっと|きっと|みんな|みたい|ような|ように|できれ|できる|ください|ほしい|して|した|する|なる|なり|から|まで|けど|だけ|でも|たい|ない|ながら|れる|られ|ている|てる|ので|よう|という|っぽ|いい|よい|ある|いる|たち|ところ|もの|こと|とき|ころ|あと|まず|そして|また|あり|なに|なん|いつ|ひとつ|ふたつ|おまかせ|おねがい|お願い|つくっ|きい|きき|なが|うた|おと|きょく|のよ|のが|のを|めの|めな)/.test(m[2]) && !/(?:る|た|て|い|く|に|で|も|は|って|ます|です|う)$/.test(m[2])) unread.push({ start: m.index, word: m[2], why: "" });
    unread.sort((x, y) => x.start - y.start);
    return { src, low, hits, locals, places, names: uniq(names), unread };
  }

  /* ============================================================
     読んだものを、選択の下書きにする
     ============================================================ */
  const KIND = { genre: "ジャンル", mood: "ムード", singer: "声", quality: "声の感じ", tempo: "速さ", inst: "楽器", prod: "音の仕上がり", era: "年代感", dyn: "曲の展開", meter: "拍子", groove: "ノリ", free: "足した言葉", extra: "足した言葉" };
  const INST_GENRE = { shamisen: "wafu", koto: "wafu", shakuhachi: "wafu", taiko: "wafu", distg: "jrock", piano: "ballad", strings: "ballad", sax: "jazz", upright: "jazz", trumpet: "jazz", b808: "trap", aguitar: "acoustic", synthpad: "synthwave", synthlead: "edm", fourfloor: "house", slapb: "funk", funkg: "funk", vinyl: "lofi", musicbox: "lullaby", steel: "reggae", harmonica: "blues", accordion: "celtic", brass: "funk", epiano: "citypop", chipwave: "chiptune", ukulele: "acoustic" };
  const QUIET = ["ballad", "lofi", "ambient", "lullaby", "acoustic", "bossa", "classical"], LOUD = ["edm", "metal", "jrock", "rock", "punk", "anison", "dubstep", "drumnbass", "house", "disco"];

  function planWish(DB, text, opts) {
    const r = readWish(text), byId = (l, id) => l.find(x => x.id === id), I = CORE.allInst(DB);
    const sel = { genres: [], moods: [], singer: null, quality: null, bpm: null, tempoWord: null, inst: [], prod: "none", era: "none", dyn: "none", meter: "44", groove: "none", extras: [], free: [], excludeExtra: [], sectionFX: {}, sectionNotes: {} };
    const rows = [], out = [], flow = [], unused = [], info = [];
    const short = CORE.shortLabel, mark = h => { h.used = true; };
    const LABEL = {
      genre: v => byId(DB.genres, v).label, mood: v => short(byId(DB.moods, v).label), singer: v => short(byId(DB.singers, v).label), quality: v => byId(DB.voiceQualities, v).label, inst: v => short(byId(I, v).label),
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

    /* 入れたくないもの */
    r.hits.filter(h => h.neg && !h.place).forEach(h => {
      mark(h);
      if (h.neg === "no") h.eff.filter(e => !e.weak).forEach(e => {
        const en = e.k === "inst" ? V.PLAIN[e.v] || byId(I, e.v).tag : e.k === "gen" ? V.PLAIN_GEN[e.v] : e.k === "genre" ? byId(DB.genres, e.v).tag : e.k === "quality" && e.v === "rap" ? "rap" : e.k === "free" ? e.v : "";
        if (en && !sel.excludeExtra.includes(en)) { sel.excludeExtra.push(en); out.push({ word: h.word, en }); }
      });
      const names = h.eff.filter(e => ["mood", "singer", "tempo", "prod", "era", "quality", "dyn"].includes(e.k) && !e.weak);
      if (!out.some(o => o.word === h.word)) unused.push({ word: h.word, why: h.neg === "soft" ? "ほどほどに、という意味に読んだので、選んでいません" : names.length ? "「ではない」と読んだので、選んでいません" : "「なし」と読んだので、入れていません" });
    });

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
    whole.forEach(h => strong(h, "mood").forEach(v => {
      if (sel.moods.includes(v)) { mark(h); row("mood", v, [h.word]); }
      else if (sel.moods.length < 3) { mark(h); sel.moods.push(v); row("mood", v, [h.word]); }
      else drop(h, "ムードは3つまでなので、入れていません");
    }));
    const moodSure = sel.moods.length > 0;
    if (!moodSure) for (const h of whole) for (const v of soft(h, "mood")) {
      if (sel.moods.includes(v)) { mark(h); row("mood", v, [h.word]); continue; }
      if (sel.moods.length >= 2 || (r.locals.some(l => l.boom) && V.ENERGY[v] < -.8) || DB.moodConflicts.some(c => c.includes(v) && sel.moods.some(m => c.includes(m)))) continue;
      mark(h); sel.moods.push(v); row("mood", v, [h.word], { weak: true });
    }

    /* 勢い */
    const scene = clamp(whole.reduce((s, h) => s + h.eff.filter(e => e.k === "e").reduce((a, e) => a + e.v, 0), 0), -2, 2);
    const tilt = whole.some(h => soft(h, "tempo").includes("fast")) ? .3 : whole.some(h => soft(h, "tempo").includes("slow")) ? -.6 : 0;
    const mAvg = sel.moods.length ? sel.moods.reduce((s, m) => s + (V.ENERGY[m] || 0), 0) / sel.moods.length : 0;
    // 「激しくない」は、反対がわへ少しだけ寄せる
    const away = r.hits.filter(h => h.neg && !h.place).reduce((s, h) => s - h.eff.filter(e => e.k === "mood" && !e.weak).reduce((a, e) => a + (V.ENERGY[e.v] || 0), 0) * .5, 0);
    const E = clamp(mAvg * (moodSure ? .85 : .5) + scene * .6 + tilt + away, -2, 2);
    const eWords = uniq(whole.filter(h => h.eff.some(e => e.k === "e" || e.k === "mood" || (e.k === "tempo" && e.weak))).map(h => h.word).concat(away ? r.hits.filter(h => h.neg && !h.place && h.eff.some(e => e.k === "mood")).map(h => h.word + (/く$/.test(h.word) ? "ない" : "ではない")) : []));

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
      if (sel.quality === "rap" || (qHit && strong(qHit, "quality")[0] === "rap")) { add("hiphop", 4, qHit.word); add("trap", 3.5, qHit.word); }
      // 場面から見当がついていれば、ムードは控えめに見る。演歌や和風などは、書いていないのに急に出てくると驚くので、ムードだけからは選ばない
      const rare = ["enka", "kayoukyoku", "reggae", "wafu", "gospel", "techno", "drumnbass", "hiphop", "trap"], some = Object.keys(score).length ? .5 : 1;
      if (moodSure) DB.genres.slice(0, 30).forEach(g => { const n = rare.includes(g.id) ? 0 : some * g.moods.filter(m => sel.moods.includes(m)).length; if (n) add(g.id, n * .8 + (g.moods[0] === sel.moods[0] ? .5 : 0) + (["jpop", "ballad", "jrock"].includes(g.id) ? .6 * some : 0) + (g.id === "rnb" && singer && singer !== "inst" ? .6 : 0)); });
      const want = whole.filter(h => strong(h, "tempo").length || strong(h, "bpm").length)[0];
      if (want) { const num = strong(want, "bpm")[0], [lo, hi] = num ? [num, num] : byId(DB.tempoPresets, strong(want, "tempo")[0]).range.split("〜").map(Number); Object.keys(score).forEach(g => { const b = byId(DB.genres, g).bpm; score[g] += Math.max(lo, b[0]) <= Math.min(hi, b[1]) ? .5 : -2; }); }
      Object.keys(score).forEach(g => { if (E > .6 && QUIET.includes(g)) score[g] -= 2; if (E < -.5 && LOUD.includes(g)) score[g] -= 2; if (singer && singer !== "inst" && ["ambient", "lofi"].includes(g)) score[g] -= 1; });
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
    if (num) { mark(num); setBpm(strong(num, "bpm")[0]); tempoRow([num.word], false); said.forEach(h => drop(h, "速さは数字のほうを使いました")); }
    else if (said.length) {
      const t = byId(DB.tempoPresets, strong(said[0], "tempo")[0]), [lo, hi] = t.range.split("〜").map(Number); let v = t.bpm;
      // ジャンルの定番の速さと重なる所があれば、そこへ寄せる
      if (G0) { const a = Math.max(lo, G0.bpm[0]), b = Math.min(hi, G0.bpm[1]); if (a <= b) v = clamp(v, a, b); }
      mark(said[0]); sel.bpm = v; sel.tempoWord = t.id; tempoRow([said[0].word], false);
      said.slice(1).forEach(h => (strong(h, "tempo")[0] === t.id ? (mark(h), tempoRow([h.word])) : drop(h, "速さは1つだけ選べるので、入れていません")));
    } else if (G0 && Math.abs(E) >= .3) {
      const [lo, hi, best] = G0.bpm, k = clamp(E / 1.6, -1, 1); // いちばん端までは寄せない
      setBpm(Math.round((best + k * .75 * (k > 0 ? hi - best : best - lo)) / 2) * 2);
      tempoRow(eWords, true); whole.forEach(h => { if (h.eff.some(e => e.k === "e" && Math.sign(e.v) === Math.sign(E)) || soft(h, "tempo").length) mark(h); });
    }
    whole.forEach(h => { if (soft(h, "tempo").length && (num || said.length) && !h.used) mark(h); });

    /* 楽器 */
    const lvl = E < -.45 || singer === "choir" ? 0 : E > .7 ? 2 : 1, fam = id => CORE.family(byId(I, id).tag), banned = id => sel.excludeExtra.some(x => { const t = byId(I, id).tag; return CORE.hasPhrase(t, x) || CORE.family(x) && CORE.family(x) === fam(id) && V.PLAIN_GEN[CORE.family(x)]; });
    const addInst = (v, h, o) => {
      if (sel.inst.includes(v)) { mark(h); row("inst", v, [h.word]); return; }
      if (sel.inst.length >= 5) return drop(h, "楽器は5つまでなので、入れていません");
      mark(h); sel.inst.push(v); row("inst", v, [h.word], o);
    };
    one("inst", (v, h) => addInst(v, h));
    whole.filter(h => strong(h, "gen").length).forEach(h => {
      const k = strong(h, "gen")[0], same = sel.inst.find(id => fam(id) === k);
      if (same) { mark(h); row("inst", same, [h.word]); return; }
      const t = V.GEN[k], by = (G0 && t.by[G0.id]) || t.def; addInst(by[lvl], h);
    });
    const only = whole.some(h => h.only && (strong(h, "inst").length || strong(h, "gen").length)), names = whole.filter(h => soft(h, "inst").length);
    if (only) { const en = sel.inst.length === 1 ? `solo ${V.PLAIN[sel.inst[0]] || byId(I, sel.inst[0]).tag}` : "stripped-down arrangement"; sel.free.push(en); row("free", en, whole.filter(h => h.only).map(h => `${h.word}だけ`), { label: "ほかの楽器を入れない", free: true }); }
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
      one(k, (v, h) => { if (sel[k] === none) { mark(h); sel[k] = v; row(k, v, [h.word]); } else if (sel[k] === v) { mark(h); row(k, v, [h.word]); } else drop(h, `${KIND[k]}は1つだけ選べるので、入れていません`); });
      if (sel[k] === none) { const h = whole.find(x => soft(x, k).length); if (h && !(k === "dyn" && soft(h, k)[0] === "explosive" && E < -.3)) { sel[k] = soft(h, k)[0]; mark(h); row(k, sel[k], [h.word], { weak: true }); } }
    });
    whole.forEach(h => { strong(h, "free").forEach(v => {
      if (singer === "inst" && /vocal|sing-along|spoken|choir/.test(v)) return drop(h, "歌なしの曲にしたので、入れていません");
      mark(h); if (!sel.free.includes(v)) sel.free.push(v); row("free", v, [h.word], { free: true });
    }); strong(h, "extra").forEach(v => {
      if (singer === "inst" && /vocal/.test(v)) return drop(h, "歌なしの曲にしたので、入れていません");
      mark(h); if (!sel.extras.includes(v)) sel.extras.push(v); row("extra", v, [h.word]);
    }); });

    /* 曲の一部の話 */
    const seen = new Map();
    const note = (p, secs, en, fx, label, word) => {
      if (!secs.length) { unused.push({ word: `${p.word}：${word}`, why: "「2番だけ」のような指定は、歌詞を入れてから、歌詞の区切りで選べます" }); return; }
      secs.forEach(s => {
        if (fx) { const l = sel.sectionFX[s] = sel.sectionFX[s] || []; if (!l.includes(fx) && l.length < 3) l.push(fx); }
        else if (en) { const l = sel.sectionNotes[s] = sel.sectionNotes[s] || []; if (!l.includes(en)) l.push(en); }
      });
      const key = p ? p.label : "g" + secs[0], f = seen.get(key) || { label: p ? p.label : (secs[0] === "outro" ? "アウトロ" : secs[0] === "bridge" ? "間奏" : "最後のサビ"), secs, items: [], weak: !p };
      f.secs = uniq(f.secs.concat(secs)); if (!f.items.some(i => i.label === label)) f.items.push({ word, label, en: en || fx }); if (!seen.has(key)) { seen.set(key, f); flow.push(f); }
    };
    const secsOf = (p, l) => { if (!p) return l.fx === "keyup" ? ["lastchorus"] : l.en === "fade out" ? ["outro"] : l.solo ? ["bridge"] : ["bridge"]; if (p.secs[0] !== "last") return p.secs; return l.boom || l.rise || l.fx === "keyup" || l.solo ? ["lastchorus"] : p.ending || l.en === "fade out" ? ["outro"] : ["lastchorus", "outro"]; };
    r.locals.forEach(l => {
      // 「サビで盛り上がる」は、曲の展開の選択肢がある
      if ((l.boom || l.rise) && l.place && l.place.label === "サビ") {
        const v = E < -.3 && moodSure && sel.moods.some(m => ["peaceful", "chill", "cozy"].includes(m)) ? "build" : "explosive";
        if (sel.dyn === "none") sel.dyn = v; row("dyn", sel.dyn, [`${l.place.word}で${l.word}`]); return;
      }
      if (singer === "inst" && l.fx === "acapella") { unused.push({ word: l.word, why: "歌なしの曲にしたので、入れていません" }); return; }
      note(l.place, secsOf(l.place, l), l.en, l.fx, l.label, l.word);
    });
    r.hits.filter(h => h.place).forEach(h => {
      h.used = true; const p = h.place, secs = secsOf(p, {}), inst = h.eff.find(e => e.k === "inst" || e.k === "gen");
      if (h.neg) {
        const plain = inst && (inst.k === "gen" ? V.PLAIN_GEN[inst.v] : V.PLAIN[inst.v] || byId(I, inst.v).tag);
        if (h.neg === "no" && plain) return /drums?$/.test(plain) ? note(p, secs, "", "nodrums", "ドラムなし", h.word) : note(p, secs, `no ${plain}`, "", `${h.word}なし`, h.word);
        unused.push({ word: `${p.word}：${h.word}`, why: "「ではない」と読んだので、入れていません" }); return;
      }
      if (inst) { const v = inst.k === "gen" ? V.PLAIN_GEN[inst.v] : byId(I, inst.v).tag; return note(p, secs, h.only ? `${inst.k === "gen" ? v : V.PLAIN[inst.v] || v} only` : v, "", h.only ? `${h.word}だけ` : h.word, h.word); }
      const g = h.eff.find(e => e.k === "genre");
      if (g) return note(p, secs, `${byId(DB.genres, g.v).tag} feel`, "", `${byId(DB.genres, g.v).label}の感じ`, h.word);
      if (h.loc) return note(p, secs, h.loc, "", LOC_JA[h.loc] || h.word, h.word);
      const f = h.eff.find(e => e.k === "free" && !e.weak); if (f) return note(p, secs, f.v, "", h.word, h.word);
      unused.push({ word: `${p.word}：${h.word}`, why: "曲の一部だけには、うまく入れられませんでした" });
    });
    // 「最初は静かで、最後のサビで爆発」は、曲全体の展開としても書いておく
    if (sel.dyn === "none" && r.locals.some(l => l.boom && l.place) && !(moodSure && sel.moods.some(m => ["peaceful", "chill", "cozy"].includes(m)))) { sel.dyn = "explosive"; row("dyn", "explosive", r.locals.filter(l => l.boom).map(l => l.word)); }
    const ORDER = ["intro", "verse", "prechorus", "chorus", "bridge", "lastchorus", "outro"]; flow.sort((a, b) => ORDER.indexOf(a.secs[0]) - ORDER.indexOf(b.secs[0]));
    r.places.forEach(p => { if (!flow.some(f => seen.get(p.label) === f) && !r.locals.some(l => l.place === p) && !r.hits.some(h => h.place === p) && !unused.some(u => u.word.startsWith(p.word))) unused.push({ word: p.word, why: "ここをどうしたいのかを、読み取れませんでした" }); });

    whole.forEach(h => { if (!h.used) drop(h, h.eff.some(e => !e.weak && e.k !== "e") ? "ほかの言葉を先に使いました" : "ほかの言葉のほうが、はっきりしていたので、使っていません"); });
    const adds = uniq(whole.flatMap(h => strong(h, "add"))).filter(v => !sel.inst.includes(v) && sel.inst.length < 5);
    r.names.forEach(w => unused.push({ word: w, name: true, why: "人や作品の名前なら、Suno では曲が作れないことがあるので、入れません。「疾走感」「高い女性の声」のように、音の特徴で書いてください" }));
    const unread = r.unread.map(u => ({ word: u.word, why: u.why }));
    rows.sort((a, b) => Object.keys(KIND).indexOf(a.kind) - Object.keys(KIND).indexOf(b.kind));
    const seenU = []; const once = l => l.filter(u => { const k = u.word + u.why; if (seenU.includes(k)) return false; seenU.push(k); return true; });
    return { src: r.src, sel, rows, flow, out, unused: once(unused), unread: once(unread), info: once(info), alts, adds, energy: E, empty: !rows.length && !flow.length && !out.length };
  }
  const LOC_JA = {
    melancholic: "切なく", "bright and uplifting": "明るく", "high energy": "激しく", "fast and driving": "疾走感を出す", powerful: "力強く", dreamy: "夢のように", "laid-back": "ゆったりと", dark: "暗く", "epic and soaring": "壮大に", romantic: "ロマンチックに",
    "sweet and tender": "甘く", mysterious: "ミステリアスに", hopeful: "希望を持たせて", "emotional and uplifting": "感動的に", triumphant: "高らかに", emotional: "感情をこめて", playful: "楽しく", "cute and playful": "かわいく", sparkling: "キラキラと", sensual: "色っぽく",
    aggressive: "攻めた感じに", "quiet and sparse": "静かに", "soft and gentle": "やさしく", euphoric: "開放的に", "warm and tender": "あたたかく", haunting: "怪しく", "choir joins in": "合唱が入る", "whispered vocals": "ささやく声で", "rap verse": "ラップにする", "shouted vocals": "叫ぶように歌う",
    "falsetto vocals": "裏声で歌う", "stacked harmonies": "ハモりを重ねる", "spoken word": "語りにする", "crowd sing-along": "みんなで歌う", "slower feel": "ゆっくりに", "faster feel": "速く", upbeat: "軽快に", "catchy hook": "耳に残るメロディに", "female vocal": "女性が歌う", "male vocal": "男性が歌う", "male and female vocals together": "男女で歌う"
  };

  const api = { readWish, planWish, EXAMPLES: V.EXAMPLES };
  if (node) module.exports = api; else root.KOUBOU_WISH = api;
})(typeof window !== "undefined" ? window : globalThis);
