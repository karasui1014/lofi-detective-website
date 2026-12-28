/* ============================================================
   歌詞の区切りと、角かっこの指示（画面にはさわらない）
   ============================================================
   以前は「タグ付け」と「スタイル入り歌詞」で別々の決め方をしていて、答えが食い違い、
   Bメロとサビが続くだけで間違えていた。ここ1か所にまとめ、両方が同じ答えを使う。

   約束：
     1. 歌詞の言葉は1文字も変えない。足すのは、見出しの行だけ。
     2. 書いてある見出し（[Verse 1]・サビ・Aメロ など）は必ず尊重し、二重に付けない。
     3. 知らない角かっこ（[Guitar Solo] など）は、消さずにその場所に残す。
     4. 見当で決めた所は「見当」と分かるように sure を付けて返す。 */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const W = node ? require("./prompt-words.js") : root.KOUBOU_WORDS;

  /* ---------- 見出しを読む ---------- */
  const half = s => String(s || "").normalize("NFKC");
  const HEADINGS = [
    [/^(?:pre[-\s]?chorus|b\s?メロ|サビ前)$/i, "prechorus"],
    [/^(?:post[-\s]?chorus)$/i, "postchorus"],
    [/^(?:(?:final|last)\s+(?:chorus|hook)|大サビ|ラス(?:ト)?サビ|最後のサビ|ラスト(?:の)?サビ)$/i, "lastchorus"],
    [/^落ちサビ$/, "chorus", ["soft"]],
    [/^(?:chorus|hook|refrain|サビ|頭サビ|サビ頭)$/i, "chorus"],
    [/^(?:verse|a\s?メロ|歌い出し)$/i, "verse"],
    [/^(?:bridge|middle\s?(?:8|eight)|[cd]\s?メロ|ブリッジ|大?間奏明け)$/i, "bridge"],
    [/^(?:intro|イントロ|前奏)$/i, "intro"],
    [/^(?:outro|ending|end|coda|アウトロ|後奏|エンディング|締め)$/i, "outro"],
    [/^(?:interlude|instrumental|instrumental break|break|間奏|ソロ|(?:[a-z-]+\s+)?solo)$/i, "interlude"]
  ];
  /* 見出しのかっこ書きによく使われる言い方。ここに無い言葉は、書かれたまま見出しに入れる */
  const JA_CUE = [
    [/^(?:力強く|力づよく|熱く|歌い上げる?)$/, "belt"], [/^(?:静かに?|そっと|やさしく|優しく|弱く|小さく)$/, "soft"], [/^(?:ささや(?:く|き|くように)|ウィスパー|ウイスパー)$/, "whisper"],
    [/^(?:裏声|ファルセット)$/, "falsetto"], [/^(?:語り|セリフ|台詞)$/, "spoken"], [/^ラップ$/, "rap"], [/^(?:ハモり?|ハモリ|コーラス)$/, "harmony"], [/^(?:みんなで|全員で|合唱|シンガロング)$/, "crowd"],
    [/^ピアノ(?:だけ|のみ)$/, "pianoonly"], [/^アカペラ$/, "acapella"], [/^(?:転調|半音上げ|キー上げ)$/, "keyup"], [/^ドラム(?:なし|無し|抜き)$/, "nodrums"], [/^(?:フェードアウト|だんだん消える)$/, "fade"]
  ];
  const JA_WHO = [[/^(?:女性?|女の子)(?:ボーカル|パート)?$/, "female"], [/^(?:男性?|男の子)(?:ボーカル|パート)?$/, "male"], [/^(?:男女|二人|ふたり|2人|両方)(?:で)?$/, "both"]];
  const AGAIN = /^(?:くり返し|繰り返し|くりかえし|繰返し|リピート|repeat|[x×✕*]\s*\d{1,2}|\d{1,2}\s*回(?:くり返し|繰り返し)?)$/i;
  /** 見出しの飾り（※・--・×2・かっこ書き）を外して、名前と、かっこの中の指示に分ける */
  function undress(raw) {
    let t = half(raw).trim(), again = false; const notes = [];
    t = t.replace(/^(?:[■●◆◇▼▽★☆・*#※]|[-–—―─=~〜]+)+\s*/, "").replace(/\s*(?:[-–—―─=~〜]+|[:：])$/, "").trim();
    for (let i = 0; i < 4; i++) {
      const p = /\s*\(\s*([^()]*?)\s*\)$/.exec(t), x = p ? null : /\s*(?:[×✕*]\s*\d{1,2}|\sx\s*\d{1,2}|(?:くり返し|繰り返し|くりかえし|繰返し|リピート|\srepeat))$/i.exec(t), m = p || x;
      if (!m || !m.index) break;
      t = t.slice(0, m.index).trim();
      if (x || AGAIN.test(p[1])) again = true; else if (/^\d{1,2}$/.test(p[1])) t += p[1]; else if (p[1]) notes.unshift(p[1]);
    }
    return { name: t, notes, again };
  }

  /** 「Verse 2」「1番サビ」「サビ2」→ 種類。見出しでなければ null */
  function kindOfName(raw) {
    let t = undress(raw).name;
    const ban = /^([1-9一二三四])\s*番(?:の)?\s*/.exec(t);
    if (ban) t = t.slice(ban[0].length);
    const head = /^([1-9])\s*(?=[a-dＡ-Ｄ]\s?メロ|サビ)/i.exec(t);
    if (head) t = t.slice(head[0].length);
    const num = /\s*(\d{1,2}|[①-⑨])$/.exec(t);
    const base = (num && !/middle\s?8$/i.test(t) ? t.slice(0, num.index) : t).trim();
    const hit = HEADINGS.find(h => h[0].test(base));
    return hit ? { kind: hit[1], cues: hit[2] || [], japanese: /[ぁ-んァ-ヶ一-龠]/.test(base), base } : null;
  }

  /** 1行が見出しなら { kind, name, cueText }、角かっこの指示なら { cue: true }、ただの歌詞なら null */
  function readHeading(line) {
    const t = line.trim();
    if (!t) return null;
    const box = /^[[［【〔<＜〈《≪]\s*([^[\]［］【】]+?)\s*[\]］】〕>＞〉》≫]$/.exec(t);
    const round = !box && /^[(（]\s*([^()（）]+?)\s*[)）]$/.exec(t);
    const inner = box ? box[1] : round ? round[1] : t;
    // 「Chorus | Key Change」「Verse 1: soft vocal」「Verse 1 - Soft」の、名前と指示を分ける
    const cut = box ? /\s*(?:[|｜:：]|\s[-–—]\s)\s*/.exec(inner) : null;
    const name = cut ? inner.slice(0, cut.index) : inner, look = undress(name);
    // 「1番」「2番」だけの行は、歌う言葉ではなく、そこからAメロが始まる印
    if (/^(?:[1-9]|[一二三四])\s*番$/.test(look.name)) return { number: true, plain: !box && !round && /^一/.test(look.name) };
    const k = kindOfName(name);
    // かっこの無い1行は、歌詞の言葉でもあり得る（「solo」「end」など）ので、見出しにしか使わない語だけを読む
    if (k && !box && !round && /^(?:end|ending|break|(?:[a-z-]+\s+)?solo|coda|hook|refrain|ソロ|締め|歌い出し)$/i.test(k.base)) return null;
    if (k) {
      const cues = k.cues.slice(), text = [], known = s => JA_CUE.concat(JA_WHO).some(x => x[0].test(s)); let who = "";
      look.notes.concat(cut ? inner.slice(cut.index + cut[0].length).trim() : []).filter(Boolean).forEach(note => {
        // 「女性・力強く」は、どちらも知っている言葉のときだけ分ける。知らない言葉がまざっていれば、書かれたまま入れる
        const bits = note.split(/\s*[・、,/]\s*/).filter(Boolean);
        if (!bits.length || !bits.every(known)) { text.push(note); return; }
        bits.forEach(s => { const c = JA_CUE.find(x => x[0].test(s)); if (!c) who = JA_WHO.find(x => x[0].test(s))[1]; else if (!cues.includes(c[1])) cues.push(c[1]); });
      });
      return { kind: k.kind, cues, name: k.japanese ? "" : look.name, cueText: text.join(", "), who, again: look.again };
    }
    return box && /^[[［【]/.test(t) ? { cue: true } : null;
  }

  /* ---------- 似ているか ---------- */
  const bare = s => half(s).toLowerCase().replace(/[\s、。,.!?…・「」『』()ー~〜\-"'“”’]+/g, "");
  function dice(a, b) {
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;
    const m = new Map(); let same = 0;
    for (let i = 0; i < a.length - 1; i++) { const g = a.substr(i, 2); m.set(g, (m.get(g) || 0) + 1); }
    for (let i = 0; i < b.length - 1; i++) { const g = b.substr(i, 2), n = m.get(g); if (n) { m.set(g, n - 1); same++; } }
    return 2 * same / (a.length + b.length - 2);
  }
  const songLines = body => body.split("\n").map(l => l.trim()).filter(l => l && !(readHeading(l) || {}).cue).map(bare).filter(Boolean);
  function similarity(a, b) {
    const x = songLines(a), y = songLines(b);
    if (!x.length || !y.length) return 0;
    const share = x.filter(l => y.some(m => dice(l, m) >= .8)).length / Math.max(x.length, y.length);
    return Math.max(dice(x.join(""), y.join("")), share);
  }
  const SAME = .5;
  const shape = b => { const l = songLines(b); return { lines: l.length, chars: l.join("").length }; };
  function sameShape(a, b) { const x = shape(a), y = shape(b); return x.lines === y.lines && Math.min(x.chars, y.chars) / Math.max(x.chars, y.chars, 1) >= .82; }

  /** 空行が無い歌詞を、くり返しの所で切る。切れなければ、そのまま返す */
  function splitByRepeat(body) {
    const lines = body.split("\n"), keys = lines.map(bare), n = lines.length;
    if (n < 6) return [body];
    for (let len = Math.floor(n / 2); len >= 2; len--) for (let i = 0; i + len * 2 <= n; i++) for (let j = i + len; j + len <= n; j++) {
      let hit = true;
      for (let k = 0; k < len && hit; k++) hit = keys[i + k] === keys[j + k];
      if (!hit) continue;
      const cuts = new Set([0, n]);
      for (let s = 0; s + len <= n; s++) if (keys.slice(s, s + len).join("|") === keys.slice(i, i + len).join("|")) { cuts.add(s); cuts.add(s + len); s += len - 1; }
      const at = [...cuts].sort((a, b) => a - b);
      return at.slice(1).map((e, x) => lines.slice(at[x], e).join("\n")).filter(s => s.trim());
    }
    return [body];
  }

  /* ---------- くり返しが無いときの、順番からの見当 ---------- */
  const ORDER = {
    1: "v", 2: "vc", 3: "vpc", 4: "vcvc", 5: "vpcvc", 6: "vpcvpc", 7: "vpcvpcc", 8: "vpcvpcbl", 9: "vpcvpcblo"
  };
  const CODE = { v: "verse", p: "prechorus", c: "chorus", b: "bridge", l: "lastchorus", o: "outro", x: "cont" };
  function guessByOrder(bodies) {
    const n = bodies.length;
    const last = bodies[n - 1], shortEnd = n >= 5 && shape(last).lines <= 2 && shape(last).chars < .75 * Math.min(...bodies.slice(0, -1).map(b => shape(b).chars));
    const m = shortEnd ? n - 1 : n;
    let codes;
    // 2つおき・3つおきに形がそろっていれば、その並びとみなす
    const fit = p => { let ok = 0, all = 0; for (let i = 0; i + p < Math.min(m, p * 2); i++) { all++; if (sameShape(bodies[i], bodies[i + p])) ok++; } return all === p ? ok / all : 0; };
    if (m >= 4 && m !== 8 && fit(2) === 1 && fit(3) < 1 && shape(bodies[0]).lines !== shape(bodies[1]).lines) codes = "vc".repeat(Math.ceil(m / 2)).slice(0, m);
    else if (ORDER[m]) codes = ORDER[m];
    else codes = "vpc".repeat(Math.ceil(m / 3)).slice(0, m);
    codes = codes.split("");
    if (shortEnd) codes.push("o");
    return codes.map(c => CODE[c]);
  }

  /* ---------- くり返しを手がかりに決める ---------- */
  function families(bodies) {
    const fam = [];
    bodies.forEach((b, i) => {
      let best = -1, top = SAME;
      for (let j = 0; j < i; j++) { const s = similarity(b, bodies[j]); if (s >= top) { top = s; best = fam[j]; } }
      fam.push(best >= 0 ? best : i);
    });
    return fam;
  }

  function assignKinds(bodies) {
    const n = bodies.length, fam = families(bodies);
    const at = {}; fam.forEach((f, i) => (at[f] = at[f] || []).push(i));
    const rep = Object.keys(at).map(Number).filter(f => at[f].length > 1);
    if (!rep.length) return { kinds: guessByOrder(bodies), fam, basis: n > 1 ? "order" : "single" };

    // サビ：いちばん多くくり返され、言葉がそろっていて、別のくり返し（Bメロ）の後に来るもの
    const exact = f => { const l = at[f]; let s = 0, c = 0; for (let i = 1; i < l.length; i++) { s += similarity(bodies[l[0]], bodies[l[i]]); c++; } return s / c; };
    const score = f => {
      const l = at[f], after = l.filter(i => i > 0 && rep.includes(fam[i - 1]) && fam[i - 1] !== f).length, before = l.filter(i => i < n - 1 && rep.includes(fam[i + 1]) && fam[i + 1] !== f).length;
      return l.length * 10 + exact(f) * 6 + (after === l.length ? 5 : 0) - (before === l.length ? 3 : 0) + l[l.length - 1] / n;
    };
    const chorus = rep.slice().sort((a, b) => score(b) - score(a))[0];
    const kinds = new Array(n).fill(null);
    at[chorus].forEach(i => { kinds[i] = "chorus"; });
    rep.filter(f => f !== chorus).forEach(f => {
      const l = at[f];
      // いつも先頭かサビの直後に来るなら、出だしの似た1番・2番のAメロ。Bメロではないので、下の決め方に任せる
      if (l.every(i => i === 0 || fam[i - 1] === chorus) && l.every(i => fam[i + 1] === chorus)) return;
      if (l.every(i => fam[i + 1] === chorus)) {
        // いつもサビの直前。ふつうはBメロ。3回以上サビと必ず一緒なら、サビの前半が分かれて書かれている
        const half2 = l.length >= 3 && l.length === at[chorus].length;
        l.forEach(i => { kinds[i] = half2 ? "chorus" : "prechorus"; });
        if (half2) at[chorus].forEach(i => { kinds[i] = "cont"; });
      } else if (l.every(i => i > 0 && fam[i - 1] === chorus)) l.forEach(i => { kinds[i] = "postchorus"; });
    });

    // 残りは、サビとサビの間ごとに決める
    const isC = i => kinds[i] === "chorus" || kinds[i] === "postchorus" || (kinds[i] === "cont" && fam[i] === chorus);
    const groups = []; let cur = [];
    for (let i = 0; i <= n; i++) { if (i === n || isC(i)) { if (cur.length) groups.push(cur); cur = []; } else cur.push(i); }
    const verses = groups.filter(g => g[g.length - 1] < n - 1 && g.some(i => i < at[chorus][at[chorus].length - 1]));
    const firstVerse = verses.length ? verses[0][0] : -1, size = verses.length ? verses[0].length : 0;
    groups.forEach(g => {
      const free = g.filter(i => kinds[i] === null), done = verses.indexOf(g);
      if (!free.length) return;
      if (done < 0) { // 最後のサビの後
        free.forEach((i, k) => { kinds[i] = k === free.length - 1 && (shape(bodies[i]).lines <= 3 || verses.length >= 2) ? "outro" : verses.length >= 2 ? "bridge" : k ? "cont" : "verse"; });
        return;
      }
      // 3回目のまとまりが最後のサビの直前に1つだけあるときは、行数がAメロと同じでもCメロのことが多い
      const like = g.length === size && (size > 1 || done < verses.length - 1) || fam[g[0]] === fam[firstVerse];
      if (done >= 2 && !like) { free.forEach((i, k) => { kinds[i] = k ? "cont" : "bridge"; }); return; }
      const hasPre = g.some(i => kinds[i] === "prechorus");
      free.forEach((i, k) => { kinds[i] = k === 0 ? "verse" : k === free.length - 1 && !hasPre ? "prechorus" : "cont"; });
    });

    // Cメロを経た最後のサビ、または3回目以降の最後のサビは「最後のサビ」
    const heads = kinds.map((k, i) => (k === "chorus" ? i : -1)).filter(i => i >= 0), end = heads[heads.length - 1];
    if (heads.length >= 3 || (heads.length === 2 && kinds.lastIndexOf("bridge") > heads[0])) kinds[end] = "lastchorus";
    return { kinds, fam, basis: "repeat" };
  }

  /* ============================================================
     歌詞 → 区切り
     ============================================================
     block = { key, kind, name, cueText, body, tagged, sure: "tag" | "repeat" | "order", fam } */
  function detectSections(text) {
    const src = String(text || "").replace(/\r\n?/g, "\n").trim();
    if (!src) return { blocks: [], head: [], basis: "empty", note: "" };
    const lines = src.split("\n"), head = [];
    let items = [], cur = null, tags = 0, gap = false, number = false, again = false;
    const twoVerses = lines.some(l => (readHeading(l) || {}).number && /[二2２]/.test(l)); // 「一番」だけの行は、歌詞の言葉かもしれない
    const start = o => { cur = Object.assign({ kind: null, name: "", cueText: "", cues: [], lines: [], tagged: false }, o); items.push(cur); };
    lines.forEach(line => {
      if (!line.trim()) { if (cur && cur.lines.length) { if (cur.tagged) cur.lines.push(""); else gap = true; } return; }
      const h = readHeading(line);
      if (h && h.number && (!h.plain || twoVerses)) { number = true; return; }
      if (h && h.kind) { tags++; if (h.again) again = true; start({ kind: h.kind, name: h.name, cueText: h.cueText, cues: h.cues, tagWho: h.who, tagged: true }); gap = number = false; return; }
      // 冒頭の [Genre: …] [Mood: …] は、どの区切りのものでもないので、別に取っておく
      if (h && h.cue && !items.length) { head.push(line.trim()); return; }
      if (!cur || gap || number) { start({ number }); gap = number = false; }
      cur.lines.push(line.replace(/\s+$/, ""));
    });
    items = items.map(x => Object.assign(x, { body: x.lines.join("\n").replace(/^\n+|\n+$/g, "") }));

    let note = "";
    if (!tags && items.length === 1) {
      const cut = splitByRepeat(items[0].body);
      if (cut.length > 1) { items = cut.map(b => Object.assign({}, items[0], { body: b, cues: [] })); note = "空行が無いので、くり返している所で区切りました。"; }
      else if (items[0].body.split("\n").length >= 8) note = "空行が無いので、区切りを見つけられませんでした。サビやAメロの前に空行を入れると、分けて選べるようになります。";
    }

    let basis = "tag", fam;
    if (!tags) {
      const r = assignKinds(items.map(x => x.body));
      items.forEach((x, i) => { x.kind = x.number && !(r.basis === "repeat" && /^(?:last)?chorus$/.test(r.kinds[i])) ? "verse" : r.kinds[i]; x.sure = r.basis === "repeat" ? "repeat" : "order"; });
      basis = r.basis; fam = r.fam;
    } else {
      // 見出しがある歌詞で、見出しの無い部分（いちばん上と、「1番」「2番」の下）だけを見当で決める
      items.forEach((x, i) => {
        if (x.tagged) { x.sure = "tag"; return; }
        const first = i === 0 || x.number || items[i - 1].tagged, next = items[i + 1];
        x.kind = first ? "verse" : next && next.tagged && /chorus$/.test(next.kind) ? "prechorus" : "cont"; x.sure = first && x.number ? "tag" : "order";
      });
      if (again) note = "見出しの「×2」や「繰り返し」は外しました。くり返して歌わせたい所には、同じ歌詞をもう一度書いてください。";
      fam = items.map((_, i) => i);
    }
    const seen = {};
    const blocks = items.map((x, i) => {
      const id = x.body ? bare(x.body).slice(0, 80) : `-${x.kind}`;
      seen[id] = (seen[id] || 0) + 1;
      return { key: `${id}#${seen[id]}`, kind: x.kind, name: x.name, cueText: x.cueText, cues: x.cues || [], tagWho: x.tagWho || "", body: x.body, tagged: x.tagged, sure: x.sure, fam: fam[i] };
    });
    return { blocks, head, basis, note };
  }

  const GAP = /\n[^\S\n]*\n/;
  /** 見出しの付いた区切りの中に空行があるか（「空行の所で分ける」を出すか） */
  const canSplit = b => b.tagged && GAP.test(b.body);
  /** 「空行の所で分ける」を選んだ区切りを、分ける。分けた分は、種類を選ぶまで「前の続き」にして、出る文は変えない */
  function splitBlocks(found, edits) {
    if (!found.blocks.some(b => canSplit(b) && ((edits || {})[b.key] || {}).split)) return found;
    const seen = {}; found.blocks.forEach(b => { seen[b.key] = true; });
    const blocks = found.blocks.flatMap(b => {
      if (!canSplit(b) || !((edits || {})[b.key] || {}).split) return [b];
      return b.body.split(/\n(?:[^\S\n]*\n)+/).filter(s => s.trim()).map((body, i) => {
        if (!i) return Object.assign({}, b, { body, parted: true });
        let n = 1, key; do key = `${bare(body).slice(0, 80)}#p${n++}`; while (seen[key]); seen[key] = true;
        return Object.assign({}, b, { key, body, kind: "cont", name: "", cueText: "", cues: [], tagWho: "", sure: "order", fam: key });
      });
    });
    return Object.assign({}, found, { blocks });
  }

  /** 手で選び直したものを重ねる。同じ歌詞のくり返しには、同じ種類を当てる */
  function applyEdits(found, edits) {
    edits = edits || {};
    const spread = {};
    found.blocks.forEach(b => { const e = edits[b.key]; if (e && e.kind && !["lastchorus", "cont"].includes(e.kind)) spread[b.fam] = e.kind; });
    return found.blocks.map((b, i) => {
      const e = edits[b.key] || {}, shared = found.basis === "tag" ? null : spread[b.fam];
      let kind = e.kind || (shared && !(shared === "chorus" && b.kind === "lastchorus") ? shared : b.kind);
      if (i === 0 && kind === "cont") kind = "verse"; // 前が無いので、続きにはできない
      const changed = kind !== b.kind;
      return Object.assign({}, b, { kind, edited: !!e.kind, name: changed ? "" : b.name, cues: b.cues.concat(e.cues || []), who: e.who || "", ownCues: e.cues || [], note: e.note || "" });
    });
  }

  /** 歌詞を書き直したあとも、選び直した内容を引きつぐ（数が同じなら、順番で対応させる） */
  function carryEdits(before, after, edits) {
    const out = Object.assign({}, edits);
    if (before.length === after.length) before.forEach((b, i) => { const k = after[i].key; if (edits[b.key] && !after.some(x => x.key === b.key) && !out[k]) { out[k] = edits[b.key]; delete out[b.key]; } });
    return out;
  }

  /* ---------- 歌う人の目印（「男：」「（女）」など） ---------- */
  const PART = /^\s*(?:[(（[［【]\s*)?(男性?|女性?|男女|二人|ふたり|2人|両方|全員)(?:\s*[)）\]］】]\s*[:：]?|\s*[:：])\s*(\S.*)$/;
  const partOf = w => (/^男性?$/.test(w) ? "male" : /^女性?$/.test(w) ? "female" : "both");
  const whoById = id => W.WHO.find(w => w.id === id) || W.WHO[0];

  function renderBody(body, used) {
    let now = "";
    return body.split("\n").map(line => {
      const m = PART.exec(half(line).trim());
      if (!m) return line;
      const who = partOf(m[1]), rest = line.trim().replace(/^[(（[［【]?\s*(?:男性?|女性?|男女|二人|ふたり|[2２]人|両方|全員)\s*[)）\]］】]?\s*[:：]?\s*/, "");
      used.push(who);
      const mark = who === now ? "" : `[${whoById(who).line}]\n`;
      now = who;
      return mark + rest;
    }).join("\n");
  }
  const hasParts = body => body.split("\n").some(l => PART.test(half(l).trim()));

  /* ---------- 見出しの中身 ---------- */
  const cueInfo = (id, DB) => {
    const c = W.CUES.find(x => x.id === id);
    if (c) return { id, label: c.label, text: c.text || "", voice: c.voice || "", only: c.only };
    const f = DB && DB.sectionFX.find(x => x.id === id);
    return { id, label: f ? f.label : id, text: W.FX_CUE[id] || "", voice: "" };
  };
  function whoText(who, voices) {
    const adj = voices.join(", ");
    if (who === "both") return "male and female vocals together" + (adj ? `, ${adj}` : "");
    if (who) return `${adj ? adj + " " : ""}${whoById(who).text}`;
    return adj ? `${adj} vocal` : "";
  }

  /* ============================================================
     区切り → 歌詞欄に入れる文
     ============================================================ */
  function renderLyrics(DB, sel, blocks, opt) {
    opt = opt || {};
    const fxFor = k => (sel.sectionFX && sel.sectionFX[k]) || [], notesFor = k => (sel.sectionNotes && sel.sectionNotes[k]) || [];
    const wants = k => fxFor(k).length + notesFor(k).length > 0;
    const inst = sel.singer === "inst", heads = {}, out = [], usedFx = [], usedWho = [], clash = [], placed = new Set();
    let list = blocks.map(b => Object.assign({}, b));
    const template = !list.length;
    if (template) {
      if (!["intro", "verse", "prechorus", "chorus", "lastchorus", "bridge", "outro"].some(wants)) return { text: "", usedFx, usedWho, missing: [], clash, heads, template: false, needless44: false };
      // 歌詞が無くても、選んだ演出が消えないよう、骨組みだけを作る
      const pre = wants("prechorus") ? ["prechorus"] : [];
      list = ["intro", "verse", ...pre, "chorus", "verse", ...pre, "chorus", "bridge", "lastchorus", "outro"].map(kind => ({ key: "", kind, name: "", cueText: "", cues: [], body: "", ownCues: [], who: "" }));
    }

    const has = k => list.some(b => b.kind === k);
    const blank = kind => ({ key: "", kind, name: "", cueText: "", cues: [], body: "", ownCues: [], who: "" });
    if (!has("intro") && (opt.intro !== false || wants("intro"))) list.unshift(blank("intro"));
    if (!has("outro") && wants("outro")) list.push(blank("outro"));
    const choruses = list.filter(b => b.kind === "chorus" || b.kind === "lastchorus");
    const last = list.filter(b => b.kind === "lastchorus").pop() || (choruses.length > 1 ? choruses[choruses.length - 1] : null);
    if (!has("bridge") && sel.addBridge && wants("bridge")) { const at = last ? list.indexOf(last) : list.length; list.splice(at, 0, blank("bridge")); }

    let verse = 0, meterChanged = false, needless44 = false;
    list.forEach(b => {
      if (b.kind === "cont") { out.push({ head: "", body: renderBody(b.body, usedWho) }); return; }
      const sources = [];
      const kinds = b === last ? ["chorus", "lastchorus"] : b.kind === "lastchorus" ? ["chorus", "lastchorus"] : b.kind === "interlude" && !has("bridge") ? ["bridge"] : [b.kind];
      kinds.forEach(k => { if (wants(k)) placed.add(k); fxFor(k).forEach(id => sources.push({ id, from: `sec:${k}` })); });
      b.cues.forEach(id => sources.push({ id, from: `block:${b.key}` }));
      const cues = []; sources.forEach(s => { if (!cues.some(c => c.id === s.id)) cues.push(Object.assign(cueInfo(s.id, DB), s)); });
      cues.forEach(c => { if (W.FX_CUE[c.id]) usedFx.push(c.id); });
      cues.filter(c => /^meter/.test(c.id)).forEach(c => { if (c.id !== "meter44back") meterChanged = true; else if (!meterChanged) needless44 = true; });
      const label = (W.KINDS.find(k => k.id === b.kind) || {}).label || "";
      W.CUE_CLASH.forEach(([x, y]) => { const a = cues.find(c => c.id === x), z = cues.find(c => c.id === y); if (a && z && !clash.some(c => c.a.id === x && c.b.id === y && c.a.from === a.from && c.b.from === z.from)) clash.push({ where: b.key || b.kind, whereLabel: label, a, b: z }); });

      const sung = !!b.body.trim();
      // 歌がある所の「楽器ソロ」は、歌に重ねず、その後ろに置く
      const after = sung && cues.some(c => c.id === "solo");
      const usable = cues.filter(c => !(c.id === "solo" && (after || /solo/i.test(b.name))) && !(inst && c.only === "vocal"));
      const who = b.who || b.tagWho || ""; // 選び直していなければ、見出しに書いてあった「（女性）」を使う
      if (who && !hasParts(b.body)) usedWho.push(who);
      const text = [whoText(who, usable.filter(c => c.voice).map(c => c.voice)), b.cueText, ...usable.map(c => c.text), ...kinds.flatMap(notesFor), b.note]
        .map(s => String(s || "").trim().replace(/[[\]]/g, "")).filter(Boolean).filter((s, i, l) => l.findIndex(x => x.toLowerCase() === s.toLowerCase()) === i);
      if (b.kind === "verse") verse++;
      const tag = (W.KINDS.find(k => k.id === b.kind) || {}).tag;
      const name = b.name || (b.kind === "verse" ? `Verse ${verse}` : tag), head = `[${name}${text.length ? ": " + text.join(", ") : ""}]`;
      heads[b.key] = head;
      out.push({ head, body: renderBody(b.body, usedWho), after: after ? "[Instrumental Solo]" : "" });
    });

    const top = (opt.meta || []).concat(opt.head || []);
    const text = [top.join("\n"), ...out.map(o => [o.head, o.body, o.after ? "\n" + o.after : ""].filter(Boolean).join("\n"))].filter(Boolean).join("\n\n");
    const missing = template ? [] : DB.sections.concat(W.LAST_CHORUS_ROW).filter(s => wants(s.id) && !placed.has(s.id))
      .map(s => ({ sec: s.id, label: s.label.replace(/\s*[(（].*$/, "").replace("だけ", ""), cues: fxFor(s.id).map(id => cueInfo(id, DB).label).concat(notesFor(s.id)) }));
    return { text, usedFx: [...new Set(usedFx)], usedWho: [...new Set(usedWho)], missing, clash, heads, template, needless44 };
  }

  /** 冒頭の目印（[Genre: …] など）。スタイル欄と同じ内容になるので、ふだんは付けない */
  function metaTags(built, sel) {
    const part = id => built.parts.filter(p => p.id === id), cap = s => s.charAt(0).toUpperCase() + s.slice(1), out = [];
    if (built.gs.length) out.push(`[Genre: ${built.gs.map(g => g.tag).join(", ")}]`);
    if (part("mood")[0]) out.push(`[Mood: ${part("mood")[0].words.map(cap).join(", ")}]`);
    const HIGH = ["energetic", "euphoric", "aggressive", "triumphant"], LOW = ["peaceful", "chill", "cozy", "melancholic", "dreamy", "haunting"];
    let n = 0;
    sel.moods.forEach(m => { n += HIGH.includes(m) ? 1 : LOW.includes(m) ? -1 : 0; });
    if (built.bpm) n += built.bpm >= 130 ? 1 : built.bpm < 85 ? -1 : 0;
    out.push(`[Energy: ${n > 0 ? "High" : n < 0 ? "Low" : "Medium"}]`);
    const inst = part("inst").slice(0, 3).map(p => cap(p.tag));
    if (inst.length) out.push(`[Instrument: ${inst.join(", ")}]`);
    return out;
  }

  /** デュエットの歌い分けの例。1番は女性、2番は男性、サビはふたり。もう選んである所は変えない */
  function suggestWho(blocks, edits) {
    const out = JSON.parse(JSON.stringify(edits || {})); let verse = 0, now = "female";
    blocks.forEach(b => {
      if (b.kind === "verse") { verse++; now = verse % 2 ? "female" : "male"; }
      if (!b.body || b.kind === "cont" || hasParts(b.body)) return;
      const who = /chorus$/.test(b.kind) && b.kind !== "prechorus" ? "both" : b.kind === "prechorus" ? (now === "female" ? "male" : "female") : b.kind === "bridge" || b.kind === "outro" ? "both" : now;
      out[b.key] = Object.assign({}, out[b.key]);
      if (!out[b.key].who && !b.tagWho) out[b.key].who = who;
      if (!Object.keys(out[b.key]).length) delete out[b.key];
    });
    return out;
  }

  const api = { readHeading, kindOfName, detectSections, canSplit, splitBlocks, applyEdits, carryEdits, renderLyrics, metaTags, suggestWho, cueInfo, similarity, hasParts };
  if (node) module.exports = api; else root.KOUBOU_LYRICS = api;
})(typeof window !== "undefined" ? window : globalThis);
