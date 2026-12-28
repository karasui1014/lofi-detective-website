/* ============================================================
   スタイルプロンプト工房 - 画面
   文の組み立ては prompt-core.js（スタイル・除外・設定・矛盾）と lyrics-core.js（歌詞の区切り）。
   ここは、選択を受け取って、結果を見せるだけにする。
   ============================================================ */
"use strict";

const CORE = KOUBOU_CORE, LYRICS = KOUBOU_LYRICS, WORDS = KOUBOU_WORDS;
const FACTS = window.STUDIO_FACTS || null; // 版・上限・確認日。読めなかったときも、画面は動くようにする
const LIMITS = (FACTS && FACTS.suno.limits) || WORDS.SUNO_NOTES.fallbackLimits;
const SECTION_ROWS = DB.sections.flatMap(s => (s.id === "chorus" ? [s, WORDS.LAST_CHORUS_ROW] : [s]));

/* ---------- 状態 ----------
   state：選んだもの（組み立ての部品にそのまま渡す）　view：画面だけのこと */
const state = CORE.createSelection();
SECTION_ROWS.forEach(s => { state.sectionFX[s.id] = []; });
const view = {
  generated: false,   // 生成ボタンを押したか
  stale: false,       // 生成後に選択が変わったか
  last: null,         // いま画面に出している結果（履歴はこれを保存する）
  version: "tags",    // タグ版 / 文章版
  goal: "exact", plan: "",
  found: null,        // 歌詞の区切り（選び直す前）
  editorOpen: false, intro: true, meta: false
};

const $  = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

/* ---------- ヘルパー ---------- */
const findGenre = (id) => DB.genres.find(g => g.id === id);
const findMood  = (id) => DB.moods.find(m => m.id === id);
const allInstruments = DB.instrumentGroups.flatMap(g => g.items);
const findInst  = (id) => allInstruments.find(i => i.id === id);

function toggleArr(arr, val, max) {
  const i = arr.indexOf(val);
  if (i >= 0) { arr.splice(i, 1); return true; }
  if (arr.length >= max) return false;
  arr.push(val);
  return true;
}

/* ============================================================
   UI構築
   ============================================================ */
function buildChips(containerSel, items, getLabel, getHint, onClick) {
  const box = $(containerSel);
  box.innerHTML = "";
  items.forEach(item => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.id = item.id;
    b.innerHTML = getHint && getHint(item)
      ? `<span>${getLabel(item)}</span><small>${getHint(item)}</small>`
      : `<span>${getLabel(item)}</span>`;
    b.addEventListener("click", () => { onClick(item); markStale(); render(); });
    box.appendChild(b);
  });
}

function init() {
  buildChips("#genre-chips", DB.genres, g => g.label, null, g => {
    if (!toggleArr(state.genres, g.id, 2)) toast("ジャンルは2つまで(混ぜすぎると軸がぶれます)");
  });
  buildChips("#mood-chips", DB.moods, m => m.label, null, m => {
    if (!toggleArr(state.moods, m.id, 3)) toast("ムードは3つまで(相反すると打ち消し合います)");
  });
  buildChips("#singer-chips", DB.singers, s => s.label, null, s => {
    state.singer = state.singer === s.id ? null : s.id;
    if (state.singer === "inst") state.quality = null;
  });
  buildChips("#quality-chips", DB.voiceQualities, q => q.label, null, q => {
    state.quality = state.quality === q.id ? null : q.id;
  });
  buildChips("#tempo-chips", DB.tempoPresets, t => t.label, t => `${t.range} BPM`, t => {
    if (state.tempoWord === t.id) { state.tempoWord = null; state.bpm = null; $("#bpm-input").value = ""; }
    else { state.tempoWord = t.id; state.bpm = t.bpm; $("#bpm-input").value = t.bpm; }
  });
  buildChips("#key-chips", DB.keys, k => k.label, k => k.hint, k => {
    state.key = state.key === k.id ? "none" : k.id;
  });
  buildChips("#meter-chips", DB.meters, m => m.label, m => m.hint, m => {
    state.meter = m.id;
  });
  buildChips("#groove-chips", DB.grooves, g => g.label, null, g => {
    state.groove = state.groove === g.id ? "none" : g.id;
  });
  buildChips("#prod-chips", DB.productions, p => p.label, null, p => {
    state.prod = state.prod === p.id ? "none" : p.id;
  });
  buildChips("#era-chips", DB.eras, e => e.label, null, e => {
    state.era = state.era === e.id ? "none" : e.id;
  });
  buildChips("#dyn-chips", DB.dynamicsOpts, d => d.label, null, d => {
    state.dyn = state.dyn === d.id ? "none" : d.id;
  });

  // 楽器(グループ見出し付き)
  const instBox = $("#inst-groups");
  instBox.innerHTML = "";
  DB.instrumentGroups.forEach(grp => {
    const h = document.createElement("p");
    h.className = "inst-group-title";
    h.textContent = grp.group;
    instBox.appendChild(h);
    const wrap = document.createElement("div");
    wrap.className = "chip-row";
    grp.items.forEach(item => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.dataset.id = item.id;
      b.innerHTML = `<span>${item.label}</span>`;
      b.addEventListener("click", () => {
        if (!toggleArr(state.inst, item.id, 5)) toast("楽器は5つまで(多すぎると反映されにくくなります)");
        markStale();
        render();
      });
      wrap.appendChild(b);
    });
    instBox.appendChild(wrap);
  });

  // セクション演出（16種×7か所あるので、ふだんは畳んでおき、選んだものを見出しに出す）
  const secBox = $("#section-fx-rows");
  SECTION_ROWS.forEach(sec => {
    const wrap = document.createElement("details");
    wrap.className = "section-fx-row";
    wrap.dataset.sec = sec.id;
    const h = document.createElement("summary");
    h.className = "section-fx-title";
    h.innerHTML = `<span>${sec.label}</span><small></small>`;
    wrap.appendChild(h);
    const row = document.createElement("div");
    row.className = "chip-row";
    DB.sectionFX.forEach(fx => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.dataset.sec = sec.id;
      b.dataset.fx = fx.id;
      b.innerHTML = `<span>${fx.label}</span>`;
      b.addEventListener("click", () => {
        if (!toggleArr(state.sectionFX[sec.id], fx.id, 3)) toast("演出は、1つの区切りに3つまでです。先にどれかを外してください");
        markStale();
        render();
        if (view.editorOpen) renderSectionEditor();
      });
      row.appendChild(b);
    });
    const notes = document.createElement("div");
    notes.className = "note-chips";
    wrap.append(row, notes);
    secBox.appendChild(wrap);
  });

  // レシピ
  const recipeBox = $("#recipe-cards");
  DB.recipes.forEach(r => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "recipe-card";
    card.innerHTML = `<strong>${r.label}</strong><span>${r.desc}</span>`;
    card.addEventListener("click", () => { applyRecipe(r); });
    recipeBox.appendChild(card);
  });

  // BPM直接入力
  $("#bpm-input").addEventListener("input", e => {
    const v = parseInt(e.target.value, 10);
    state.bpm = (v >= 40 && v <= 240) ? v : null;
    state.tempoWord = null;
    if (state.bpm) {
      DB.tempoPresets.forEach(t => {
        const [lo, hi] = t.range.split("〜").map(Number);
        if (state.bpm >= lo && state.bpm <= hi) state.tempoWord = t.id;
      });
    }
    markStale();
    render();
  });

  // 範囲の外の数字は使えない。黙って別の速さにせず、書き終えたところで知らせて欄を空にする
  $("#bpm-input").addEventListener("change", e => {
    if (!e.target.value || state.bpm) return;
    e.target.value = "";
    toast("速さは 40〜240 の数字で入れてください");
  });

  $("#autofill-toggle").addEventListener("change", e => { state.autoFill = e.target.checked; markStale(); render(); });
  $("#extra-input").addEventListener("input", e => { state.free = e.target.value; markStale(); render(); });

  $("#generate-btn").addEventListener("click", generate);
  $("#copy-style").addEventListener("click", () => {
    if (!view.generated) { toast("先に「スタイルを生成」を押してください"); return; }
    copyText(view.last[view.version], `${view.version === "tags" ? "タグ版" : "文章版"}のスタイルをコピーしました🎵`);
  });
  $("#copy-exclude").addEventListener("click", () => copyText($("#exclude-output").value, "除外をコピーしました"));
  $("#copy-styled-lyrics").addEventListener("click", () => copyText($("#styled-lyrics").value, "歌詞欄に入れる文をコピーしました🎼"));
  $("#copy-lyrics").addEventListener("click", () => copyText($("#lyrics-tagged").value, "目印つきの歌詞をコピーしました"));
  $("#save-history").addEventListener("click", saveHistory);
  $("#analyze-btn").addEventListener("click", analyzeLyrics);
  $("#tag-lyrics-btn").addEventListener("click", openSectionEditor);
  $("#edit-sections-btn").addEventListener("click", openSectionEditor);
  $("#reset-btn").addEventListener("click", () => {
    if (confirm("すべての選択をリセットしますか？\n入力した歌詞は残ります。")) resetState();
  });

  // タグ版 / 文章版、目的、プラン
  $$("[data-version]").forEach(b => b.addEventListener("click", () => { view.version = b.dataset.version; renderStyle(); }));
  $$("[data-goal]").forEach(b => b.addEventListener("click", () => { view.goal = b.dataset.goal; renderSettings(); }));
  $$("[data-plan]").forEach(b => b.addEventListener("click", () => { view.plan = b.dataset.plan; renderSettings(); }));

  // 歌詞を書き直したら、区切りも追いかける（選び直した内容は引きつぐ）
  let lyricTimer = null;
  $("#lyrics-input").addEventListener("input", () => {
    markStale(); render();
    clearTimeout(lyricTimer);
    lyricTimer = setTimeout(() => { if (view.editorOpen) renderSectionEditor(); }, 300);
  });
  $("#suggest-who-btn").addEventListener("click", () => {
    const before = JSON.stringify(state.lyricEdits);
    state.lyricEdits = LYRICS.suggestWho(readSections(), state.lyricEdits);
    sectionsChanged();
    toast(JSON.stringify(state.lyricEdits) === before ? "歌う人は、もう全部選ばれています" : "歌い分けの例を入れました。違う所は選び直してください");
  });
  $("#intro-toggle").addEventListener("change", e => { view.intro = e.target.checked; sectionsChanged(); });
  $("#meta-toggle").addEventListener("change", e => { view.meta = e.target.checked; sectionsChanged(); });

  // 手で直せる欄。作り直しで消えたときは、戻せるようにする
  setupEditable("#exclude-output", "#restore-exclude");
  setupEditable("#styled-lyrics", "#restore-lyrics");
  $("#exclude-output").addEventListener("input", renderExcludeNote);

  buildConsult();
  renderHistory();
  render();
}

function resetState() {
  Object.assign(state, CORE.createSelection());
  SECTION_ROWS.forEach(s => { state.sectionFX[s.id] = []; });
  Object.assign(view, { generated: false, stale: false, last: null });
  syncInputs();
  $$("#consult-box .chip").forEach(c => c.classList.remove("on"));
  $("#output-body").hidden = true;
  [["#exclude-output", "#restore-exclude"], ["#styled-lyrics", "#restore-lyrics"]].forEach(([t, b]) => { const el = $(t); el.value = ""; el.dataset.made = ""; $(b).hidden = true; });
  $("#lyrics-suggest").innerHTML = "";
  if (view.editorOpen) renderSectionEditor();
  render();
}

/** 部品の側で選択が変わったあと、入力欄の見た目を合わせる */
function syncInputs() {
  $("#bpm-input").value = state.bpm || "";
  $("#extra-input").value = state.free;
  $("#autofill-toggle").checked = state.autoFill;
}

function applyRecipe(r) {
  const s = r.set;
  state.genres = [...s.genres];
  state.moods = [...s.moods];
  state.singer = s.singer; state.quality = s.quality;
  state.bpm = s.bpm; state.tempoWord = null;
  state.key = s.key; state.meter = s.meter; state.groove = s.groove;
  state.inst = [...s.inst]; state.prod = s.prod; state.era = s.era; state.dyn = s.dyn;
  SECTION_ROWS.forEach(sec => { state.sectionFX[sec.id] = (s.sfx && s.sfx[sec.id]) ? [...s.sfx[sec.id]] : []; });
  state.sectionNotes = {}; state.addBridge = false;
  if (view.editorOpen) renderSectionEditor();
  $("#bpm-input").value = s.bpm;
  toast(`レシピ「${r.label}」を読み込みました。ここから自由に調整OK!`);
  markStale();
  render();
  $("#step-genre").scrollIntoView({ behavior:"smooth" });
}

/* ============================================================
   相談モード
   ============================================================ */
function buildConsult() {
  const box = $("#consult-box");
  DB.consult.forEach((cq, qi) => {
    const div = document.createElement("div");
    div.className = "consult-q";
    const p = document.createElement("p");
    p.textContent = cq.q;
    div.appendChild(p);
    const row = document.createElement("div");
    row.className = "chip-row";
    cq.opts.forEach(opt => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.innerHTML = `<span>${opt.label}</span>`;
      b.addEventListener("click", () => {
        row.querySelectorAll(".chip").forEach(c => c.classList.remove("on"));
        b.classList.add("on");
        applyConsult(opt.apply);
        markStale();
        render();
      });
      row.appendChild(b);
    });
    div.appendChild(row);
    box.appendChild(div);
  });
}

function applyConsult(apply) {
  if (apply.moods) {
    apply.moods.forEach(m => { if (!state.moods.includes(m) && state.moods.length < 3) state.moods.push(m); });
  }
  if (apply.genres) {
    apply.genres.forEach(g => { if (!state.genres.includes(g) && state.genres.length < 2) state.genres.push(g); });
  }
  if (apply.singer && !state.singer) state.singer = apply.singer;
  if (apply.prod && state.prod === "none") state.prod = apply.prod;
  if (apply.era) state.era = apply.era;
  if (apply.dyn) state.dyn = apply.dyn;
  if (apply.extra && !state.extras.includes(apply.extra)) state.extras.push(apply.extra);
}

/* ============================================================
   歌詞分析
   ============================================================ */
function analyzeLyrics() {
  const text = $("#lyrics-input").value.trim();
  const box = $("#lyrics-suggest");
  box.innerHTML = "";
  if (!text) { toast("先に歌詞を入力してください"); return; }

  const hits = [];
  DB.lyricRules.forEach(rule => {
    const m = text.match(rule.re);
    if (m) hits.push({ rule, count: m.length });
  });
  hits.sort((a, b) => b.count - a.count);

  if (!hits.length) {
    box.innerHTML = `<p class="suggest-none">はっきりした情景ワードは見つかりませんでした。ジャンルとムードを自分で選んでみてください!</p>`;
    return;
  }

  const p = document.createElement("p");
  p.className = "suggest-label";
  p.textContent = "歌詞から読み取った提案(タップで反映):";
  box.appendChild(p);

  hits.slice(0, 4).forEach(({ rule }) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip suggest-chip";
    const gLabels = (rule.apply.genres || []).map(id => findGenre(id)?.label).filter(Boolean).join("・");
    const mLabels = (rule.apply.moods || []).map(id => findMood(id)?.label).filter(Boolean).join("・");
    b.innerHTML = `<span>${rule.hint}</span><small>${[gLabels, mLabels].filter(Boolean).join(" / ")}</small>`;
    b.addEventListener("click", () => {
      applyConsult(rule.apply);
      if (rule.apply.keyPref && state.key === "none") {
        state.key = rule.apply.keyPref === "minor" ? "amin" : "cmaj";
      }
      b.classList.add("on");
      markStale();
      render();
      toast("歌詞の雰囲気を選択に反映しました");
    });
    box.appendChild(b);
  });
}

/* ============================================================
   組み立て（部品を呼んで、1つの結果にまとめる）
   ============================================================ */
/** 辞典から足した英語の、日本語の見出し */
function extraJa(text) {
  const e = STYLE_DICT_ENTRIES.concat(TECHNIQUE_ENTRIES).find(x => text === x.englishPrompt || (x.originalPrompt && text.endsWith(x.originalPrompt)));
  return e ? e.japaneseName || e.techniqueJa || "辞典から追加" : "追加した言葉";
}

function readSections() {
  const found = LYRICS.detectSections($("#lyrics-input").value);
  if (view.found) state.lyricEdits = LYRICS.carryEdits(view.found.blocks, found.blocks, state.lyricEdits);
  view.found = found;
  return LYRICS.applyEdits(found, state.lyricEdits);
}

function compute() {
  const blocks = readSections(), head = view.found.head, hasLyrics = blocks.some(b => b.body);
  const use = state.singer === "inst" ? [] : blocks, opt = { intro: view.intro, head: use.length ? head : [] };
  let lyrics = LYRICS.renderLyrics(DB, state, use, opt);
  const built = CORE.buildParts(DB, state, { activeFx: lyrics.usedFx, extraJa });
  if (view.meta && lyrics.text) {
    const meta = LYRICS.metaTags(built, state).filter(m => !head.some(h => h.split(":")[0] === m.split(":")[0]));
    lyrics = LYRICS.renderLyrics(DB, state, use, Object.assign({ meta }, opt));
  }
  const tags = CORE.renderTags(built), sentence = CORE.renderSentence(built);
  const exclude = CORE.buildExclude(DB, state, built, LIMITS.exclude);
  const conflicts = CORE.checkConflicts(DB, state, built, {
    hasLyrics, usesWho: lyrics.usedWho, cueClash: lyrics.clash, missing: lyrics.missing, needless44: lyrics.needless44,
    styleLength: Math.max(tags.length, sentence.length), lyricsLength: lyrics.text.length, limits: LIMITS
  });
  return { built, tags, sentence, exclude, lyrics, conflicts, blocks, hasLyrics };
}

function generate() {
  if (!CORE.buildParts(DB, state, {}).parts.length) {
    toast("まずジャンルかムードを選んでください🎧");
    if (typeof showTab === "function") showTab("genre");
    $("#step-genre").scrollIntoView({ behavior: "smooth" });
    return;
  }
  refresh();
  $("#output-panel").scrollIntoView({ behavior: "smooth" });
  toast("スタイルプロンプトを生成しました✨");
}

/** 結果を作り直して、画面に出す */
function refresh() {
  const res = compute();
  if (!res.built.parts.length) { view.generated = false; view.last = null; render(); return res; }
  view.last = res;
  view.generated = true;
  view.stale = false;
  $("#output-body").hidden = false;
  renderStyle();
  renderConflicts();
  renderExclude();
  renderLyricsOut();
  renderSettings();
  renderMeanings();
  render();
  return res;
}

/* ============================================================
   結果の表示
   ============================================================ */
const num = n => n.toLocaleString("en-US");
const checkedText = () => {
  const at = WORDS.SUNO_NOTES.checkedAt;
  if (!FACTS) return `${at} 確認`;
  return `${FACTS.formatChecked(at)} 確認` + (FACTS.isStale(at) || FACTS.isStale(FACTS.suno.checkedAt) ? "。確認から90日を過ぎています。Suno の画面と違うときは、Suno のほうを優先してください" : "");
};
const picked = (sel, key, value) => $$(sel).forEach(b => { const on = b.dataset[key] === value; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });

function renderStyle() {
  picked("[data-version]", "version", view.version);
  $("#version-note").hidden = view.version !== "sentence";
  const res = view.last;
  if (!res) return;
  const text = res[view.version], out = $("#style-output");
  if (view.version === "tags") {
    const core = res.built.parts.filter(p => p.core).map(p => p.tag).join(", "), at = text.toLowerCase().indexOf(core.toLowerCase());
    const cut = core && at === 0 ? core.length : 0;
    out.innerHTML = (cut ? `<mark class="core-part">${escapeHtml(text.slice(0, cut))}</mark>` : "") + (text.length > cut ? `<span class="detail-part">${escapeHtml(text.slice(cut))}</span>` : "");
  } else out.textContent = text;
  $("#legend").hidden = view.version !== "tags";
  $("#char-count").textContent = `${num(text.length)}字（目安 ${num(LIMITS.style)}字まで）`;
  $("#tag-count").textContent = `要素 ${res.built.parts.length}個`;
  const gauge = $("#char-gauge-fill");
  gauge.style.width = Math.min(100, text.length / LIMITS.style * 100) + "%";
  gauge.classList.toggle("over", text.length > LIMITS.style);
}

function renderConflicts() {
  const box = $("#warnings"), list = view.last.conflicts;
  box.innerHTML = "";
  box.hidden = !list.length;
  const warn = list.filter(c => c.level === "warn").length;
  if (list.length) {
    const h = document.createElement("p");
    h.className = "warn-title";
    h.textContent = warn ? `直したほうがよい所が${warn}つあります。ボタンを押すと、その場で直して作り直します。` : "そのままでも使えます。もっと良くするヒントです。";
    box.appendChild(h);
  }
  box.classList.toggle("tips-only", !warn);
  list.forEach(c => {
    const row = document.createElement("div");
    row.className = `warn-item ${c.level}`;
    const p = document.createElement("p");
    p.textContent = c.text;
    row.appendChild(p);
    if (c.fixes.length) {
      const btns = document.createElement("div");
      btns.className = "fix-row";
      c.fixes.forEach(f => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "fix-btn";
        b.textContent = f.label;
        b.addEventListener("click", () => applyFix(c, f));
        btns.appendChild(b);
      });
      row.appendChild(btns);
    }
    box.appendChild(row);
  });
}

function applyFix(conflict, fix) {
  const r = CORE.applyFix(state, fix);
  Object.assign(state, r.sel);
  r.rest.forEach(op => { if (op[0] === "suggestWho") state.lyricEdits = LYRICS.suggestWho(view.last.blocks, state.lyricEdits); });
  syncInputs();
  const res = refresh();
  if (typeof renderAdded === "function") renderAdded(); // 辞典から足した札も合わせる
  if (view.editorOpen) renderSectionEditor();
  // 押した結果を見てから、知らせの言葉を選ぶ
  toast(res.conflicts.some(c => c.id === conflict.id) ? `変えました：${fix.label}。まだ同じ知らせが残っています` : `直しました：${fix.label}`);
}

/* ---------- 手で直せる欄 ---------- */
function setupEditable(area, button) {
  const el = $(area), btn = $(button);
  btn.addEventListener("click", () => { const now = el.value; el.value = el.dataset.mine; el.dataset.mine = now; btn.hidden = true; el.dispatchEvent(new Event("input")); toast("手で直した文に戻しました"); });
}
/** 作った文を入れる。手で直してあったら、それを取っておいて「戻す」を出す */
function setMade(area, button, text) {
  const el = $(area);
  const edited = el.value && el.dataset.made !== undefined && el.value !== el.dataset.made;
  if (edited && el.value !== text && text !== el.dataset.made) { el.dataset.mine = el.value; $(button).hidden = false; }
  else if (edited && text === el.dataset.made) return; // 中身が変わらないなら、手直しをそのまま残す
  el.value = text;
  el.dataset.made = text;
}

function renderExclude() {
  const { exclude } = view.last;
  setMade("#exclude-output", "#restore-exclude", exclude.text);
  $("#exclude-dropped").textContent = exclude.dropped.length ? `選んだ内容と打ち消し合うので、入れなかったもの：${exclude.dropped.join("、")}` : "";
  fillNoteChips($("#exclude-mine"), state.excludeExtra, x => { state.excludeExtra = state.excludeExtra.filter(e => e !== x); refresh(); });
  renderExcludeNote();
}
function renderExcludeNote() {
  if (!view.last) return;
  const text = $("#exclude-output").value, note = $("#exclude-note");
  const hit = CORE.splitPieces(text).filter(t => !(state.singer === "inst" && /^vocals?$/i.test(t)) && CORE.clashesWithStyle(t, view.last.built));
  const long = text.length > LIMITS.exclude ? `${num(text.length)}字あります。目安の${num(LIMITS.exclude)}字を超えています。` : "";
  note.textContent = (hit.length ? `「${hit.join("」「")}」は、スタイル欄の言葉と打ち消し合うかもしれません。` : "") + long;
  note.hidden = !note.textContent;
  $("#exclude-count").textContent = `${num(text.length)}字（目安 ${num(LIMITS.exclude)}字まで）`;
}

/** × で外せる札 */
function fillNoteChips(box, list, remove) {
  box.innerHTML = "";
  (list || []).forEach(x => {
    const chip = document.createElement("span");
    chip.className = "tech-added-chip";
    chip.innerHTML = `<span>${escapeHtml(x)}</span>`;
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", `「${x}」を外す`);
    b.textContent = "×";
    b.addEventListener("click", () => { remove(x); markStale(); render(); });
    chip.appendChild(b);
    box.appendChild(chip);
  });
}

function renderLyricsOut() {
  const { lyrics, hasLyrics } = view.last, inst = state.singer === "inst", has = !!lyrics.text;
  $("#styled-lyrics-body").hidden = !has;
  $("#lyrics-empty").hidden = has;
  $("#lyrics-empty").textContent = inst ? (hasLyrics ? "「歌なし」を選んでいるので、歌詞は入れていません。" : "歌なしの曲なので、歌詞欄は空のままで大丈夫です。") : "歌詞を入れると、[Verse 1] や [Chorus] の目印と、演出の指示を付けた文がここに出ます。歌詞が無くても、スタイルだけで曲は作れます。";
  if (!has) return;
  setMade("#styled-lyrics", "#restore-lyrics", lyrics.text);
  $("#lyrics-note").textContent = lyrics.template
    ? "歌詞が入っていないので、曲の骨組みだけです。" + (inst ? "Instrumental をオンにしたまま歌詞欄が使えるかは、確かめられていません。使えないときは、スタイル欄だけで作ってください。" : "[ ] の下に歌詞を書き足して使えます。")
    : view.found.basis === "order" ? "同じ歌詞のくり返しが無いので、区切りの種類は順番からの見当です。違っていたら、選び直してください。" : "";
  $("#edit-sections-btn").hidden = lyrics.template;
  $("#lyrics-count").textContent = `${num(lyrics.text.length)}字（目安 ${num(LIMITS.lyrics)}字まで）`;
}

function renderSettings() {
  picked("[data-goal]", "goal", view.goal);
  picked("[data-plan]", "plan", view.plan);
  const rows = CORE.buildSettings(FACTS, state, { goal: view.goal, plan: view.plan, excludeText: view.last && view.last.exclude.text });
  $("#settings-list").innerHTML = rows.map(r => `<div class="setting"><dt>${escapeHtml(r.label)}</dt><dd><strong>${escapeHtml(r.value)}</strong><span>${escapeHtml(r.why)}</span></dd></div>`).join("");
  $("#settings-checked").textContent = checkedText() + "。";
}

function renderMeanings() {
  const { built } = view.last;
  $("#meaning-list").innerHTML = built.parts.map(p => `<li><span class="mean-role">${p.role}</span><span class="mean-en">${escapeHtml(p.tag)}</span><span class="mean-ja">${escapeHtml(p.ja)}${p.auto ? `<em>おまかせ</em>` : ""}</span></li>`).join("");
  $("#made-notes").textContent = built.notes.join("");
}

/* ============================================================
   歌詞の区切りを選び直す
   ============================================================ */
function openSectionEditor() {
  if (!$("#lyrics-input").value.trim()) { toast("先に歌詞を入力してください"); return; }
  if (typeof showTab === "function") showTab("genre");
  view.editorOpen = true;
  renderSectionEditor();
  $("#section-editor").scrollIntoView({ behavior: "smooth", block: "start" });
}

function sectionsChanged() {
  if (view.generated) refresh(); else render();
  renderSectionEditor();
}

const EDIT_BASIS = {
  tag: "書いてある見出しのとおりに区切りました。",
  repeat: "くり返している歌詞を手がかりに、区切りの種類を決めました。違う所は選び直してください。",
  order: "同じ歌詞のくり返しが無いので、順番からの見当です。違う所は選び直してください。",
  single: "かたまりが1つだけです。サビやAメロの前に空行を入れると、分けて選べます。"
};

function renderSectionEditor() {
  const wrap = $("#section-editor"), blocks = readSections(), box = $("#section-rows");
  wrap.hidden = !blocks.length;
  if (!blocks.length) return;
  $("#section-note").textContent = view.found.note || EDIT_BASIS[view.found.basis] || "";
  // 「歌なし」のときも、区切りだけは直せるようにしておく
  const made = LYRICS.renderLyrics(DB, Object.assign({}, state, { singer: state.singer === "inst" ? null : state.singer }), blocks, { intro: view.intro, head: view.found.head });
  const duet = state.singer === "duet" || blocks.some(b => b.who);
  $("#suggest-who-btn").hidden = state.singer !== "duet";
  const opened = [...box.querySelectorAll("details[open]")].map(d => d.dataset.key);
  box.innerHTML = "";
  blocks.forEach((b, i) => box.appendChild(sectionRow(b, i, made.heads[b.key], duet, opened.includes(b.key))));
  $("#lyrics-tagged").value = made.text;
}

function editBlock(key, change) {
  const e = Object.assign({}, state.lyricEdits[key], change);
  Object.keys(e).forEach(k => { if (e[k] === "" || (Array.isArray(e[k]) && !e[k].length)) delete e[k]; });
  state.lyricEdits[key] = e;
  if (!Object.keys(e).length) delete state.lyricEdits[key];
  sectionsChanged();
}

const optionHtml = (id, label, on) => `<option value="${id}"${on ? " selected" : ""}>${escapeHtml(label)}</option>`;

function sectionRow(b, i, head, duet, open) {
  const row = document.createElement("div"), lines = b.body.split("\n").filter(l => l.trim()), n = i + 1;
  row.className = "sec-row";
  row.innerHTML = `
    <p class="sec-text">${lines.length ? `<span>${escapeHtml(lines[0])}</span><small>${lines.length > 1 ? `ほか${lines.length - 1}行` : "1行"}</small>` : "<span>（歌なし）</span>"}${b.sure === "order" && !b.edited && view.found.basis !== "single" ? `<em>見当</em>` : ""}</p>
    <div class="sec-controls">
      <label>種類<select class="sec-kind" aria-label="${n}番目の区切りの種類">${WORDS.KINDS.filter(k => i > 0 || k.id !== "cont").map(k => optionHtml(k.id, k.label, k.id === b.kind)).join("")}</select></label>
      ${duet && b.kind !== "cont" ? `<label>歌う人<select class="sec-who" aria-label="${n}番目の区切りを歌う人">${WORDS.WHO.map(w => optionHtml(w.id, w.label, w.id === b.who)).join("")}</select></label>` : ""}
    </div>
    ${b.kind === "cont" ? "" : `<p class="sec-head">${escapeHtml(head || "")}</p>
    <details data-key="${escapeHtml(b.key)}"${open ? " open" : ""}><summary>ここだけの指示を足す${b.ownCues.length || b.note ? `（${b.ownCues.length + (b.note ? 1 : 0)}）` : ""}</summary>
      <div class="note-chips"></div>
      <select class="sec-cue" aria-label="${n}番目の区切りに足す指示"><option value="">指示を選ぶ</option>
        <optgroup label="声と伴奏">${WORDS.CUES.map(c => optionHtml(c.id, c.label)).join("")}</optgroup>
        <optgroup label="拍子・転調・展開">${DB.sectionFX.map(f => optionHtml(f.id, f.label)).join("")}</optgroup></select>
      <input type="text" class="sec-free" maxlength="120" value="${escapeHtml(b.note)}" placeholder="英語で自由に（例: soft strings only）" aria-label="${n}番目の区切りへの、自由な指示">
    </details>`}`;
  row.querySelector(".sec-kind").addEventListener("change", e => editBlock(b.key, { kind: e.target.value }));
  const who = row.querySelector(".sec-who"), cue = row.querySelector(".sec-cue"), free = row.querySelector(".sec-free");
  if (who) who.addEventListener("change", e => editBlock(b.key, { who: e.target.value }));
  if (cue) {
    const labels = b.ownCues.map(id => LYRICS.cueInfo(id, DB).label);
    fillNoteChips(row.querySelector(".note-chips"), labels, x => editBlock(b.key, { cues: b.ownCues.filter((_, k) => labels[k] !== x) }));
    cue.addEventListener("change", e => {
      const id = e.target.value;
      if (!id || b.ownCues.includes(id)) { e.target.value = ""; return; }
      if (b.ownCues.length >= 3) { e.target.value = ""; toast("ここだけの指示は3つまでです。先にどれかを外してください"); return; }
      editBlock(b.key, { cues: b.ownCues.concat(id) });
    });
    free.addEventListener("change", e => editBlock(b.key, { note: e.target.value.trim() }));
  }
  return row;
}

/* ============================================================
   描画(選択状態のみ。出力は生成ボタンで更新)
   ============================================================ */
function render() {
  // チップのON状態
  $$("#genre-chips .chip").forEach(c => c.classList.toggle("on", state.genres.includes(c.dataset.id)));
  $$("#genre-chips .chip").forEach(c => {
    c.classList.toggle("main-genre", state.genres[0] === c.dataset.id && state.genres.length > 1);
  });
  $$("#mood-chips .chip").forEach(c => c.classList.toggle("on", state.moods.includes(c.dataset.id)));
  $$("#singer-chips .chip").forEach(c => c.classList.toggle("on", state.singer === c.dataset.id));
  $$("#quality-chips .chip").forEach(c => c.classList.toggle("on", state.quality === c.dataset.id));
  $("#quality-row").hidden = !state.singer || state.singer === "inst";
  $$("#tempo-chips .chip").forEach(c => c.classList.toggle("on", state.tempoWord === c.dataset.id));
  $$("#key-chips .chip").forEach(c => c.classList.toggle("on", state.key === c.dataset.id));
  $$("#meter-chips .chip").forEach(c => c.classList.toggle("on", state.meter === c.dataset.id));
  $$("#groove-chips .chip").forEach(c => c.classList.toggle("on", state.groove === c.dataset.id));
  $$("#inst-groups .chip").forEach(c => c.classList.toggle("on", state.inst.includes(c.dataset.id)));
  $$("#section-fx-rows .chip").forEach(c => c.classList.toggle("on", state.sectionFX[c.dataset.sec]?.includes(c.dataset.fx)));
  $$("#prod-chips .chip").forEach(c => c.classList.toggle("on", state.prod === c.dataset.id));
  $$("#era-chips .chip").forEach(c => c.classList.toggle("on", state.era === c.dataset.id));
  $$("#dyn-chips .chip").forEach(c => c.classList.toggle("on", state.dyn === c.dataset.id));

  // 押せるものの選択状態を、読み上げにも伝える
  $$(".chip-row .chip").forEach(c => c.setAttribute("aria-pressed", c.classList.contains("on") ? "true" : "false"));

  // セクション演出の見出しに、選んだものを出す
  $$("#section-fx-rows .section-fx-row").forEach(row => {
    const id = row.dataset.sec, notes = state.sectionNotes[id] || [];
    const picked = state.sectionFX[id].map(x => DB.sectionFX.find(f => f.id === x).label).concat(notes);
    row.querySelector("small").textContent = picked.length ? picked.join("・") : "";
    fillNoteChips(row.querySelector(".note-chips"), notes, x => { state.sectionNotes[id] = notes.filter(n => n !== x); if (view.editorOpen) renderSectionEditor(); });
  });

  // 生成後に選択が変わったら「作り直してね」の目印
  $("#stale-note").hidden = !(view.generated && view.stale);
  if (!view.generated) {
    $("#style-output").innerHTML = `<span class="placeholder">選んだら、下の「スタイルを生成」ボタンを押してください</span>`;
    $("#output-body").hidden = true;
  }

  renderSummary();
}

/* 選択が変わったときに呼ぶ(チップのclickハンドラ経由) */
function markStale() {
  if (view.generated) view.stale = true;
}

function renderSummary() {
  const items = [];
  state.genres.forEach((id, i) => items.push((i === 0 && state.genres.length > 1 ? "主軸: " : "") + findGenre(id).label));
  state.moods.forEach(id => items.push(findMood(id).label));
  const singer = DB.singers.find(s => s.id === state.singer);
  if (singer) items.push(singer.label);
  if (state.bpm) items.push(`${state.bpm} BPM`);
  const key = DB.keys.find(k => k.id === state.key);
  if (key && key.tag) items.push(key.label);
  const meter = DB.meters.find(m => m.id === state.meter);
  if (meter && meter.tag) items.push(meter.label.split("(")[0]);
  state.inst.forEach(id => items.push(findInst(id).label));
  const fxCount = Object.values(state.sectionFX).flat().length;
  if (fxCount) items.push(`セクション演出×${fxCount}`);
  $("#pick-count").textContent = items.length ? `選択中: ${items.join(" / ")}` : "まだ何も選ばれていません";
}

/* ============================================================
   履歴 (localStorage)
   ============================================================ */
const LS_KEY = "sunoKoubouHistory";

/** 保存データが壊れていても、画面全体は動くようにする */
function readHistory() {
  try { const l = JSON.parse(localStorage.getItem(LS_KEY) || "[]"); return Array.isArray(l) ? l.filter(h => h && typeof h.prompt === "string") : []; } catch { return []; }
}

function saveHistory() {
  if (!view.generated) { toast("先に「スタイルを生成」を押してください"); return; }
  const list = readHistory();
  // 画面に出ているものを、そのまま残す（作り直すと、押す前に選択を変えた場合に中身がずれる）
  list.unshift({ date: new Date().toLocaleString("ja-JP"), prompt: view.last[view.version], exclude: $("#exclude-output").value });
  try { localStorage.setItem(LS_KEY, JSON.stringify(list.slice(0, 20))); } catch { toast("この端末に保存できませんでした。空き容量か、プライベートモードでないかを確かめてください"); return; }
  renderHistory();
  toast(view.stale ? "いま画面に出ている内容を、履歴に保存しました📁（変えた選択は入っていません）" : "履歴に保存しました📁");
}

function renderHistory() {
  const list = readHistory();
  const box = $("#history-list");
  box.innerHTML = "";
  $("#history-panel").hidden = !list.length;
  list.forEach((h, i) => {
    const div = document.createElement("div");
    div.className = "history-item";
    div.innerHTML = `<time>${escapeHtml(String(h.date || ""))}</time><p>${escapeHtml(h.prompt)}</p>`;
    const row = document.createElement("div");
    row.className = "history-actions";
    const copyBtn = document.createElement("button");
    copyBtn.textContent = "コピー";
    copyBtn.addEventListener("click", () => copyText(h.prompt, "コピーしました"));
    const delBtn = document.createElement("button");
    delBtn.textContent = "削除";
    delBtn.addEventListener("click", () => {
      list.splice(i, 1);
      localStorage.setItem(LS_KEY, JSON.stringify(list));
      renderHistory();
    });
    row.append(copyBtn, delBtn);
    div.appendChild(row);
    box.appendChild(div);
  });
}

/* ---------- ユーティリティ ---------- */
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}

function copyText(text, msg) {
  if (!text || !text.trim()) { toast("コピーする内容がありません"); return; }
  navigator.clipboard.writeText(text).then(() => toast(msg)).catch(() => {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    toast(msg);
  });
}

let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

/* ---------- Service Worker ---------- */
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

document.addEventListener("DOMContentLoaded", init);
