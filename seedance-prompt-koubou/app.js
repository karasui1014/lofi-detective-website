/* ============================================================
   シーダンス2.5 プロンプト工房 ── 画面
   中身の計算は core.js・builder.js・validator.js、保存は store.js。
   ここは「画面を描く」「押されたら中身を変える」だけを受け持つ。
   ============================================================ */
"use strict";

/* ---------- モード定義 ---------- */
const MODES = [
  {
    id: "lv0", name: "文章だけで作る", tag: "素材なし",
    sub: "用意するもの：なし",
    desc: "背景・イメージ・1回きりのカット向け。",
    prepare: ["何も要りません。やりたいことを1行書けば始められます", "同じ人物を、次の動画でもう一度出すことはできません（顔が変わります）"]
  },
  {
    id: "lv1", name: "キャラや物を固定する", tag: "絵を参照", recommend: true,
    sub: "用意するもの：参考の絵 数枚",
    desc: "同じ人物・同じ物を、いくつものカットに出したいとき。MVはたいていこれです。",
    prepare: ["顔がはっきり写った絵（1〜2枚）", "衣装や持ち物の色と形がわかる絵", "場所の絵", "たくさん入れるほど混ざりやすくなります。まずは4〜7枚までで試してください。"]
  },
  {
    id: "lv2", name: "長い1本を作り込む", tag: "絵＋始まりと終わり",
    sub: "用意するもの：参考の絵・カット割り",
    desc: "20〜30秒を1回で作るとき。始まりと終わりの画まで決めます。",
    prepare: ["人物・衣装・場所の絵", "始まり → 展開 → 終わりのカット割り", "音の設計（環境音・効果音・せりふと、鳴るタイミング）"]
  },
  {
    id: "edit", name: "できた動画の一部を直す", tag: "編集",
    sub: "用意するもの：直したい動画1本",
    desc: "作り直さずに、一部だけ入れ替える・足す・消す。",
    prepare: ["直したい動画（4〜30秒。20秒までが安定しやすいです）", "入れ替えに使う絵（必要なら）"]
  },
  {
    id: "extend", name: "動画の前や後ろを伸ばす", tag: "延長",
    sub: "用意するもの：伸ばしたい動画1本",
    desc: "続きの場面、または前の場面を作ります。",
    prepare: ["伸ばしたい動画", "つなぎ目で人物と物がどこにあるかのメモ", "直すのも伸ばすのもしたいときは、先に直して、できた動画を伸ばします"]
  }
];

/* モードごとに表示するパネル */
const VISIBLE = {
  lv0:  ["step-mode", "step-meta", "step-beats", "step-look", "step-audio", "step-guards"],
  lv1:  ["step-mode", "step-meta", "step-characters", "step-refs", "step-frames", "step-beats", "step-look", "step-audio", "step-guards"],
  lv2:  ["step-mode", "step-meta", "step-characters", "step-refs", "step-frames", "step-opening", "step-beats", "step-closing", "step-look", "step-audio", "step-guards"],
  edit: ["step-mode", "step-meta", "step-refs", "step-edit", "step-guards"],
  extend: ["step-mode", "step-meta", "step-characters", "step-refs", "step-extend", "step-beats", "step-look", "step-audio", "step-guards"]
};
const FRAME_HINTS = {
  "": "",
  semantic: "文章で「この絵で始めて、この絵で終わって」と頼みます。どの版でも使えますが、ぴったり同じにはなりません。",
  keyframes: "並べた絵を、順番どおりに通るように頼みます。「参照する素材」の並び順がそのまま順番になります。",
  strict: "最初と最後の絵を、専用の欄に入れて使います。画面比は最初の絵と同じになり、ほかの参照の絵は一緒に使えません。"
};
const SOURCE_NAMES = { ai: "AIの案", pro: "「こだわり」で作った内容" };

const FACTS = window.STUDIO_FACTS || null;
const TAB_ID = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

let state = blankState();
const langNow = () => Builder.langOf(state);   /* プロンプトのことば。作品といっしょに残す */
let st = null;            /* 保存（store.js） */
let issues = [];
let simpleInfo = null;
let view = "text";        /* できたプロンプトの見せ方："text"（貼る文）| "ja"（日本語の説明） */
let checkResult = null;   /* 貼って点検の結果 */

/* 画面の右に結果が並ぶ広さか。狭いときは、下の帯と、畳んだ段を使う */
const WIDE = window.matchMedia("(min-width: 1181px)");
const PHONE = window.matchMedia("(max-width: 680px)");

/* ---------- 小道具 ---------- */
const $ = id => document.getElementById(id);
const clone = v => JSON.parse(JSON.stringify(v));
function esc(v) {
  return String(v === null || v === undefined ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function dateLabel(iso) {
  if (FACTS && FACTS.formatChecked) return FACTS.formatChecked(iso);
  const p = String(iso).split("-").map(Number);
  return p[0] + "年" + p[1] + "月" + p[2] + "日";
}
function isOld(iso) {
  if (FACTS && FACTS.isStale) return FACTS.isStale(iso);
  return Date.now() - new Date(iso + "T00:00:00").getTime() > 90 * 86400000;
}
/* 選択肢。画面には日本語だけを出し、英語は「できたプロンプト」で見える */
function optionsFrom(dict, selected, blankLabel) {
  let h = blankLabel ? '<option value="">' + esc(blankLabel) + "</option>" : "";
  dict.forEach(d => {
    const v = typeof d === "string" ? d : d.en !== undefined ? d.en : d.v;
    const l = typeof d === "string" ? d : d.ja || d.l;
    h += '<option value="' + esc(v) + '"' + (v === selected ? " selected" : "") + ">" + esc(l) + "</option>";
  });
  return h;
}
/* ボタンの並びを描く。中身が同じなら作り直さない。
   作り直すと、数字を打った直後に押したボタンが、押している途中で別物になって効かなくなる。
   キーボードで動かしている人の位置も、同じ番目のボタンへ戻す */
const drawn = {};
function putButtons(id, html) {
  const el = $(id);
  if (drawn[id] === html) return;
  const at = Array.from(el.querySelectorAll("button")).indexOf(document.activeElement);
  drawn[id] = html;
  el.innerHTML = html;
  const next = at === -1 ? null : el.querySelectorAll("button")[at];
  if (next) next.focus({ preventScroll: true });
}

let toastTimer = null;
function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, Math.max(2200, msg.length * 110));
}
/* 読んでほしい知らせ。自分で閉じるまで消えない */
function notice(msg) {
  $("notice-text").textContent = msg || "";
  $("notice").hidden = !msg;
}
function readout(id, msg) {
  $(id).textContent = msg || "";
  $(id).hidden = !msg;
}

/* ============================================================
   保存
   入力のたびに全部を書くと重いので、少しまとめてから書く。
   作品の操作の前と、画面を離れるときは、待たずにすぐ書く。
   ============================================================ */
let saveTimer = null;
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
}
function saveNow() {
  clearTimeout(saveTimer);
  const r = st.saveCurrent(state);
  /* 帯は上にあるので、下の方で書いている人にも気づいてもらえるように、最初の1回だけ手元にも出す */
  if (!r.ok && $("save-alert").hidden) toast("この端末に保存できていません。上の赤い枠を見てください");
  $("save-alert").hidden = r.ok;
  if (!r.ok) {
    $("save-alert-text").textContent = "いまの内容を、この端末に保存できませんでした（空き容量が足りないか、保存が止められています）。" +
      "このまま閉じると消えてしまうので、控えを書き出しておいてください。参考の絵や、使わない作品を消すと直ることがあります。";
  }
  if (r.other) {
    notice("別のタブでも、この工房を開いていたようです。そちらの内容は控えに残しました。上の「戻す」で開けます。");
    renderUndo();
  }
  if (!r.same) $("undo-note").hidden = $("btn-undo").hidden || r.kept;
  return r.ok;
}
/* 「戻せます」と言う前に、本当に控えが端末に入ったかを見る。
   入っていなければ、戻せるのは画面を閉じるまで（saveNow のあとに呼ぶ） */
function undoHint(what) {
  return st.kept() ? "「戻す」で" + what + "戻せます"
    : "戻せるのは、この画面を閉じるまでです。残したいときは「戻す」を押して、「ファイルに控える」で書き出してください";
}
/* まだ何も書いていない（控えるものが無い） */
function isBlankWork() {
  return isUntouched(state) && !state.simple.script.trim() && !state.ai.idea.trim() && !state.check.text.trim();
}
/* まるごと入れ替わる操作・消す操作の前に呼ぶ */
function remember(label) {
  if (isBlankWork()) return;
  st.remember(state, label);
  renderUndo();
}
function renderUndo() {
  const list = st.backups();
  const last = list[list.length - 1];
  $("btn-undo").hidden = !last;
  if (last) {
    $("btn-undo").textContent = "↩ " + last.label + (last.project !== undefined ? "を戻す" : "に戻す");
    $("btn-undo").title = new Date(last.at).toLocaleString("ja-JP");
  }
  $("btn-redo").hidden = !st.redos().length;
  $("undo-note").hidden = !last || st.kept();
}
function replaceState(next) {
  state = next;
  initStaticControls();
  syncControls();
  renderStructure();
  renderUndo();
}

/* かんたんの台本から作っている間だけ、作り直す。
   AIの案や、こだわりで作り込んだ内容は、かんたんを触っても変えない */
function applyIfSimple() {
  simpleInfo = state.source === "simple" ? applySimple(state) : null;
}
function markPro() {
  if (state.source === "simple") state.source = "pro";
}

/* ============================================================
   描画：構造（追加・削除・切り替えで呼ぶ）
   ============================================================ */
function visiblePanels() {
  if (state.ui === "check") return ["step-check"];
  if (state.ui === "ai") return ["step-setup", "step-ai"];
  if (state.ui === "simple") return ["step-setup", "step-simple"];
  const show = ["step-setup"].concat(VISIBLE[state.mode] || VISIBLE.lv1);
  /* 中身があるのに画面に出ない欄を作らない（プロンプトには出ているのに直せない、を防ぐ） */
  const more = (id, has) => { if (has && show.indexOf(id) === -1) show.push(id); };
  if (state.mode === "lv0" || state.mode === "lv1") {
    more("step-opening", state.opening);
    more("step-closing", state.closing);
    more("step-characters", state.characters.length);
    more("step-refs", state.refs.length);
  }
  if (state.mode === "edit" && state.edit.thenExtend) show.push("step-stage2");
  return show;
}

function renderStructure() {
  document.body.classList.toggle("is-simple", state.ui !== "pro");
  document.querySelectorAll("#uimode button").forEach(b => {
    b.classList.toggle("on", b.dataset.ui === state.ui);
    b.setAttribute("aria-pressed", String(b.dataset.ui === state.ui));
  });
  const show = visiblePanels();
  let n = 0;
  document.querySelectorAll("main .panel").forEach(p => {
    p.hidden = show.indexOf(p.id) === -1;
    if (p.hidden || !p.hasAttribute("data-pro")) return;
    p.querySelector(".step-num").textContent = ++n;
  });
  const checking = state.ui === "check";
  $("made").hidden = checking;
  $("checked").hidden = !checking;
  if (checking) {
    renderCheck();
    renderBar();
    saveSoon();
    return;
  }

  renderSetup();
  if (state.ui === "simple") {
    renderPurposes();
    renderSimpleImages();
    renderSimplePicks();
    renderSourceNote();
  } else if (state.ui === "pro") {
    $("beats-title").textContent = state.mode === "extend" ? "延長部分のカット表（時間割）" : "カット表（時間割）";
    renderModes();
    renderCharacters();
    renderRefs();
    renderFrames();
    renderChanges();
    renderBeats("main");
    renderBeats("stage2");
    renderDialogues();
    renderFolds();
  }
  renderOutput();
  renderBar();
}

/* ============================================================
   こだわりの段を畳む
   段が多いので、使っていないものは見出しと中身のひとことだけにできる。
   スマホでは、はじめから値の入っている段（光・音・崩れ防止・最初と最後の絵）を畳んでおく
   ============================================================ */
const folded = {};
function initFolds() {
  if (PHONE.matches) ["step-frames", "step-look", "step-audio", "step-guards"].forEach(id => { folded[id] = true; });
  document.querySelectorAll(".panel[data-pro]").forEach(p => {
    const now = document.createElement("p");
    now.className = "fold-now";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "fold-btn";
    b.dataset.fold = p.id;
    p.querySelector(".panel-title").appendChild(b);
    p.querySelector(".panel-title").after(now);
  });
  document.querySelector(".editor").addEventListener("click", e => {
    const b = e.target.closest("[data-fold]");
    if (!b) return;
    folded[b.dataset.fold] = !folded[b.dataset.fold];
    renderFolds();
    renderBar();
  });
}
function foldNow(id) {
  const names = (list, dict) => list.map(v => Builder.term(v, dict, "ja"));
  if (id === "step-look") return names(state.look.lighting, LIGHTING).concat(names(state.look.textures, TEXTURES), names(state.look.colors, COLORS)).join("・") || "まだ決めていません";
  if (id === "step-audio") {
    const A = state.audio, d = A.dialogues.filter(x => (x.text || "").trim()).length;
    return [A.noBgm ? "BGMなし" : "", (A.ambience || "").trim() ? "環境音あり" : "", (A.music || "").trim() ? "音楽あり" : "", d ? "せりふ " + d + "つ" : "せりふなし", (A.captions || "").trim() ? "字幕あり" : ""].filter(Boolean).join("・");
  }
  if (id === "step-guards") return "崩れ防止 " + state.guards.avoid.length + "個・変えないもの " + state.guards.locks.length + "個";
  if (id === "step-frames") return (FRAME_MODES.find(m => m.v === state.frames.mode) || FRAME_MODES[0]).l;
  if (id === "step-mode") return (MODES.find(m => m.id === state.mode) || MODES[0]).name;
  if (id === "step-characters") return state.characters.length ? state.characters.map(c => c.label).join("・") : "なし";
  if (id === "step-refs") return state.refs.length ? state.refs.length + "点" : "なし";
  if (id === "step-meta") return (state.meta.summary || "").trim() || "まだ書いていません";
  if (id === "step-beats") return state.beats.length + "カット・合計 " + Math.round(totalSec(state.beats) * 100) / 100 + "秒";
  if (id === "step-opening") return (state.opening || "").trim() || "まだ書いていません";
  if (id === "step-closing") return (state.closing || "").trim() || "まだ書いていません";
  if (id === "step-edit") return state.edit.changes.length + "か所";
  return "";
}
function renderFolds() {
  document.querySelectorAll(".panel[data-pro]").forEach(p => {
    const on = !!folded[p.id];
    const b = p.querySelector(".fold-btn"), now = p.querySelector(".fold-now");
    p.classList.toggle("folded", on);
    b.textContent = on ? "開く" : "畳む";
    b.setAttribute("aria-expanded", String(!on));
    const bad = on && !p.hidden && issues.some(x => x.level === "error" && placeOfIssue(x) === p.id);
    now.hidden = !on;
    now.textContent = (bad ? "直す所があります　" : "") + foldNow(p.id);
    now.classList.toggle("bad", bad);
  });
}

/* ============================================================
   下の帯（スマホ・タブレット）：いま何番目か・次へ・コピー
   ============================================================ */
let steps = [];
let stepAt = 0;
function titleOf(h) {
  const c = h.cloneNode(true);
  c.querySelectorAll(".step-num, .fold-btn, .opt-h, .core-badge").forEach(x => x.remove());
  return c.textContent.trim();
}
function renderBar() {
  steps = Array.from(document.querySelectorAll(".editor .panel:not([hidden]) .panel-title")).map(h => {
    const n = h.querySelector(".step-num");
    return { el: h, no: n ? n.textContent : "", name: titleOf(h) };
  });
  const checking = state.ui === "check";
  steps.push({ el: $(checking ? "checked-title" : "made-title"), no: "", name: checking ? "点検の結果" : "できたプロンプト", last: true });
  $("step-list").innerHTML = steps.map((x, i) => '<button type="button" data-step="' + i + '"><span class="step-num">' + (x.last ? "✓" : esc(x.no) || "・") + "</span>" + esc(x.name) + "</button>").join("");
  /* 段の多い「こだわり」だけ、まとめて畳む・開く */
  const pro = state.ui === "pro", shown = Array.from(document.querySelectorAll(".panel[data-pro]:not([hidden])"));
  const every = shown.length > 0 && shown.every(p => folded[p.id]);
  $("btn-fold-all").hidden = !pro;
  $("btn-fold-all").dataset.open = every ? "1" : "0";
  $("btn-fold-all").textContent = every ? "段を全部開く" : "段を全部畳む";
  markStep();
}
function markStep() {
  if (WIDE.matches || !steps.length) return;
  let at = 0;
  /* 見出しが、画面の上のほうまで来たら「いまここ」 */
  const line = PHONE.matches ? 110 : 160;
  steps.forEach((x, i) => { if (x.el.getBoundingClientRect().top <= line) at = i; });
  /* 設定を1行に畳んでいるスマホでは、すぐ下の1番目の段にいる */
  if (!at && PHONE.matches && steps[1] && steps[1].no && !$("step-setup").classList.contains("open")) at = 1;
  /* ページのいちばん下では、最後の段にいることにする（短い画面だと見出しが上まで来ない） */
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) at = steps.length - 1;
  stepAt = at;
  const x = steps[at], count = steps.filter(y => y.no).length;
  $("bar-step").textContent = (x.last ? "" : x.no ? x.no + " / " + count + "　" : "準備　") + x.name;
  $("bar-next").textContent = x.last ? "上へ" : at === steps.length - 2 ? "結果へ" : "次へ";
  document.querySelectorAll("#step-list button").forEach((b, i) => {
    b.classList.toggle("on", i === at);
    if (i === at) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
  });
  renderBarSub();
}
function renderBarSub() {
  let list = state.ui === "check" ? (checkResult ? checkResult.issues : []) : issues;
  if (state.ui === "ai" && state.source !== "ai") list = null;
  const empty = !list || (state.ui === "check" ? !state.check.text.trim() : isUntouched(state));
  const e = empty ? 0 : list.filter(x => x.level === "error").length, w = empty ? 0 : list.filter(x => x.level === "warn").length;
  $("bar-sub").textContent = empty ? "押すと一覧が開きます" : e ? "直す " + e + "・注意 " + w : w ? "注意 " + w : "気になる所なし";
  $("bar-sub").className = "bar-sub" + (e ? " err" : "");
}
function calm() { return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"; }
function goTo(el) {
  const p = el.closest(".panel[data-pro]");
  if (p && folded[p.id]) { folded[p.id] = false; renderFolds(); }
  if (PHONE.matches && el.closest("#setup-body")) openSetup(true);
  el.scrollIntoView({ behavior: calm(), block: "start" });
}
function sheet(open) {
  if (open) $("toast").hidden = true;   /* 知らせが一覧に重なって、押せない所ができるため */
  $("step-sheet").hidden = !open;
  $("bar-now").setAttribute("aria-expanded", String(open));
}
function bindBar() {
  let waiting = false;
  window.addEventListener("scroll", () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; markStep(); });
  }, { passive: true });
  WIDE.addEventListener("change", () => { sheet(false); markStep(); });
  $("bar-now").addEventListener("click", () => sheet($("step-sheet").hidden));
  on("step-list", "click", "[data-step]", b => { sheet(false); goTo(steps[Number(b.dataset.step)].el); });
  $("btn-fold-all").addEventListener("click", () => {
    const open = $("btn-fold-all").dataset.open === "1";
    document.querySelectorAll(".panel[data-pro]").forEach(p => { folded[p.id] = !open; });
    renderFolds();
    renderBar();
  });
  $("bar-next").addEventListener("click", () => {
    sheet(false);
    if (steps[stepAt].last) window.scrollTo({ top: 0, behavior: calm() });
    else goTo(steps[stepAt + 1].el);
  });
  $("bar-copy").addEventListener("click", e => { sheet(false); copyMain(e.currentTarget); });
  document.addEventListener("click", e => { if (!e.target.closest("#step-sheet, #bar-now")) sheet(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") sheet(false); });
  /* 文字を打つ間は、キーボードの上に帯が乗って入力欄が狭くなるので、しまっておく */
  if (window.visualViewport) {
    let tall = window.visualViewport.height;
    window.visualViewport.addEventListener("resize", () => {
      const h = window.visualViewport.height;
      if (h > tall) tall = h;
      const typing = /^(?:TEXTAREA|INPUT)$/.test((document.activeElement || {}).tagName || "");
      $("bar").classList.toggle("away", typing && h < tall - 150);
    });
    window.addEventListener("orientationchange", () => { tall = 0; });
  }
}

/* ============================================================
   版と基本の設定
   ============================================================ */
function renderSetup() {
  const o = optionsFor(state);
  const edit = state.ui === "pro" && state.mode === "edit";
  const strict = state.ui === "pro" && framesMode(state) === "strict";
  const extend = state.ui === "pro" && state.mode === "extend";

  putButtons("model-grid", MODELS.map(m =>
    '<button type="button" class="model-card' + (m.v === o.model.v ? " on" : "") + '" data-model="' + esc(m.v) + '" aria-pressed="' + (m.v === o.model.v) + '">' +
    '<span class="model-name">' + esc(m.l.replace("Seedance ", "")) + "</span>" +
    '<span class="model-tag">' + esc(m.tag) + "</span></button>"
  ).join(""));
  $("model-note").textContent = o.model.l + "：" + o.model.desc + "。" + o.min + "〜" + o.max + "秒・" + o.model.res.join("／") +
    "・参照の素材は合計" + o.lim.total + "まで。";
  $("setup-basic-now").textContent = [(STYLES.find(x => x.v === state.meta.style) || {}).l === "指定しない" ? "画風は指定なし" : STYLES.find(x => x.v === state.meta.style).l,
    edit ? "長さと画面比は元の動画と同じ" : shownDuration(state) + "秒・" + (extend || strict ? "画面比は自動" : aspectName(shownAspect(state)))].join("・");

  const styleName = { anime: "アニメ", real: "実写風", "3d": "3DCG" }[state.meta.style] || "画風なし";
  $("setup-line-now").textContent = [o.model.l.replace("Seedance ", ""), styleName].concat(edit ? ["長さは元の動画と同じ"] : [shownDuration(state) + "秒", extend || strict || shownAspect(state) === "auto" ? "比率は自動" : shownAspect(state)]).join("・");
  $("setup-line").setAttribute("aria-label", "版と基本の設定：" + $("setup-line-now").textContent + "。押すと変えられます");

  putButtons("style-picks", STYLES.map(x =>
    '<button type="button" class="pick' + (state.meta.style === x.v ? " on" : "") + '" data-style="' + esc(x.v) + '" title="' + esc(x.hint) +
    '" aria-pressed="' + (state.meta.style === x.v) + '">' + esc(x.l) + "</button>").join(""));

  $("duration-range").textContent = "（" + o.min + "〜" + o.max + "秒）";
  const dur = shownDuration(state);
  const box = $("set-duration");
  box.min = o.min;
  box.max = o.max;
  if (document.activeElement !== box) box.value = String(dur);
  putButtons("quick-seconds", QUICK_SECONDS.map(n =>
    '<button type="button" class="pick' + (n === dur ? " on" : "") + '" data-sec="' + n + '" aria-pressed="' + (n === dur) + '">' + n + "秒</button>").join(""));

  const cur = shownAspect(state);
  const list = o.aspects.map(a => ({ v: a, l: ASPECT_LABELS[a] }));
  if (o.aspects.indexOf(cur) === -1) list.push({ v: cur, l: cur + "（選べない値です）" });
  $("set-aspect").innerHTML = optionsFrom(list, cur);

  $("setup-length").hidden = edit;
  $("set-aspect").disabled = extend || strict;
  readout("setup-auto", edit ? "編集では、長さと画面比は元の動画と同じになります。"
    : extend ? "延長では、画面比は元の動画と同じになります。長さは、伸ばす部分の秒数です。"
    : strict ? "最初の絵をそのまま使うので、画面比は最初の絵と同じになります。" : "");

  const places = placesFor(o.model.v);
  $("set-place").innerHTML = '<option value="">まだ決めていない</option>' + PLACES.map(p => {
    const ok = places.indexOf(p) !== -1;
    return '<option value="' + esc(p.v) + '"' + (p.v === state.meta.place ? " selected" : "") + ">" + esc(p.l) + (ok ? "" : "（この版は未確認）") + "</option>";
  }).join("");
  const res = o.res.map(r => ({ v: r, l: r }));
  if (o.res.indexOf(state.meta.resolution) === -1) res.push({ v: state.meta.resolution, l: state.meta.resolution + "（選べない値です）" });
  $("set-resolution").innerHTML = optionsFrom(res, state.meta.resolution);
  $("place-note").textContent = [
    o.placeNote,
    o.unsureRes || o.unsureAspects ? "この場所で選べる" + [o.unsureRes && "解像度", o.unsureAspects && "画面比"].filter(Boolean).join("と") + "は、まだ全部は確かめられていません（未確認）。出しているのは版としての上限です。" : "",
    !o.place ? "場所を選ぶと、そこで選べる設定だけに絞ります。" : ""
  ].filter(Boolean).join("。").replace(/。。/g, "。");
  $("set-nobgm").checked = !!state.audio.noBgm;
  $("set-nosubs").checked = !!state.audio.noSubs;
  $("setup-more-now").textContent = [o.place ? o.place.l : "場所は未定", state.meta.resolution, state.audio.noBgm ? "BGMなし" : "", state.audio.noSubs ? "字幕なし" : ""].filter(Boolean).join("・");

  renderCosts();
  const old = isOld(FACTS_CHECKED);
  $("facts-line").innerHTML = "版の数字は " + esc(dateLabel(FACTS_CHECKED)) + "に、" +
    '<a href="' + esc(FACT_SOURCES.spec) + '" target="_blank" rel="noopener noreferrer">公式の対応表</a>で確かめたものです。' +
    (old ? "<strong>90日を過ぎたので、変わっているかもしれません。作る前に、公式の案内も見てください。</strong>" : "");
  renderBars();
}

function renderCosts() {
  const list = estimateCosts(state);
  const sec = list.length ? list[0].sec : 0;
  const video = usesVideo(state);      /* 動画を渡すと、費用の数え方が変わる */
  $("cost-now").textContent = !list.length ? "未確認" : (list.length === 1 ? list[0].text : list[0].placeName + " " + list[0].text + " ほか") + (video ? "（動画を渡さないとき）" : "");
  $("cost-video").hidden = !list.length;
  $("cost-video").className = "hint" + (video ? " hint--strong" : "");
  $("cost-video").textContent = video
    ? "いまの作り方では動画を渡すので、実際の費用は変わります。上は、動画を渡さないで作るときの数字です。"
    : "動画を渡さないで作るときの数字です。編集・延長・参照の動画では変わります。";
  if (!list.length) {
    $("cost-list").innerHTML = "<li>この版・解像度" + (state.meta.place ? "・場所" : "") + "の費用は、まだ確かめられていません。</li>";
    return;
  }
  $("cost-list").innerHTML = list.map(c =>
    "<li><strong>" + esc(c.placeName) + "</strong> " + esc(c.text) +
    '<span class="cost-basis">' + (sec ? sec + "秒・" : "") + esc(state.meta.resolution) + "。" + esc(c.basis) + (c.note ? "。" + esc(c.note) : "") +
    "（" + esc(dateLabel(c.checkedAt)) + "確認" + (c.source ? '・<a href="' + esc(c.source) + '" target="_blank" rel="noopener noreferrer">出典</a>' : "") + "）</span></li>"
  ).join("");
}

/* 曲のテンポから長さ */
function renderBars() {
  const btn = $("btn-bars");
  btn.hidden = true;
  if (!$("bpm").value || !$("bars").value) {
    $("bars-result").textContent = "2つ入れると、その小節がちょうど入る長さを計算します。";
    return;
  }
  const r = barsToSec($("bpm").value, $("bars").value, 4);
  if (!r) {
    $("bars-result").textContent = "テンポは30〜300、小節の数は1以上で入れてください。";
    return;
  }
  let t = $("bars").value + "小節は " + r.exact + "秒（1小節 " + r.bar + "秒）。";
  if (r.tooLong) {
    t += "1回で作れるのは30秒までなので、このテンポなら" + r.maxBars + "小節ずつに分けてください。";
  } else {
    t += r.tooShort ? "いちばん短くても4秒なので、4秒で作って、使うところだけ編集で切ります。" : "足りなくならないように " + r.sec + "秒で作って、余りは編集で切ります。";
    btn.hidden = false;
    btn.textContent = "長さを " + r.sec + "秒にする";
    btn.dataset.sec = String(r.sec);
  }
  $("bars-result").textContent = t;
}

/* スマホだけ。設定を1行に畳む・開く（広い画面では、いつも全部出ている） */
function openSetup(open) {
  $("step-setup").classList.toggle("open", open);
  $("setup-line").setAttribute("aria-expanded", String(open));
  $("setup-line-do").textContent = open ? "閉じる" : "変える";
  if (open) $("setup-basic").open = true;
  markStep();
}

/* 長さを決める。作れない数字は近い数に直し、直したことを伝える */
function changeDuration(v) {
  const o = optionsFor(state);
  const n = Number(v);
  const to = Math.min(o.max, Math.max(o.min, Math.round(n) || o.min));
  if (state.ui === "ai" && state.source !== "simple") state.ai.duration = to;   /* いまある作品は変えない */
  else setDuration(state, to);
  $("set-duration").value = String(to);
  readout("setup-notice", n !== to ? "作れるのは " + o.min + "〜" + o.max + "秒の整数だけなので、" + to + "秒にしました。" : "");
  applyIfSimple();
  renderSetup();
  renderOutput();
}
function changeAspect(v) {
  if (state.ui === "ai" && state.source !== "simple") state.ai.aspect = v;
  else setAspect(state, v);
  applyIfSimple();
  renderSetup();
  renderOutput();
}

/* ============================================================
   かんたんモード
   ============================================================ */
function renderSourceNote() {
  const name = SOURCE_NAMES[state.source];
  $("source-note").hidden = !name;
  if (name) {
    $("source-note-text").textContent = "いまは" + name + "が入っています。消えないように、下を書きかえても、できたプロンプトは変わりません。";
    $("btn-rebuild").hidden = !state.simple.script.trim();
  }
}

function renderPurposes() {
  putButtons("purpose-grid", SIMPLE_PURPOSES.map(p =>
    '<button type="button" class="purpose-card' + (state.simple.purpose === p.id ? " on" : "") +
    '" data-purpose="' + p.id + '" aria-pressed="' + (state.simple.purpose === p.id) + '">' +
    '<span class="purpose-name">' + esc(p.name) + "</span>" +
    '<span class="purpose-desc">' + esc(p.desc) + "</span>" +
    '<span class="purpose-spec">' + p.duration + "秒・" + p.aspect + "</span>" +
    "</button>"
  ).join(""));
}

/* 選ぶだけで埋まる質問（主役・場所・展開・固定） */
function renderSimplePicks() {
  const sp = state.simple;
  const pick = (on, attr, v, label, title, cls) =>
    '<button type="button" class="pick' + (cls || "") + (on ? " on" : "") + '" data-' + attr + '="' + esc(v) + '"' +
    (title ? ' title="' + esc(title) + '"' : "") + ' aria-pressed="' + on + '">' + label + "</button>";
  putButtons("subject-kinds", SUBJECT_KINDS.map(k => pick(sp.subjectKind === k.v, "subject", k.v, esc(k.l), k.hint)).join(""));
  putButtons("place-chips", PLACE_CHIPS.map(p => pick(sp.place === p, "place", p, esc(p))).join(""));
  putButtons("flow-picks", FLOW_PATTERNS.map(f => pick(sp.flow === f.v, "flow", f.v,
    '<span class="pick__name">' + esc(f.l) + '</span><span class="pick__desc">' + esc(f.desc) + "</span>", "", " pick--wide")).join(""));
  putButtons("fix-picks", FIX_TARGETS.map(f => pick(sp.fixes.indexOf(f.v) !== -1, "fix", f.v, esc(f.l))).join(""));
}

function renderSimpleImages() {
  const box = $("simple-images");
  const imgs = state.refs.filter(r => r.kind === "image");
  if (!imgs.length) {
    box.innerHTML = '<p class="empty">絵がなくても作れます。</p>';
    return;
  }
  box.innerHTML = imgs.map(r => {
    const label = Builder.refLabel(state.refs, r);
    const pic = r.thumb ? '<img class="thumb-img" src="' + esc(r.thumb) + '" alt="' + esc(label) + '">' : '<span class="thumb-empty">プレビューなし</span>';
    /* こだわりで役割を自由に書いた絵は、「自由に書いた役割」として見せる（空に見えると消したくなるため） */
    const custom = !r.role && (r.uses || "").trim();
    return '<div class="simple-img' + (r.role || custom || r.unused ? "" : " no-role") + (r.unused ? " is-unused" : "") + '" data-id="' + esc(r.id) + '">' +
      '<div class="simple-img-pic">' + pic +
        '<span class="simple-img-tag">' + esc(label) + "</span>" +
        '<button type="button" class="simple-img-del" data-del-ref="' + esc(r.id) + '" aria-label="' + esc(label) + ' を消す">×</button>' +
      "</div>" +
      '<select class="simple-role" data-role-for="' + esc(r.id) + '" aria-label="' + esc(label) + ' の役割"' + (r.unused ? " disabled" : "") + ">" +
        '<option value="">' + esc(custom ? r.uses : "役割を選ぶ") + "</option>" + optionsFrom(IMAGE_ROLES, r.role) +
      "</select>" +
      '<label class="simple-unused"><input type="checkbox" data-simple-unused="' + esc(r.id) + '"' + (r.unused ? " checked" : "") + "> 今回は使わない</label>" +
    "</div>";
  }).join("");
}

function renderSimpleReadout() {
  if (state.ui !== "simple") return;
  if (!simpleInfo) { readout("simple-readout", ""); return; }
  if (!simpleInfo.beats) {
    readout("simple-readout", "「何が起きますか？」に書くと、何カットに分けたかをここに出します。");
    return;
  }
  const d = state.audio.dialogues.length;
  const parts = [simpleInfo.beats + "カット"];
  if (d) parts.push("せりふ " + d + "つ（" + state.audio.dialogues.map(x => (x.speaker ? x.speaker + "：" : "") + "「" + x.text + "」").join("、") + "）");
  let msg = "読み取った内容：" + parts.join("・");
  if (simpleInfo.timeChange) msg += "\n途中で時間が変わる（" + simpleInfo.timeChange + "）ので、全体の光は決めず、各カットに書いた時間に任せました。色味の固定も外してあります。";
  else msg += "\n光は「" + state.look.lighting.map(v => Builder.term(v, LIGHTING, "ja")).join("・") + "」、色は「" + state.look.colors.map(v => Builder.term(v, COLORS, "ja")).join("・") + "」" +
    (simpleInfo.fromScene ? "（書いてある時間や場所に合わせました）" : "（用途に合わせた標準です。「夕方」「雨」などと書くと変わります）") + "。";
  if (simpleInfo.ownTimes) msg += "\n書いてある秒数で分けました。" + (simpleInfo.ownTimes !== Number(state.meta.duration)
    ? "合計が " + simpleInfo.ownTimes + "秒だったので、上の長さ " + state.meta.duration + "秒に合わせて割り直しています。" : "");
  if (simpleInfo.lines > simpleInfo.beats) {
    msg += "\n" + simpleInfo.lines + "行あるので、" + simpleInfo.beats + "カットにまとめました。1カットに動きを詰めると崩れやすいので、長さを伸ばすか、2本に分けるのもおすすめです。";
  }
  if (simpleInfo.noFace) msg += "\n人が出てこない台本なので、「顔と髪型」「衣装」の固定は入れていません。";
  (simpleInfo.notes || []).forEach(t => { msg += "\n" + t; });
  const other = state.refs.filter(r => r.kind !== "image").length;
  if (other) msg += "\n「こだわり」で足した動画・音声の素材も入っています。";
  readout("simple-readout", msg);
}

/* ============================================================
   こだわりモード
   ============================================================ */
function renderModes() {
  putButtons("mode-grid", MODES.map(m =>
    '<button type="button" class="mode-card' + (state.mode === m.id ? " on" : "") + '" data-mode="' + m.id + '" aria-pressed="' + (state.mode === m.id) + '">' +
    '<span class="mode-tag">' + esc(m.tag) + (m.recommend ? '<span class="rec">MVにおすすめ</span>' : "") + "</span>" +
    '<span class="mode-name">' + esc(m.name) + "</span>" +
    '<span class="mode-desc">' + esc(m.desc) + "</span>" +
    "</button>"
  ).join(""));
  const m = MODES.find(x => x.id === state.mode);
  $("prepare-box").innerHTML = "<h3>用意するもの</h3><ul>" + m.prepare.map(p => "<li>" + esc(p) + "</li>").join("") + "</ul>";
}

/* 並べ替え・削除のボタン。どれも同じ形にする */
function rowButtons(kind, id, i, len, name) {
  return '<button type="button" class="move" data-move-' + kind + '="' + esc(id) + '" data-dir="-1" aria-label="' + esc(name) + 'を上へ"' + (i === 0 ? " disabled" : "") + ">↑</button>" +
    '<button type="button" class="move" data-move-' + kind + '="' + esc(id) + '" data-dir="1" aria-label="' + esc(name) + 'を下へ"' + (i === len - 1 ? " disabled" : "") + ">↓</button>" +
    '<button type="button" class="del" data-del-' + kind + '="' + esc(id) + '" aria-label="' + esc(name) + 'を消す">削除</button>';
}

function renderCharacters() {
  const box = $("character-list");
  if (!state.characters.length) {
    box.innerHTML = '<p class="empty">まだ人物がいません。同じ見た目で出したい人物がいれば足してください。</p>';
    return;
  }
  const f = (c, k, label, ph) => "<label>" + label + '<input type="text" data-k="' + k + '" value="' + esc(c[k]) + '" placeholder="' + esc(ph) + '"></label>';
  box.innerHTML = state.characters.map(c =>
    '<div class="card" data-id="' + esc(c.id) + '">' +
      '<div class="card-head">' +
        '<input type="text" class="label-input" data-k="label" value="' + esc(c.label) + '" placeholder="例:人物1" maxlength="24" aria-label="呼び名">' +
        '<span class="anchor-count" data-count="' + esc(c.id) + '"></span>' +
        '<button type="button" class="del" data-del-char="' + esc(c.id) + '">削除</button>' +
      "</div>" +
      '<div class="grid-5">' +
        f(c, "build", "年齢・体つき", "17歳くらい・細身") + f(c, "hair", "髪", "肩までの銀髪") + f(c, "face", "顔の特徴", "水色の瞳") +
        f(c, "wardrobe", "衣装", "白いシャツに紺のスカート") + f(c, "props", "持ち物", "青いギター") +
      "</div>" +
    "</div>"
  ).join("");
  updateAnchorCounts();
}
function updateAnchorCounts() {
  state.characters.forEach(c => {
    const el = document.querySelector('[data-count="' + CSS.escape(c.id) + '"]');
    if (!el) return;
    const n = [c.build, c.hair, c.face, c.wardrobe, c.props].filter(v => (v || "").trim()).length;
    el.textContent = "見た目の特徴 " + n + " / 5";
    el.className = "anchor-count" + (n >= 3 ? " ok" : " ng");
  });
}
function panelText(n) {
  return n + "コマ" + (n > REF_RULES.storyboardPanels ? "（多すぎます。" + REF_RULES.storyboardPanels + "コマ以内が目安）" : "");
}
function updateSpecialtyCount(refId) {
  const r = state.refs.find(x => x.id === refId);
  const el = document.querySelector('#ref-list [data-id="' + CSS.escape(refId) + '"] .specialty-count');
  if (!r || !el) return;
  const n = panelCount(r.sbPanels);
  el.textContent = panelText(n);
  el.className = "specialty-count" + (n > REF_RULES.storyboardPanels ? " over" : "");
}

function renderRefs() {
  const box = $("ref-list");
  if (!state.refs.length) {
    box.innerHTML = '<p class="empty">素材がありません。下のボタンから足してください。</p>';
    return;
  }
  const base = [{ v: "", l: "（決めない）" }, { v: "全体", l: "全体" }].concat(state.characters.map(c => ({ v: c.label, l: c.label })));
  const sourceMode = state.mode === "edit" || state.mode === "extend";      /* 元の動画の時間で進む作り方 */
  const master = sourceMode ? Builder.masterOf(state) : null;

  box.innerHTML = state.refs.map((r, i) => {
    const label = Builder.refLabel(state.refs, r);
    /* 人物の名前を変えた・消した場合でも選択が消えないよう、無い値はその場で足す */
    const choices = base.some(c => c.v === r.boundTo) ? base : base.concat([{ v: r.boundTo, l: r.boundTo + "（いない人物）" }]);
    const isMaster = master && master.id === r.id;
    const thumb = r.kind === "image"
      ? (r.thumb ? '<img class="thumb-img" src="' + esc(r.thumb) + '" alt="' + esc(label) + '">' : '<span class="thumb-empty">プレビューなし</span>')
      : '<span class="thumb-empty thumb-file">' + (r.fileName ? esc(r.fileName) : "ファイル名なし") + "</span>";
    const accept = r.kind === "image" ? "image/*" : r.kind === "video" ? "video/*" : "audio/*";
    const sp = SPECIALTY_KINDS.find(x => x.v === r.specialty) || SPECIALTY_KINDS[0];
    const n = panelCount(r.sbPanels);

    const extra = r.specialty === "storyboard" ?
        '<label class="full">読む順番<span class="req">必須</span><input type="text" data-k="sbOrder" value="' + esc(r.sbOrder) + '" placeholder="左上から右へ、上の段から下の段へ"></label>' +
        '<label class="full">各コマで起きること<span class="req">必須</span><span class="opt">（1行に1コマ。' + REF_RULES.storyboardPanels + "コマ以内）</span>" +
          '<textarea data-k="sbPanels" rows="3" placeholder="坂道を下りてくる\n防波堤に座る\n海が広がる">' + esc(r.sbPanels) + "</textarea>" +
          '<span class="specialty-count' + (n > REF_RULES.storyboardPanels ? " over" : "") + '">' + panelText(n) + "</span></label>"
      : r.specialty ?
        '<div class="grid-2">' +
          '<label>引き継ぐもの<span class="req">必須</span><input type="text" data-k="boCarry" value="' + esc(r.boCarry) + '" placeholder="' + esc(sp.carryHint) + '"></label>' +
          '<label>捨てる見た目<input type="text" data-k="boDiscard" value="' + esc(r.boDiscard) + '" placeholder="' + esc(sp.discardDefault) + '"></label>' +
        "</div>"
      : "";

    return '<div class="card ref-card' + (r.unused ? " is-unused" : "") + '" data-id="' + esc(r.id) + '">' +
      '<div class="card-head">' +
        '<span class="ref-label ref-' + r.kind + '">' + esc(label) + "</span>" +
        '<label class="unused-check"><input type="checkbox" data-k="unused"' + (r.unused ? " checked" : "") + "> 今回は使わない</label>" +
        rowButtons("ref", r.id, i, state.refs.length, label) +
      "</div>" +
      '<div class="ref-thumb-row">' +
        '<div class="thumb-box">' + thumb + "</div>" +
        '<div class="thumb-ctrl">' +
          '<label class="file-pick">' + (r.kind === "image" ? "絵を選ぶ" : "ファイルを選ぶ（名前だけ控えます）") + '<input type="file" accept="' + accept + '" data-pick-ref="' + esc(r.id) + '" hidden></label>' +
          (r.thumb || r.fileName ? '<button type="button" class="del" data-clear-thumb="' + esc(r.id) + '">外す</button>' : "") +
        "</div>" +
      "</div>" +
      (isMaster ? '<p class="hint mb">' + (state.mode === "edit" ? "直す" : "伸ばす") + "元の動画です。作る画面でも、この動画を入れてください。</p>" :
      '<div class="grid-4">' +
        '<label>使うところ<span class="req">必須</span><input type="text" data-k="uses" list="dl-role-' + r.kind + '" value="' + esc(r.uses) + '" placeholder="顔立ちと髪型"></label>' +
        '<label>使わないところ<input type="text" data-k="notUses" list="dl-notuse" value="' + esc(r.notUses) + '" placeholder="背景・構図・衣装"></label>' +
        '<label>だれ・何の素材か<select data-k="boundTo">' + optionsFrom(choices, r.boundTo) + "</select></label>" +
        '<label>同じ物の名前<input type="text" data-k="groupTag" value="' + esc(r.groupTag) + '" placeholder="青いギター"></label>' +
      "</div>" +
      (r.kind !== "image" && sourceMode ? "" : '<details class="more more--in"' + (r.specialty || keyAtOf(state, r) !== "" ? " open" : "") + "><summary>特別な使い方</summary>" +
        (r.kind !== "image" ? "" :
          '<label class="specialty-pick">絵の種類<select data-k="specialty">' + optionsFrom(SPECIALTY_KINDS, r.specialty) + "</select></label>" + extra) +
        (sourceMode ? "" : '<label class="keyat">何秒目の画にするか<span class="opt">（決めたいときだけ）</span><input type="number" min="0" max="30" inputmode="numeric" data-k="keyAt" value="' + esc(r.keyAt) + '"></label>') +
      "</details>")) +
    "</div>";
  }).join("");
}

/* 最初・最後・途中の絵。プルダウンは画像の素材から作る */
function renderFrames() {
  const mode = state.frames.mode;
  $("frame-mode").innerHTML = optionsFrom(FRAME_MODES, mode);
  const imgs = state.refs.filter(r => r.kind === "image");
  const opts = (cur, blank) => optionsFrom(imgs.map(r => ({
    v: r.id, l: Builder.refLabel(state.refs, r) + (r.fileName ? "：" + r.fileName : r.uses ? "：" + r.uses : "") + (r.unused ? "（使わない）" : "")
  })), cur, blank);
  $("frame-first").innerHTML = opts(state.frames.first, "（決めない）");
  $("frame-last").innerHTML = opts(state.frames.last, "（決めない）");
  $("frame-keyfrom").innerHTML = opts(state.frames.keyFrom, "最初の画像");
  $("frame-keyto").innerHTML = opts(state.frames.keyTo, "最後の画像");
  $("frame-ends").hidden = mode !== "semantic" && mode !== "strict";
  $("frame-keys").hidden = mode !== "keyframes";
  $("frame-hint").textContent = FRAME_HINTS[mode] + (mode && !imgs.length ? "　先に「参照する素材」で画像を足してください。" : "");
}

/* 編集：変えるところ */
function renderChanges() {
  putButtons("edit-quick", EDIT_QUICK.map((q, i) => '<button type="button" class="pick" data-quick="' + i + '">＋ ' + esc(q.l) + "</button>").join(""));
  const list = state.edit.changes;
  $("change-list").innerHTML = !list.length ? '<p class="empty">上の候補を押すか、「＋ 変えるところを追加」で足してください。</p>' : list.map((c, i) => {
    const k = EDIT_KINDS.find(x => x.v === c.kind) || EDIT_KINDS[EDIT_KINDS.length - 1];
    return '<div class="card change-card" data-id="' + esc(c.id) + '">' +
      '<div class="card-head"><span class="beat-no">' + (i + 1) + "</span>" +
        '<select class="kind-select" data-k="kind" aria-label="直し方">' + optionsFrom(EDIT_KINDS, k.v) + "</select>" +
        '<button type="button" class="del" data-del-change="' + esc(c.id) + '">削除</button></div>' +
      '<div class="' + (k.b ? "grid-2" : "") + '">' +
        "<label>" + esc(k.a) + '<input type="text" data-k="a" value="' + esc(c.a) + '" placeholder="' + (k.v === "add" ? "例:机の右側" : k.v === "free" ? "例:空の色を夕焼けにする" : "例:赤いマフラー") + '"></label>' +
        (k.b ? "<label>" + esc(k.b) + '<input type="text" data-k="b" value="' + esc(c.b) + '" placeholder="' + (k.v === "add" ? "例:湯気の立つマグカップ" : "例:紺色のマフラー") + '"></label>' : "") +
      "</div>" +
      '<div class="time-row"><span class="opt">一部だけ直すとき</span>' +
        '<input type="number" min="0" inputmode="decimal" data-k="from" value="' + esc(c.from) + '" aria-label="始まりの秒"><span>秒〜</span>' +
        '<input type="number" min="0" inputmode="decimal" data-k="to" value="' + esc(c.to) + '" aria-label="終わりの秒"><span>秒</span></div>' +
    "</div>";
  }).join("");
}

/* which: "main" | "stage2" */
function beatsOf(which) { return which === "stage2" ? state.stage2.beats : state.beats; }
function durationOf(which) { return Number(which === "stage2" ? state.stage2.duration : state.meta.duration); }

function renderBeats(which) {
  const box = $(which === "stage2" ? "stage2-list" : "beat-list");
  const beats = beatsOf(which);
  if (!beats.length) {
    box.innerHTML = '<p class="empty">カットがありません。「＋ カットを追加」から作ってください。</p>';
    return;
  }
  const tl = Builder.timeline(beats);
  box.innerHTML = beats.map((b, i) =>
    '<div class="card beat-card" data-id="' + esc(b.id) + '">' +
      '<div class="card-head">' +
        '<span class="beat-no">カット' + (i + 1) + "</span>" +
        '<span class="beat-time">' + tl[i].start + "〜" + tl[i].end + "秒</span>" +
        '<label class="sec-input">秒数<input type="number" min="1" max="30" step="1" inputmode="numeric" data-k="sec" value="' + esc(b.sec) + '"></label>' +
        rowButtons("beat", b.id, i, beats.length, "カット" + (i + 1)) +
      "</div>" +
      '<label class="full">ここで起きること<span class="req">必須</span>' +
        '<textarea data-k="event" rows="2" placeholder="見える動きで書く。例:女の子が左手で髪を耳にかけ、海の方へ顔を向ける">' + esc(b.event) + "</textarea></label>" +
      '<div class="grid-2">' +
        '<label>カメラの動き（1つだけ）<select data-k="move">' + optionsFrom(CAMERA_MOVES, b.move, "決めない") + "</select></label>" +
        '<label>ここで鳴る音<input type="text" data-k="sfx" value="' + esc(b.sfx) + '" placeholder="波が1回、砂を引く"></label>' +
      "</div>" +
    "</div>"
  ).join("");
}

function renderDialogues() {
  $("dialogue-list").innerHTML = state.audio.dialogues.map(x =>
    '<div class="card dlg-card" data-id="' + esc(x.id) + '">' +
      '<div class="grid-4">' +
        '<label>話す人<input type="text" data-k="speaker" value="' + esc(x.speaker) + '" placeholder="例:人物1"></label>' +
        '<label>言語<select data-k="lang">' + optionsFrom(DIALOG_LANGS.some(l => l.en === x.lang) ? DIALOG_LANGS : DIALOG_LANGS.concat([{ en: x.lang, ja: x.lang + "（対応なし）" }]), x.lang) + "</select></label>" +
        '<label>話し方<select data-k="manner">' + optionsFrom(DIALOG_MANNERS, x.manner, "決めない") + "</select></label>" +
        '<label>何秒目<input type="number" min="0" max="30" inputmode="numeric" data-k="at" value="' + esc(x.at) + '"></label>' +
      "</div>" +
      '<div class="dlg-line">' +
        '<input type="text" class="full-input" data-k="text" value="' + esc(x.text) + '" placeholder="話す言葉（短く）" aria-label="話す言葉">' +
        '<button type="button" class="del" data-del-dlg="' + esc(x.id) + '">削除</button>' +
      "</div>" +
    "</div>"
  ).join("");
}

function renderBeatBar(which) {
  const bar = $(which === "stage2" ? "stage2-bar" : "beat-bar");
  const tot = $(which === "stage2" ? "stage2-total" : "beat-total");
  const beats = beatsOf(which);
  const dur = durationOf(which);
  bar.innerHTML = "";
  Builder.timeline(beats).forEach((t, i) => {
    const seg = document.createElement("div");
    seg.className = "seg seg-" + (i % 4);
    seg.style.flexGrow = String(Math.max(1, Number(t.beat.sec) || 1));
    seg.textContent = t.beat.sec + "秒";
    bar.appendChild(seg);
  });
  const total = Math.round(totalSec(beats) * 100) / 100;
  const ok = total === dur;
  tot.textContent = "合計 " + total + "秒 ／ 長さ " + dur + "秒" + (ok ? "　合っています" : "　合っていません");
  tot.className = "beat-total" + (ok ? " ok" : " ng");
}

/* ============================================================
   描画：できたプロンプト（入力のたびに呼ぶ）
   ============================================================ */
function renderOutput() {
  if (state.ui === "pro") {
    renderBeatBar("main");
    renderBeatBar("stage2");
    const o = optionsFor(state);
    const n = k => state.refs.filter(r => r.kind === k).length;
    $("ref-count").textContent = "画像 " + n("image") + "/" + o.lim.images + "　動画 " + n("video") + "/" + o.lim.videos +
      "　音声 " + n("audio") + "/" + o.lim.audios + "　合計 " + state.refs.length + "/" + o.lim.total + "（" + o.model.l + "）";
  }
  renderSimpleReadout();
  renderCosts();

  /* AIにおまかせは、返事を読み込むまで右側に前の作品を出さない（読み込んだ結果と見間違えるため） */
  const waiting = state.ui === "ai" && state.source !== "ai";
  document.querySelector(".preview").classList.toggle("is-waiting", waiting);
  const text = Builder.build(state, langNow());
  const empty = isUntouched(state);
  $("output").textContent = waiting
    ? "AIの返事を読み込むと、できたプロンプトがここに出ます。\n\n1. やりたいことを書く\n2. 頼む文をコピーして、ChatGPT か Claude に送る\n3. 返ってきた答えを、全部貼り付けて読み込む"
    : empty ? "書いた内容が、ここにプロンプトになって出ます。" : text;
  $("charcount").textContent = empty ? "" : text.length + "字";
  renderExplain(waiting || empty);
  $("form-now").textContent = [state.output.symbols ? "" : "音の記号なし", state.output.timestamps ? "" : "時刻なし"].filter(Boolean).join("・");
  renderLang(waiting || empty ? "" : text);
  $("settings-output").textContent = Builder.settings(state);

  const two = !waiting && Builder.twoStage(state);
  $("stage1-label").hidden = !two;
  $("output2-block").hidden = !two;
  if (two) $("output2").textContent = Builder.buildStage2(state, langNow());

  renderVerify();
  if (state.ui === "pro") renderFolds();
  renderBarSub();
  saveSoon();
}

/* プロンプトのことば（日英ミックス・日本語・英語） */
function renderLang(text) {
  const now = PROMPT_LANGS.find(x => x.v === langNow());
  putButtons("lang-toggle", PROMPT_LANGS.map(x =>
    '<button type="button" data-lang="' + x.v + '" class="' + (x === now ? "on" : "") + '" aria-pressed="' + (x === now) + '">' + esc(x.l) + "</button>").join(""));
  $("lang-why").textContent = now.why;
  $("lang-ask").hidden = !(now.v === "en" && text && Builder.hasJapanese(text));
  $("lang-facts").innerHTML = "Seedance 2.6 と 2.5 は、日本語でも英語でも書けます。どれがいちばんよいかは、公式の説明には書かれていません（" + esc(dateLabel(LANG_FACTS.checkedAt)) + 'に<a href="' + esc(LANG_FACTS.sources[0]) + '" target="_blank" rel="noopener noreferrer">公式の説明</a>で確認）。';
}

/* 同じ中身を、日本語で確かめる */
function renderExplain(none) {
  document.querySelectorAll("#view-toggle button").forEach(b => {
    b.classList.toggle("on", b.dataset.view === view);
    b.setAttribute("aria-pressed", String(b.dataset.view === view));
  });
  const ja = view === "ja" && !none;
  $("output").hidden = ja;
  $("explain").hidden = !ja;
  if (!ja) return;
  $("explain").innerHTML = '<p class="explain-note">入っている内容を、日本語で確かめるための説明です。コピーのボタンでは「貼る文」がコピーされます。</p>' +
    Explain.sections(state).map(x => "<section><h3>" + esc(x.head) + "</h3>" + (x.cuts
      ? '<ol class="explain-cuts">' + x.cuts.map(c => '<li><span class="cut-time">' + esc(c.time) + '</span><div><p>' + esc(c.text) + "</p>" +
        c.notes.map(n => '<span class="cut-note">' + esc(n) + "</span>").join("") + "</div></li>").join("") + "</ol>"
      : "<ul>" + x.rows.map(r => "<li>" + esc(r) + "</li>").join("") + "</ul>") + "</section>").join("");
}

function renderVerify() {
  issues = Validator.run(state);
  const nErr = issues.filter(i => i.level === "error").length;
  const nWarn = issues.filter(i => i.level === "warn").length;
  const NAMES = { error: "直す", warn: "注意", info: "参考" };
  const head = '<h3 class="verify-head">点検' +
    '<span class="pill err' + (nErr ? "" : " off") + '">直す ' + nErr + "</span>" +
    '<span class="pill warn' + (nWarn ? "" : " off") + '">注意 ' + nWarn + "</span></h3>";
  putButtons("verify", head + (!issues.length
    ? '<p class="verify-clean">気になる所は見つかりませんでした。</p>'
    : '<ul class="verify-list">' + issues.map((x, i) =>
      '<li class="lv-' + x.level + '"><span class="vid">' + NAMES[x.level] + "</span>" +
      '<span class="vmsg">' + esc(x.msg) + (x.hint ? '<span class="vhint">' + esc(x.hint) + "</span>" : "") +
      (x.fix ? '<button type="button" class="fix-btn" data-fix-no="' + i + '">' + esc(x.fix.label) + "</button>" : "") +
      (x.level !== "info" && placeOfIssue(x) ? '<button type="button" class="see-btn" data-see-no="' + i + '">直す所へ</button>' : "") +
      "</span></li>").join("") + "</ul>"));
  $("btn-copy").className = nErr ? "primary has-error" : "primary";
}

/* 点検の番号 → 直す欄。スマホでは点検がいちばん下にあるので、押すだけで戻れるようにする */
const ISSUE_PLACE = {
  V1: "step-beats", V2: "step-beats", V10: "step-beats", V31: "step-beats", V19: "step-beats", V9: "step-beats", V27: "step-beats",
  V3: "step-refs", V4: "step-refs", V5: "step-refs", V6: "step-refs", V14: "step-refs", V22: "step-refs", V24: "step-refs", V25: "step-refs", V28: "step-refs",
  V7: "step-characters", V16: "step-characters", V8: "step-audio", V37: "step-audio", V33: "step-audio", V12: "step-guards", V18: "step-guards", V36: "step-look",
  V15: "step-edit", V21: "step-extend", V23: "step-stage2", V20: "step-frames", V34: "step-frames",
  V26: "setup-more", V32: "setup-more", V29: "setup-basic", V30: "setup-basic"
};
function placeOfIssue(x) {
  let id = ISSUE_PLACE[x.id] || "";
  if (x.id === "V17") id = /^カット/.test(x.msg) ? "step-beats" : "step-meta";
  if (x.id === "V22" && /せりふ/.test(x.msg)) id = "step-audio";
  if ((x.id === "V15" || x.id === "V21") && /登録されていません/.test(x.msg)) id = "step-refs";
  if (x.id === "V9" && state.mode === "edit") id = "step-edit";
  if (/^setup-/.test(id) || state.ui !== "simple" || state.source !== "simple") return id;
  /* かんたんでは、文は台本の欄、絵は参考の欄で直す */
  return id === "step-refs" ? "simple-images" : id === "step-beats" || id === "step-meta" || x.id === "V37" ? "simple-script" : "";
}
function seeIssue(x) {
  let id = placeOfIssue(x);
  /* 「かんたん」を開いていても、中身がAIの案なら、直せるのは「こだわり」 */
  if (state.ui !== "pro" && /^step-/.test(id)) { state.ui = "pro"; replaceState(state); }
  const el = $(id);
  if (!el) return;
  if (el.tagName === "DETAILS") el.open = true;
  goTo(el);
}

/* ============================================================
   貼って点検
   ============================================================ */
const checkNow = () => ({ text: state.check.text, sec: state.check.sec, model: state.check.model || state.meta.model });
function pushCheck() {
  const now = checkNow(), h = state.check.history;
  const last = h[h.length - 1];
  if (last && last.text === now.text && last.sec === now.sec && last.model === now.model) return;
  h.push(now);
  if (h.length > 10) h.shift();
}
function setCheck(next) {
  state.check.text = next.text;
  state.check.sec = next.sec;
  state.check.model = next.model;
  $("check-text").value = next.text;
  $("check-sec").value = next.sec;
}
const LEVEL_NAMES = { error: "直す", warn: "注意", info: "参考" };
function renderCheck() {
  const now = checkNow();
  const r = checkResult = TextCheck.run(now.text, now);
  const nOf = l => r.issues.filter(x => x.level === l).length;
  const empty = !!r.empty;

  putButtons("check-models", TextCheck.byModel(now).map(m => {
    const on = m.v === now.model;
    const tag = empty ? MODELS.find(x => x.v === m.v).tag : m.error ? "直す " + m.error : m.warn ? "注意 " + m.warn : "気になる所なし";
    return '<button type="button" class="model-card' + (on ? " on" : "") + '" data-check-model="' + esc(m.v) + '" aria-pressed="' + on + '"><span class="model-name">' + esc(m.l.replace("Seedance ", "")) +
      '</span><span class="model-tag' + (!empty && m.error ? " bad" : "") + '">' + tag + "</span></button>";
  }).join(""));
  const M = r.model;
  $("check-model-note").textContent = M.l + " に入れられるのは、画像" + M.lim.images + "・動画" + M.lim.videos + "・音声" + M.lim.audios + "まで。長さは" + M.minSec + "〜" + M.maxSec + "秒です（" + dateLabel(FACTS_CHECKED) + "確認）。" +
    (isOld(FACTS_CHECKED) ? "90日を過ぎたので、変わっているかもしれません。公式の案内も見てください。" : "");
  $("check-count").textContent = empty ? "" : now.text.length + "字。書き直すと、すぐに点検し直します。";
  $("btn-check-clear").hidden = !now.text;
  $("btn-check-sample").hidden = !!now.text.trim();

  $("check-actions").hidden = empty && !state.check.history.length;
  $("btn-check-copy").hidden = empty;
  const safe = r.issues.filter(x => x.safe && x.fixes[0] && x.fixes[0].edits).length;
  $("btn-check-all").hidden = !safe;
  $("btn-check-all").textContent = "まとめて直す（" + safe + "）";
  $("btn-check-back").hidden = !state.check.history.length;
  $("check-now").hidden = empty;
  $("check-now-text").textContent = now.text;
  $("check-pills").innerHTML = empty ? "" : '<span class="pill err' + (nOf("error") ? "" : " off") + '">直す ' + nOf("error") + '</span><span class="pill warn' + (nOf("warn") ? "" : " off") + '">注意 ' + nOf("warn") + "</span>";

  const row = (x, i) => '<li class="lv-' + x.level + '"><span class="vid">' + LEVEL_NAMES[x.level] + '</span><span class="vmsg">' + esc(x.msg) +
    (x.hint ? '<span class="vhint">' + esc(x.hint) + "</span>" : "") + x.fixes.map((f, k) => '<button type="button" class="fix-btn" data-check-fix="' + i + ":" + k + '">' + esc(f.label) + "</button>").join("") +
    (x.at ? '<button type="button" class="see-btn" data-check-see="' + i + '">その場所を見る</button>' : "") + "</span></li>";
  const all = r.issues.map((x, i) => ({ x, i }));
  const main = all.filter(a => a.x.level !== "info"), more = all.filter(a => a.x.level === "info");
  const wasOpen = !!document.querySelector("#check-verify details[open]");
  putButtons("check-verify", empty ? '<p class="empty">左の欄に文を貼ると、ここに結果が出ます。</p>'
    : (main.length ? '<ul class="verify-list">' + main.map(a => row(a.x, a.i)).join("") + "</ul>" : '<p class="verify-clean">直したほうがよい所は見つかりませんでした。</p>') +
      (more.length ? '<details class="more"' + (wasOpen || !main.length ? " open" : "") + "><summary>参考（" + more.length + '）</summary><ul class="verify-list">' + more.map(a => row(a.x, a.i)).join("") + "</ul></details>" : ""));

  $("check-read").hidden = empty;
  if (!empty) {
    const cuts = r.segs.length ? r.segs : r.shots;
    const nums = Object.keys(r.refs).map(k => ({ image: "画像", video: "動画", audio: "音声" }[k] + (r.refs[k].length ? " " + r.refs[k].length : ""))).filter(t => / /.test(t)).join("・");
    const len = r.kind === "edit" ? "自動" : now.sec.trim() ? now.sec + "秒" : r.end !== null && !r.points ? r.end + "秒" : "まだ決まっていません";
    $("check-read").innerHTML = "<h3>読み取った内容</h3>" +
      '<dl class="read-list"><dt>種類</dt><dd>' + esc(r.kindName) + "</dd><dt>素材</dt><dd>" + (nums || "なし") + "</dd><dt>音と字幕</dt><dd>" + esc(r.sound.join("・") || "書かれていません") +
      "</dd><dt>作る画面で選ぶ設定</dt><dd>" + esc(M.l.replace("Seedance ", "版 ") + "・長さ " + len + (r.kind === "edit" || r.kind === "extend" ? "・画面比 自動" : "")) + "</dd></dl>" +
      (cuts.length ? '<ol class="explain-cuts">' + cuts.map(c => '<li><span class="cut-time">' + esc(c.name) + "</span><div><p>" + (esc(c.text) || "（中身なし）") + "</p>" +
        (c.camera.length ? '<span class="cut-note">カメラ：' + esc(c.camera.join(" と ")) + "</span>" : "") + "</div></li>").join("") + "</ol>" : "") +
      '<p class="settings-note">決まりとの照らし合わせだけをしています。できあがる動画の良し悪しは分かりません。読み違いがあれば、そのままで大丈夫です。</p>';
  }
  renderBarSub();
}
let checkTimer = null;
function checkSoon() {
  clearTimeout(checkTimer);
  checkTimer = setTimeout(() => { if (state.ui === "check") renderCheck(); }, 200);
  saveSoon();
}
function bindCheck() {
  $("check-text").addEventListener("input", e => { state.check.text = e.target.value; checkSoon(); });
  $("check-sec").addEventListener("input", e => { state.check.sec = e.target.value; checkSoon(); });
  on("check-models", "click", "[data-check-model]", b => { state.check.model = b.dataset.checkModel; renderCheck(); saveSoon(); });
  $("btn-check-sample").addEventListener("click", () => {
    if (state.check.text.trim()) return;
    setCheck({ text: CHECK_SAMPLE, sec: "12", model: checkNow().model });
    renderCheck();
    saveSoon();
    toast("よくある間違いを入れた見本です。「まとめて直す」を試してください");
    if (!WIDE.matches) goTo($("checked-title"));
  });
  $("btn-check-clear").addEventListener("click", () => {
    pushCheck();
    setCheck({ text: "", sec: "", model: checkNow().model });
    renderCheck();
    saveSoon();
    toast("文を消しました。「ひとつ前に戻す」で戻せます");
  });
  $("btn-check-paste").addEventListener("click", () => {
    const sorry = () => { toast("ここからは読み取れませんでした。上の欄を長押しして、貼り付けてください"); $("check-text").focus(); };
    if (!navigator.clipboard || !navigator.clipboard.readText) { sorry(); return; }
    navigator.clipboard.readText().then(t => {
      if (!t.trim()) { toast("コピーした文が見つかりませんでした"); return; }
      if (state.check.text.trim() && state.check.text !== t) pushCheck();
      setCheck({ text: t, sec: state.check.sec, model: checkNow().model });
      renderCheck();
      saveSoon();
      toast("貼り付けて、点検しました");
      if (!WIDE.matches) goTo($("checked-title"));
    }, sorry);
  });
  on("check-verify", "click", "[data-check-fix]", b => {
    const at = b.dataset.checkFix.split(":").map(Number);
    const x = checkResult && checkResult.issues[at[0]], f = x && x.fixes[at[1]];
    if (!f) return;
    if (f.go === "ai") {
      if (state.ai.reply.trim() && state.ai.reply !== state.check.text) remember("AIの返事を貼り替える前");
      state.ai.reply = state.check.text;
      state.ui = "ai";
      replaceState(state);
      goTo($("ai-reply").previousElementSibling);
      toast("AIにおまかせの欄に入れました。「読み込んでプロンプトを作る」を押してください");
      return;
    }
    pushCheck();
    setCheck(TextCheck.apply(checkNow(), f));
    renderCheck();
    saveSoon();
    toast("直しました：" + f.label);
  });
  on("check-verify", "click", "[data-check-see]", b => {
    const x = checkResult && checkResult.issues[Number(b.dataset.checkSee)];
    if (x && x.at) showInText(x.at);
  });
  $("btn-check-all").addEventListener("click", () => {
    const r = TextCheck.applyAll(checkNow());
    if (!r.done.length) return;
    pushCheck();
    setCheck({ text: r.text, sec: state.check.sec, model: checkNow().model });
    renderCheck();
    saveSoon();
    const left = checkResult.issues.filter(x => x.level === "error").length;
    toast(r.done.length + "か所を直しました。" + (left ? "残りの「直す」" + left + "つは、どうしたいかを選んでください" : "元の文には「ひとつ前に戻す」で戻せます"));
    if (!WIDE.matches) goTo($("checked-title"));
  });
  $("btn-check-back").addEventListener("click", () => {
    const h = state.check.history.pop();
    if (!h) return;
    setCheck({ text: h.text, sec: h.sec, model: h.model });
    renderCheck();
    saveSoon();
    toast("ひとつ前の文に戻しました");
  });
  $("btn-check-copy").addEventListener("click", e => copyMain(e.currentTarget));
}
/* 貼った欄の、その場所を選んだ状態にして見せる */
function showInText(at) {
  const box = $("check-text");
  box.scrollIntoView({ behavior: "auto", block: "center" });
  box.focus({ preventScroll: true });
  box.setSelectionRange(at[0], at[1]);
  /* 欄の中を、その行が見える所まで動かす。折り返しの数は幅で変わるので、同じ見た目の箱で高さを測る */
  const m = document.createElement("div"), cs = getComputedStyle(box);
  m.className = "measure";
  ["fontFamily", "fontSize", "lineHeight", "letterSpacing", "paddingLeft", "paddingRight"].forEach(k => { m.style[k] = cs[k]; });
  m.style.width = box.clientWidth + "px";
  m.textContent = box.value.slice(0, at[0]) + "|";
  document.body.appendChild(m);
  box.scrollTop = Math.max(0, m.offsetHeight - box.clientHeight / 2);
  m.remove();
}

/* ============================================================
   決まった選択肢と、入力欄への書き戻し
   ============================================================ */
function initStaticControls() {
  $("preset-select").innerHTML = '<option value="">選ぶと、長さ・光・色・カット割りが入ります</option>' +
    PRESETS.map(p => '<option value="' + p.id + '">' + esc(p.name) + "</option>").join("");
  $("look-start").innerHTML = optionsFrom(SHOT_SIZES, state.look.startSize, "決めない");
  $("look-end").innerHTML = optionsFrom(SHOT_SIZES, state.look.endSize, "決めない");
  $("look-height").innerHTML = optionsFrom(CAMERA_HEIGHTS, state.look.height, "決めない");
  $("look-pace").innerHTML = optionsFrom(PACES, state.look.pace, "決めない");
  $("extend-dir").innerHTML = optionsFrom(EXTEND_DIRS, state.extend.direction);
  fillDatalist("dl-role-image", REF_ROLE_PRESETS.image);
  fillDatalist("dl-role-video", REF_ROLE_PRESETS.video);
  fillDatalist("dl-role-audio", REF_ROLE_PRESETS.audio);
  fillDatalist("dl-notuse", REF_NOTUSE_PRESETS);
  buildTags("tags-lighting", LIGHTING, "lighting");
  buildTextures();
  buildTags("tags-colors", COLORS, "colors");
  buildTags("tags-avoid", AVOID_TAGS, "avoid");
  buildTags("tags-locks", LOCKS, "locks");
}
function fillDatalist(id, list) {
  $(id).innerHTML = list.map(v => '<option value="' + esc(v) + '"></option>').join("");
}
function buildTags(boxId, dict, key) {
  /* 一覧に無い値（かんたんで選んだ「変えないもの」など）も出す。出ないと外せない */
  const extra = (currentTagList(key) || []).filter(v => !dict.some(d => (typeof d === "string" ? d : d.en) === v));
  $(boxId).innerHTML = dict.concat(extra).map(d => {
    const v = typeof d === "string" ? d : d.en;
    return '<button type="button" class="tag" data-tagkey="' + key + '" data-tag="' + esc(v) + '">' + esc(typeof d === "string" ? d : d.ja) + "</button>";
  }).join("");
}
/* 質感は、選んだ画風に合うものだけを出す（合わない言葉を足すと、途中で画風が混ざるため）。
   もう選んであるものは、外せるように残す */
function buildTextures() {
  buildTags("tags-textures", TEXTURES.filter(t => !state.meta.style || !t.for || t.for.indexOf(state.meta.style) !== -1 || state.look.textures.indexOf(t.en) !== -1), "textures");
}
function currentTagList(key) {
  return key === "avoid" || key === "locks" ? state.guards[key] : state.look[key];
}
function syncTags() {
  document.querySelectorAll(".tag").forEach(b => {
    const on = (currentTagList(b.dataset.tagkey) || []).indexOf(b.dataset.tag) !== -1;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
}
/* 入力欄の id → 中身のどこか。読み書きを同じ表でまとめて、書き戻し忘れを防ぐ */
const FIELDS = [
  ["ai-idea", ["ai", "idea"]], ["ai-reply", ["ai", "reply"]], ["check-text", ["check", "text"]], ["check-sec", ["check", "sec"]],
  ["simple-script", ["simple", "script"]], ["simple-subject-name", ["simple", "subjectName"]], ["simple-place", ["simple", "place"]],
  ["meta-name", ["meta", "name"]], ["meta-purpose", ["meta", "purpose"]], ["meta-summary", ["meta", "summary"]],
  ["opening", ["opening"]], ["closing", ["closing"]],
  ["edit-keep", ["edit", "keep"]], ["edit-src", ["edit", "srcSec"]],
  ["extend-dir", ["extend", "direction"]], ["extend-boundary", ["extend", "boundary"]],
  ["frame-first", ["frames", "first"]], ["frame-last", ["frames", "last"]],
  ["frame-keyfrom", ["frames", "keyFrom"]], ["frame-keyto", ["frames", "keyTo"]],
  ["look-start", ["look", "startSize"]], ["look-end", ["look", "endSize"]], ["look-height", ["look", "height"]], ["look-pace", ["look", "pace"]],
  ["audio-ambience", ["audio", "ambience"]], ["audio-music", ["audio", "music"]], ["audio-captions", ["audio", "captions"]]
];
const CHECKS = [
  ["edit-then-extend", ["edit", "thenExtend"]], ["audio-nonarr", ["audio", "noNarration"]],
  ["set-nobgm", ["audio", "noBgm"]], ["set-nosubs", ["audio", "noSubs"]],
  ["opt-symbols", ["output", "symbols"]], ["opt-timestamps", ["output", "timestamps"]]
];
const getAt = p => p.length === 1 ? state[p[0]] : state[p[0]][p[1]];
function setAt(p, v) { if (p.length === 1) state[p[0]] = v; else state[p[0]][p[1]] = v; }

function syncControls() {
  FIELDS.forEach(f => { const v = getAt(f[1]); $(f[0]).value = v === null || v === undefined ? "" : v; });
  CHECKS.forEach(c => { $(c[0]).checked = !!getAt(c[1]); });
  $("stage2-duration").value = String(state.stage2.duration);
  syncTags();
  readout("ai-readout", "");
  readout("setup-notice", "");
}

/* ============================================================
   イベント
   ============================================================ */
function on(id, type, sel, fn) {
  $(id).addEventListener(type, e => {
    const t = e.target.closest(sel);
    if (t && $(id).contains(t)) fn(t, e);
  });
}
/* 一覧の中の入力欄。data-id の付いた箱と data-k で、どの項目の何かが分かる */
function onListInput(boxId, listOf, fn) {
  const h = e => {
    const card = e.target.closest("[data-id]");
    const k = e.target.dataset.k;
    if (!card || !k) return;
    const x = listOf().find(y => y.id === card.dataset.id);
    if (x) fn(x, k, e.target, e);
  };
  $(boxId).addEventListener("input", h);
  $(boxId).addEventListener("change", h);
}

function bindEvents() {
  /* こだわりの欄を触ったら、もう「かんたんの台本から自動で作ったもの」ではない。
     先に印を付けてから、それぞれの処理をする（capture） */
  const touched = e => {
    if (e.target.id === "meta-name" || !e.target.closest("[data-pro]")) return;
    if (e.target.closest(".fold-btn")) return;
    if (e.type === "click" && !e.target.closest("button")) return;
    markPro();
  };
  ["input", "change", "click"].forEach(t => document.querySelector(".editor").addEventListener(t, touched, true));

  /* --- 作り方の切り替え --- */
  on("uimode", "click", "[data-ui]", b => {
    if (state.ui === b.dataset.ui) return;
    state.ui = b.dataset.ui;
    $("toast").hidden = true;
    applyIfSimple();
    replaceState(state);
  });

  bindSetup();
  bindAi();
  bindSimple();
  bindPro();
  bindOutput();
  bindCheck();
  bindProjects();
  bindBar();
}

function bindSetup() {
  $("setup-line").addEventListener("click", () => openSetup(!$("step-setup").classList.contains("open")));
  on("model-grid", "click", "[data-model]", b => {
    const notes = chooseModel(state, b.dataset.model);
    applyIfSimple();
    renderStructure();
    readout("setup-notice", notes.length ? notes.join("。") + "。" : "");
  });
  $("set-place").addEventListener("change", e => {
    const notes = choosePlace(state, e.target.value);
    applyIfSimple();
    renderStructure();
    readout("setup-notice", notes.length ? notes.join("。") + "。" : "");
  });
  on("style-picks", "click", "[data-style]", b => {
    state.meta.style = b.dataset.style;
    applyIfSimple();
    buildTextures();
    syncTags();
    renderSetup();
    renderOutput();
  });
  $("set-duration").addEventListener("change", e => changeDuration(e.target.value));
  /* 打っている途中（「15」の「1」など）は作れない数なので、作れる数になったときだけ反映する */
  $("set-duration").addEventListener("input", e => {
    const n = Number(e.target.value), o = optionsFor(state);
    if (Math.floor(n) === n && n >= o.min && n <= o.max) changeDuration(n);
  });
  on("quick-seconds", "click", "[data-sec]", b => changeDuration(b.dataset.sec));
  $("set-aspect").addEventListener("change", e => changeAspect(e.target.value));
  $("set-resolution").addEventListener("change", e => { state.meta.resolution = e.target.value; renderSetup(); renderOutput(); });
  ["set-nobgm", "set-nosubs"].forEach(id => $(id).addEventListener("change", e => {
    state.audio[id === "set-nobgm" ? "noBgm" : "noSubs"] = e.target.checked;
    renderSetup();
    renderOutput();
  }));
  $("bpm").addEventListener("input", renderBars);
  $("bars").addEventListener("input", renderBars);
  $("btn-bars").addEventListener("click", e => changeDuration(e.target.dataset.sec));
}

function bindAi() {
  $("ai-idea").addEventListener("input", e => { state.ai.idea = e.target.value; saveSoon(); });
  $("ai-reply").addEventListener("input", e => { state.ai.reply = e.target.value; saveSoon(); });
  $("btn-ai-copy").addEventListener("click", () => {
    if (!state.ai.idea.trim()) {
      readout("ai-readout", "先に「やりたいことを書く」に、一言でも書いてください。");
      $("ai-idea").focus();
      return;
    }
    copyText(buildAiRequest(state)).then(ok => {
      readout("ai-readout", ok ? "頼む文をコピーしました。ChatGPT か Claude の新しい会話に貼り付けて送り、返ってきた答えを下に貼ってください。"
        : "コピーできませんでした。ブラウザの設定で、コピーが止められているかもしれません。");
    });
  });
  $("btn-ai-import").addEventListener("click", () => {
    const text = $("ai-reply").value;
    if (!text.trim()) { readout("ai-readout", "AIの返事を貼り付けてください。"); return; }
    /* 写しの上で全部やってみて、うまくいったときだけ入れ替える */
    const next = clone(state);
    let r;
    try { r = importAiReply(next, text); }
    catch (err) { readout("ai-readout", "読み込めませんでした。" + err.message); return; }
    remember("AIの案を読み込む前");
    next.ai.reply = "";
    next.ui = "pro";
    replaceState(next);
    saveNow();
    notice(r.message + (r.notes.length ? "\n・" + r.notes.join("\n・") : ""));
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function bindSimple() {
  const again = full => { applyIfSimple(); if (full) renderStructure(); else renderOutput(); };
  on("purpose-grid", "click", "[data-purpose]", b => {
    const p = SIMPLE_PURPOSES.find(x => x.id === b.dataset.purpose), before = [state.meta.duration, state.meta.aspect].join();
    state.simple.purpose = p.id;
    state.simple.fixes = p.fixes.slice();
    if (state.source === "simple") {
      setDuration(state, p.duration);
      setAspect(state, nearestAspect(p.aspect, optionsFor(state).aspects));
      /* スマホでは設定が畳まれているので、変わったことを伝える */
      if ([state.meta.duration, state.meta.aspect].join() !== before) toast("「" + p.name + "」に合わせて、長さを" + state.meta.duration + "秒、画面比を" + aspectName(state.meta.aspect) + "にしました");
    }
    again(true);
  });
  on("subject-kinds", "click", "[data-subject]", b => {
    state.simple.subjectKind = state.simple.subjectKind === b.dataset.subject ? "" : b.dataset.subject;
    renderSimplePicks();
    again();
  });
  on("place-chips", "click", "[data-place]", b => {
    state.simple.place = state.simple.place === b.dataset.place ? "" : b.dataset.place;
    $("simple-place").value = state.simple.place;
    renderSimplePicks();
    again();
  });
  on("flow-picks", "click", "[data-flow]", b => { state.simple.flow = b.dataset.flow; renderSimplePicks(); again(); });
  on("fix-picks", "click", "[data-fix]", b => {
    const list = state.simple.fixes, i = list.indexOf(b.dataset.fix);
    if (i === -1) list.push(b.dataset.fix); else list.splice(i, 1);
    renderSimplePicks();
    again();
  });
  $("simple-subject-name").addEventListener("input", e => { state.simple.subjectName = e.target.value; again(); });
  $("simple-place").addEventListener("input", e => { state.simple.place = e.target.value; renderSimplePicks(); again(); });
  $("simple-script").addEventListener("input", e => { state.simple.script = e.target.value; renderSourceNote(); again(); });
  $("btn-rebuild").addEventListener("click", () => {
    remember("「かんたん」で作り直す前");
    state.source = "simple";
    dropAutoRefs(state);      /* 編集・延長のために自動で足した動画 */
    state.edit = blankState().edit;
    applyIfSimple();
    replaceState(state);
    saveNow();
    toast("この画面の内容で作り直しました。" + undoHint("前の内容に"));
  });

  /* 画像をまとめて追加 */
  $("simple-file").addEventListener("change", e => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    const bad = [];
    Promise.all(files.map(f => {
      const ref = newRef("image");
      ref.fileName = f.name;
      state.refs.push(ref);
      return shrinkImageToDataUrl(f, 480, 0.72).then(url => { ref.thumb = url; }, () => { bad.push(f.name); });
    })).then(() => {
      again(true);
      if (bad.length) notice(bad.join("、") + " は、この画面では表示できない形式でした。番号と名前だけ入れてあります（プロンプトには影響しません）。");
    });
  });
  on("simple-images", "change", "[data-simple-unused]", t => {
    const r = state.refs.find(x => x.id === t.dataset.simpleUnused);
    if (r) r.unused = t.checked;
    renderSimpleImages();
    again();
  });
  on("simple-images", "change", "[data-role-for]", t => {
    const r = state.refs.find(x => x.id === t.dataset.roleFor);
    if (!r) return;
    const role = IMAGE_ROLES.find(o => o.v === t.value);
    r.role = t.value;
    r.uses = role ? role.uses : "";
    r.notUses = role ? role.notUses : "";
    /* カード全体を作り直すとフォーカスが飛ぶので、印だけ付け替える */
    t.closest(".simple-img").classList.toggle("no-role", !r.role);
    again();
  });
  on("simple-images", "click", "[data-del-ref]", t => { removeRef(t.dataset.delRef); again(true); });
}

function removeRef(id) {
  const r = state.refs.find(x => x.id === id);
  if (!r) return;
  if (r.thumb || (r.uses || "").trim()) remember("素材を消す前");
  state.refs = state.refs.filter(x => x.id !== id);
  ["first", "last", "keyFrom", "keyTo"].forEach(k => { if (state.frames[k] === id) state.frames[k] = ""; });
}

function bindPro() {
  /* --- モード --- */
  on("mode-grid", "click", "[data-mode]", b => {
    const next = b.dataset.mode;
    const wantsMaster = next === "edit" || next === "extend";
    /* 自動で足した元の動画は、編集・延長を離れたら片付ける。手で何か入れていたら残す */
    if (!wantsMaster) dropAutoRefs(state, true);
    if (wantsMaster && !state.refs.some(r => r.kind === "video")) {
      const r = newRef("video");
      r.auto = true;
      state.refs.unshift(r);
    }
    state.mode = next;
    renderStructure();
  });

  /* --- 用途プリセット --- */
  $("preset-select").addEventListener("change", e => {
    const p = PRESETS.find(x => x.id === e.target.value);
    if (!p) return;
    if (state.beats.some(b => b.event.trim())) remember("プリセットを入れる前");
    setDuration(state, p.duration);
    setAspect(state, nearestAspect(p.aspect, optionsFor(state).aspects));
    state.look.lighting = p.lighting.slice();
    state.look.textures = texturesFor(p.id, state.meta.style, p.textures);
    state.look.colors = p.colors.slice();
    /* 書いてある中身は、入るところまで新しい時間割へ移す */
    const old = state.beats;
    state.beats = p.beats.map((sec, i) => Object.assign(newBeat(sec), old[i] ? { event: old[i].event, move: old[i].move, sfx: old[i].sfx } : {}));
    const lost = old.slice(p.beats.length).filter(b => b.event.trim()).length;
    syncControls();
    renderStructure();
    if (lost) saveNow();
    toast(p.name + " の設定を入れました" + (lost ? "。カットが減って、" + lost + "つの中身が外れました。" + undoHint("") : ""));
  });

  /* --- ふつうの入力欄（上・AI・かんたんの欄は別の処理があるので除く） --- */
  FIELDS.forEach(f => {
    if (/^(ai|simple|check)-/.test(f[0])) return;
    const el = $(f[0]);
    const h = () => { setAt(f[1], el.value); renderOutput(); };
    el.addEventListener("input", h);
    if (el.tagName === "SELECT") el.addEventListener("change", h);
  });
  $("audio-nonarr").addEventListener("change", e => { state.audio.noNarration = e.target.checked; renderOutput(); });
  $("opt-symbols").addEventListener("change", e => { state.output.symbols = e.target.checked; renderOutput(); });
  $("opt-timestamps").addEventListener("change", e => { state.output.timestamps = e.target.checked; renderOutput(); });
  $("frame-mode").addEventListener("change", e => { state.frames.mode = e.target.value; renderStructure(); });

  document.querySelectorAll(".tag-group").forEach(g => g.addEventListener("click", e => {
    const b = e.target.closest(".tag");
    if (!b) return;
    const list = currentTagList(b.dataset.tagkey), i = list.indexOf(b.dataset.tag);
    if (i === -1) list.push(b.dataset.tag); else list.splice(i, 1);
    syncTags();
    renderOutput();
  }));

  /* --- 人物 --- */
  $("btn-add-character").addEventListener("click", () => {
    let n = state.characters.length + 1;
    while (state.characters.some(c => c.label === "人物" + n)) n++;
    state.characters.push(newCharacter(n));
    renderStructure();
  });
  on("character-list", "click", "[data-del-char]", b => {
    const c = state.characters.find(x => x.id === b.dataset.delChar);
    if (!c) return;
    if ([c.build, c.hair, c.face, c.wardrobe, c.props].some(v => v.trim())) remember("人物を消す前");
    state.characters = state.characters.filter(x => x !== c);
    state.refs.forEach(r => { if (r.boundTo === c.label) r.boundTo = ""; });
    renderStructure();
  });
  onListInput("character-list", () => state.characters, (c, k, el) => {
    if (k === "label") {
      /* 呼び名を変えたら、結びついた素材と、話す人も一緒に変える。
         空のときは「決めない」と区別できないので、次に何か入るまで待つ */
      const old = c.label;
      c.label = el.value;
      if (old && old !== c.label) {
        state.refs.forEach(r => { if (r.boundTo === old) r.boundTo = c.label; });
        state.audio.dialogues.forEach(d => { if (d.speaker === old) d.speaker = c.label; });
        renderRefs();
        renderDialogues();
      }
    } else c[k] = el.value;
    updateAnchorCounts();
    renderOutput();
  });

  /* --- 参照する素材 --- */
  document.querySelectorAll("[data-add-ref]").forEach(b => b.addEventListener("click", () => {
    state.refs.push(newRef(b.dataset.addRef));
    if (state.mode === "lv0") state.mode = "lv1";
    renderStructure();
  }));
  on("ref-list", "click", "[data-del-ref]", b => { removeRef(b.dataset.delRef); renderStructure(); });
  on("ref-list", "click", "[data-move-ref]", b => { moveItem(state.refs, b.dataset.moveRef, Number(b.dataset.dir)); renderStructure(); });
  on("ref-list", "click", "[data-clear-thumb]", b => {
    const r = state.refs.find(x => x.id === b.dataset.clearThumb);
    if (r) { r.thumb = ""; r.fileName = ""; }
    renderStructure();
  });
  $("ref-list").addEventListener("change", e => {
    const input = e.target.closest("[data-pick-ref]");
    if (!input || !input.files || !input.files[0]) return;
    const r = state.refs.find(x => x.id === input.dataset.pickRef);
    const file = input.files[0];
    if (!r) return;
    r.fileName = file.name;
    if (r.kind !== "image") { renderStructure(); return; }
    shrinkImageToDataUrl(file, 480, 0.72)
      .then(url => { r.thumb = url; }, () => { r.thumb = ""; toast("この画面では表示できない形式でした。名前だけ入れました"); })
      .then(renderStructure);
  });
  onListInput("ref-list", () => state.refs, (r, k, el, e) => {
    if (k === "unused") { r.unused = el.checked; if (e.type === "change") renderStructure(); return; }
    if (k === "specialty") {
      if (r.specialty === el.value) return;
      r.specialty = el.value;
      const sp = SPECIALTY_KINDS.find(x => x.v === r.specialty);
      /* 使うところが空のときだけ、それらしい言葉を入れる（書いたものは消さない） */
      if (sp && sp.v) { if (!r.uses.trim()) r.uses = sp.uses; if (!r.notUses.trim()) r.notUses = sp.notUses; }
      renderStructure();
      return;
    }
    r[k] = el.value;
    if (k === "uses") { r.role = ""; renderFrames(); }
    if (k === "sbPanels") updateSpecialtyCount(r.id);
    renderOutput();
  });

  /* --- 編集：変えるところ --- */
  $("btn-add-change").addEventListener("click", () => { state.edit.changes.push(newChange("replace")); renderStructure(); });
  on("edit-quick", "click", "[data-quick]", b => {
    const q = EDIT_QUICK[Number(b.dataset.quick)];
    state.edit.changes.push(Object.assign(newChange(q.kind), { a: q.a, b: q.b }));
    renderStructure();
    /* 何に変えるかを続けて書けるように、空いている欄へ移る */
    if (q.kind !== "remove") {
      const cards = document.querySelectorAll("#change-list .change-card");
      const el = cards[cards.length - 1].querySelector('[data-k="b"]');
      if (el) el.focus();
    }
  });
  on("change-list", "click", "[data-del-change]", b => {
    const c = state.edit.changes.find(x => x.id === b.dataset.delChange);
    if (c && (c.a + c.b).trim()) remember("変えるところを消す前");
    state.edit.changes = state.edit.changes.filter(x => x !== c);
    renderStructure();
  });
  onListInput("change-list", () => state.edit.changes, (c, k, el) => {
    if (k === "kind") { if (c.kind !== el.value) { c.kind = el.value; renderStructure(); } return; }
    c[k] = el.value;
    renderOutput();
  });
  $("edit-then-extend").addEventListener("change", e => {
    state.edit.thenExtend = e.target.checked;
    if (e.target.checked && !state.stage2.beats.length) {
      state.stage2.beats = evenBeats(2, Number(state.stage2.duration)).map(sec => newBeat(sec));
    }
    renderStructure();
  });

  /* --- カット --- */
  bindBeatList("main", "beat-list");
  bindBeatList("stage2", "stage2-list");
  const add = which => {
    const list = beatsOf(which), left = durationOf(which) - totalSec(list);
    list.push(newBeat(left > 0 ? left : 3));
    renderStructure();
  };
  const even = which => {
    const list = beatsOf(which);
    if (!list.length) return;
    if (list.length > durationOf(which)) { toast("カットの数が秒数より多いので、均等にできません"); return; }
    evenBeats(list.length, durationOf(which)).forEach((sec, i) => { list[i].sec = sec; });
    renderStructure();
  };
  $("btn-add-beat").addEventListener("click", () => add("main"));
  $("btn-add-stage2").addEventListener("click", () => add("stage2"));
  $("btn-even-beat").addEventListener("click", () => even("main"));
  $("btn-even-stage2").addEventListener("click", () => even("stage2"));
  $("btn-tmpl-beat").addEventListener("click", () => {
    const had = state.beats.some(b => b.event.trim());
    if (had) remember("カット表を入れ直す前");
    state.beats = templateBeats(Number(state.meta.duration));
    renderStructure();
    if (had) saveNow();
    toast("静→動→静 の3カットにしました" + (had ? "。" + undoHint("前の内容に") : ""));
  });
  $("stage2-duration").addEventListener("change", e => {
    const n = Math.min(30, Math.max(4, Math.round(Number(e.target.value)) || 4));
    state.stage2.duration = n;
    e.target.value = String(n);
    renderOutput();
  });

  /* --- せりふ --- */
  $("btn-add-dialogue").addEventListener("click", () => {
    state.audio.dialogues.push({ id: nid(), speaker: state.characters.length === 1 ? state.characters[0].label : "", lang: "Japanese", manner: "", at: "", text: "" });
    renderDialogues();
    renderOutput();
  });
  on("dialogue-list", "click", "[data-del-dlg]", b => {
    const d = state.audio.dialogues.find(x => x.id === b.dataset.delDlg);
    if (d && (d.text || "").trim()) remember("せりふを消す前");
    state.audio.dialogues = state.audio.dialogues.filter(x => x !== d);
    renderDialogues();
    renderOutput();
  });
  onListInput("dialogue-list", () => state.audio.dialogues, (d, k, el) => { d[k] = el.value; renderOutput(); });
}

/* カット表の操作は2本とも同じなので共通にする */
function bindBeatList(which, boxId) {
  on(boxId, "click", "[data-del-beat]", b => {
    const list = beatsOf(which);
    const x = list.find(y => y.id === b.dataset.delBeat);
    if (x && x.event.trim()) remember("カットを消す前");
    const next = list.filter(y => y !== x);
    if (which === "stage2") state.stage2.beats = next; else state.beats = next;
    renderStructure();
  });
  on(boxId, "click", "[data-move-beat]", b => { moveItem(beatsOf(which), b.dataset.moveBeat, Number(b.dataset.dir)); renderStructure(); });
  onListInput(boxId, () => beatsOf(which), (b, k, el, e) => {
    if (k === "sec") {
      const n = Number(el.value);
      /* 打っている途中の空欄は待つ。離れたときに、使えない数を直す */
      if (!(n >= 1)) { if (e.type === "change") { b.sec = 1; el.value = "1"; } else return; }
      else b.sec = n;
      const tl = Builder.timeline(beatsOf(which));
      $(boxId).querySelectorAll(".beat-time").forEach((t, i) => { if (tl[i]) t.textContent = tl[i].start + "〜" + tl[i].end + "秒"; });
    } else b[k] = el.value;
    renderOutput();
  });
}

function bindOutput() {
  on("lang-toggle", "click", "[data-lang]", b => {
    state.output.lang = b.dataset.lang;
    renderOutput();
  });
  $("btn-ask-en").addEventListener("click", e => {
    const text = Builder.build(state, "en") + (Builder.twoStage(state) ? "\n\n----------------\n\n" + Builder.buildStage2(state, "en") : "");
    copyText(Builder.askEnglish(text)).then(ok => { if (ok) flash(e.target); toast(ok ? "コピーしました。ChatGPT か Claude に貼ってください" : "コピーできませんでした。もう一度押してください"); });
  });
  on("verify", "click", "[data-fix-no]", b => {
    const x = issues[Number(b.dataset.fixNo)];
    if (!x || !x.fix) return;
    /* 設定だけの直しなら、かんたんの自動のまま。中身を直したら自動ではなくなる */
    const settingsOnly = ["setRes", "setAspect", "setDuration", "clearPlace", "bgmOn", "clearMusic"].indexOf(x.fix.act) !== -1;
    if (!settingsOnly) markPro();
    applyFix(state, x.fix);
    applyIfSimple();
    replaceState(state);
    toast("直しました：" + x.fix.label);
  });
  on("verify", "click", "[data-see-no]", b => { const x = issues[Number(b.dataset.seeNo)]; if (x) seeIssue(x); });
  on("view-toggle", "click", "[data-view]", b => { view = b.dataset.view; renderOutput(); });
  $("btn-copy").addEventListener("click", e => copyMain(e.currentTarget));
  const copied = btn => ok => {
    toast(ok ? "コピーしました" : "コピーできませんでした。長押しして、選んでコピーしてください");
    if (ok) flash(btn);
  };
  $("btn-copy-settings").addEventListener("click", e => copyText(Builder.settings(state)).then(copied(e.currentTarget)));
  $("btn-copy2").addEventListener("click", e => copyText(Builder.buildStage2(state, langNow())).then(copied(e.currentTarget)));
  $("btn-txt").addEventListener("click", () => {
    if (isUntouched(state)) { toast("まだ何も書かれていません"); return; }
    let body = Builder.build(state, langNow());
    if (Builder.twoStage(state)) body = "【プロンプト1（編集）】\n" + body + "\n\n----------------\n【プロンプト2（延長）】\n" + Builder.buildStage2(state, langNow());
    download((state.meta.name || "seedance-prompt") + ".txt", body + "\n\n----------------\n" + Builder.settings(state), "text/plain");
  });
}

/* 押したボタン自身でも返事をする（知らせは画面の下に出るので、見落とすことがある） */
function flash(btn) {
  if (!btn.dataset.label) btn.dataset.label = btn.textContent;
  btn.textContent = "コピーしました";
  btn.classList.add("done");
  clearTimeout(btn.flashTimer);
  btn.flashTimer = setTimeout(() => {
    btn.textContent = btn.dataset.label;
    btn.classList.remove("done");
  }, 1800);
}
/* いま見ている画面の「本命の文」をコピーする。下の帯と、結果の横のボタンの両方から呼ぶ */
function copyMain(btn) {
  const checking = state.ui === "check";
  if (checking ? !state.check.text.trim() : isUntouched(state)) { toast(checking ? "まだ文が貼られていません" : "まだ何も書かれていません"); return; }
  if (state.ui === "ai" && state.source !== "ai") { toast("まだAIの返事を読み込んでいません。先に、頼む文をコピーしてAIに送ってください"); return; }
  const list = checking ? TextCheck.run(state.check.text, checkNow()).issues : issues;
  const left = list.filter(i => i.level === "error").length;
  copyText(checking ? state.check.text : Builder.build(state, langNow())).then(ok => {
    if (!ok) { toast("コピーできませんでした。文を長押しして、選んでコピーしてください"); return; }
    flash(btn);
    toast(left ? "コピーしました。ただ、「直す」が " + left + "つ残っています" : "コピーしました。" + (checking ? "" : nextStep()));
  });
}
/* コピーした次にすること。長さや画面比は文に入っていないので、選び忘れやすい */
function nextStep() {
  const edit = state.mode === "edit", auto = state.mode === "extend" || framesMode(state) === "strict";
  return "作る画面では、" + [modelOf(state).l.replace("Seedance ", ""), edit ? "長さと画面比は自動" : state.meta.duration + "秒", edit ? "" : auto ? "画面比は自動" : aspectName(state.meta.aspect), state.meta.resolution].filter(Boolean).join("・") + " を選んでください";
}

/* ============================================================
   作品の保存・読み込み
   ============================================================ */
function bindProjects() {
  $("btn-save").addEventListener("click", saveProject);
  $("btn-load").addEventListener("click", loadProject);
  $("btn-delete").addEventListener("click", deleteProject);
  $("btn-notice-close").addEventListener("click", () => notice(""));
  $("toast").addEventListener("click", () => { $("toast").hidden = true; });
  $("btn-pm").addEventListener("click", e => {
    const open = $("projectbar").classList.toggle("open");
    e.currentTarget.setAttribute("aria-expanded", String(open));
    e.currentTarget.textContent = open ? "閉じる" : "作品を開く・控え";
  });
  $("btn-undo").addEventListener("click", () => {
    const e = st.undo(state, isBlankWork());
    if (e && e.project !== undefined) { projectBack(e, true); return; }
    if (!e) { renderUndo(); return; }
    replaceState(migrate(e.state));
    saveNow();
    notice("");
    toast(e.label + "に戻しました" + (e.light ? "（絵のプレビューは、容量の都合で外れています）" : ""));
  });
  $("btn-redo").addEventListener("click", () => {
    const e = st.redo(state);
    if (e && e.project !== undefined) { projectBack(e); return; }
    if (!e) { renderUndo(); return; }
    replaceState(migrate(e.state));
    saveNow();
    toast("やり直しました" + (e.light ? "（絵のプレビューは、容量の都合で外れています）" : ""));
  });
  $("btn-new").addEventListener("click", () => {
    const had = !isUntouched(state);
    remember("新規にする前");
    const next = freshState();
    next.ui = state.ui;
    replaceState(next);
    applyIfSimple();
    renderStructure();
    saveNow();
    $("project-select").value = "";
    notice("");
    toast("新しく始めます" + (had ? "。" + undoHint("前の内容に") : ""));
  });
  const exportJson = () => download((state.meta.name || "seedance-project") + ".json", JSON.stringify(state, null, 2), "application/json");
  $("btn-export").addEventListener("click", exportJson);
  $("btn-alert-export").addEventListener("click", exportJson);
  $("btn-import").addEventListener("click", () => $("file-import").click());
  $("file-import").addEventListener("change", e => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const fr = new FileReader();
    fr.onerror = () => toast("ファイルを開けませんでした");
    fr.onload = () => {
      let obj = null;
      try { obj = JSON.parse(String(fr.result).replace(/^\ufeff/, "")); } catch (err) { obj = null; }
      if (!looksLikeProject(obj)) {
        notice("このファイルは読み込めませんでした。この工房の「ファイルに控える」で作ったファイルを選んでください。いまの内容は変わっていません。");
        return;
      }
      remember("ファイルを読み込む前");
      const next = migrate(obj);
      next.savedName = "";       /* この端末の同じ名前の作品を、確かめずに上書きしないように */
      replaceState(next);
      saveNow();
      toast("読み込みました");
    };
    fr.readAsText(f);
  });
}
/* 保存した作品の控えを戻した（または、やり直した）あと。いま画面で作っている内容は変えない */
function projectBack(e, isUndo) {
  if (e.failed) {
    notice("「" + e.project + "」を保存の一覧に戻せませんでした。端末の空き容量が足りないようです。使わない作品や参考の絵を消してから、もう一度押してください。");
    return;
  }
  /* 一覧の中身が入れ替わったので、次に同じ名前で保存するときは確かめる */
  if (state.savedName === e.project) state.savedName = "";
  refreshProjectList(e.removed ? "" : e.project);
  renderUndo();
  saveNow();
  notice("");
  toast(e.removed ? "「" + e.project + "」をもう一度消しました"
    : e.swapped ? "保存した「" + e.project + "」を、上書き" + (isUndo ? "する前" : "したあと") + "の中身に戻しました。いまの画面は変わりません"
    : "「" + e.project + "」を保存の一覧に戻しました" + (e.light ? "（絵のプレビューは、容量の都合で外れています）" : "") + "。開くときは、一覧で選んで「読込」を押してください");
}
function saveProject() {
  let old = null;
  let name = (state.meta.name || "").trim();
  if (!name) {
    name = (prompt("作品の名前を入れてください") || "").trim();
    if (!name) return;
    state.meta.name = name;
    $("meta-name").value = name;
  }
  if (st.hasProject(name) && state.savedName !== name) {
    if (!confirm("「" + name + "」という作品が、もう保存されています。いまの内容で上書きしますか？")) return;
    old = st.getProject(name);
  }
  const before = state.savedName;
  state.savedName = name;
  const ok = st.saveProject(name, state);
  if (!ok) {
    state.savedName = before;
    notice("「" + name + "」を保存できませんでした。端末の空き容量が足りないか、保存が止められています。「ファイルに控える」で控えを書き出すか、使わない作品・参考の絵を消してから、もう一度保存してください。");
    toast("保存できませんでした");
    refreshProjectList(before);
    return;
  }
  if (old) { st.remember(old, "上書きした「" + name + "」", { project: name }); renderUndo(); }
  saveNow();
  refreshProjectList(name);
  notice("");
  toast("「" + name + "」を保存しました" + (old ? "。" + undoHint("前の中身を") : ""));
}
function loadProject() {
  const name = $("project-select").value;
  if (!name) { toast("読み込む作品を選んでください"); return; }
  const p = st.getProject(name);
  if (!p) { toast("「" + name + "」が見つかりませんでした"); refreshProjectList(); return; }
  remember("「" + name + "」を読み込む前");
  const next = migrate(p);
  next.savedName = name;
  replaceState(next);
  saveNow();
  toast("「" + name + "」を読み込みました");
}
function deleteProject() {
  const name = $("project-select").value;
  if (!name) { toast("消す作品を選んでください"); return; }
  if (!confirm("保存した作品「" + name + "」を消しますか？")) return;
  const p = st.getProject(name);
  const ok = st.deleteProject(name);
  if (ok && p) st.remember(p, "消した「" + name + "」", { project: name, gone: true });
  if (state.savedName === name) state.savedName = "";
  refreshProjectList();
  renderUndo();
  if (ok) saveNow();
  toast(ok ? "「" + name + "」を消しました。" + undoHint("一覧に") : "消せませんでした");
}
function refreshProjectList(select) {
  const names = st.names();
  $("project-select").innerHTML = '<option value="">' + (names.length ? "（選んでください）" : "（まだありません）") + "</option>" +
    names.map(n => '<option value="' + esc(n) + '"' + (n === select ? " selected" : "") + ">" + esc(n) + "</option>").join("");
}

/* ============================================================
   画像・コピー・書き出し
   ============================================================ */
/* 選んだ画像を、見分けるための小さな控えにする。どこにも送らない。
   端末の保存場所を使い切らないよう、長辺 maxPx に縮めて JPEG で持つ */
function shrinkImageToDataUrl(file, maxPx, quality) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const g = canvas.getContext("2d");
      g.fillStyle = "#fff";           /* 透明な絵が、JPEG で真っ黒にならないように */
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      try { resolve(canvas.toDataURL("image/jpeg", quality)); } catch (err) { reject(err); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("load failed")); };
    img.src = url;
  });
}

/* 本当にコピーできたかを返す（できていないのに「コピーしました」と言わない） */
function copyText(text) {
  const old = () => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.className = "copy-helper";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  };
  if (!navigator.clipboard) return Promise.resolve(old());
  return navigator.clipboard.writeText(text).then(() => true, old);
}

function moveItem(arr, id, dir) {
  const i = arr.findIndex(x => x.id === id), j = i + dir;
  if (i === -1 || j < 0 || j >= arr.length) return;
  const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
}

function download(name, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ";charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_");
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ============================================================
   起動
   ============================================================ */
function boot() {
  let storage = null;
  /* 保存を止めている設定だと、localStorage に触るだけで失敗する。入れ物だけ渡して、画面は動かす */
  try { storage = window.localStorage; storage.getItem(STORE_KEY); }
  catch (e) { storage = { getItem: () => null, setItem: () => { throw new Error("blocked"); } }; }
  st = createStore(storage, TAB_ID);

  const d = st.open();
  state = d.current ? migrate(d.current) : freshState();
  /* 開き直すと「戻す」の中身は残るが、いま直した分まで巻き戻さないよう、並びは時刻の順 */
  $("app-version").textContent = APP_VERSION;
  /* リセットページ自体が古いキャッシュから出てこないよう、毎回別URLとして開く */
  $("reset-link").href = "リセット.html?t=" + Date.now();
  initStaticControls();
  initFolds();
  /* スマホでは、版だけを見せて、ほかの設定は「いまの値」の1行にする */
  if (PHONE.matches) $("setup-basic").open = false;
  bindEvents();
  syncControls();
  refreshProjectList(state.savedName);
  applyIfSimple();
  renderStructure();
  renderUndo();
  if (d.broken) {
    notice("前に保存した内容が壊れていて、開けませんでした。" + (d.kept ? "元のデータは消さずに、この端末の中に残してあります（名前：" + BROKEN_KEY + "）。" : ""));
  }
  window.addEventListener("pagehide", saveNow);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveNow(); });

  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
  }
}

document.addEventListener("DOMContentLoaded", boot);
