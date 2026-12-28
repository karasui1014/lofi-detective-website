/* ============================================================
   「書いたスタイル」と「Suno の曲ページのスタイル」を比べる（画面にはさわらない）
   ============================================================
   比べるのは文字だけ。音は聴いていない。
   だから「見当たらない」は「効いていない」という意味ではない。画面でも必ずそう書く。 */
(function (root) {
  "use strict";
  const STOP = new Set("a an the and or with of in on at to for by from into over under its it is are be this that very feel style sound song track music vibe like has have featuring features around about blending fused".split(" "));
  const nfkc = s => String(s || "").normalize("NFKC").replace(/[’‘]/g, "'");
  const flat = s => " " + nfkc(s).toLowerCase().replace(/[^a-z0-9#&'\u3040-\u30ff\u4e00-\u9fff]+/g, " ").trim() + " ";
  // 「vocals」と「vocal」、「driving」と「drive」を同じ言葉として見る
  const stem = w => (/^\d/.test(w) || w.length < 5 ? w : w.replace(/'s$/, "").replace(/ies$/, "y").replace(/(?:ing|ed|es|s)$/, "").replace(/e$/, ""));
  const words = s => [...new Set(flat(s).trim().split(" ").filter(w => w && !STOP.has(w)).map(stem))];

  /** 句に分ける。読点・改行・文の終わりで切る。[ ] の中（歌詞の指示）は使わない */
  function pieces(text) {
    const out = [], seen = new Set();
    nfkc(text).replace(/\[[^\]]*\]/g, " ").split(/[,、;；\n]|\.(?=\s|$)|\s[-–—]\s/).forEach(p => {
      const t = p.replace(/^\s*(?:and|with|featuring)\s+/i, "").trim(), k = flat(t).trim(); if (!k || seen.has(k)) return; seen.add(k); out.push(t);
    });
    return out;
  }
  const bpmOf = s => { const m = /(\d{2,3})\s*bpm/i.exec(nfkc(s)); return m ? +m[1] : null; };

  function compareStyles(mine, theirs) {
    const A = pieces(mine), B = pieces(theirs), aFlat = flat(mine), bFlat = flat(theirs), aWords = new Set(words(mine)), bWords = new Set(words(theirs));
    if (!A.length || !B.length) return null;
    const best = (p, list) => { const w = words(p); let top = null, score = 0; list.forEach(x => { const y = new Set(words(x)), n = w.filter(v => y.has(v)).length / Math.max(1, w.length); if (n > score) { score = n; top = x; } }); return { top, score }; };
    const rows = A.map(p => {
      if (bFlat.includes(flat(p))) return { text: p, state: "same" };
      const x = bpmOf(p), y = bpmOf(theirs);
      if (x !== null && y !== null) return x === y ? { text: p, state: "same" } : { text: p, state: "changed", other: `${y} BPM` };
      const w = words(p), hit = w.filter(v => bWords.has(v)).length, b = best(p, B);
      if (w.length && hit === w.length) return { text: p, state: "near", other: b.score >= .5 ? b.top : "" };
      if (b.score >= .5) return { text: p, state: "near", other: b.top };
      return { text: p, state: "none" };
    });
    const used = new Set(rows.map(r => r.other).filter(Boolean));
    const added = B.filter(p => { if (used.has(p) || aFlat.includes(flat(p))) return false; if (bpmOf(p) !== null && bpmOf(mine) !== null && words(p).length <= 5) return false; const w = words(p); return w.length > 0 && w.filter(v => aWords.has(v)).length / w.length < .5; });
    const n = s => rows.filter(r => r.state === s).length, count = { total: rows.length, same: n("same"), near: n("near") + n("changed"), none: n("none"), added: added.length };
    const verdict = count.same === count.total && !count.added ? "same" : (count.same + count.near) / count.total < .3 ? "other" : count.none + count.added >= Math.max(3, count.total * .4) ? "rewritten" : "close";
    return { rows, added, count, verdict };
  }

  const api = { pieces, compareStyles };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.KOUBOU_COMPARE = api;
})(typeof window !== "undefined" ? window : globalThis);
