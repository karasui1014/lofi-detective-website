/* ============================================================
   Suno スタイルプロンプト辞典 + タブ切り替え
   ============================================================

   ■ この機能の立場
   ここに並ぶ英語表現は「Sunoでの表現を補助する参考情報」であって、
   「書けば必ずそう鳴る呪文」ではありません。画面にも必ずそう書きます。

   ■ 情報源を混ぜない
   sourceType で2種類を区別しています。表示上も最後まで分けます。
     "style-dictionary"          … スタイル辞典（01〜05）
     "v6-instrument-expression"  … Suno V6 が出力した楽器・奏法表現
   さらに originalPrompt / englishPrompt（元データ）と
   verifiedPrompt（AI音楽部で検証したもの）も別枠で並べます。
   片方をもう片方の言い換えとして扱わないでください。

   ■ 既存機能との関係
   タブは「表示の出し分け」だけを行い、DOMからは何も外しません。
   app.js は各セクションを掴んでいるため、要素を消すと壊れます。
   ============================================================ */
"use strict";

/* ============================================================
   タブ
   ============================================================ */
const TECH_TABS = [
  { id: "genre",  label: "ジャンル" },
  { id: "vocal",  label: "声" },
  { id: "inst",   label: "楽器" },
  { id: "arr",    label: "速さ・構成" },
  { id: "lyrics", label: "歌詞" },
  { id: "dict",   label: "辞典" }
];

let activeTab = "genre";

function showTab(id) {
  activeTab = id;
  TECH_TABS.forEach(t => {
    const on = t.id === id, btn = document.getElementById(`tab-${t.id}`);
    document.getElementById(`panel-${t.id}`).hidden = !on;
    if (!btn) return;
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-selected", on ? "true" : "false");
    btn.tabIndex = on ? 0 : -1;
  });
}

function buildTabs() {
  const bar = document.getElementById("tab-bar");
  bar.innerHTML = "";
  const open = id => { showTab(id); document.getElementById("detail-area").scrollIntoView({ behavior: "smooth", block: "start" }); };
  TECH_TABS.forEach((t, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tab-btn";
    b.id = `tab-${t.id}`;
    b.setAttribute("role", "tab");
    b.setAttribute("aria-controls", `panel-${t.id}`);
    b.textContent = t.label;
    b.addEventListener("click", () => open(t.id));
    // 左右の矢印キーでも移れるように（タブの決まった操作）
    b.addEventListener("keydown", e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return;
      e.preventDefault();
      const next = TECH_TABS[(i + step + TECH_TABS.length) % TECH_TABS.length].id;
      open(next); document.getElementById(`tab-${next}`).focus({ preventScroll: true });
    });
    bar.appendChild(b);
  });
  showTab("genre");
}

/* ============================================================
   Premium判定
   ============================================================

   このツールは単体の静的サイトなので、自前の認証を持っていません。
   ただし Studio 本体（AI音楽部 Studio）と同じオリジンに置かれているため、
   Studio でライセンスキーを適用したときのセッションを読むことはできます。

   ⚠️ これは「表示の出し分け」であって、権限の検証ではありません。
   本当に隠さなければいけない本文は、ここではなく Worker 側から配るべきです。 */
/* 名前で1つずつ比べると、プランが増えたときに取りこぼす（Creator の人が無料あつかいになっていた）。
   Studio 本体の ROLE_RANK と同じ並びで、順位を比べる。 */
const ROLE_RANK = { free: 0, premium: 1, creator: 2, master: 3 };
function readStudioRole() {
  let token = null;
  try { token = localStorage.getItem("studio-next:session"); } catch { return "free"; }
  if (!token) return "free";
  try {
    const payload = token.split(".")[1];
    if (!payload) return "free";
    const json = JSON.parse(
      decodeURIComponent(
        atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
          .split("")
          .map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      )
    );
    if (json.exp && json.exp * 1000 < Date.now()) return "free";
    return json.role in ROLE_RANK ? json.role : "free";
  } catch {
    return "free";
  }
}

function isPremium() {
  return ROLE_RANK[readStudioRole()] >= ROLE_RANK.premium;
}

/* ============================================================
   データの共通化
   ============================================================
   辞典（01〜05）と楽器・奏法は形が少し違うので、
   画面側はこのヘルパー越しにだけ触る。
   データを足すときに UI を直さなくて済むのはこのため。 */
const INSTRUMENT_CATEGORY = {
  id: "instrument-technique", no: "", ja: "楽器・奏法",
  en: "Instrument Techniques", desc: "Suno V6が出力した奏法表現"
};

function dictCategories() {
  return STYLE_DICT_CATEGORIES.concat([INSTRUMENT_CATEGORY]);
}

function allEntries() {
  return STYLE_DICT_ENTRIES.concat(TECHNIQUE_ENTRIES);
}

const isInstrumentEntry = (e) => e.sourceType === "v6-instrument-expression";

/** 画面・コピー・プロンプト追加で使う英語表現（元データ。書き換えない） */
const promptTextOf = (e) => e.originalPrompt || e.englishPrompt || "";

/** カードの見出し（日本語） */
const titleJaOf = (e) => e.techniqueJa || e.japaneseName || "";

/** カードの見出し（英語） */
const titleEnOf = (e) => e.technique || e.englishPrompt || "";

const techEl = (id) => document.getElementById(id);
const findInstrumentById = (id) => TECHNIQUE_INSTRUMENTS.find(i => i.id === id);
const entriesFor = (instrumentId) => TECHNIQUE_ENTRIES.filter(e => e.instrumentId === instrumentId);
const countFor = (instrumentId) => entriesFor(instrumentId).length;
const findEntryById = (id) => allEntries().find(e => e.id === id);

/** englishPrompt から登録済みエントリーを引く（関連プロンプトのリンク用） */
function findEntryByPrompt(name) {
  const n = String(name || "").trim().toLowerCase();
  if (!n) return null;
  return allEntries().find(e => (e.englishPrompt || "").toLowerCase() === n) || null;
}

/* ============================================================
   検索
   ============================================================
   英語・日本語・ジャンル・楽器・奏法・効果・擬音・雰囲気のどれでも当たるようにする。
   「うにょ」で "うにょ〜" に当てたいので、含む/含まれるの両方向で見る。
   「切ないけど明るいJ-POP」のような文章でも、含まれるタグを拾って当たる。 */
const wordsOf = s => String(s || "").normalize("NFKC").toLowerCase().replace(/[〜~ー]+$/g, "").trim();
const flatOf = s => wordsOf(s).replace(/[\s、。,.！!？?〜~・]/g, "");
const isKatakana = c => /[ァ-ヶー]/.test(c || "");
/** 長い文の中に、その言葉があるか。
    「スラップ」の中の「ラップ」、"space" の中の "ace" のように、続きの一部には当てない */
function holds(text, word) {
  for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
    const p = text[at - 1], q = text[at + word.length], a = word[0], z = word[word.length - 1];
    if (isKatakana(a) && isKatakana(p)) continue;
    if (isKatakana(z) && isKatakana(q)) continue;
    if (/[a-z0-9]/.test(a) && /[a-z0-9]/.test(p || "")) continue;
    if (/[a-z0-9]/.test(z) && /[a-z0-9]/.test(q || "") && !/^s(?![a-z])/.test(text.slice(at + word.length))) continue;
    return true;
  }
  return false;
}

function scoreEntry(entry, rawQuery) {
  const q = wordsOf(rawQuery), flat = flatOf(rawQuery);
  if (!flat) return 0;
  let score = 0;
  const hit = (field, weight) => {
    const f = wordsOf(field), ff = flatOf(field);
    if (!ff) return;
    if (ff === flat) score += weight * 3;
    // 「うにょ」で "うにょ〜" に当てたいので、含む・含まれるの両方向で見る。1文字の語は、文の側からは拾わない
    else if (holds(f, q) || (!isKatakana(flat[0]) && !/[a-z]/.test(flat[0]) && ff.includes(flat)) || (isKatakana(flat[0]) && ff.startsWith(flat)) || (ff.length >= 2 && holds(q, f))) score += weight;
  };

  (entry.tags || []).forEach(t => hit(t, 3));
  hit(titleJaOf(entry), 3);
  hit(titleEnOf(entry), 3);

  if (isInstrumentEntry(entry)) {
    const inst = findInstrumentById(entry.instrumentId);
    if (inst) { hit(inst.instrumentJa, 2); hit(inst.instrument, 2); }
    hit(entry.soundDescription, 1);
  }

  hit(entry.meaning, 1);
  hit(promptTextOf(entry), 1);
  (entry.recommendations || []).forEach(r => hit(r, 1));
  return score;
}

function searchEntries(rawQuery) {
  return allEntries()
    .map(e => ({ entry: e, score: scoreEntry(e, rawQuery) }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(x => x.entry);
}

/** 画面の選択肢（ジャンル・ムード・声・楽器など）からも探す。
    「サックス」は辞典に無いが、楽器の選択肢にはある、というときに案内するため。読み方は「どんな曲にしたい？」と同じ */
function searchChoices(rawQuery) {
  const from = { genre: ["genre", "ジャンル", LIST.genres], mood: ["genre", "ムード", LIST.moods], singer: ["vocal", "声", LIST.singers], tone: ["vocal", "声の高さ・太さ", WORDS.TONES], quality: ["vocal", "声の感じ", LIST.voiceQualities], tempo: ["arr", "速さ", LIST.tempoPresets], inst: ["inst", "楽器", allInstruments], prod: ["arr", "仕上がり", LIST.productions], era: ["arr", "年代感", LIST.eras], dyn: ["arr", "展開", LIST.dynamicsOpts], meter: ["arr", "拍子", LIST.meters], groove: ["arr", "ノリ", LIST.grooves] };
  const out = [], add = (k, id) => { const [tab, name, list] = from[k], x = list.find(y => y.id === id); if (x && !out.some(o => o.id === id && o.name === name)) out.push({ tab, name, id, label: `${name}：${x.label}` }); };
  KOUBOU_WISH.readWish(rawQuery).hits.forEach(h => h.eff.forEach(e => {
    if (e.weak) return;
    if (from[e.k]) add(e.k, e.v);
    // 「ギター」のように幅のある言葉は、当てはまる楽器をぜんぶ出す
    if (e.k === "gen") allInstruments.filter(x => CORE.family(x.tag) === e.v).forEach(x => add("inst", x.id));
  }));
  return out.slice(0, 12);
}

/* ============================================================
   プロンプトへの反映
   ============================================================

   単純な羅列にせず、カテゴリー順（01→05→楽器・奏法）に並べ替えてから
   既存の state.extras へ渡す。app.js 側で detail 部に合流するため、
   結果は
     128 BPM, bright major key, bittersweet longing, Rhodes chords,
     soft tape saturation, female vocals (breathy)
   のように意味のまとまりごとに並ぶ。

   ⚠️ 英語表現そのものは書き換えない。並べ替えと、楽器名の前置きだけを行う。 */
function phraseFor(entry) {
  if (!isInstrumentEntry(entry)) return promptTextOf(entry);
  const inst = findInstrumentById(entry.instrumentId);
  const name = inst ? inst.instrument.split(" / ")[0].toLowerCase() : "";
  return name ? `${name} with ${entry.originalPrompt}` : entry.originalPrompt;
}

function categoryOrder(entry) {
  const cats = dictCategories();
  const i = cats.findIndex(c => c.id === entry.category);
  return i < 0 ? cats.length : i;
}

/** techState.added の内容を state.extras へ反映する。
    相談モードなど他の経路で入った extras は消さない。 */
function syncExtras() {
  const mine = new Set(techState.added.map(a => a.text).filter(Boolean));
  const others = state.extras.filter(x => !mine.has(x));
  const sorted = techState.added
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(a => a.text)
    .filter(Boolean);           // BPM項目は本文を持たない（BPM欄へ入れている）
  state.extras.length = 0;
  others.concat(sorted).forEach(x => state.extras.push(x));
}

/* 「128 BPM」のようなテンポ項目は、文章として足すと
   ジャンルのおまかせ補完が出すBPMと二重に並んでしまう
   （例: "104 BPM, ..., 128 BPM"）。既存のBPM欄へ流し込んで1つに保つ。 */
const BPM_RE = /^(\d{2,3})\s*BPM$/i;

function applyBpm(value) {
  const input = document.getElementById("bpm-input");
  if (!input) return;
  input.value = value === null ? "" : value;
  // 既存のinputハンドラにそのまま処理させる（tempoWordの追従もそちらに任せる）
  input.dispatchEvent(new Event("input"));
}

function addToStylePrompt(entry) {
  if (techState.added.some(a => a.id === entry.id)) {
    toast("この表現はすでに追加されています");
    return;
  }
  pushEntry(entry);
  markStale();
  render();
  renderAdded();
  toast("スタイルに追加しました🎵");
}

/** 辞典の1件を、選択に入れる（知らせは出さない。共有リンクから入れるときも使う） */
function pushEntry(entry) {
  const bpm = !isInstrumentEntry(entry) && BPM_RE.exec(promptTextOf(entry));
  if (bpm) {
    const prev = techState.added.find(a => a.kind === "bpm");
    if (prev) techState.added.splice(techState.added.indexOf(prev), 1);
    techState.added.push({ id: entry.id, text: "", order: categoryOrder(entry), kind: "bpm", label: promptTextOf(entry) });
    applyBpm(parseInt(bpm[1], 10));
    syncExtras();
  } else {
    techState.added.push({ id: entry.id, text: phraseFor(entry), order: categoryOrder(entry), kind: "text" });
    syncExtras();
  }
}
/** 保存してあった印（id）から、札を作り直す。辞典に無いものは使わない */
function restoreAdded(ids) {
  techState.added = [];
  (ids || []).map(findEntryById).filter(Boolean).forEach(e => {
    const bpm = !isInstrumentEntry(e) && BPM_RE.exec(promptTextOf(e));
    techState.added.push(bpm ? { id: e.id, text: "", order: categoryOrder(e), kind: "bpm", label: promptTextOf(e) } : { id: e.id, text: phraseFor(e), order: categoryOrder(e), kind: "text" });
  });
  renderAdded();
}

function removeFromStylePrompt(id) {
  const i = techState.added.findIndex(a => a.id === id);
  if (i < 0) return;
  const [removed] = techState.added.splice(i, 1);
  if (removed.kind === "bpm") applyBpm(null);
  syncExtras();
  markStale();
  render();
  renderAdded();
}

function renderAdded() {
  const box = techEl("tech-added");
  if (!box) return;
  // リセット等で state 側から消えていたら、こちらも合わせる
  techState.added = techState.added.filter(a =>
    // 速さをほかの所で変えたら、札も外す（札は「128 BPM」のまま、中身は68、を防ぐ）
    a.kind === "bpm" ? `${state.bpm} BPM` === a.label : state.extras.includes(a.text));
  if (!techState.added.length) { box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  box.innerHTML = `<p class="tech-added-title">スタイルに追加済み（${techState.added.length}件）</p>`;
  const row = document.createElement("div");
  row.className = "tech-added-row";
  techState.added.slice().sort((a, b) => a.order - b.order).forEach(a => {
    const chip = document.createElement("span");
    chip.className = "tech-added-chip";
    chip.innerHTML = `<span>${escapeHtml(a.label || a.text)}</span>`;
    const x = document.createElement("button");
    x.type = "button";
    x.setAttribute("aria-label", `「${a.label || a.text}」を外す`);
    x.textContent = "×";
    x.addEventListener("click", () => removeFromStylePrompt(a.id));
    chip.appendChild(x);
    row.appendChild(chip);
  });
  box.appendChild(row);
}

/* ============================================================
   状態
   ============================================================ */
const techState = {
  category: "rhythm-mood",     // 辞典カテゴリー
  instrumentCategory: "all",   // 楽器・奏法内での楽器カテゴリー絞り込み
  instrumentId: null,
  query: "",
  added: [],
  expanded: {}                 // 「詳しく見る」の開閉
};

/* ============================================================
   関連プロンプトのリンク化
   ============================================================
   「bright major key と好相性」の bright major key を押せるようにする。
   登録済みのものだけリンクになり、未登録のものは普通の文字のまま残る
   （あとでデータを足せば自動でリンクになる）。 */
let promptIndexCache = null;
function promptIndex() {
  if (promptIndexCache) return promptIndexCache;
  promptIndexCache = allEntries()
    .filter(e => e.englishPrompt)
    .map(e => ({ name: e.englishPrompt, id: e.id }))
    .sort((a, b) => b.name.length - a.name.length); // 長い名前から先に当てる
  return promptIndexCache;
}

function linkifyPrompts(text) {
  // 1つずつ置きかえると、先に作ったリンクの中（soft tape saturation の中の tape saturation）をまた囲んでしまう。
  // 長い名前から並べて、1回で置きかえる
  const list = promptIndex(), byName = new Map(list.map(x => [x.name.toLowerCase(), x.id]));
  const re = new RegExp(list.map(x => x.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "gi"), src = String(text || "");
  let out = "", at = 0;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    out += escapeHtml(src.slice(at, m.index)) + `<button type="button" class="tech-link" data-goto="${escapeHtml(byName.get(m[0].toLowerCase()))}">${escapeHtml(m[0])}</button>`;
    at = m.index + m[0].length;
  }
  return out + escapeHtml(src.slice(at));
}

function gotoEntry(id) {
  const entry = findEntryById(id);
  if (!entry) return;
  techState.query = "";
  const search = techEl("tech-search");
  if (search) search.value = "";
  renderSearchResult("");
  techState.category = entry.category;
  if (isInstrumentEntry(entry)) {
    techState.instrumentId = entry.instrumentId;
    techState.instrumentCategory = "all";
  }
  techState.expanded[id] = true;
  renderCategoryChips();
  renderCategoryBody();
  setTimeout(() => {
    const card = document.querySelector(`.tech-card[data-id="${CSS.escape(id)}"]`);
    if (card) {
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.add("flash");
      setTimeout(() => card.classList.remove("flash"), 1200);
    }
  }, 0);
}

/* 動的に作ったリンクはまとめて拾う */
document.addEventListener("click", (e) => {
  const btn = e.target.closest && e.target.closest(".tech-link");
  if (btn && btn.dataset.goto) gotoEntry(btn.dataset.goto);
});

/* ============================================================
   カード
   ============================================================ */
const STATUS_LABEL = {
  reference:  { text: "参考プロンプト",     cls: "unverified" },
  unverified: { text: "未検証",             cls: "unverified" },
  verified:   { text: "AI音楽部検証済み",   cls: "verified" }
};

function buildCard(entry) {
  const premium = isPremium();
  const st = STATUS_LABEL[entry.verificationStatus] || STATUS_LABEL.reference;
  const instrument = isInstrumentEntry(entry) ? findInstrumentById(entry.instrumentId) : null;
  const open = !!techState.expanded[entry.id];

  const card = document.createElement("article");
  card.className = "tech-card";
  card.dataset.id = entry.id;

  /* --- 見出し + バッジ --- */
  const head = document.createElement("div");
  head.className = "tech-card-head";
  head.innerHTML =
    `<div class="tech-card-names">
       <strong>${escapeHtml(titleJaOf(entry))}</strong>
       <span>${escapeHtml(titleEnOf(entry))}</span>
       ${instrument ? `<small>${escapeHtml(instrument.instrumentJa)}</small>` : ""}
     </div>
     <div class="tech-badges">
       <span class="tech-badge ${isInstrumentEntry(entry) ? "suno" : "dict"}">${isInstrumentEntry(entry) ? "Suno V6表現" : "スタイル辞典"}</span>
       <span class="tech-badge ${st.cls}">${escapeHtml(st.text)}</span>
     </div>`;
  card.appendChild(head);

  /* --- 意味・効果 --- */
  const desc = document.createElement("div");
  desc.className = "tech-card-desc";
  desc.innerHTML =
    (entry.meaning ? `<p>${escapeHtml(entry.meaning)}</p>` : "") +
    (entry.soundDescription ? `<p class="tech-sound">🔊 ${escapeHtml(entry.soundDescription)}</p>` : "");
  card.appendChild(desc);

  /* --- 英語プロンプト（元データ。書き換えない） --- */
  const orig = document.createElement("div");
  orig.className = "tech-orig";
  orig.innerHTML =
    `<p class="tech-orig-label">${isInstrumentEntry(entry) ? "Suno V6表現" : "英語プロンプト"}</p>
     <p class="tech-orig-text">${escapeHtml(promptTextOf(entry))}</p>` +
    (isInstrumentEntry(entry)
      ? `<p class="tech-orig-note">Suno V6がこの奏法・演奏表現を表すために使用した表現です。入力すれば必ず同じ奏法が再現されることを保証するものではありません。</p>`
      : "");
  card.appendChild(orig);

  /* --- 詳細（相性・注意・関連・タグ） --- */
  if (open) {
    const detail = document.createElement("div");
    detail.className = "tech-card-detail";
    let html = "";

    if ((entry.recommendations || []).length) {
      html += `<p class="tech-sub">相性の良い組み合わせ</p><ul class="tech-list">` +
        entry.recommendations.map(r => `<li>${linkifyPrompts(r)}</li>`).join("") + `</ul>`;
    }
    if ((entry.cautions || []).length) {
      html += `<p class="tech-sub warn">注意</p><ul class="tech-list warn">` +
        entry.cautions.map(c => `<li>${linkifyPrompts(c)}</li>`).join("") + `</ul>`;
    }

    // 本文に出てこなかった関連プロンプトも押せるように並べる
    const shown = (entry.recommendations || []).concat(entry.cautions || []).join(" ");
    const extraRelated = (entry.relatedPrompts || []).filter(n => !shown.includes(n));
    if (extraRelated.length) {
      html += `<p class="tech-sub">関連</p><p class="tech-related">` +
        extraRelated.map(n => linkifyPrompts(n)).join(" / ") + `</p>`;
    }

    if ((entry.tags || []).length) {
      html += `<p class="tech-sub">タグ</p><p class="tech-tags">` +
        entry.tags.map(t => `<span>${escapeHtml(t)}</span>`).join("") + `</p>`;
    }
    detail.innerHTML = html;
    card.appendChild(detail);
  }

  /* --- AI音楽部検証済み（Premium） --- */
  const ver = document.createElement("div");
  ver.className = "tech-verified";
  const verHead = `<p class="tech-ver-label">AI音楽部 検証済み<span class="tech-badge premium">Premium</span></p>`;
  if (!premium) {
    ver.innerHTML = verHead +
      `<p class="tech-locked">検証済みプロンプト・補助ワード・検証メモは Studio Premium 以上で表示されます。</p>`;
  } else if (entry.verificationStatus === "verified") {
    ver.innerHTML = verHead +
      `<p class="tech-ver-text">${escapeHtml(entry.verifiedPrompt || "")}</p>` +
      ((entry.recommendedModifiers || []).length
        ? `<p class="tech-ver-mods">補助ワード: ${entry.recommendedModifiers.map(m => escapeHtml(m)).join(" / ")}</p>` : "") +
      (entry.verificationNote ? `<p class="tech-ver-note">📝 ${escapeHtml(entry.verificationNote)}</p>` : "") +
      (entry.testedModel ? `<p class="tech-ver-meta">検証: ${escapeHtml(entry.testedModel)}${entry.testedDate ? " / " + escapeHtml(entry.testedDate) : ""}</p>` : "");
  } else {
    ver.innerHTML = verHead +
      `<p class="tech-locked">この表現はまだ検証していません。検証が済み次第ここに追記されます。</p>`;
  }
  card.appendChild(ver);

  /* --- ボタン --- */
  const btns = document.createElement("div");
  btns.className = "tech-card-btns";

  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "btn main tech-btn";
  addBtn.textContent = "＋ プロンプトに追加";
  addBtn.addEventListener("click", () => addToStylePrompt(entry));
  btns.appendChild(addBtn);

  if (isInstrumentEntry(entry)) {
    const c1 = document.createElement("button");
    c1.type = "button";
    c1.className = "btn sub tech-btn";
    c1.textContent = "📋 この奏法だけ";
    c1.addEventListener("click", () => copyText(entry.originalPrompt, "奏法の表現をコピーしました"));
    const c2 = document.createElement("button");
    c2.type = "button";
    c2.className = "btn sub tech-btn";
    c2.textContent = "📋 楽器名込み";
    c2.addEventListener("click", () => copyText(phraseFor(entry), "楽器名込みでコピーしました"));
    btns.append(c1, c2);
  } else {
    const c = document.createElement("button");
    c.type = "button";
    c.className = "btn sub tech-btn";
    c.textContent = "📋 コピー";
    c.addEventListener("click", () => copyText(promptTextOf(entry), "コピーしました"));
    btns.appendChild(c);
  }

  const more = document.createElement("button");
  more.type = "button";
  more.className = "btn sub tech-btn";
  more.textContent = open ? "▲ 閉じる" : "▼ 詳しく見る";
  more.addEventListener("click", () => {
    techState.expanded[entry.id] = !open;
    if (techState.query.trim()) renderSearchResult(techState.query);
    else renderCategoryBody();
  });
  btns.appendChild(more);

  card.appendChild(btns);
  return card;
}

/* ============================================================
   カテゴリー表示
   ============================================================ */
function renderCategoryChips() {
  const box = techEl("tech-category-chips");
  if (!box) return;
  box.innerHTML = "";
  dictCategories().forEach(c => {
    const n = c.id === "instrument-technique"
      ? TECHNIQUE_ENTRIES.length
      : STYLE_DICT_ENTRIES.filter(e => e.category === c.id).length;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip tech-cat-chip" + (techState.category === c.id ? " on" : "");
    b.dataset.id = c.id;
    b.innerHTML = `<span>${c.no ? c.no + " " : ""}${escapeHtml(c.ja)}</span><small>${escapeHtml(c.en)}・${n}</small>`;
    b.addEventListener("click", () => {
      techState.category = c.id;
      techState.instrumentId = null;
      renderCategoryChips();
      renderCategoryBody();
    });
    box.appendChild(b);
  });
}

function renderCategoryBody() {
  const box = techEl("tech-category-body");
  if (!box) return;
  box.innerHTML = "";

  const cat = dictCategories().find(c => c.id === techState.category);
  if (!cat) return;

  const lead = document.createElement("p");
  lead.className = "tech-cat-lead";
  lead.textContent = `${cat.no ? cat.no + " " : ""}${cat.en} — ${cat.desc}`;
  box.appendChild(lead);

  if (cat.id !== "instrument-technique") {
    const list = STYLE_DICT_ENTRIES.filter(e => e.category === cat.id);
    const grid = document.createElement("div");
    grid.className = "tech-card-grid";
    list.forEach(e => grid.appendChild(buildCard(e)));
    box.appendChild(grid);
    return;
  }

  /* --- 楽器・奏法 --- */
  const note = document.createElement("p");
  note.className = "tech-source-note";
  note.textContent = "Suno V6が奏法・演奏表現を表す際に使用した表現を含みます。";
  box.appendChild(note);

  const catRow = document.createElement("div");
  catRow.className = "chip-row";
  const cats = [{ id: "all", ja: "すべて" }].concat(TECHNIQUE_CATEGORIES);
  cats.forEach(c => {
    const n = c.id === "all"
      ? TECHNIQUE_ENTRIES.length
      : TECHNIQUE_INSTRUMENTS.filter(i => i.category === c.id).reduce((s, i) => s + countFor(i.id), 0);
    if (!n && c.id !== "all") return; // 中身が無い分類は、押しても何も出ないので並べない
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip tech-cat-chip" + (techState.instrumentCategory === c.id ? " on" : "");
    b.innerHTML = `<span>${escapeHtml(c.ja)}</span><small>${n}</small>`;
    b.addEventListener("click", () => {
      techState.instrumentCategory = c.id;
      techState.instrumentId = null;
      renderCategoryBody();
    });
    catRow.appendChild(b);
  });
  box.appendChild(catRow);

  const grid = document.createElement("div");
  grid.className = "tech-inst-grid";
  const list = techState.instrumentCategory === "all"
    ? TECHNIQUE_INSTRUMENTS
    : TECHNIQUE_INSTRUMENTS.filter(i => i.category === techState.instrumentCategory);
  // データのある楽器だけを並べる。まだのものは名前だけを、畳んで見せる
  const waiting = list.filter(i => !countFor(i.id));
  list.filter(i => countFor(i.id)).forEach(inst => {
    const n = countFor(inst.id);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tech-inst-card" + (techState.instrumentId === inst.id ? " on" : "");
    b.innerHTML =
      `<strong>${escapeHtml(inst.instrumentJa)}</strong>` +
      `<small>${escapeHtml(inst.instrument)}</small>` +
      `<span class="tech-inst-count">${n}件</span>`;
    b.addEventListener("click", () => {
      techState.instrumentId = techState.instrumentId === inst.id ? null : inst.id;
      renderCategoryBody();
    });
    grid.appendChild(b);
  });
  box.appendChild(grid);
  if (waiting.length) {
    const fold = document.createElement("details");
    fold.className = "fold";
    fold.innerHTML = `<summary>奏法の表現を準備中の楽器（${waiting.length}種）</summary><p class="panel-note">まだ、奏法の表現はありません。楽器そのものは「楽器」のタブで選ぶか、「自由に追加」に英語の名前を書くと使えます。</p><p class="waiting-list">${waiting.map(i => `<span>${escapeHtml(i.instrumentJa)}</span>`).join("")}</p>`;
    box.appendChild(fold);
  }

  if (!techState.instrumentId) return;

  const inst = findInstrumentById(techState.instrumentId);
  const entries = entriesFor(techState.instrumentId);

  const head = document.createElement("div");
  head.className = "tech-detail-head";
  head.innerHTML = `<h3>${escapeHtml(inst.instrumentJa)}<small>${escapeHtml(inst.instrument)}</small></h3>`;
  box.appendChild(head);

  if (!entries.length) {
    const p = document.createElement("p");
    p.className = "tech-empty";
    p.textContent = "この楽器の表現データはまだ登録されていません。元データが入り次第ここに並びます。";
    box.appendChild(p);
    return;
  }

  const eGrid = document.createElement("div");
  eGrid.className = "tech-card-grid";
  entries.forEach(e => eGrid.appendChild(buildCard(e)));
  box.appendChild(eGrid);
}

/* ============================================================
   辞典の検索結果
   ============================================================ */
function renderSearchResult(query) {
  const box = techEl("tech-search-result");
  const body = techEl("tech-category-body");
  const chips = techEl("tech-category-chips");
  if (!box) return;
  box.innerHTML = "";

  const active = !!query.trim();
  box.hidden = !active;
  if (body) body.hidden = active;
  if (chips) chips.hidden = active;
  const catLabel = techEl("tech-category-label");
  if (catLabel) catLabel.hidden = active;
  if (!active) return;

  // ジャンルや楽器の選択肢にあるものは、そこで選べるように案内する
  const choices = searchChoices(query);
  if (choices.length) {
    const p = document.createElement("p"), row = document.createElement("div");
    p.className = "tech-result-label"; p.textContent = "選択肢にあります（押すと、その場所を開きます）";
    row.className = "chip-row";
    choices.forEach(c => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.innerHTML = `<span>${escapeHtml(c.label)}</span>`;
      b.addEventListener("click", () => { showTab(c.tab); const t = document.querySelector(`#panel-${c.tab} .chip[data-id="${CSS.escape(String(c.id))}"]`); (t || document.getElementById("detail-area")).scrollIntoView({ behavior: "smooth", block: "center" }); if (t) t.focus({ preventScroll: true }); });
      row.appendChild(b);
    });
    box.append(p, row);
  }

  const hits = searchEntries(query);
  if (!hits.length) {
    if (choices.length) return;
    box.innerHTML =
      `<p class="tech-empty">「${escapeHtml(query)}」に当たる表現は見つかりませんでした。` +
      `別の言い方（雰囲気・楽器名・擬音・英語）でも試してみてください。</p>`;
    return;
  }

  const p = document.createElement("p");
  p.className = "tech-result-label";
  p.textContent = `辞典の表現：${hits.length}件` + (hits.length > 24 ? "（近い順に24件まで出しています）" : "");
  box.appendChild(p);

  const grid = document.createElement("div");
  grid.className = "tech-card-grid";
  hits.slice(0, 24).forEach(e => grid.appendChild(buildCard(e)));
  box.appendChild(grid);
}

/* ============================================================
   初期化
   ============================================================ */
function initTechniques() {
  buildTabs();

  const search = techEl("tech-search");
  if (search) {
    let timer = null;
    search.addEventListener("input", e => {
      techState.query = e.target.value;
      clearTimeout(timer);
      timer = setTimeout(() => renderSearchResult(techState.query), 150);
    });
  }

  const clear = techEl("tech-search-clear");
  if (clear) {
    clear.addEventListener("click", () => {
      techState.query = "";
      if (search) search.value = "";
      renderSearchResult("");
      if (search) search.focus();
    });
  }

  renderCategoryChips();
  renderCategoryBody();
  renderAdded();

  // Premium表示は Studio のセッション次第で変わるため、戻ってきたら描き直す
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && activeTab === "dict") {
      if (techState.query.trim()) renderSearchResult(techState.query);
      else renderCategoryBody();
    }
  });
}

/* app.js の init が終わってから走らせる（state / toast / render を使うため） */
document.addEventListener("DOMContentLoaded", () => setTimeout(initTechniques, 0));
