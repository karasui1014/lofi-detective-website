/* ============================================================
   選んだものの出し入れ（画面にはさわらない）
   ・相談や歌詞の提案の答えを、足す・取り消す
   ・下書き・履歴を読むときに、壊れたものや知らない言葉を取りのぞく
   ・共有リンクにする・リンクから読む
   ============================================================ */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const CORE = node ? require("./prompt-core.js") : root.KOUBOU_CORE;
  const W = node ? require("./prompt-words.js") : root.KOUBOU_WORDS;

  const HISTORY_MAX = 50, MAX = { genres: 2, moods: 3, inst: 5 };
  const has = (list, id) => list.some(x => x.id === id);
  const obj = x => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
  const strs = (x, n, len) => (Array.isArray(x) ? [...new Set(x.filter(v => typeof v === "string" && v.trim() && v.length <= len))].slice(0, n) : []);

  /* ---------- 答えを、足す・取り消す ----------
     答えを変えたとき、前の答えで入ったものが残らないように、「その答えで本当に入った分」を控えておく。
     利用者が自分で選んでいたものは控えに入らないので、取り消しても消えない。 */
  function applyAnswer(sel, key, apply, labels) {
    const got = { moods: [], genres: [], extras: [], one: {} }, missed = [], name = labels || (x => x);
    [["moods", MAX.moods], ["genres", MAX.genres]].forEach(([k, max]) => (apply[k] || []).forEach(v => {
      if (sel[k].includes(v)) return;
      if (sel[k].length >= max) { missed.push(`${name(k, v)}（${k === "moods" ? "ムード" : "ジャンル"}は${max}つまで）`); return; }
      sel[k].push(v); got[k].push(v);
    }));
    [["singer", null, false], ["prod", "none", false], ["key", "none", false], ["era", "none", true], ["dyn", "none", true]].forEach(([k, empty, force]) => {
      const v = apply[k]; if (!v || sel[k] === v) return;
      if (sel[k] !== empty && !force) { missed.push(`${name(k, v)}（先に${name(k, sel[k])}を選んでいるため）`); return; }
      got.one[k] = { from: sel[k], to: v }; sel[k] = v;
    });
    if (apply.extra && !sel.extras.includes(apply.extra)) { sel.extras.push(apply.extra); got.extras.push(apply.extra); }
    sel.answers = Object.assign({}, sel.answers, { [key]: got });
    return { missed, changed: !!(got.moods.length || got.genres.length || got.extras.length || Object.keys(got.one).length) };
  }
  function removeAnswer(sel, key) {
    const got = obj(sel.answers)[key]; if (!got) return false;
    ["moods", "genres", "extras"].forEach(k => { const mine = new Set(got[k] || []); sel[k] = sel[k].filter(v => !mine.has(v)); });
    // そのあと自分で選び直していたら、触らない
    Object.keys(got.one || {}).forEach(k => { if (sel[k] === got.one[k].to) sel[k] = got.one[k].from; });
    sel.answers = Object.assign({}, sel.answers); delete sel.answers[key];
    return true;
  }

  /* ---------- 保存データを、安全に読む ---------- */
  function cleanSelection(DB, raw, secs) {
    const r = obj(raw), out = CORE.createSelection(), I = CORE.allInst(DB), ids = (x, list, n) => strs(x, 99, 60).filter(v => has(list, v)).slice(0, n);
    out.genres = ids(r.genres, DB.genres, MAX.genres); out.moods = ids(r.moods, DB.moods, MAX.moods); out.inst = ids(r.inst, I, MAX.inst);
    [["singer", DB.singers], ["quality", DB.voiceQualities], ["tempoWord", DB.tempoPresets], ["key", DB.keys], ["meter", DB.meters], ["groove", DB.grooves], ["prod", DB.productions], ["era", DB.eras], ["dyn", DB.dynamicsOpts]].forEach(([k, l]) => { if (has(l, r[k])) out[k] = r[k]; });
    const bpm = Math.round(+r.bpm); if (bpm >= 40 && bpm <= 240) out.bpm = bpm; else out.tempoWord = null;
    out.tones = strs(r.tones, 4, 10).filter((v, i, l) => { const t = W.TONES.find(x => x.id === v); return t && !l.slice(0, i).includes(t.clash); });
    if (out.singer === "inst" || !out.singer) out.tones = [];
    if (out.singer === "inst") out.quality = null;
    out.extras = strs(r.extras, 60, 300); out.excludeExtra = strs(r.excludeExtra, 30, 100); out.free = typeof r.free === "string" ? r.free.slice(0, 1000) : "";
    if (typeof r.autoFill === "boolean") out.autoFill = r.autoFill;
    out.addBridge = r.addBridge === true;
    out.sectionFX = {}; out.sectionNotes = {};
    secs.forEach(s => { out.sectionFX[s] = ids(obj(r.sectionFX)[s], DB.sectionFX, 3); const n = strs(obj(r.sectionNotes)[s], 8, 200); if (n.length) out.sectionNotes[s] = n; });
    out.lyricEdits = {};
    Object.keys(obj(r.lyricEdits)).slice(0, 80).forEach(k => {
      const e = obj(r.lyricEdits[k]), c = {}; ["kind", "who", "note"].forEach(x => { if (typeof e[x] === "string" && e[x].length <= 200) c[x] = e[x]; }); const cues = strs(e.cues, 3, 40); if (cues.length) c.cues = cues; if (e.split === true) c.split = true;
      if (Object.keys(c).length) out.lyricEdits[k] = c;
    });
    out.answers = {};
    Object.keys(obj(r.answers)).slice(0, 40).forEach(k => {
      const a = obj(r.answers[k]), one = {}; Object.keys(obj(a.one)).forEach(x => { const o = obj(a.one[x]); if (["singer", "prod", "key", "era", "dyn"].includes(x) && typeof o.to === "string") one[x] = { from: o.from === null || typeof o.from === "string" ? o.from : null, to: o.to }; });
      out.answers[k] = { moods: strs(a.moods, 3, 40), genres: strs(a.genres, 2, 40), extras: strs(a.extras, 5, 300), one };
    });
    return out;
  }

  /** 履歴。壊れていたら broken を返す（呼んだ側が、元の文字を別の場所に取っておく） */
  function parseHistory(raw) {
    if (!raw) return { list: [], broken: false };
    try { const l = JSON.parse(raw); return Array.isArray(l) ? { list: l, broken: false } : { list: [], broken: true }; } catch (e) { return { list: [], broken: true }; }
  }
  const readable = h => !!(h && typeof h === "object" && typeof h.prompt === "string");
  /** 同じ1件かどうか。古い形には id が無いので、日時と中身で見る */
  const sameItem = (a, b) => readable(a) && readable(b) && (a.id || b.id ? a.id === b.id : a.date === b.date && a.prompt === b.prompt);

  /* ---------- 下書きを、書く・消す・さわらない ----------
     タブは2つ以上開かれることがある。以前は、何もしていない空のタブを閉じただけで、
     別のタブで書いた歌詞の下書きを消していた。ここで決めるのは次の2つ。
       ・このタブで何も変えていなければ、保存も削除もしない
       ・空にしたときに消してよいのは、このタブが書いた下書きか、このタブが開いた下書きだけ
     before / now：最後に残したときと、いまの中身（文字にしたもの）　loadedAt：このタブが開いた・残した下書きの時刻 */
  function draftAction(x) {
    if (x.now === x.before) return "none";
    if (!x.empty) return "save";
    return !x.stored || x.stored.tab === x.tab || x.stored.at === x.loadedAt ? "remove" : "none";
  }

  /* ---------- 共有リンク ----------
     入れるのは、選択肢の番号（id）だけ。歌詞・一言・自由に書いた言葉は、1文字も入れない。
     # の後ろはサーバーに送られないので、開いた先の記録にも残らない。 */
  const ONE = [["s", "singer", "singers"], ["q", "quality", "voiceQualities"], ["k", "key", "keys"], ["mt", "meter", "meters"], ["gr", "groove", "grooves"], ["p", "prod", "productions"], ["e", "era", "eras"], ["d", "dyn", "dynamicsOpts"]];
  /** 相談モードや一言で入る、決まった英語。リンクには印だけを入れる */
  const EXTRA = { v: "vocal-forward mix, clear diction", m: "strong memorable melody, catchy hooks", g: "groove-focused, tight rhythm section" };
  function encodeShare(sel, opt) {
    const o = opt || {}, base = CORE.createSelection(), q = ["r=1"], add = (k, v) => { if (v !== null && v !== undefined && v !== "") q.push(`${k}=${encodeURIComponent(v)}`); };
    add("g", sel.genres.join(".")); add("m", sel.moods.join("."));
    ONE.forEach(([k, f]) => { if (sel[f] !== base[f]) add(k, sel[f]); });
    add("vt", (sel.tones || []).join("."));
    add("b", sel.bpm); add("t", sel.bpm ? sel.tempoWord : null); add("c", Object.keys(EXTRA).filter(k => sel.extras.includes(EXTRA[k])).join(".")); add("i", sel.inst.join("."));
    add("x", Object.keys(sel.sectionFX).filter(s => sel.sectionFX[s].length).map(s => [s].concat(sel.sectionFX[s]).join(".")).join("_"));
    add("n", (sel.excludeExtra || []).filter(x => (o.excludes || []).includes(x)).join("."));
    add("w", (o.entries || []).join("."));
    if (!sel.autoFill) add("a", "0"); if (o.version === "sentence") add("v", "s"); if (o.goal === "explore") add("go", "e");
    return "#" + q.join("&");
  }
  /** リンクに入らないものを、日本語で返す（押したあとに知らせる） */
  function notShared(sel, opt) {
    const o = opt || {}, out = [];
    if (o.lyrics) out.push("歌詞"); if (String(sel.free || "").trim()) out.push("自由に追加した言葉");
    if (Object.values(sel.sectionNotes || {}).some(x => x.length)) out.push("曲の途中への英語の指示"); if (Object.keys(sel.lyricEdits || {}).length) out.push("歌詞の区切りの直し");
    if ((sel.excludeExtra || []).some(x => !(o.excludes || []).includes(x))) out.push("除外に足した言葉の一部"); if (o.edited) out.push("手で直した除外");
    return out;
  }
  function decodeShare(DB, hash, secs, opt) {
    const o = opt || {}, q = {};
    String(hash || "").replace(/^#/, "").slice(0, 2000).split("&").forEach(p => { const at = p.indexOf("="); if (at > 0) { try { q[p.slice(0, at)] = decodeURIComponent(p.slice(at + 1)); } catch (e) { /* 壊れた部分は使わない */ } } });
    if (q.r !== "1") return null;
    const l = k => (q[k] ? q[k].split(".") : []), raw = { genres: l("g"), moods: l("m"), inst: l("i"), tones: l("vt"), bpm: q.b, tempoWord: q.t, extras: l("c").map(k => EXTRA[k]), autoFill: q.a !== "0", sectionFX: {}, excludeExtra: l("n").filter(x => (o.excludes || []).includes(x)) };
    ONE.forEach(([k, f]) => { if (q[k]) raw[f] = q[k]; });
    (q.x ? q.x.split("_") : []).forEach(s => { const [id, ...fx] = s.split("."); if (secs.includes(id)) raw.sectionFX[id] = fx; });
    const sel = cleanSelection(DB, raw, secs), entries = l("w").filter(x => (o.entries || []).includes(x)).slice(0, 30);
    const base = CORE.createSelection(), empty = !entries.length && !sel.genres.length && !sel.moods.length && !sel.inst.length && !sel.bpm && !sel.extras.length && !sel.excludeExtra.length && ONE.every(([, f]) => sel[f] === base[f]) && Object.values(sel.sectionFX).every(x => !x.length);
    return empty ? null : { sel, entries, version: q.v === "s" ? "sentence" : "tags", goal: q.go === "e" ? "explore" : "exact" };
  }

  const api = { HISTORY_MAX, applyAnswer, removeAnswer, cleanSelection, parseHistory, draftAction, readable, sameItem, encodeShare, decodeShare, notShared };
  if (node) module.exports = api; else root.KOUBOU_PICKS = api;
})(typeof window !== "undefined" ? window : globalThis);
