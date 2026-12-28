/* ============================================================
   スタイルプロンプト工房 - 入口と、出し入れの画面
   「どんな曲にしたい？」・1つ前に戻す・自動の下書き・履歴・共有リンク・Suno のスタイルとの見比べ
   読み取りは wish-core.js、保存データの確かめは picks-core.js、見比べは compare-core.js。

   約束：
     ・利用者が書いたもの（歌詞・自由に追加した言葉・手で直した文）を、黙って消さない。
     ・大きく入れ替えるときは、先に丸ごと控えを取り、「前の選択に戻す」を出す。
     ・保存は、この端末の中だけ。共有リンクに、歌詞と書いた文は入れない。
   ============================================================ */
"use strict";

const WISH = KOUBOU_WISH, COMPARE = KOUBOU_COMPARE;
const SECS = SECTION_ROWS.map(s => s.id);
const DRAFT_KEY = "style-koubou:draft:v1", LS_KEY = "sunoKoubouHistory", BROKEN_KEY = "style-koubou:history-broken";
const MY_TAB = Math.random().toString(36).slice(2); // どのタブが書いた下書きか
/** 除外の言葉のうち、共有リンクに入れてよいもの（表にある楽器とジャンルの名前だけ） */
const SAFE_EXCLUDES = [...new Set([...Object.values(KOUBOU_WISH_WORDS.PLAIN), ...Object.values(KOUBOU_WISH_WORDS.PLAIN_GEN), ...LIST.genres.map(g => g.tag), "rap"])];

/** wish：最後に「作る」を押した一言と、その読み取り */
const start = { mode: "wish", wish: null, genre: null, undo: null, ready: false, seen: false, more: false };
view.wishFree = [];

const clone = x => JSON.parse(JSON.stringify(x));
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const btn = (text, cls, onClick) => { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", onClick); return b; };
const calm = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
const wide = () => window.matchMedia("(min-width: 1100px)").matches;

/* ============================================================
   控えを取る・控えから戻す
   ============================================================ */
function snapshot() {
  // mine：作り直しで入れ替わった、手で直した文。「戻す」を出している間だけ控える
  const edit = (id, back) => { const e = $(id); return { value: e.value, made: e.dataset.made || "", mine: $(back).hidden ? "" : e.dataset.mine || "" }; };
  return {
    v: 1, state: clone(state), lyrics: $("#lyrics-input").value, text: $("#wish-input").value,
    wish: start.wish && start.wish.text, genre: start.genre, wishFree: [...view.wishFree], mode: start.mode,
    view: { version: view.version, goal: view.goal, plan: view.plan, intro: view.intro, meta: view.meta },
    exclude: edit("#exclude-output", "#restore-exclude"), styled: edit("#styled-lyrics", "#restore-lyrics"), added: techState.added.map(a => a.id)
  };
}
const hasPicks = snap => !!(snap && CORE.buildParts(LIST, snap.state, {}).parts.length);
const isEmpty = snap => !hasPicks(snap) && !snap.lyrics.trim() && !snap.text.trim() && !snap.state.free.trim();

function restore(raw) {
  const s = raw && typeof raw === "object" ? raw : {}, str = (x, n) => (typeof x === "string" ? x.slice(0, n) : ""), v = s.view || {};
  Object.assign(state, PICKS.cleanSelection(LIST, s.state, SECS));
  $("#lyrics-input").value = str(s.lyrics, 60000);
  $("#wish-input").value = str(s.text, 600);
  view.found = view.cut = null; view.wishFree = Array.isArray(s.wishFree) ? s.wishFree.filter(x => typeof x === "string") : [];
  view.version = v.version === "sentence" ? "sentence" : "tags"; view.goal = v.goal === "explore" ? "explore" : "exact";
  view.plan = ["free", "paid"].includes(v.plan) ? v.plan : ""; view.intro = v.intro !== false; view.meta = v.meta === true;
  $("#intro-toggle").checked = view.intro; $("#meta-toggle").checked = view.meta;
  start.genre = LIST.genres.some(g => g.id === s.genre) ? s.genre : null;
  start.wish = str(s.wish, 600) ? { text: str(s.wish, 600), plan: WISH.planWish(LIST, str(s.wish, 600), { genre: start.genre }) } : null;
  [["#exclude-output", "#restore-exclude"], ["#styled-lyrics", "#restore-lyrics"]].forEach(([t, b]) => { const e = $(t); e.value = ""; delete e.dataset.made; delete e.dataset.mine; $(b).hidden = true; });
  restoreAdded(Array.isArray(s.added) ? s.added.filter(x => typeof x === "string") : []);
  setMode(["wish", "recipe", "consult"].includes(s.mode) ? s.mode : "wish");
  redraw();
  // 手で直してあった欄を戻す。作った文が変わっていたら、消さずに「戻す」を出す
  if (view.generated) [["#exclude-output", "#restore-exclude", s.exclude], ["#styled-lyrics", "#restore-lyrics", s.styled]].forEach(([t, b, x]) => {
    if (!x || typeof x.value !== "string") return;
    const e = $(t), keep = text => { if (text && e.value !== text) { e.dataset.mine = text; $(b).hidden = false; } };
    keep(str(x.mine, 60000)); // 前に直した文を、まだ戻せるようにしておく
    if (x.value === x.made || !x.value) return;
    if (e.dataset.made === x.made) { e.value = x.value; e.dispatchEvent(new Event("input")); } else keep(x.value);
  });
}

/** 選択が大きく変わったあと、画面の全部を合わせる */
function redraw() {
  syncInputs();
  refresh();
  renderAdded();
  if (view.editorOpen) { if ($("#lyrics-input").value.trim()) renderSectionEditor(); else { view.editorOpen = false; $("#section-editor").hidden = true; } }
}

/** 選択を丸ごと入れ替える。歌詞・自由に書いた言葉・辞典から足したものは残す */
function swapSelection(part, label) {
  const before = snapshot(), made = new Set(view.wishFree), mine = CORE.splitPieces(state.free).filter(x => !made.has(x));
  const dict = techState.added.filter(a => a.kind === "text"), wishFree = part.free || [];
  const next = Object.assign(CORE.createSelection(), { autoFill: state.autoFill, lyricEdits: state.lyricEdits }, clone(part), { answers: {} });
  next.free = wishFree.concat(mine).join(", ");
  next.extras = (part.extras || []).concat(dict.map(a => a.text).filter(t => !(part.extras || []).includes(t)));
  next.sectionFX = {}; SECS.forEach(s => { next.sectionFX[s] = [...((part.sectionFX || {})[s] || [])]; });
  Object.assign(state, next);
  view.wishFree = wishFree;
  start.wish = null; start.genre = null;
  redraw();
  const kept = [dict.length ? `辞典から足した${dict.length}件` : "", mine.length ? "自由に追加した言葉" : ""].filter(Boolean);
  offerUndo(before, label + (kept.length ? `${kept.join("と")}は、そのまま残しています。` : ""));
}

/* ---------- 1つ前に戻す ---------- */
function offerUndo(before, text) {
  const same = before.lyrics === $("#lyrics-input").value && before.text === $("#wish-input").value;
  if (isEmpty(before) || (!hasPicks(before) && same)) { hideUndo(); toast(text.split("。")[0]); return; } // 戻す中身が無い
  start.undo = before; start.undoLyrics = before.lyrics !== $("#lyrics-input").value; // 歌詞まで入れ替えたときだけ、歌詞も戻す
  $("#undo-text").textContent = text;
  $("#undo-btn").textContent = "↩ 前の選択に戻す";
  $("#undo-bar").hidden = false;
}
function hideUndo() { start.undo = null; $("#undo-bar").hidden = true; }
function doUndo() {
  if (!start.undo) return;
  const now = snapshot();
  // 「選択」の入れ替えなら、そのあとに書いた歌詞は消さない
  const back = start.undoLyrics || now.lyrics === start.undo.lyrics ? start.undo
    : { ...start.undo, lyrics: now.lyrics, styled: now.styled, state: { ...start.undo.state, lyricEdits: now.state.lyricEdits } };
  restore(back);
  start.undo = now;
  $("#undo-text").textContent = "入れ替えました。";
  $("#undo-btn").textContent = "↪ もう一度入れ替える";
  toast("前の選択に戻しました");
}

/* ============================================================
   はじめ方（書く・レシピ・質問）
   ============================================================ */
function setMode(mode) {
  start.mode = mode;
  picked("[data-mode]", "mode", mode);
  $("#mode-wish").hidden = mode !== "wish"; $("#recipe-panel").hidden = mode !== "recipe"; $("#consult-panel").hidden = mode !== "consult";
}

function runWish(text, genre) {
  const t = text.trim();
  if (!t) { toast("どんな曲にしたいかを、書いてください"); $("#wish-input").focus(); return; }
  const plan = WISH.planWish(LIST, t, { genre });
  if (plan.empty) { // 何も読めなかったときは、いまの選択に触らない
    start.wish = { text: t, plan }; start.genre = null; renderWish(); saveSoon();
  } else {
    const { free, ...rest } = plan.sel;
    swapSelection({ ...rest, free }, "書いた内容で作りました。");
    start.wish = { text: t, plan }; start.genre = genre || null;
    renderWish(); saveNow();
  }
  $("#wish-result").scrollIntoView({ behavior: calm(), block: wide() ? "nearest" : "start" });
}

/** その読み取りが、いまの選択にまだ残っているか（ほかの所で変えたら、カードからも消す） */
function stillOn(r) {
  if (r.kind === "genre") return state.genres.includes(r.value);
  if (r.kind === "mood") return state.moods.includes(r.value);
  if (r.kind === "inst") return state.inst.includes(r.value);
  if (r.kind === "tone") return state.tones.includes(r.value);
  if (r.kind === "tempo") return state.bpm === r.value;
  if (r.kind === "extra") return state.extras.includes(r.value);
  if (r.kind === "free") return CORE.splitPieces(state.free).includes(r.value);
  return state[r.kind] === r.value;
}
function dropRow(r) {
  const out = k => { state[k] = state[k].filter(x => x !== r.value); };
  if (r.kind === "genre") out("genres"); else if (r.kind === "mood") out("moods"); else if (r.kind === "inst") out("inst"); else if (r.kind === "tone") out("tones"); else if (r.kind === "extra") out("extras");
  else if (r.kind === "tempo") { state.bpm = null; state.tempoWord = null; }
  else if (r.kind === "free") { state.free = CORE.splitPieces(state.free).filter(x => x !== r.value).join(", "); view.wishFree = view.wishFree.filter(x => x !== r.value); }
  else if (r.kind === "singer") { state.singer = null; state.quality = null; state.tones = []; }
  else state[r.kind] = CORE.createSelection()[r.kind];
  redraw(); // 残っているかは onRender が見て、カードを描き直す
}

const quote = l => l.map(w => `「${w}」`).join("");
function wishRows(title, note, rows) {
  const box = el("div", "read-group"); box.append(el("h3", "", title)); if (note) box.append(el("p", "panel-note", note));
  const ul = el("ul", "read-list");
  rows.forEach(r => {
    const li = el("li"), main = el("div");
    main.append(el("span", "read-kind", r.kindLabel), el("strong", "", r.label));
    if (r.free && r.value !== r.label) main.append(el("small", "", `スタイルに入れた英語：${r.value}`)); // 似た音と取り違えていないか、見て分かるように
    if (r.words.length) main.append(el("small", "", r.staple ? "音の土台として" : `${quote(r.words)}から`));
    const x = btn("×", "x-btn", () => dropRow(r)); x.setAttribute("aria-label", `${r.kindLabel}の「${r.label}」を外す`);
    li.append(main, x); ul.append(li);
  });
  box.append(ul); return box;
}
function plainList(title, note, items) {
  const box = el("div", "read-group"), ul = el("ul", "plain-list"); if (title) box.append(el("h3", "", title)); if (note) box.append(el("p", "panel-note", note));
  items.forEach(([a, b]) => { const li = el("li"); li.append(el("strong", "", a)); if (b) li.append(el("span", "", b)); ul.append(li); });
  box.append(ul); return box;
}

function renderWish() {
  const box = $("#wish-result"), w = start.wish;
  box.hidden = !w; $("#wish-examples").hidden = !!w && !w.plan.empty;
  if (!w) { box.innerHTML = ""; return; }
  const p = w.plan, focus = box.contains(document.activeElement);
  box.innerHTML = "";
  if (p.empty) {
    const hint = p.unused.concat(p.info);
    box.append(el("h3", "read-head", "音の手がかりを、読み取れませんでした"), el("p", "panel-note", "ジャンル（ポップ・ロックなど）、気分（切ない・元気など）、声、楽器のどれかを足してください。下の例や「レシピから」も使えます。いまの選択は、変えていません。"));
    if (hint.length) box.append(plainList("", "", hint.map(u => [`「${u.word}」`, u.why])));
    return;
  }
  const sure = p.rows.filter(r => !r.weak && stillOn(r)), weak = p.rows.filter(r => r.weak && stillOn(r));
  const flow = p.flow.filter(f => f.secs.some(s => (state.sectionFX[s] || []).length || (state.sectionNotes[s] || []).length)), out = p.out.filter(o => state.excludeExtra.includes(o.en));

  if (view.last && view.last.built.parts.length && !wide()) { // スマホでは、できた文をその場で見せる（PC は右に出ている）
    const now = el("div", "mini-out"); now.append(el("p", "mini-text", view.last[view.version]));
    const row = el("div", "btn-row"); row.append(btn("📋 スタイルをコピー", "btn main", () => $("#copy-style").click()));
    box.append(el("h3", "read-head", "できました"), now, row);
  }
  if (!state.genres.length) {
    box.append(el("h3", "read-head", "ジャンルが、まだ決まっていません"), el("p", "panel-note", "1つ選ぶと、速さや楽器もそろって、Suno に伝わりやすくなります。"), genreChips(p.alts));
  }
  if (sure.length) box.append(wishRows("読み取ったこと", "", sure));
  if (flow.length) box.append(plainList("曲の途中の指示", flowNote(flow), flow.map(f => [f.label, f.items.map(i => i.label).join("・")])));
  if (out.length) box.append(plainList("入れない音", "除外欄に入れました。", out.map(o => [`「${o.word}」`, o.en])));
  if (weak.length) {
    const g = wishRows("書いていなかったので、仮に決めたこと", "違っていたら × で外すか、下の「くわしく変える」で選び直してください。", weak);
    if (weak.some(r => r.kind === "genre") && p.alts.length) g.append(el("p", "panel-note", "ジャンルは、ほかにこんな案もあります。"), genreChips(p.alts));
    box.append(g);
  }
  const adds = p.adds.filter(v => !state.inst.includes(v) && state.inst.length < 5);
  if (adds.length) { const row = el("div", "chip-row"); adds.forEach(v => row.append(btn(`＋ ${CORE.shortLabel(findInst(v).label)}`, "chip", () => { state.inst.push(v); redraw(); }))); box.append(el("p", "panel-note", "足すなら："), row); }

  const left = p.unread.map(u => [`「${u.word}」`, u.why || ""]), unused = p.unused.concat(p.info).map(u => [`「${u.word}」`, u.why]);
  if (left.length) box.append(plainList("読み取れなかった言葉", "歌詞の題材なら、歌詞に書くと伝わります。音のことなら、別の言い方を試すか、下の「くわしく変える」で選んでください。", left));
  if (unused.length) box.append(plainList("読んだけれど、入れていない言葉", "", unused));
  if (focus) box.focus({ preventScroll: true });
}
/** 入れた所を伝える。歌詞に、その区切りが見つからなくて入っていないものは、入れたと言わない */
function flowNote(flow) {
  const missing = view.last ? view.last.lyrics.missing.filter(m => flow.some(f => f.secs.includes(m.sec))) : [], secs = missing.map(m => m.sec);
  const all = missing.length && flow.every(f => f.secs.every(s => secs.includes(s)));
  return (all ? "" : "「歌詞欄に貼る」の文の中に入れました。") + (missing.length ? `${missing.map(m => m.label).join("・")}は、歌詞に見つからないので、まだ入っていません。「歌詞」のタブで、区切りの種類を選んでください。` : "");
}
function genreChips(ids) {
  const row = el("div", "chip-row");
  ids.forEach(id => row.append(btn(findGenre(id).label, "chip", () => { $("#wish-input").value = start.wish.text; runWish(start.wish.text, id); })));
  return row;
}

/* ============================================================
   自動の下書き
   ============================================================ */
let saveTimer = null;
const kept = { text: "", at: 0 }; // 最後に残した（または開いた）中身と、その時刻
const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 500); };
function saveNow() {
  clearTimeout(saveTimer);
  if (!start.ready) return;
  const snap = snapshot(), now = JSON.stringify(snap), at = Date.now();
  try {
    const todo = PICKS.draftAction({ before: kept.text, now, empty: isEmpty(snap), stored: readDraft(), tab: MY_TAB, loadedAt: kept.at });
    if (todo === "none") return;
    if (todo === "remove") localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify(Object.assign(snap, { tab: MY_TAB, at })));
    kept.text = now; kept.at = at;
  } catch { if (!start.saveFailed) { start.saveFailed = true; toast("この端末に、下書きを残せませんでした。閉じると消えます"); } }
}
function readDraft() {
  try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); return d && typeof d === "object" && d.v === 1 ? d : null; } catch { return null; }
}
function draftNote(text, label, act) {
  const n = $("#draft-note"); n.innerHTML = ""; n.hidden = !text; if (!text) return;
  n.append(document.createTextNode(text)); if (label) n.append(btn(label, "text-btn", act));
}
/** ほかのタブで書いた続きを、この画面で開く。いまの中身は「戻す」で戻れる */
function openOtherDraft() {
  const d = readDraft();
  if (!d || d.tab === MY_TAB) { toast("下書きは、もうこの画面の内容に変わっています"); draftNote(""); return; }
  const before = snapshot();
  restore(d); draftNote(""); offerUndo(before, "ほかのタブの続きを開きました。"); saveNow();
}
/** 選択も歌詞も消して、最初から。保存した履歴は残す */
function startOver() {
  if (!confirm("書いた内容・歌詞・選択を消して、最初から始めますか？\n保存した履歴は残ります。")) return;
  const before = snapshot();
  resetState(); clearStart(); $("#lyrics-input").value = ""; view.found = view.cut = null; view.editorOpen = false; $("#section-editor").hidden = true;
  redraw(); setMode("wish"); offerUndo(before, "まっさらにしました。"); draftNote(""); saveNow();
}
function clearStart() { start.wish = null; start.genre = null; $("#wish-input").value = ""; techState.added = []; renderAdded(); renderWish(); }

/* ============================================================
   履歴
   ============================================================ */
function readHistory() {
  let raw = null; try { raw = localStorage.getItem(LS_KEY); } catch { return []; }
  const { list, broken } = PICKS.parseHistory(raw);
  // 読めない履歴は、上書きして失う前に、元の文字のまま取っておく
  if (broken) try { if (!localStorage.getItem(BROKEN_KEY)) localStorage.setItem(BROKEN_KEY, raw); } catch { /* 取っておけなくても、画面は動かす */ }
  return list;
}
function writeHistory(list) { try { localStorage.setItem(LS_KEY, JSON.stringify(list)); return true; } catch { toast("この端末に保存できませんでした。空き容量か、プライベートモードでないかを確かめてください"); return false; } }

function saveHistory() {
  if (!view.generated) return;
  refresh(); // 選んだ直後に押しても、いまの選択で残るように
  const list = readHistory(), snap = snapshot(), labels = pickedLabels();
  if (list.length >= PICKS.HISTORY_MAX && !confirm(`履歴は${PICKS.HISTORY_MAX}件までです。いちばん古い1件を消して、保存しますか？`)) return;
  const styled = $("#styled-lyrics-body").hidden ? "" : $("#styled-lyrics").value;
  list.unshift({
    date: new Date().toLocaleString("ja-JP"), prompt: view.last[view.version], exclude: $("#exclude-output").value, // ここまでが、これまでの形
    id: Date.now().toString(36) + MY_TAB.slice(0, 4), title: ((start.wish && !start.wish.plan.empty && start.wish.text) || labels.slice(0, 4).join("・")).slice(0, 60), lyrics: styled, model: FACTS ? FACTS.suno.models.latest : "", snap
  });
  if (!writeHistory(list.slice(0, PICKS.HISTORY_MAX))) return;
  renderHistory();
  toast("履歴に保存しました📁");
}
function removeHistory(item) {
  if (!confirm("この履歴を消しますか？ 元に戻せません。")) return;
  const list = readHistory(), at = list.findIndex(x => PICKS.sameItem(x, item)); // 別のタブで増えていてもずれないように、読み直してから探す
  if (at < 0) { renderHistory(); toast("この履歴は、もうありません"); return; }
  list.splice(at, 1); if (writeHistory(list)) { renderHistory(); toast("履歴を1件消しました"); }
}
function openHistory(item) {
  const before = snapshot(), snap = clone(item.snap);
  const keep = !String(snap.lyrics || "").trim() && before.lyrics.trim(); if (keep) snap.lyrics = before.lyrics; // 歌詞の無い履歴で、いまの歌詞を消さない
  restore(snap);
  offerUndo(before, `履歴「${item.title || item.date}」を開きました。${keep ? "いま入っている歌詞は、そのまま残しています。" : ""}`);
  $("#start-panel").scrollIntoView({ behavior: calm(), block: "start" });
}
function renderHistory() {
  const list = readHistory().filter(PICKS.readable), box = $("#history-list");
  $("#history-panel").hidden = !list.length; box.innerHTML = "";
  list.slice(0, start.more ? 99 : 5).forEach(h => {
    const item = el("div", "history-item"), row = el("div", "history-actions"), full = h.snap && typeof h.snap === "object";
    if (h.title) item.append(el("strong", "history-title", String(h.title)));
    item.append(el("time", "", String(h.date || "")), el("p", "", h.prompt));
    if (full) row.append(btn("開く", "", () => openHistory(h)));
    if (h.prompt) row.append(btn("スタイルをコピー", "", () => copyText(h.prompt, "スタイルをコピーしました")));
    if (h.exclude) row.append(btn("除外をコピー", "", () => copyText(String(h.exclude), "除外をコピーしました")));
    if (h.prompt) row.append(btn("比べる", "", () => fillCompare(h.prompt)));
    row.append(btn("消す", "", () => removeHistory(h)));
    item.append(row); if (!full) item.append(el("p", "panel-note", "前の版で保存した履歴です。選んだ内容は残っていないので、コピーだけできます。"));
    box.append(item);
  });
  if (!start.more && list.length > 5) box.append(btn(`ほかの${list.length - 5}件も見る`, "btn sub wide-btn", () => { start.more = true; renderHistory(); }));
}

/* ============================================================
   共有リンク
   ============================================================ */
const shareOpt = () => ({ excludes: SAFE_EXCLUDES, entries: techState.added.map(a => a.id), version: view.version, goal: view.goal, lyrics: $("#lyrics-input").value.trim(), edited: $("#exclude-output").value !== ($("#exclude-output").dataset.made || "") });
function makeShare() {
  const opt = shareOpt(), url = location.href.split("#")[0].split("?")[0] + PICKS.encodeShare(state, opt), not = PICKS.notShared(state, opt);
  $("#share-url").value = url;
  $("#share-note").textContent = `選んだ内容だけのリンクです。${not.length ? `${not.join("・")}は入っていません。` : ""}開いた人の画面に、同じ選択が出ます。`;
  $("#share-box").hidden = false;
  copyText(url, "共有リンクをコピーしました");
}
/** 開いたリンクに設定が入っていたら、すぐには使わず、中身を見せてから聞く */
function checkShare() {
  if (!/^#r=/.test(location.hash)) return;
  const got = PICKS.decodeShare(LIST, location.hash, SECS, { excludes: SAFE_EXCLUDES, entries: allEntries().map(e => e.id) }), bar = $("#shared-bar");
  const clear = () => { bar.hidden = true; history.replaceState(null, "", location.pathname + location.search); };
  bar.innerHTML = ""; bar.hidden = false;
  if (!got) { bar.append(el("p", "", "共有リンクの中身を読み取れませんでした。リンクが途中で切れていないか、確かめてください。"), btn("閉じる", "btn sub", clear)); return; }
  const labels = pickedLabels(got.sel).concat(got.sel.extras.length ? `追加の指示×${got.sel.extras.length}` : [], got.entries.length ? `辞典の表現×${got.entries.length}` : []), row = el("div", "btn-row");
  row.append(btn("この設定で開く", "btn main", () => {
    clear();
    const before = snapshot(), part = got.sel; swapSelection(part, "共有された設定を開きました。");
    view.version = got.version; view.goal = got.goal;
    got.entries.map(findEntryById).forEach(e => { if (e && !techState.added.some(a => a.id === e.id)) pushEntry(e); });
    redraw(); if (!isEmpty(before)) start.undo = before; saveNow();
    generate();
  }), btn("使わない", "btn sub", clear));
  bar.append(el("p", "", `共有された設定が届いています：${labels.join(" / ")}`), row);
}

/* ============================================================
   Suno のスタイルと見比べる
   ============================================================ */
const VERDICT = {
  same: "同じ内容です。書いたとおりに届いています。",
  close: "だいたい同じです。",
  rewritten: "言葉が、いくつか変わっています。Suno の Variety が 0（Off）以外だと、スタイルの言葉を書き換えて違う案を出すと、公式が説明しています。書いたとおりに作りたいときは、Variety を 0 にしてください。",
  other: "ほとんど違う内容です。別の曲のスタイルを貼っていないか、確かめてください。"
};
function fillCompare(text) {
  const p = $("#compare-panel"), mine = $("#compare-mine");
  if (mine.value.trim() && mine.value !== text && !confirm("「自分が書いたスタイル」の欄を、入れ替えますか？")) return;
  mine.value = text; p.open = true; $("#compare-result").hidden = true;
  p.scrollIntoView({ behavior: calm(), block: "start" });
}
function runCompare() {
  const box = $("#compare-result"), r = COMPARE.compareStyles($("#compare-mine").value, $("#compare-theirs").value);
  if (!r) { toast("2つの欄の両方に、スタイルを貼ってください"); return; }
  const ja = new Map(); if (view.last) view.last.built.parts.forEach(p => ja.set(p.tag.toLowerCase(), p.ja));
  const mean = t => { const j = ja.get(t.toLowerCase()); return j ? `（${j}）` : ""; };
  const lines = s => r.rows.filter(x => s.includes(x.state));
  box.innerHTML = ""; box.hidden = false;
  box.append(el("h3", "read-head", `${r.count.total}個のうち、同じ ${r.count.same}・近い言葉で残っている ${r.count.near}・見当たらない ${r.count.none}`), el("p", "", VERDICT[r.verdict]));
  const none = lines(["none"]), near = lines(["near", "changed"]), same = lines(["same"]);
  if (none.length) box.append(plainList("見当たらない言葉", "文字として見当たらないだけです。曲に効いていないとは限りません。聴いて、足りないと感じたものだけを足してください。", none.map(x => [x.text, mean(x.text)])));
  if (near.length) box.append(plainList("言い方が変わった言葉", "", near.map(x => [x.text + mean(x.text), x.other ? `→ ${x.other}` : "→ 別の並びで入っています"])));
  if (r.added.length) box.append(plainList("書いていないのに、足されている言葉", "気に入った言葉は、次に作るときの「自由に追加」に入れられます。", r.added.map(x => [x, ""])));
  if (same.length) { const d = el("details", "fold"), s = el("summary", "", `同じ言葉（${same.length}）`); d.append(s, plainList("", "", same.map(x => [x.text, mean(x.text)]))); box.append(d); }
  box.scrollIntoView({ behavior: calm(), block: "nearest" });
}

/* ============================================================
   描画のたびに呼ばれるもの
   ============================================================ */
function onRender() {
  if (!start.ready) return;
  if (!start.wish || !start.wish.plan.empty) renderWish(); // レシピなどに変えたときは、前の読み取りを片づける
  if (!$("#share-box").hidden) $("#share-box").hidden = true; // 選び直したら、前のリンクは古い
  const bar = $("#generate-bar"); bar.hidden = !view.generated;
  barLabel();
  document.body.classList.toggle("made", view.generated);
  saveSoon();
}

/** 下のボタン。結果が見えていて、スタイルがあるときは、そのままコピーに使える */
const canCopy = () => start.seen && !!(view.last && view.last.built.parts.length);
function barLabel() { $("#generate-btn").textContent = canCopy() ? "📋 スタイルをコピー" : "✨ できた一式を見る"; }

function initStart() {
  const row = $("#wish-example-chips");
  WISH.EXAMPLES.forEach(t => row.append(btn(t, "chip example-chip", () => { $("#wish-input").value = t; runWish(t); })));
  $$("[data-mode]").forEach(b => b.addEventListener("click", () => { setMode(b.dataset.mode); saveSoon(); }));
  $("#wish-result").tabIndex = -1;
  $("#wish-btn").addEventListener("click", () => runWish($("#wish-input").value));
  $("#wish-input").addEventListener("input", saveSoon);
  $("#wish-input").addEventListener("keydown", e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.isComposing) { e.preventDefault(); runWish(e.target.value); } });
  $("#undo-btn").addEventListener("click", doUndo);
  $("#save-history").addEventListener("click", saveHistory);
  $("#share-btn").addEventListener("click", makeShare);
  $("#share-url").addEventListener("focus", e => e.target.select());
  $("#reset-btn").addEventListener("click", () => {
    const before = snapshot(); resetState(); clearStart(); redraw();
    offerUndo(before, "選択をリセットしました。歌詞は残しています。"); $("#start-panel").scrollIntoView({ behavior: calm(), block: "start" });
  });
  $("#compare-btn").addEventListener("click", runCompare);
  $("#compare-fill").addEventListener("click", () => { if (view.last && view.last[view.version]) fillCompare(view.last[view.version]); else toast("まだスタイルができていません"); });
  ["#exclude-output", "#styled-lyrics", "#lyrics-input"].forEach(id => $(id).addEventListener("input", saveSoon));
  $$("[data-version],[data-goal],[data-plan]").forEach(b => b.addEventListener("click", () => { if (start.wish && !start.wish.plan.empty) renderWish(); saveSoon(); }));

  // 下のボタン：結果が見えているときは、そのままコピーできるようにする
  const old = $("#generate-btn"), fresh = old.cloneNode(true); old.replaceWith(fresh);
  fresh.addEventListener("click", () => (canCopy() ? $("#copy-style").click() : generate()));
  // コピーのボタンそのものが見えているときは、同じボタンが2つ並ぶので、下のほうを引っこめる
  if ("IntersectionObserver" in window) new IntersectionObserver(l => $("#generate-bar").classList.toggle("off", l[l.length - 1].isIntersecting), { rootMargin: "0px 0px -90px 0px" }).observe($("#copy-style"));
  if ("IntersectionObserver" in window) new IntersectionObserver(l => { start.seen = l[l.length - 1].isIntersecting; barLabel(); }, { rootMargin: "-30% 0px -20% 0px" }).observe($("#output-panel"));

  if (FACTS) $("#facts-line").textContent = `Suno ${FACTS.suno.models.latest} に対応（${checkedText().split("。")[0]}${FACTS.isStale(FACTS.suno.checkedAt) ? "。90日を過ぎたので、変わっているかもしれません" : ""}）。`; // 古くなったら、開いてすぐの所でもことわる

  const draft = readDraft();
  if (draft) { restore(draft); kept.at = draft.at; draftNote("前回の続きから始めています。", "まっさらにする", startOver); } else setMode("wish");
  start.ready = true;
  renderHistory(); renderWish(); render(); kept.text = JSON.stringify(snapshot()); checkShare();

  window.addEventListener("hashchange", checkShare);
  window.addEventListener("resize", () => { if (start.wide !== wide()) { start.wide = wide(); renderWish(); } });
  window.addEventListener("pagehide", saveNow);
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveNow(); });
  window.addEventListener("storage", e => {
    if (e.key === LS_KEY) renderHistory();
    if (e.key === DRAFT_KEY && e.newValue) draftNote("ほかのタブでも、このツールを開いています。自動の下書きは、最後にさわったほうだけが残ります。この画面の内容を残したいときは「履歴に保存」を押してください。", "ほかのタブの続きを、ここで開く", openOtherDraft);
  });
}

/* app.js と techniques.js の準備が終わってから走らせる */
document.addEventListener("DOMContentLoaded", () => setTimeout(initStart, 0));
