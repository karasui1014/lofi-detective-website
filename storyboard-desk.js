/*
 * 絵コンテツール：できた絵コンテを「見渡す・直す・残す・刷る」ための画面の動き。
 * 計算は storyboard-edit.js にある。曲を読みこんで絵コンテを作る所は storyboard-board.js。
 *
 *  1. 保存      この端末の中（IndexedDB）に自動で残す。前回の続き、ファイルへの書き出し・読み込み
 *  2. 一覧      曲の時間に沿った帯。押すとそのカットを開く
 *  3. 直す      長さ・順番・追加・削除・カメラ・メモ。どれも「元に戻す」で戻れる
 *  4. 画像      付けた画像と、JPEG・1枚合成
 *  5. 印刷と時刻表
 */
'use strict';

/* ════ 1. 保存 ════ */
/** いま開いている絵コンテの控え。rev は保存するたびに増える番号で、別のタブの保存とぶつかったことに気づくために使う */
let work = newWork();
let boardTouched = false; // 手を入れたか。入れていない絵コンテは、同じ入力からいつでも作れる
let boardInput = null;    // その絵コンテを作ったときの入力
let saveTimer = 0;
let saving = Promise.resolve();
let opening = false;
let savedPictures = new Set(); // もう保存してある画像。変えていない画像を、毎回書き直さないため
const OPEN_KEY = 'storyboard-tool:open'; // このタブで開いていたもの（読みこみ直したとき用）

function newWork() { return { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), rev: 0, createdAt: Date.now() }; }

const DB = { open: null };
function openDb() {
  if (!DB.open) {
    DB.open = new Promise((resolve, reject) => {
      const r = indexedDB.open('storyboard-tool', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('works', { keyPath: 'id' }); r.result.createObjectStore('pictures', { keyPath: 'id' }); };
      r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); DB.open = null; }; r.result.onclose = () => { DB.open = null; }; resolve(r.result); };
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('blocked'));
    });
    DB.open.catch(() => { DB.open = null; });
  }
  return DB.open;
}
/** fn(店) を1つの取引で行う。fn が返した要求の答えを返す */
async function inDb(name, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(name, mode); let req = null;
    t.oncomplete = () => resolve(req && 'result' in req ? req.result : undefined);
    t.onabort = () => reject(t.error || new Error('abort'));
    req = fn(t.objectStore(name), (r) => { req = r; });
  });
}

function currentInput() {
  return {
    lyrics: $id('lyrics-input').value, request: $id('genre-input').value, title: $id('artist-input').value, titleAuto: $id('artist-input').dataset.auto || '', look: $id('look-select').value, ratio: $id('ratio-select').value, style: selectedStyle,
    count: parseInt($id('panel-count').value, 10) || 12, shift: parseFloat($id('timed-shift').value) || 0, stamps: stampMarks.slice(), timed: timedData, beats: timedBeats, timedSong,
    reference: referenceProfile ? { colors: referenceProfile.colors, brightness: referenceProfile.brightness, source: referenceProfile.source, label: referenceProfile.label || '' } : null,
  };
}
const nowInput = () => ({ input: currentInput(), audio: SB_EDIT.packAudio(audioFileName, audioDuration, audioFeatures) });

/** いまの状態を、保存する形にする。何も書いていなければ null */
function snapshot(fixed) {
  const io = fixed || nowInput();
  if (!board && !io.input.lyrics.trim() && !io.input.request.trim() && !io.input.timed) return null;
  const rec = SB_EDIT.pack({
    input: io.input, audio: io.audio, panels: allPanels,
    board: board ? { cuts: board.cuts, options: Object.assign({}, savedState.options, { ratio: board.song.ratio }), layout: boardLayout, lyrics: savedState.lyrics, title: savedState.artist, seconds: savedState.duration, audioName: savedState.audioName, edited: boardTouched } : null,
  });
  const first = (io.input.lyrics.split('\n').find((l) => l.trim() && !/^\s*[\[【（(]/.test(l)) || '').trim();
  rec.title = (board && savedState.artist) || io.input.title.trim() || (first ? '「' + first.slice(0, 20) + '」の曲' : '曲名なし');
  rec.count = board ? board.cuts.length : 0;
  return rec;
}
const picturesNow = () => allPanels.filter((p) => p.image && p.imageId).map((p) => ({ id: p.imageId, data: p.image }));

function saveState(text, bad) {
  const el = $id('save-state');
  el.textContent = text; el.classList.toggle('bad', !!bad);
  const low = $id('save-warn'); low.hidden = !bad; low.textContent = bad ? text : '';
}
const clockText = (t) => { const d = new Date(t); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };

function saveSoon() { if (opening) return; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 700); }
function touchInput() { saveSoon(); }
function touchBoard(edited) { boardTouched = !!edited; saveSoon(); }

/** 保存する中身は、呼ばれたその時に写し取る（順番待ちの間に、別の絵コンテへ変わっても混ざらない） */
function saveNow(fixed) {
  clearTimeout(saveTimer); saveTimer = 0;
  if (opening) return saving;
  const rec = snapshot(fixed && fixed.input ? fixed : null); if (!rec) return saving;
  const w = work; const pics = picturesNow();
  saving = saving.then(() => store(w, rec, pics));
  return saving;
}
async function store(w, rec, pics) {
  let lost = 0; let forked = false; let why = null;
  try {
    // 画像は1枚ずつ。大きすぎて入らない画像があっても、文とカット割りの保存は止めない
    for (const p of pics) {
      if (savedPictures.has(p.id)) continue;
      try { await inDb('pictures', 'readwrite', (s) => s.put({ id: p.id, data: p.data, at: Date.now() })); savedPictures.add(p.id); } catch (e) { lost++; }
    }
    const at = Date.now();
    await inDb('works', 'readwrite', (s, set) => {
      const q = s.get(w.id);
      q.onsuccess = () => {
        // 別のタブが同じ絵コンテを先に保存していたら、上書きせず、別の控えにする
        if ((q.result ? q.result.rev : 0) !== w.rev) { Object.assign(w, newWork()); forked = true; }
        Object.assign(rec, { id: w.id, rev: w.rev + 1, createdAt: w.createdAt, updatedAt: at });
        try { set(s.put(rec)); } catch (e) { why = e; s.transaction.abort(); }
      };
      return q;
    });
    w.rev += 1;
    if (w === work) {
      try { sessionStorage.setItem(OPEN_KEY, w.id); } catch (e) { /* 使えない設定でも、保存そのものはできている */ }
      saveState(lost ? '文とカット割りは保存しましたが、付けた画像のうち' + lost + '枚は、端末の空きが足りず保存できませんでした。「ファイルに書き出す」で手元に残してください。' : '✓ この端末に保存しました（' + clockText(at) + '）', lost > 0);
      if (forked) sdToast('同じ絵コンテを、別のタブでも直していました。どちらも残るように、こちらは別の控えとして保存しました。');
    }
  } catch (e) {
    console.warn('保存できませんでした', e);
    if (w === work) saveState('この端末に保存できませんでした（' + (/quota/i.test((why || e || {}).name) ? '空き容量が足りません' : 'ブラウザの設定で、保存が止められているようです') + '）。閉じると消えるので、「ファイルに書き出す」で残してください。', true);
  }
}
/** 新しい絵コンテを作る前に呼ぶ。手を入れた絵コンテや、別の曲の絵コンテは、控えに残して新しい控えを始める */
function startWork(otherSong) {
  let kept = false;
  if (board && (boardTouched || otherSong)) {
    saveNow(boardInput);
    work = newWork(); kept = true;
  }
  boardInput = nowInput();
  boardTouched = false;
  return kept;
}
function dropWork(w) { if (w.rev) saving = saving.then(() => inDb('works', 'readwrite', (s) => s.delete(w.id))).catch(() => {}); }

/** どの控えからも使われていない画像を片づける。別のタブが付けたばかりの画像を消さないよう、1日たったものだけ */
async function sweepPictures(works) {
  const used = new Set(works.flatMap((w) => (w.board ? w.board.panels.map((p) => p.imageId) : [])));
  await inDb('pictures', 'readwrite', (s) => { const q = s.openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return; if (!used.has(c.value.id) && Date.now() - c.value.at > 86400000) c.delete(); c.continue(); }; });
}

async function listWorks() { return (await inDb('works', 'readonly', (s) => s.getAll())).sort((a, b) => b.updatedAt - a.updatedAt); }

const dayText = (t) => { const d = new Date(t); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + clockText(t); };
const workLine = (w) => '<b>' + escapeHtml(w.title) + '</b><small>' + (w.count ? w.count + 'カット' : '入力の途中') + '・' + dayText(w.updatedAt) + '</small>';
async function renderResume() {
  let works = [];
  try { works = (await listWorks()).filter((w) => w.id !== work.id); } catch (e) { $id('resume-list').innerHTML = '<p class="hint-text">このブラウザの設定では、自動の保存が使えません。残したいときは「ファイルに書き出す」を使ってください。</p>'; return []; }
  const row = (w) => '<li><button type="button" class="work-open" data-open="' + escapeAttr(w.id) + '">' + workLine(w) + '</button><button type="button" class="work-del" data-del="' + escapeAttr(w.id) + '" aria-label="' + escapeAttr(w.title) + 'の控えを消す">消す</button></li>';
  const show = !board && works.length;
  $id('resume-list').innerHTML = !works.length ? '<p class="hint-text">書いた歌詞と絵コンテは、この端末の中に自動で保存します。閉じても、次に開いたときに続きから始められます。</p>'
    : (show ? '<p class="resume-title">前回の続き</p><button type="button" class="work-open main" data-open="' + escapeAttr(works[0].id) + '">' + workLine(works[0]) + '<span>続きを開く →</span></button>' : '')
      + '<details class="timed-box"' + (renderResume.wide ? ' open' : '') + '><summary>保存してある絵コンテ（' + works.length + '）</summary><ul class="work-list">' + works.map(row).join('') + '</ul></details>';
  const d = $id('resume-list').querySelector('details'); if (d) d.addEventListener('toggle', () => { renderResume.wide = d.open; });
  return works;
}

/** 保存した形・ファイルの形から、画面をもとに戻す */
function putBack(data, w, images) {
  opening = true;
  try {
    const v = data.input; const a = data.audio;
    closeDock(); hideError(); audioLoadNo++;
    board = null; boardHistory = []; allPanels = [];
    resetAudio();
    if (stampAudio) { stampAudio.pause(); stampAudio = null; }
    $id('audio-input').value = '';
    $id('lyrics-input').value = v.lyrics; $id('artist-input').value = v.title; $id('artist-input').dataset.auto = v.titleAuto;
    _kwUsed.length = 0; $id('genre-input').value = v.request; autoResizeGenre($id('genre-input'));
    const chip = document.querySelector('.style-chip[data-key="' + v.style + '"]'); if (chip) chip.click();
    $id('look-select').value = v.look; $id('ratio-select').value = $id('sb-ratio').value = v.ratio; $id('timed-shift').value = v.shift;
    timedData = v.timed; timedBeats = v.beats; timedSong = v.timedSong;
    timedStatus(v.timed ? '✓ 前回の歌詞の時刻データ（' + v.timed.format + '・' + v.timed.lines.length + '行）を使います。' + (v.beats ? '拍のデータもあります。' : '') : v.beats ? '✓ 前回の拍のデータを使います。' : '');
    stampMarks = v.stamps;
    clearReference();
    if (v.reference) { referenceProfile = Object.assign({}, v.reference); renderRefPreview(referenceProfile, v.reference.label || '前回の参考動画'); $id('ref-status').textContent = '前回の色あいを使います'; }
    if (a.seconds) {
      audioDuration = a.seconds; audioFileName = a.name; audioFeatures = a.features; resumedSong = { name: a.name, seconds: a.seconds };
      $id('filename').textContent = a.name + '（前回の曲。作り直しは、このままできます' + (v.stamps.length ? '。スタンプ' + v.stamps.length + 'か所も残っています' : '') + '。曲を聞くとき・スタンプを押すときは、同じ曲をもう一度選んでください）';
      $id('duration-badge').textContent = formatTime(a.seconds); $id('audio-info').classList.add('visible'); $id('drop-zone').classList.add('loaded');
      if (a.features) { $id('audio-analysis-card').classList.add('visible'); renderAnalysisResults(a.features); setBeats(a.features.bpmNow); }
    } else $id('filename').textContent = '';
    $id('panel-count').value = v.count;
    onLyricsInput(); updateGenBtn();
    work = w; savedPictures = new Set(Object.keys(images));
    let missing = 0;
    if (data.board) {
      const b = data.board;
      board = { cuts: b.cuts, song: b.song, scenes: b.scenes }; boardLayout = b.layout; boardTouched = b.edited;
      savedState = { lyrics: b.lyrics, genre: b.options.request, artist: b.title, duration: b.seconds, styleKey: b.options.style, panelCount: b.cuts.length, seed: b.options.seed, options: b.options, audioName: b.audioName };
      allPanels = b.cuts.map((c, i) => { const id = b.panels[i].imageId; if (id && !images[id]) missing++; return toPanel(c, { image: images[id] || null, imageId: images[id] ? id : '', done: b.panels[i].done }); });
      boardInput = nowInput();
      $id('sb-ratio').value = board.song.ratio;
      renderStoryboard();
    } else {
      boardTouched = false; savedState = null;
      $id('storyboard-area').classList.remove('visible'); document.body.classList.remove('has-board');
    }
    return missing;
  } finally { opening = false; }
}
async function openWork(id, quiet) {
  if (!quiet) await saveNow();
  let rec; const images = {};
  try {
    rec = await inDb('works', 'readonly', (s) => s.get(id));
    if (!rec) { if (!quiet) sdToast('この控えは、もうありません。', true); renderResume(); return false; }
    for (const p of rec.board && Array.isArray(rec.board.panels) ? rec.board.panels : []) if (p.imageId && !images[p.imageId]) { const pic = await inDb('pictures', 'readonly', (s) => s.get(p.imageId)); if (pic && SB_EDIT.okPicture(pic.data)) images[p.imageId] = pic.data; }
  } catch (e) { if (!quiet) sdToast('控えを開けませんでした。ページを読みこみ直して、もう一度試してください。', true); return false; }
  const data = SB_EDIT.unpack(rec);
  if (data.error) { sdToast('控えを開けませんでした。' + data.error, true); return false; }
  const missing = putBack(data, { id: rec.id, rev: rec.rev, createdAt: rec.createdAt }, images);
  try { sessionStorage.setItem(OPEN_KEY, id); } catch (e) { /* 次に読みこみ直したとき、続きのボタンから開けばよい */ }
  saveState('✓ 保存してある絵コンテ（' + dayText(rec.updatedAt) + '）');
  renderResume();
  if (board && !quiet) $id('storyboard-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
  sdToast((quiet ? '開いていた続きを戻しました。' : '続きを開きました。') + (missing ? '付けた画像のうち' + missing + '枚は、保存されていませんでした。' : ''), missing > 0);
  return true;
}
async function onResumeClick(e) {
  const open = e.target.closest('[data-open]'); const del = e.target.closest('[data-del]');
  if (open) { openWork(open.dataset.open); return; }
  if (!del) return;
  // 消したら戻せないので、2回押したときだけ消す
  if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'もう一度押すと消えます'; setTimeout(() => { if (del.isConnected) { del.classList.remove('sure'); del.textContent = '消す'; } }, 4000); return; }
  try { await inDb('works', 'readwrite', (s) => s.delete(del.dataset.del)); sdToast('控えを消しました。'); } catch (err) { sdToast('消せませんでした。', true); }
  renderResume();
}
/** 別の曲を始める。いまの絵コンテは控えに残す */
async function startFresh() {
  await saveNow();
  try { sessionStorage.removeItem(OPEN_KEY); } catch (e) { /* 読みこみ直すと、いまの続きが開くだけ */ }
  location.reload();
}

const safeName = (s) => (String(s || '').replace(/[\\/:*?"<>|\s\u0000-\u001f]+/g, '_').replace(/^[_.]+|[_.]+$/g, '').slice(0, 40) || 'untitled');
/** 画像もふくめて、1つのファイルにする。別の端末でも、続きから直せる */
function exportJson() {
  const rec = snapshot(); if (!rec) { sdToast('まだ何も書いていないので、書き出すものがありません。', true); return; }
  rec.savedAt = new Date().toISOString();
  rec.images = {}; picturesNow().forEach((p) => { rec.images[p.id] = p.data; });
  _sbDownloadBlob(new Blob([JSON.stringify(rec)], { type: 'application/json' }), 'storyboard-' + safeName(rec.title) + '.json');
  sdToast('ファイルに書き出しました。曲のファイルは入っていないので、いっしょに保管してください。');
}
async function importJson(input) {
  const file = input.files[0]; if (!file) return;
  let text = ''; try { text = await file.text(); } catch (e) { sdToast('「' + file.name + '」を開けませんでした。', true); return; } finally { input.value = ''; }
  const data = SB_EDIT.unpack(text);
  if (data.error) { sdToast(data.error, true); return; }
  await saveNow(); // いま開いているものを先に残す。読みこんだものは、新しい控えになる
  putBack(data, newWork(), data.images); savedPictures = new Set();
  saveSoon(); renderResume();
  if (board) $id('storyboard-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
  sdToast('ファイルから読みこみました（' + (board ? board.cuts.length + 'カット' : '入力だけ') + '）。');
}

/* ════ 2. 時間軸の一覧 ════ */
const dock = { i: -1, playing: false, stopAt: 0 };
/** この絵コンテの曲と、いま開いている曲が同じか。ちがう曲の拍で直さないため */
const sameSong = () => !!board && (!savedState.audioName || savedState.audioName === audioFileName);
function beatsNow() {
  if (!sameSong()) return null;
  const t = shiftedTimes().beats;
  return t && t.beats.length ? t.beats : (audioFeatures && audioFeatures.beats) || null;
}
const bpmNow = () => (sameSong() ? (timedBeats && timedBeats.bpm) || (audioFeatures && audioFeatures.beats && audioFeatures.bpmNow) || 0 : 0);
const checksNow = () => SB_EDIT.review(board.cuts, { bpm: bpmNow(), blocks: boardLayout.blocks });
const cutName = (i) => 'カット' + (i + 1);

function renderDesk() {
  renderTimeline(); renderDock();
  const h = boardHistory[boardHistory.length - 1];
  document.querySelectorAll('.undo-btn').forEach((b) => { b.disabled = !h; b.title = h && h.label ? '戻すこと：' + h.label : ''; });
}
function renderTimeline() {
  if (!board) return;
  const D = savedState.duration; const cuts = board.cuts; const checks = checksNow();
  const marked = new Set(checks.flatMap((c) => c.cuts));
  const parts = []; cuts.forEach((c) => { const b = parts[parts.length - 1]; if (b && b.block === c.block) { b.to = c.i; b.end = c.end; } else parts.push({ block: c.block, label: c.label, kind: c.kind, from: c.i, to: c.i, start: c.start, end: c.end }); });
  const color = (k) => SECTION_COLOR[SECTION_EN[k]] || '#cbd5e1';
  const wave = sameSong() && audioFeatures && audioFeatures.energyProfile && audioFeatures.energyProfile.length > 3 ? audioFeatures.energyProfile : null;
  const top = wave ? Math.max(...wave) || 1 : 1;
  // 名前が入りきらない細い区間では、途中で切れた名前を出さない（下の一覧に名前がある）
  const room = $id('tl-song').clientWidth || 1000;
  const fits = (b) => ((b.end - b.start) / D) * room - 6 > [...b.label].reduce((n, x) => n + (/[ -~]/.test(x) ? 7 : 12), 0);
  $id('tl-song').innerHTML = (wave ? '<svg class="tl-wave" viewBox="0 0 ' + (wave.length - 1) + ' 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40' + wave.map((v, i) => 'L' + i + ' ' + (40 - (v / top) * 34).toFixed(1)).join('') + 'L' + (wave.length - 1) + ' 40Z"/></svg>' : '')
    + parts.map((b, k) => '<button type="button" data-row="' + k + '" style="flex-grow:' + (b.end - b.start).toFixed(2) + ';--c:' + color(b.kind) + '" aria-label="' + escapeAttr(b.label + '、' + SB_TIMING.stampText(b.start) + 'から。押すと一覧の中のこの区間へ') + '"><span>' + (fits(b) ? escapeHtml(b.label) : '') + '</span></button>').join('');
  $id('tl-rows').innerHTML = parts.map((b, k) => {
    const n = b.to - b.from + 1;
    return '<div class="tl-row" id="tl-row-' + k + '" style="--c:' + color(b.kind) + '"><p class="tl-row-head"><b>' + escapeHtml(b.label) + '</b><span>' + SB_TIMING.stampText(b.start) + '〜' + SB_TIMING.stampText(b.end) + '・' + n + 'カット' + (n > 1 ? '・平均' + ((b.end - b.start) / n).toFixed(1) + '秒' : '') + '</span></p><div class="tl-cuts">'
      + cuts.slice(b.from, b.to + 1).map((c) => tlCut(c, marked.has(c.i))).join('') + '</div></div>';
  }).join('');
  const humans = cuts.filter((c) => c.human).length;
  $id('tl-sum').textContent = cuts.length + 'カット（人物' + humans + '・物や景色' + (cuts.length - humans) + '）・' + SB_TIMING.stampText(D) + '。横幅は長さのめやすです。押すと、そのカットを見て直せます。';
  $id('tl-checks').innerHTML = checks.length ? '<p class="tl-check-title">気になる所（' + checks.length + '）<small>MVのコツと照らし合わせたものです。わざとなら、そのままで大丈夫です。</small></p><ul>'
    + checks.map((c, k) => '<li><p><b>' + escapeHtml(c.title) + '</b>' + escapeHtml(c.why) + '</p><div>' + c.cuts.slice(0, 8).map((i) => '<button type="button" data-cut="' + i + '">' + cutName(i) + '</button>').join('') + (c.cuts.length > 8 ? '<span>ほか' + (c.cuts.length - 8) + '</span>' : '') + '<button type="button" class="fix" data-fix="' + k + '">' + escapeHtml(c.fix.label) + '</button></div></li>').join('') + '</ul>'
    : '<p class="tl-ok">✓ 人物の続きすぎ・長すぎるサビ・短すぎるカット・同じ撮り方の続き・サビの頭の切れ目を確かめました。気になる所はありません。</p>';
}
function tlCut(c, mark) {
  const p = allPanels[c.i]; const len = c.end - c.start;
  return '<button type="button" class="tl-cut' + (c.human ? ' human' : '') + (dock.i === c.i ? ' on' : '') + (mark ? ' mark' : '') + '" data-cut="' + c.i + '" style="--s:' + len.toFixed(2) + '" aria-pressed="' + (dock.i === c.i) + '" aria-label="' + escapeAttr(cutName(c.i) + '、' + SB_TIMING.stampText(c.start) + 'から' + len.toFixed(1) + '秒、' + (c.human ? '人物' : '物や景色') + (mark ? '、気になる所あり' : '') + '。' + c.ja) + '">'
    + '<span class="tl-pic">' + (p.image ? '<img src="' + escapeAttr(p.image) + '" alt="">' : renderPanelSVG(p, { plain: true })) + '</span><span class="tl-no">' + (p.done ? '✓' : '') + (c.i + 1) + '</span><span class="tl-sec">' + len.toFixed(1) + '秒</span></button>';
}
function onTimelineClick(e) {
  const cut = e.target.closest('[data-cut]'); const row = e.target.closest('[data-row]'); const fix = e.target.closest('[data-fix]');
  if (cut) openDock(Number(cut.dataset.cut));
  else if (row) $id('tl-row-' + row.dataset.row).scrollIntoView({ behavior: 'smooth', block: 'center' });
  else if (fix) runFix(checksNow()[Number(fix.dataset.fix)]);
}
function runFix(c) {
  if (!c) return;
  const f = c.fix; const beats = beatsNow();
  if (f.op === 'split') applyEdit(SB_EDIT.split(board.cuts, f.at, beats), cutName(f.at) + 'を2つに', cutName(f.at) + 'を2つに分け、後ろに新しい絵を足しました。');
  else if (f.op === 'longer') applyEdit(SB_EDIT.setLength(board.cuts, f.at, 1), cutName(f.at) + 'の長さ', cutName(f.at) + 'を1秒にしました。');
  else if (f.op === 'edge') applyEdit(SB_EDIT.moveEdge(board.cuts, f.at, f.to), '切れ目の位置', '切れ目を' + SB_TIMING.stampText(f.to) + 'に合わせました。');
  else retakeCut(f.at, f.op);
}

/* ════ 3. 直す ════ */
/** 直した結果を画面に出す。変わったカードだけを作り直すので、見ていた場所は動かない */
function refreshBoard(old) {
  const grid = $id('sb-grid'); const kids = [...grid.children];
  allPanels.forEach((p, i) => { if (kids[i] && old[i] === p) return; const el = buildPanelEl(p, i + 1); el.classList.add('still'); if (kids[i]) kids[i].replaceWith(el); else grid.appendChild(el); });
  kids.slice(allPanels.length).forEach((k) => k.remove());
  const n = allPanels.length;
  $id('sb-panels-badge').textContent = n + 'カット'; $id('sb-cut-badge').textContent = '平均' + (savedState.duration / n).toFixed(1) + '秒';
  ['dl-range-from', 'dl-range-to'].forEach((id) => { const el = $id(id); el.max = n; if (Number(el.value) > n) el.value = n; });
  if (dock.i >= n) dock.i = n - 1;
  renderScenario(SB_ENGINE.outline(board, SB_TIMING.stampText));
  renderDesk();
}
/** r は SB_EDIT の答え。できなかったときは、理由を出して何も変えない */
function applyEdit(r, label, message) {
  if (!r.ok) { sdToast(r.why, true); return false; }
  rememberBoard(label);
  const old = allPanels; const before = board.cuts;
  board = Object.assign({}, board, { cuts: r.cuts, scenes: r.slot.map((k) => board.scenes[k]) });
  if (r.fresh !== undefined) {
    // 足したカットは、前のカットと同じ絵のままにしない。となりが人物なら、景色や物にする
    const i = r.fresh; const seed = Object.assign({}, board.cuts[i], { human: false, tried: [], retake: 0 });
    const cut = SB_ENGINE.retake(Object.assign({}, board, { cuts: board.cuts.map((c, k) => (k === i ? seed : c)) }), i, 1);
    delete cut.retake; delete cut.retakeLabel;
    board.cuts = board.cuts.map((c, k) => (k === i ? cut : c));
  }
  allPanels = board.cuts.map((c, i) => (c === before[i] && r.from[i] === i ? old[i] : toPanel(c, old[r.from[i]])));
  refreshBoard(old); touchBoard(true);
  if (message) sdToast(message);
  return true;
}
/** 1枚だけ別の案にする。how は、変え方を選んだとき（近くから・引いて・人物・物や景色） */
function retakeCut(i, how) {
  const cur = board.cuts[i]; let turn = (cur.retake || 0) + 1;
  const wanted = (t) => { const r = SB_ENGINE.RETAKES[(t - 1) % SB_ENGINE.RETAKES.length]; return how === 'still' || how === 'human' ? r.want === how : how === 'close' || how === 'wide' ? r.size === how : true; };
  while (!wanted(turn)) turn++;
  const beside = [i - 1, i + 1].filter((k) => board.cuts[k] && board.cuts[k].human);
  if (how === 'human' && beside.length) { sdToast('となりの' + beside.map(cutName).join('と') + 'が人物なので、続かないように、ここには人物を出しません。先に、となりを景色や物にしてください。', true); return; }
  const cut = SB_ENGINE.retake(board, i, turn);
  if (cut.ja === cur.ja && cut.comp === cur.comp && cut.cam === cur.cam) { sdToast('このカットでは、ほかの案が見つかりませんでした。', true); return; }
  if (cur.memo) cut.memo = cur.memo;
  replaceCut(i, cut, cutName(i) + 'を別の案に');
  const kept = allPanels[i].image ? '付けた画像は、そのまま残しています。' : '';
  sdToast(how === 'human' && !cut.human ? 'この曲のことば（または要望）では、ここに人物を出せませんでした。別の絵にしました。' + kept : cutName(i) + 'を別の案にしました。' + kept);
}
function replaceCut(i, cut, label) {
  rememberBoard(label);
  const old = allPanels;
  board = Object.assign({}, board, { cuts: board.cuts.map((c, k) => (k === i ? cut : c)) });
  allPanels = allPanels.map((p, k) => (k === i ? toPanel(cut, p) : p));
  refreshBoard(old); touchBoard(true);
}
/** 比率だけを変える。絵の中身と時刻は変わらない */
function setRatio(ratio) {
  $id('ratio-select').value = $id('sb-ratio').value = ratio;
  if (!board || board.song.ratio === ratio) { touchInput(); return; }
  rememberBoard('比率');
  const old = allPanels;
  board = Object.assign({}, board, { song: Object.assign({}, board.song, { ratio }), cuts: board.cuts.map((c) => Object.assign({}, c, { ratio })) });
  savedState = Object.assign({}, savedState, { options: Object.assign({}, savedState.options, { ratio }) });
  allPanels = board.cuts.map((c, i) => toPanel(c, old[i]));
  refreshBoard(old); touchBoard(boardTouched);
  sdToast('下絵・プロンプト・書き出しを ' + ratio + ' に変えました。');
}

function openDock(i) {
  if (!board || !board.cuts[i]) return;
  const again = dock.i === i && !$id('dock').hidden;
  dock.i = i;
  if (again) { showCard(i); return; }
  renderTimeline(); renderDock();
  const b = $id('tl-rows').querySelector('.on');
  // 下に出る欄に、選んだカットが隠れないようにする
  if (b) { const r = b.getBoundingClientRect(); const low = window.innerHeight - $id('dock').offsetHeight; if (r.top < 60 || r.bottom > low - 8) window.scrollBy({ top: r.top - Math.max(70, low * 0.45), behavior: 'smooth' }); }
}
function closeDock() {
  if (dock.i < 0) return;
  const i = dock.i; dock.i = -1; stopListening(); renderDock();
  const b = board && $id('tl-rows').querySelector('[data-cut="' + i + '"]');
  if (b) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); b.focus({ preventScroll: true }); }
}
/** カードへ移る。直す欄が開いたままだと、せまい画面ではカードが隠れるので閉じる */
function showCard(i) {
  const el = $id('sb-grid').children[i]; if (!el) return;
  closeDock();
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const b = el.querySelector('.regen-btn.edit'); if (b) b.focus({ preventScroll: true });
  el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600);
}
function renderDock() {
  const el = $id('dock'); const c = board && board.cuts[dock.i];
  el.hidden = !c; document.body.classList.toggle('dock-on', !!c);
  if (!c) { el.innerHTML = ''; return; }
  const i = c.i; const n = board.cuts.length; const p = allPanels[i]; const beat = beatsNow() ? '1拍' : '0.5秒';
  const focus = el.contains(document.activeElement) ? document.activeElement.dataset.act : ''; const more = el.querySelector('details'); const wide = more && more.open;
  const btn = (act, text, off, cls) => '<button type="button" data-act="' + act + '"' + (off ? ' disabled' : '') + (cls ? ' class="' + cls + '"' : '') + '>' + text + '</button>';
  el.innerHTML = '<div class="dock-head">' + btn('prev', '‹<span class="sr">前のカット</span>', i === 0, 'nav') + '<p><b>' + cutName(i) + '<small>／' + n + '</small></b><span>' + escapeHtml(c.label) + '・' + SB_TIMING.stampText(c.start) + '〜' + SB_TIMING.stampText(c.end) + '</span></p>' + btn('next', '›<span class="sr">次のカット</span>', i === n - 1, 'nav') + btn('close', '✕<span class="sr">閉じる</span>', false, 'nav') + '</div>'
    + '<div class="dock-see"><span class="dock-pic">' + (p.image ? '<img src="' + escapeAttr(p.image) + '" alt="付けた画像">' : renderPanelSVG(p, { plain: true })) + '</span><div><p>' + escapeHtml(c.ja) + '</p><p class="dock-lyric">' + (c.lines.length ? '♪ ' + escapeHtml(c.lines.join('／')) : '歌なし') + '</p></div></div>'
    + '<div class="dock-row"><span>長さ</span>' + btn('shorter', '− ' + beat, n < 2) + '<label class="dock-num"><input type="number" id="dock-len" step="0.1" min="0.5" inputmode="decimal" value="' + SB_EDIT.lengthOf(c).toFixed(1) + '" aria-label="長さ（秒）"' + (n < 2 ? ' disabled' : '') + '>秒</label>' + btn('longer', '＋ ' + beat, n < 2) + '</div>'
    + '<div class="dock-row"><span>順番</span>' + btn('left', '← 前の絵と入れかえ', i === 0) + btn('right', '次の絵と入れかえ →', i === n - 1) + '</div>'
    + '<div class="dock-row"><span>枚数</span>' + btn('split', '2つに分けて足す') + btn('remove', 'この1枚を消す', n < 2) + '</div>'
    + '<div class="dock-row">' + btn('undo', '↩ 元に戻す', !boardHistory.length, 'undo-btn') + (stampAudio && sameSong() ? btn('listen', dock.playing ? '⏸ 止める' : '▶ ここから聞く') : '') + btn('card', 'プロンプトを見る ↓') + '</div>'
    + '<details' + (wide ? ' open' : '') + '><summary>絵とカメラを変える・メモ</summary><div class="dock-row">' + btn('retake', '🔄 別の絵') + btn('close-up', '近くから撮る') + btn('wide', '引いて撮る') + btn('still', '景色や物にする') + btn('human', '人物を出す') + '</div>'
    + '<div class="dock-row two"><label>カメラの動き<select data-set="cam">' + optionsHtml(Object.keys(SB_ENGINE.CAMS).map((k) => [k, SB_ENGINE.CAMS[k].name]), c.cam) + '</select></label><label>離れたカットと絵を入れかえ<select data-set="swap"><option value="">番号を選ぶ</option>' + board.cuts.filter((x) => x.i !== i).map((x) => '<option value="' + x.i + '">' + (x.i + 1) + '：' + escapeHtml(x.ja.slice(0, 22)) + '</option>').join('') + '</select></label></div>'
    + '<label class="dock-memo">メモ（印刷・時刻表にも出ます）<textarea rows="2" data-set="memo" placeholder="例：前のカットから光もれでつなぐ">' + escapeHtml(c.memo || '') + '</textarea></label></details>';
  const back = focus && el.querySelector('[data-act="' + focus + '"]');
  if (back) (back.disabled ? el.querySelector('[data-act="close"]') : back).focus({ preventScroll: true });
}
function go(i) { dock.i = i; stopListening(); renderTimeline(); renderDock(); const b = $id('tl-rows').querySelector('.on'); if (b) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
function onDockClick(e) {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const i = dock.i; const cuts = board.cuts; const name = cutName(i);
  const swapTo = (j) => { if (applyEdit(SB_EDIT.swap(cuts, i, j), name + 'の順番', '絵を' + cutName(j) + 'と入れかえました。時刻と歌詞は、そのままです。')) go(j); };
  const acts = {
    prev: () => go(i - 1), next: () => go(i + 1), close: closeDock, undo: previousScenario, card: () => showCard(i),
    shorter: () => applyEdit(SB_EDIT.stepLength(cuts, i, -1, beatsNow()), name + 'の長さ'), longer: () => applyEdit(SB_EDIT.stepLength(cuts, i, 1, beatsNow()), name + 'の長さ'),
    left: () => swapTo(i - 1), right: () => swapTo(i + 1),
    split: () => applyEdit(SB_EDIT.split(cuts, i, beatsNow()), name + 'を2つに', '2つに分けて、' + cutName(i + 1) + 'に新しい絵を足しました。'),
    remove: () => { const r = SB_EDIT.remove(cuts, i); if (applyEdit(r, name + 'を消した', name + 'を消しました。空いた時間は、となりのカットが受けもちます。' + (allPanels[i] && allPanels[i].image ? '' : '')) && r.into !== dock.i) go(r.into); },
    listen: () => (dock.playing ? stopListening() : listenFrom(i)),
    retake: () => retakeCut(i), 'close-up': () => retakeCut(i, 'close'), wide: () => retakeCut(i, 'wide'), still: () => retakeCut(i, 'still'), human: () => retakeCut(i, 'human'),
  };
  acts[b.dataset.act]();
}
function onDockChange(e) {
  const i = dock.i; const c = board && board.cuts[i]; if (!c) return;
  if (e.target.id === 'dock-len') {
    const v = parseFloat(e.target.value); const r = SB_EDIT.setLength(board.cuts, i, v);
    if (!applyEdit(r, cutName(i) + 'の長さ', r.limited ? 'となりのカットが短くなりすぎないよう、' + SB_EDIT.lengthOf(r.cuts[i]).toFixed(1) + '秒にしました。' : '')) renderDock();
    return;
  }
  const set = e.target.dataset.set; const v = e.target.value;
  if (set === 'cam') replaceCut(i, Object.assign({}, c, { cam: v }), cutName(i) + 'のカメラ');
  if (set === 'memo' && v.trim() !== (c.memo || '')) { const next = Object.assign({}, c, { memo: v.trim() }); if (!v.trim()) delete next.memo; replaceCut(i, next, cutName(i) + 'のメモ'); }
  if (set === 'swap' && v !== '') { const j = Number(v); applyEdit(SB_EDIT.swap(board.cuts, i, j), cutName(i) + 'の順番', '絵を' + cutName(j) + 'と入れかえました。時刻と歌詞は、そのままです。'); }
}
/** 選んだカットの頭から曲を流し、いま鳴っている所のカットを光らせる */
function listenFrom(i) {
  const a = stampAudio; if (!a) return;
  a.currentTime = board.cuts[i].start + 0.01;
  dock.playing = true;
  a.play().catch(() => { stopListening(); sdToast('曲を流せませんでした。曲のファイルを、もう一度選んでください。', true); });
  const tick = () => {
    if (!dock.playing || a !== stampAudio || a.paused) { if (dock.playing) stopListening(); return; }
    const k = board.cuts.findIndex((c) => a.currentTime < c.end);
    document.querySelectorAll('.tl-cut.now').forEach((x) => { if (Number(x.dataset.cut) !== k) x.classList.remove('now'); });
    const el = $id('tl-rows').querySelector('[data-cut="' + k + '"]'); if (el) el.classList.add('now');
    requestAnimationFrame(tick);
  };
  a.addEventListener('playing', () => requestAnimationFrame(tick), { once: true });
  renderDock();
}
function stopListening() {
  if (!dock.playing) return;
  dock.playing = false; if (stampAudio) stampAudio.pause();
  document.querySelectorAll('.tl-cut.now').forEach((x) => x.classList.remove('now'));
  renderDock();
}

/* ════ 4. 画像 ════ */
const PICTURE_MAX = 1600;
function loadPicture(src) { return new Promise((resolve, reject) => { const m = new Image(); m.onload = () => resolve(m); m.onerror = () => reject(new Error('画像を開けません')); m.src = src; }); }
/** 付ける画像を、保存できる大きさにする。もとのファイルは変わらない */
async function shrinkPicture(file) {
  const url = URL.createObjectURL(file);
  try {
    const m = await loadPicture(url); const w = m.naturalWidth || 1280; const h = m.naturalHeight || 720; const k = Math.min(1, PICTURE_MAX / Math.max(w, h));
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
    const g = cv.getContext('2d'); g.fillStyle = '#0b0b14'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(m, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.88);
  } finally { URL.revokeObjectURL(url); }
}
/** 下絵の上に、付けた画像を置く */
async function putPanelImage(art, file) {
  const i = Number(art.closest('.sb-panel').dataset.panelIdx); const was = board;
  let data = '';
  try { data = await shrinkPicture(file); } catch (e) { sdToast('「' + file.name + '」を画像として開けませんでした。JPEG か PNG にして、もう一度選んでください。', true); return; }
  if (board !== was && !(allPanels[i] && was)) return;
  rememberBoard(cutName(i) + 'の画像');
  const old = allPanels;
  allPanels = allPanels.map((p, k) => (k === i ? Object.assign({}, p, { image: data, imageId: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) }) : p));
  refreshBoard(old); touchBoard(true);
}
function removePanelImage(btn) {
  const i = Number(btn.closest('.sb-panel').dataset.panelIdx);
  rememberBoard(cutName(i) + 'の画像');
  const old = allPanels;
  allPanels = allPanels.map((p, k) => (k === i ? Object.assign({}, p, { image: null, imageId: '' }) : p));
  refreshBoard(old); touchBoard(true);
  sdToast('画像を外して、下絵に戻しました。');
}

/** 1カットの絵を、比率どおりの画像にする。付けた画像があればその画像、無ければ下絵。画像は切らずに全体を入れる */
async function panelCanvas(p, width) {
  const cv = document.createElement('canvas'); cv.width = width; cv.height = Math.round(width / ratioOf(p.cut.ratio));
  const g = cv.getContext('2d'); g.fillStyle = '#0b0b14'; g.fillRect(0, 0, cv.width, cv.height);
  const m = await loadPicture(p.image || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(renderPanelSVG(p, { width })));
  const w = p.image ? m.naturalWidth : cv.width; const h = p.image ? m.naturalHeight : cv.height; const k = Math.min(cv.width / w, cv.height / h);
  g.drawImage(m, (cv.width - w * k) / 2, (cv.height - h * k) / 2, w * k, h * k);
  return cv;
}
const toBlob = (cv, type) => new Promise((resolve, reject) => cv.toBlob((b) => (b ? resolve(b) : reject(new Error('画像にできません'))), type, 0.92));
const wideOf = (p) => (ratioOf(p.cut.ratio) < 1 ? 720 : 1280);
const fileNo = (i) => String(i + 1).padStart(3, '0');
async function downloadPanel(btn, type) {
  const p = allPanels[Number(btn.closest('.sb-panel').dataset.panelIdx)];
  try { _sbDownloadBlob(await toBlob(await panelCanvas(p, wideOf(p)), type), 'panel-' + fileNo(p.idx) + (type === 'image/png' ? '.png' : '.jpg')); } catch (e) { sdToast('この絵を保存できませんでした。', true); }
}
function downloadPanelPNG(btn) { downloadPanel(btn, 'image/png'); }
function downloadPanelJPEG(btn) { downloadPanel(btn, 'image/jpeg'); }

/** 番号の範囲を読む。おかしいときは、押したボタンの近くで知らせる */
function readRange() {
  const n = allPanels.length; if (!n) return null;
  const a = parseInt($id('dl-range-from').value, 10); const b = parseInt($id('dl-range-to').value, 10);
  const from = isNaN(a) ? 1 : Math.max(1, a); const to = isNaN(b) ? n : Math.min(n, b);
  if (from > to) { sdToast('番号の範囲が正しくありません。左の番号を、右より小さくしてください（1〜' + n + '）。', true); return null; }
  return { from, to, list: allPanels.slice(from - 1, to) };
}
/** ボタンに進み具合を出しながら行い、終わったら元の名前に戻す */
async function withButton(btn, run) {
  const label = btn.dataset.label || btn.textContent; btn.dataset.label = label; btn.disabled = true;
  try { await run((t) => { btn.textContent = '⏳ ' + t; }); } catch (e) { console.warn(e); sdToast('保存できませんでした。範囲を小さくして、もう一度試してください。', true); } finally { btn.disabled = false; btn.textContent = label; }
}
const ONE_BY_ONE = 10; // これより多いと、ブラウザに止められやすいので、1つのZIPにまとめる
function downloadRangeJPEG() {
  const r = readRange(); if (!r) return;
  withButton($id('dl-range-btn'), async (step) => {
    const files = [];
    for (const p of r.list) {
      step((p.idx - r.from + 2) + ' / ' + r.list.length);
      const blob = await toBlob(await panelCanvas(p, wideOf(p)), 'image/jpeg'); const name = 'panel-' + fileNo(p.idx) + '.jpg';
      if (r.list.length > ONE_BY_ONE) files.push({ name, bytes: new Uint8Array(await blob.arrayBuffer()) }); else { _sbDownloadBlob(blob, name); await delay(350); }
    }
    if (files.length) _sbDownloadBlob(_sbMakeZip(files), 'panels-' + fileNo(r.from - 1) + '-' + fileNo(r.to - 1) + '.zip');
    sdToast(r.list.length + '枚を保存しました' + (files.length ? '（1つのZIPにまとめました）' : '') + '。');
  });
}
const MERGE_PAGE_SIZE = 10;
function mergeRangeJPEG() {
  const r = readRange(); if (!r) return;
  withButton($id('dl-merge-btn'), async (step) => {
    const pages = Math.ceil(r.list.length / MERGE_PAGE_SIZE);
    for (let k = 0; k < pages; k++) {
      step((k + 1) + ' / ' + pages + 'ページ');
      const list = r.list.slice(k * MERGE_PAGE_SIZE, (k + 1) * MERGE_PAGE_SIZE);
      _sbDownloadBlob(await toBlob(await sheetCanvas(list), 'image/jpeg'), 'storyboard-' + fileNo(list[0].idx) + '-' + fileNo(list[list.length - 1].idx) + '.jpg');
      await delay(300);
    }
    sdToast(r.list.length + 'カットを、' + (pages > 1 ? pages + '枚の画像に分けて' : '1枚の画像にして') + '保存しました。');
  });
}
/** 絵・時刻・歌詞・場面・文を1枚にまとめる。文は途中で切らず、長い行に合わせて段の高さを決める */
async function sheetCanvas(list) {
  const cols = list.length < 3 ? list.length : list.length === 4 ? 2 : 3; const W = 460; const GAP = 14; const PAD = 14; const T0 = 46;
  const ratio = ratioOf(list[0].cut.ratio); const PH = Math.round(ratio < 1.3 ? W / 1.3 : W / ratio);
  const font = (px, bold) => (bold ? '700 ' : '400 ') + px + 'px "Hiragino Sans","Yu Gothic UI","Noto Sans JP",sans-serif';
  const pen = document.createElement('canvas').getContext('2d');
  const px = (f) => parseFloat(f.split(' ')[1]);
  // 句読点は行の頭に、かぎかっこは行の終わりに残さない
  const wrap = (text, f) => {
    pen.font = f; const out = []; let line = '';
    // 英語は単語の途中で切らない
    for (const w of String(text).match(/[\x21-\x7e]+ ?|[^\x21-\x7e]/g) || []) { if (line && !/^[、。，．）」』】！？ー・]/.test(w) && pen.measureText(line + w).width > W - PAD * 2 - px(f)) { const open = /[（「『【]$/.test(line) ? line.slice(-1) : ''; out.push(open ? line.slice(0, -1) : line); line = open + w.trimStart(); } else line += w; }
    if (line) out.push(line); return out;
  };
  const en = promptLang === 'en';
  const cells = list.map((p) => {
    const c = p.cut; const rows = []; const put = (text, px, color, bold, gap) => { const f = font(px, bold); wrap(text, f).forEach((t, k) => rows.push({ t, f, color, h: Math.round(px * 1.55), gap: k ? 0 : gap || 0 })); };
    put('♪ ' + (c.lines.length ? c.lines.join('／') + (c.parts > 1 ? '（' + c.part + '/' + c.parts + '）' : '') : '歌なし'), 14, '#fcd34d', true);
    put(c.ja, 14, '#ffffff', false, 6);
    put('カメラ：' + SB_ENGINE.CAMS[c.cam].name + '　' + SB_ENGINE.COMPS[c.comp].ja, 12, '#a5f3fc', false, 4);
    if (c.memo) put('メモ：' + c.memo, 13, '#fbcfe8', false, 4);
    put(en ? p.promptEn : p.prompt, 11.5, '#c9c9d8', false, 8);
    return { p, rows, h: rows.reduce((n, r) => n + r.h + r.gap, 0) };
  });
  const heights = []; cells.forEach((c, i) => { const r = Math.floor(i / cols); heights[r] = Math.max(heights[r] || 0, PH + 30 + c.h + PAD * 1.5); });
  const cv = document.createElement('canvas'); cv.width = cols * W + (cols + 1) * GAP; cv.height = Math.ceil(T0 + heights.reduce((a, b) => a + b + GAP, 0));
  const g = cv.getContext('2d'); g.fillStyle = '#08080e'; g.fillRect(0, 0, cv.width, cv.height); g.textBaseline = 'top';
  g.fillStyle = '#fff'; g.font = font(17, true); g.fillText((savedState.artist || '絵コンテ') + '　カット' + (list[0].idx + 1) + '〜' + (list[list.length - 1].idx + 1), GAP, 15);
  for (let i = 0; i < cells.length; i++) {
    const { p, rows } = cells[i]; const r = Math.floor(i / cols); const x = GAP + (i % cols) * (W + GAP); const y0 = T0 + heights.slice(0, r).reduce((a, b) => a + b + GAP, 0);
    g.fillStyle = '#14141f'; g.fillRect(x, y0, W, heights[r]);
    const pic = await panelCanvas(p, 960); const k = Math.min(W / pic.width, PH / pic.height);
    g.fillStyle = '#0b0b14'; g.fillRect(x, y0, W, PH); g.drawImage(pic, x + (W - pic.width * k) / 2, y0 + (PH - pic.height * k) / 2, pic.width * k, pic.height * k);
    g.fillStyle = '#22d3ee'; g.font = font(14, true); g.fillText(fileNo(p.idx) + '　' + SB_TIMING.stampText(p.time) + '〜' + SB_TIMING.stampText(p.end) + '（' + (p.end - p.time).toFixed(1) + '秒）　' + p.sectionLabel, x + PAD, y0 + PH + 9);
    let y = y0 + PH + 34; rows.forEach((row) => { y += row.gap; g.fillStyle = row.color; g.font = row.f; g.fillText(row.t, x + PAD, y); y += row.h; });
  }
  return cv;
}

/* ════ 5. 印刷と時刻表 ════ */
/** 印刷専用の紙面を作る。画面の暗い色や操作のボタンを持ちこまないよう、別に組む */
function buildPrintSheet() {
  const sheet = $id('print-sheet'); if (!board) { sheet.innerHTML = ''; return; }
  const prompts = $id('print-prompts').checked; const tall = ratioOf(board.song.ratio) < 1.3; let block = -1;
  const style = MV_STYLES[savedState.styleKey] || MV_STYLES.story; const day = new Date();
  sheet.className = tall ? 'tall' : '';
  sheet.innerHTML = '<h2>' + escapeHtml(savedState.artist || '絵コンテ') + '</h2><p class="ps-meta">' + formatTime(savedState.duration) + '・' + board.cuts.length + 'カット・比率 ' + board.song.ratio + '・' + escapeHtml(style.label) + '・' + day.getFullYear() + '年' + (day.getMonth() + 1) + '月' + day.getDate() + '日</p>'
    + allPanels.map((p) => {
      const c = p.cut; const head = c.block !== block ? '<h3>' + escapeHtml(c.label) + '<small>' + SB_TIMING.stampText(c.start) + '〜</small></h3>' : ''; block = c.block;
      const cut = '<div class="ps-cut"><div class="ps-pic" style="aspect-ratio:' + ratioOf(c.ratio).toFixed(3) + '">' + (p.image ? '<img src="' + escapeAttr(p.image) + '" alt="">' : renderPanelSVG(p, { id: 'ps' })) + '</div><div class="ps-text"><p class="ps-no"><b>' + (c.i + 1) + '</b>' + SB_TIMING.stampText(c.start) + '〜' + SB_TIMING.stampText(c.end) + '（' + (c.end - c.start).toFixed(1) + '秒）' + (p.done ? '・済' : '') + '</p>'
        + '<p class="ps-lyric">♪ ' + (c.lines.length ? escapeHtml(c.lines.join('／')) + (c.parts > 1 ? '（' + c.part + '/' + c.parts + '）' : '') : '歌なし') + '</p><p>' + escapeHtml(c.ja) + '</p><p class="ps-cam">' + escapeHtml(SB_ENGINE.COMPS[c.comp].ja) + '・カメラ：' + escapeHtml(SB_ENGINE.CAMS[c.cam].name) + (c.sing ? '・歌うカット' : '') + '</p>' + (c.memo ? '<p class="ps-memo">メモ：' + escapeHtml(c.memo) + '</p>' : '')
        + (prompts ? '<p class="ps-prompt">' + escapeHtml(promptLang === 'en' ? p.promptEn : p.prompt) + '</p>' : '') + '</div></div>';
      // 見出しだけがページの終わりに残らないよう、最初のカットといっしょにする
      return head ? '<div class="ps-keep">' + head + cut + '</div>' : cut;
    }).join('') + '<h2 class="ps-script-title">台本</h2><div class="ps-script">' + escapeHtml(SB_ENGINE.outline(board, SB_TIMING.stampText)) + '</div>';
}
function printStoryboard() { buildPrintSheet(); window.print(); }
function downloadCsv() {
  if (!board) return;
  _sbDownloadBlob(new Blob([SB_EDIT.csv(board.cuts, { done: allPanels.map((p) => p.done) })], { type: 'text/csv;charset=utf-8' }), 'storyboard-' + safeName(snapshot().title) + '.csv');
  sdToast('時刻表を保存しました。Numbers や Excel で開いて、編集ソフトの横に置いて使えます。');
}

/* ════ はじまり ════ */
document.addEventListener('DOMContentLoaded', async () => {
  $id('ratio-select').addEventListener('change', (e) => setRatio(e.target.value));
  $id('sb-ratio').addEventListener('change', (e) => setRatio(e.target.value));
  $id('tl-section').addEventListener('click', onTimelineClick);
  $id('dock').addEventListener('click', onDockClick);
  $id('dock').addEventListener('change', onDockChange);
  $id('resume-list').addEventListener('click', onResumeClick);
  // 入力欄は、どれを変えても保存する
  document.querySelector('.input-grid').addEventListener('input', touchInput);
  document.querySelector('.input-grid').addEventListener('change', touchInput);
  document.querySelector('.input-grid').addEventListener('click', (e) => { if (e.target.closest('.style-chip,.kw-chip,.lkw-chip,.stamp-mark-btn,.stamp-clear-btn,.stamp-chip-del')) touchInput(); });
  // 別のアプリへ移ったとき・閉じるときは、待たずに保存する（スマホでは、そのまま消されることがあるため）
  const hurry = () => { if (saveTimer) saveNow(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hurry(); });
  window.addEventListener('pagehide', hurry);
  window.addEventListener('beforeprint', buildPrintSheet);
  const paper = window.matchMedia('print'); if (paper.addEventListener) paper.addEventListener('change', (e) => { if (e.matches) buildPrintSheet(); });
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver((list) => { $id('to-list').hidden = !list[0].isIntersecting; }, { rootMargin: '-120px 0px 0px 0px' });
    near.observe($id('sb-grid'));
  }
  $id('to-list').addEventListener('click', () => $id('tl-section').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  let id = ''; try { id = sessionStorage.getItem(OPEN_KEY) || ''; } catch (e) { id = ''; }
  // 読みこみ直しただけのときは、聞かずに続きを戻す。もう何か書きはじめていたら、上書きしない
  if (id && !audioFileName && !$id('lyrics-input').value.trim()) await openWork(id, true);
  const works = await renderResume();
  try { if (works.length) await sweepPictures(await listWorks()); } catch (e) { /* 片づけは、次に開いたときでよい */ }
});
