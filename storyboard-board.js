/*
 * 絵コンテツール：画面の動きのうち、「曲を読みこむ → 絵コンテを作る → 動画AIに渡す」の部分。
 * 中身の計算は storyboard-timing.js（時刻）・storyboard-engine.js（カットとプロンプト）・storyboard-send.js（渡す文）にある。
 * storyboard.html の中のスクリプトと同じ画面で動くので、allPanels や savedState などはそちらの変数を使う。
 * できたあとの「一覧・直す・保存・印刷」は storyboard-desk.js にある。
 */
'use strict';

const $id = (id) => document.getElementById(id);
const FACTS = () => window.STUDIO_FACTS || {};

/* ════ 1. 曲を読みこむ ════ */
let audioLoadNo = 0;

/** ファイル名から曲名を出す。「歌手 - 曲名」なら後ろ側。通し番号や、書き出し時の名前だけのものは使わない */
function titleFromFile(name) {
  const stem = String(name || '').replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  const pair = stem.match(/^.+?\s+[-–—]\s+(.+)$/) || stem.match(/^.+?[–—]\s*(.+)$/);
  const title = (pair ? pair[1] : stem).replace(/^\d{1,3}\s*[.\-)）]?\s+/, '').trim();
  return /^(?:audio|track|song|untitled|output|rec|recording|new|mix|master|no ?title|無題|名称未設定|[\d\s()（）\-.]*$)/i.test(title) ? '' : title;
}

/** 続きを開いたときの曲（音そのものは保存していない） */
let resumedSong = null;

function resetAudio() {
  audioDuration = 0;
  audioFeatures = null;
  audioFileName = '';
  if (typeof stampAudio !== 'undefined' && stampAudio) stampAudio.pause();
  $id('audio-info').classList.remove('visible');
  $id('audio-analysis-card').classList.remove('visible');
  $id('drop-zone').classList.remove('loaded');
  $id('stamp-ui').style.display = 'none';
  updateGenBtn();
}

/** 曲の長さを調べる。まず再生用に開き、だめなら波形として読む（iPhone の WAV など） */
async function readDuration(file) {
  const url = URL.createObjectURL(file);
  try {
    const d = await new Promise((resolve) => {
      const a = new Audio();
      const end = (v) => { clearTimeout(timer); resolve(v); };
      const timer = setTimeout(() => end(0), 4000);
      a.addEventListener('loadedmetadata', () => end(isFinite(a.duration) ? a.duration : 0));
      a.addEventListener('error', () => end(0));
      a.preload = 'metadata';
      a.src = url;
    });
    if (d > 0) return d;
  } finally { URL.revokeObjectURL(url); }
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  try { return (await ctx.decodeAudioData(await file.arrayBuffer())).duration; } finally { ctx.close(); }
}

async function loadAudio(file) {
  if (!file) return;
  const my = ++audioLoadNo;
  // 前の曲の長さを残すと、読めない曲を入れたときに、前の曲の絵コンテができてしまう
  resetAudio();
  hideError();
  $id('filename').textContent = file.name + ' を読みこんでいます…';
  let seconds = 0;
  try { seconds = await readDuration(file); } catch (e) { seconds = 0; }
  if (my !== audioLoadNo) return; // 読みこみ中に、別の曲が選ばれた
  if (!(seconds > 0)) {
    $id('filename').textContent = '';
    $id('audio-input').value = '';
    showError('「' + file.name + '」は音声として開けませんでした。ファイルが壊れているか、このブラウザが対応していない形式です。MP3 か WAV で書き出し直して、もう一度選んでください。');
    return;
  }
  audioDuration = seconds;
  // 続きを開いたあとで同じ曲を選び直したときは、押してあったスタンプとカット数を残す
  const again = resumedSong && resumedSong.name === file.name && Math.abs(resumedSong.seconds - seconds) < 0.5;
  const keep = again ? { stamps: stampMarks.slice(), count: $id('panel-count').value } : null;
  resumedSong = null;
  audioFileName = file.name;
  // 前の曲の時刻データのまま作ると、ちがう時刻に歌詞が来る。曲より先に読んだデータは、この曲のものとみなす
  if (timedSong && timedSong !== file.name) { timedData = null; timedBeats = null; timedSong = ''; timedStatus('曲が変わったので、前の曲の時刻データを外しました。この曲の時刻データがあれば、もう一度入れてください。'); }
  else if (timedData || timedBeats) timedSong = file.name;
  $id('filename').textContent = file.name;
  $id('audio-info').classList.add('visible');
  $id('duration-badge').textContent = formatTime(seconds);
  $id('audio-name').textContent = '';
  const box = $id('artist-input');
  // 自分で書いた曲名は変えない。前の曲のファイル名から入れたものだけ入れかえる
  if (!box.value.trim() || box.value === box.dataset.auto) { box.value = titleFromFile(file.name); box.dataset.auto = box.value; }
  $id('panel-count').value = SB_TIMING.suggestCount(seconds);
  $id('drop-zone').classList.add('loaded');
  initStampUI(file);
  if (keep) {
    if (keep.stamps.length) { stampMarks = keep.stamps; renderStampMarkers(); renderStampChips(); updateStampCountLabel(); }
    $id('panel-count').value = keep.count;
  }
  updateGenBtn();
  await startAudioAnalysis(file);
}

/** 音の立ち上がりの並び（曲ぜんたい）。カットを拍に合わせるために使う */
AudioAnalyzer.prototype.onsets = function (buffer) {
  const sr = buffer.sampleRate; const low = this.lowPass(this.getMono(buffer), 150, sr);
  const hop = Math.round(sr * 0.0115); const size = hop * 2; const n = Math.max(0, Math.floor((low.length - size) / hop));
  const out = new Float32Array(n); let prev = 0;
  for (let f = 0; f < n; f++) { const e = this.rms(low.subarray(f * hop, f * hop + size)); if (f) out[f] = Math.max(0, e - prev); prev = e; }
  return { onset: out, rate: sr / hop };
};

async function startAudioAnalysis(file) {
  const my = audioLoadNo;
  const status = $id('analysis-status');
  $id('audio-analysis-card').classList.add('visible');
  $id('analysis-results').style.display = 'none';
  $id('bpm-row').innerHTML = '';
  status.style.display = 'block';
  status.dataset.busy = '1';
  status.textContent = '曲を調べています…';
  try {
    const f = await audioAnalyzer.analyze(file, (_p, msg) => { if (my === audioLoadNo) status.textContent = msg; });
    if (my !== audioLoadNo) return; // 調べている間に、別の曲が選ばれた
    audioFeatures = f;
    renderAnalysisResults(f);
    setBeats(f.bpm);
    touchInput();
    if (board) renderTimeline();
  } catch (e) {
    console.warn('音の分析に失敗しました', e);
    if (my === audioLoadNo) status.textContent = '音の大きさを調べられませんでした。歌詞の量と曲の長さだけで割りつけます。';
  } finally { if (my === audioLoadNo) status.dataset.busy = ''; }
}

/** 拍の位置を決める。速さは半分や倍に読みちがえやすいので、自分で直せるようにしておく */
function setBeats(bpm) {
  const f = audioFeatures; if (!f || !f.beat) return;
  const b = SB_TIMING.fitBeats(f.beat.onset, f.beat.rate, bpm, f.seconds);
  f.beats = b && b.sure ? b.beats : null;
  f.bpmNow = b ? b.bpm : bpm;
  const show = Math.round(f.bpmNow);
  $id('bpm-row').innerHTML = f.beats ? '<span>速さ：約' + show + ' BPM（切れ目を拍に寄せます）</span>' + (show >= 80 ? '<button type="button" data-bpm="0.5">半分の ' + Math.round(show / 2) + ' にする</button>' : '') + (show <= 110 ? '<button type="button" data-bpm="2">倍の ' + show * 2 + ' にする</button>' : '') : '<span>拍がはっきり取れなかったので、切れ目は拍に寄せません。</span>';
}

/* ════ 2. 歌詞の時刻データ ════ */
let timedData = null;   // { format, lines, name }
let timedBeats = null;  // Suno の曲の分析（拍）
let timedSong = '';     // 時刻データを読んだときの曲のファイル名

function timedStatus(text, bad) {
  const el = $id('srt-status');
  el.textContent = text;
  el.style.color = bad ? '#fda4af' : '';
  $id('timed-clear').hidden = !timedData && !timedBeats;
  touchInput();
}
const linesToText = (t) => t.lines.map((l) => (l.tag ? '\n[' + l.tag + ']\n' : '') + l.text).join('\n').trim();

/** 時刻データの文字を読んで使う。歌詞の欄に自分で書いた歌詞があれば、それは変えない */
function useTimedText(text, name) {
  const beats = SB_TIMING.readAnalysis(text);
  if (beats && beats.beats.length) {
    timedBeats = beats;
    timedSong = audioFileName;
    timedStatus('✓ 拍のデータを読みました（' + beats.beats.length + '拍）。カットの切れ目を拍に合わせます。' + (timedData ? '歌詞の時刻データもそのまま使います。' : ''));
    return true;
  }
  const t = SB_TIMING.readTimed(text);
  if (!t) { timedStatus('歌詞の時刻が見つかりませんでした。SRT・LRC・VTT・Suno の時刻データ（JSON）か、行の頭に「0:14」のような時刻がある文字を読めます。', true); return false; }
  if (t.error) { timedStatus(t.error, true); return false; }
  timedData = Object.assign({ name }, t);
  timedSong = audioFileName;
  const box = $id('lyrics-input');
  const own = box.value.trim() && !SB_TIMING.readTimed(box.value);
  if (!own) { box.value = linesToText(t); onLyricsInput(); }
  const first = t.lines[0];
  timedStatus('✓ ' + t.format + ' を読みました（' + t.count + '行・歌いだし ' + SB_TIMING.stampText(first.start) + '）。' + (own ? '歌詞の欄はそのままにして、時刻だけ使います。' : '歌詞も入れました。[サビ] などの見出しを足すと、サビが分かりやすくなります。'));
  return true;
}
function loadSrtFile(input) {
  const file = input.files[0];
  if (!file) return;
  const r = new FileReader();
  r.onload = () => { useTimedText(String(r.result), file.name); input.value = ''; };
  r.onerror = () => timedStatus('「' + file.name + '」を開けませんでした。', true);
  r.readAsText(file, 'UTF-8');
}
function readTimedPaste() {
  const box = $id('timed-input');
  if (!box.value.trim()) { timedStatus('時刻データを貼りつけてから押してください。', true); return; }
  if (useTimedText(box.value, '貼りつけたデータ')) box.value = '';
}
function clearTimed() { timedData = null; timedBeats = null; timedSong = ''; timedStatus('時刻データを外しました。歌詞の量と音の大きさから割りつけます。'); }

/** 歌詞の欄に時刻つきのまま貼られたとき。歌詞だけを欄に残し、時刻は時刻データとして使う */
function absorbTimedLyrics() {
  const box = $id('lyrics-input');
  const t = SB_TIMING.readTimed(box.value);
  if (!t || t.error) return;
  box.value = '';
  useTimedText(t.format === 'JSON' ? JSON.stringify(t.lines.map((l) => ({ text: (l.tag ? '[' + l.tag + ']\n' : '') + l.text + '\n', start: l.start, end: l.end }))) : t.lines.map((l) => (l.tag ? '[' + l.tag + ']\n' : '') + '[' + lrcStamp(l.start) + ']' + l.text).join('\n'), '歌詞の欄');
}
/** 「全体をずらす」の秒を足した時刻データ。もとのデータは変えない */
function shiftedTimes() {
  const d = parseFloat($id('timed-shift').value) || 0;
  const mv = (t) => (t == null ? t : Math.max(0, t + d));
  return {
    timed: timedData && d ? Object.assign({}, timedData, { lines: timedData.lines.map((l) => Object.assign({}, l, { start: mv(l.start), end: mv(l.end) })) }) : timedData,
    beats: timedBeats && d ? Object.assign({}, timedBeats, { beats: timedBeats.beats.map(mv), sections: (timedBeats.sections || []).map((x) => Object.assign({}, x, { start: mv(x.start), end: mv(x.end) })) }) : timedBeats,
  };
}
const lrcStamp = (t) => { const c = Math.round(t * 100); const m = Math.floor(c / 6000); return String(m).padStart(2, '0') + ':' + ((c - m * 6000) / 100).toFixed(2).padStart(5, '0'); };

/* ════ 3. 絵コンテを作る ════ */
let board = null;        // SB_ENGINE.design の結果
let boardLayout = null;  // SB_TIMING.layout の結果
let boardHistory = [];   // 直す前の絵コンテ。「元に戻す」で使う
const HISTORY_MAX = 40;

const SECTION_EN = { intro: 'intro', verse: 'verse', pre: 'pre_chorus', chorus: 'chorus', post: 'chorus', bridge: 'bridge', interlude: 'interlude', outro: 'outro' };
/** 1カットを、画面・保存・画像の書き出しが読む形にする */
function toPanel(c, keep) {
  const img = SB_ENGINE.imagePrompt(c); const bg = SB_ENGINE.backgroundPrompt(c);
  return {
    idx: c.i, time: c.start, end: c.end, lines: c.lines.slice(), section: SECTION_EN[c.kind], sectionLabel: c.label, shot: SB_SKETCH.shotOf(c), jaDesc: c.ja,
    prompt: img.ja, promptEn: img.en, bgPrompt: bg.ja, bgPromptEn: bg.en, styleKey: board.song.styleKey, isIntro: c.kind === 'intro', isOutro: c.kind === 'outro', isInterlude: c.kind === 'interlude',
    stampDriven: c.stamped, cut: c, image: (keep && keep.image) || null, imageId: (keep && keep.imageId) || '', done: !!(keep && keep.done),
  };
}
const refColor = () => { const r = referencePromptHints(); return r.ja ? { ja: r.tempJa + '、' + r.satJa, en: r.tempEn + ', ' + r.satEn } : null; };

function designOptions(seed) {
  return { style: selectedStyle, request: $id('genre-input').value.trim(), title: $id('artist-input').value.trim(), look: $id('look-select').value, ratio: $id('ratio-select').value, seed, refColor: refColor() };
}

/** いまの絵コンテを取っておく。作り直しは、いつでも1つ前に戻せるようにする */
function rememberBoard(label) {
  if (!board) return;
  boardHistory.push({ board, boardLayout, panels: allPanels, saved: savedState, work, touched: boardTouched, label: label || '' });
  if (boardHistory.length > HISTORY_MAX) boardHistory.shift();
}

async function generate() {
  hideError();
  if (!audioDuration || !audioFileName) {
    showError('先に、曲のファイルを選んでください（1番の欄）。');
    $id('drop-zone').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  absorbTimedLyrics();
  const lyrics = $id('lyrics-input').value.trim();
  if (!lyrics) {
    showError('歌詞を入れてください（3番の欄）。歌のない曲なら、[イントロ]・[間奏] のような見出しだけでも作れます。');
    $id('lyrics-input').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const btn = $id('gen-btn');
  btn.disabled = true;
  $id('progress-area').classList.add('visible');
  setProgress(20, '歌詞と曲の長さを合わせています');
  await delay(60);
  try {
    // 音の分析が終わっていないうちに押されたら、終わるのを少し待つ（サビの位置が変わるため）
    for (let i = 0; i < 80 && !audioFeatures && $id('analysis-status').dataset.busy; i++) { setProgress(30, '音の大きさを調べています'); await delay(150); }
    const typed = parseInt($id('panel-count').value, 10);
    const count = Math.min(400, Math.max(4, typed || SB_TIMING.suggestCount(audioDuration)));
    const moved = shiftedTimes();
    const made = SB_TIMING.layout({ lyrics, duration: audioDuration, count, timed: moved.timed, analysis: moved.beats, audio: audioFeatures, beats: audioFeatures && audioFeatures.beats, stamps: stampMarks.slice() });
    setProgress(65, 'カットの絵を決めています');
    await delay(60);
    const o = designOptions(0);
    const next = SB_ENGINE.design(made.cuts, o);
    rememberBoard('絵コンテの作り直し');
    const kept = startWork(savedState && savedState.audioName !== audioFileName);
    board = next;
    boardLayout = made;
    savedState = { lyrics, genre: o.request, artist: $id('artist-input').value.trim(), duration: audioDuration, styleKey: selectedStyle, panelCount: made.cuts.length, seed: 0, options: o, audioName: audioFileName };
    allPanels = board.cuts.map((c) => toPanel(c));
    renderStoryboard();
    touchBoard(false);
    if (kept) sdToast('新しい絵コンテを作りました。前の絵コンテは「前回の続き」に残してあります。');
    $id('storyboard-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    console.error(err);
    showError('絵コンテを作れませんでした。歌詞に特別な記号が入っていないか確かめて、もう一度押してください。（' + err.message + '）');
  } finally {
    btn.disabled = false;
    $id('progress-area').classList.remove('visible');
  }
}

function renderStoryboard() {
  const style = MV_STYLES[savedState.styleKey] || MV_STYLES.story;
  $id('sb-style-badge').textContent = style.emoji + ' ' + style.label;
  $id('sb-panels-badge').textContent = allPanels.length + 'カット';
  $id('sb-dur-badge').textContent = formatTime(savedState.duration);
  $id('sb-cut-badge').textContent = '平均' + (savedState.duration / allPanels.length).toFixed(1) + '秒';
  const grid = $id('sb-grid');
  grid.innerHTML = '';
  appendPanels(allPanels, 0);
  document.body.classList.add('has-board');
  renderScenario(SB_ENGINE.outline(board, SB_TIMING.stampText));
  renderNotes();
  $id('storyboard-area').classList.add('visible');
  $id('download-bar').classList.add('visible');
  const n = allPanels.length;
  $id('dl-range-from').value = 1; $id('dl-range-from').max = n;
  $id('dl-range-to').value = Math.min(10, n); $id('dl-range-to').max = n;
  renderDesk();
}

/** どうやって割りつけたか・要望のどこを使ったかを、短く伝える */
function renderNotes() {
  const L = boardLayout; const rep = SB_ENGINE.requestReport(board.song, board.cuts);
  const rows = [];
  const how = board.cuts[0] && board.cuts[0].stamped ? 'スタンプを押した所で、カットを切りました。'
    : L.source === 'timed' ? '歌詞の時刻データに合わせて、歌いだしでカットを切りました。'
    : L.source === 'sound' ? '歌詞の量と、音の大きさの変わり目から割りつけました。時刻は推定なので、曲を流して確かめてください。'
    : '歌詞の量から割りつけました。時刻は推定なので、曲を流して確かめてください。';
  rows.push(how + (L.source !== 'timed' && L.snapped && !board.cuts[0].stamped ? '切れ目は拍に寄せてあります。' : '') + (L.source !== 'timed' ? ' 歌詞の時刻データ（SRT・LRC・Suno の JSON）を入れると、歌いだしに合わせられます。' : ''));
  if (rep.used.length) rows.push('要望欄から使った言葉：' + rep.used.map((u) => '「' + u.text + '」（' + (u.n === board.cuts.length ? '全部のカット' : (u.of < board.cuts.length ? '書かれた所の' + u.of : board.cuts.length) + 'カット中' + u.n + 'カット') + '）').join('、'));
  $id('sb-notes').innerHTML = rows.concat(L.tips, rep.tips).map((t) => '<li>' + escapeHtml(t) + '</li>').join('');
}

function renderScenario(script) { $id('scenario-text').innerHTML = escapeHtml(script).replace(/\n/g, '<br>'); }

/** 時刻と歌詞はそのままで、全部の絵を別の案にする */
function regenerateScenario() {
  if (!board) return;
  const seed = (savedState.seed || 0) + 1;
  rememberBoard('全部を別の案に');
  const kept = startWork(false);
  const o = Object.assign(designOptions(seed), { style: savedState.styleKey, request: savedState.genre, title: savedState.artist });
  // カット割りとメモは、自分で直したものをそのまま使う
  board = SB_ENGINE.design(SB_EDIT.bare(board.cuts), o);
  savedState = Object.assign({}, savedState, { seed, options: o });
  allPanels = board.cuts.map((c) => toPanel(c));
  closeDock();
  renderStoryboard();
  touchBoard(kept);
  sdToast('全部の絵を別の案にしました。' + (kept ? '付けた画像や直した絵は、前の絵コンテに残っています。' : '') + '「元に戻す」で戻れます。');
}
/** 1つ前の状態に戻す。作り直しも、1枚ずつの直しも、ここで戻る */
function previousScenario() {
  const h = boardHistory.pop();
  if (!h) return;
  const left = work; const reproducible = !boardTouched;
  const old = allPanels; const sameBoard = h.saved === savedState;
  board = h.board; boardLayout = h.boardLayout; allPanels = h.panels; savedState = h.saved; work = h.work; boardTouched = h.touched;
  $id('ratio-select').value = $id('sb-ratio').value = board.song.ratio;
  // 作り直したばかりで手を入れていない絵コンテは、同じ入力からいつでも作れるので、保存からも外す
  if (left !== work && reproducible) dropWork(left);
  if (sameBoard) refreshBoard(old); else { closeDock(); renderStoryboard(); }
  touchBoard(boardTouched);
  sdToast('元に戻しました' + (h.label ? '（' + h.label + '）' : '') + '。');
}

/** 1カットだけ作り直す。時刻・歌詞・付けた画像・チェックは変えない */
function regeneratePanel(btn) {
  const el = btn.closest('.sb-panel');
  const i = Number(el.dataset.panelIdx);
  retakeCut(i);
  const b = $id('sb-grid').children[i].querySelector('.regen-btn');
  if (b) b.focus({ preventScroll: true });
}

/* ════ 4. カット1枚の表示 ════ */
const SECTION_COLOR = { intro: '#22d3ee', verse: '#93c5fd', pre_chorus: '#c4b5fd', chorus: '#fbbf24', bridge: '#6ee7b7', interlude: '#a5b4fc', outro: '#fda4af' };
const lengthText = (p) => (Math.round((p.end - p.time) * 10) / 10) + '秒';
function songPositionHtml(p) {
  const total = savedState ? savedState.duration : 0;
  const from = total ? (p.time / total) * 100 : 0; const wide = total ? ((p.end - p.time) / total) * 100 : 0;
  const clr = SECTION_COLOR[p.section] || '#cbd5e1'; const c = p.cut;
  const lyric = p.lines.length ? '<div class="stl-lyrics">' + escapeHtml(p.lines.join('　／　')) + (c.parts > 1 ? '（' + c.part + '/' + c.parts + '）' : '') + '</div>' : '<div class="stl-lyrics">歌なし</div>';
  return '<div class="song-timeline-strip"><div class="stl-track"><div class="stl-fill" style="left:' + from.toFixed(2) + '%;width:' + Math.max(1.2, wide).toFixed(2) + '%;background:' + clr + '"></div></div>'
    + '<div class="stl-meta"><span class="stl-section" style="color:' + clr + '">◆ ' + escapeHtml(p.sectionLabel) + '</span><span class="stl-time">' + SB_TIMING.stampText(p.time) + '〜' + SB_TIMING.stampText(p.end) + '（' + lengthText(p) + '）</span></div>' + lyric + '</div>';
}

function buildPanelEl(p, num) {
  const el = document.createElement('div');
  el.className = 'sb-panel' + (p.isIntro ? ' intro-panel' : p.isOutro ? ' outro-panel' : p.isInterlude ? ' interlude-panel' : '');
  el.dataset.panelIdx = p.idx;
  const c = p.cut; const lang = promptLang === 'en' ? 'en' : 'ja';
  const move = SB_ENGINE.motionPrompt(c);
  // せまい画面では、文を畳んで一覧しやすくする。コピーは畳んだままでもできる
  const open = window.matchMedia('(max-width:600px)').matches ? '' : ' open';
  const box = (cls, label, ja, en) => '<div class="panel-fold"><button class="copy-inline-btn" onclick="copyPanelPrompt(this,\'.' + cls + '\')">⧉ コピー</button><details class="panel-more"' + open + '><summary>' + label + '</summary><div class="panel-prompt ' + cls + '" data-ja="' + escapeAttr(ja) + '" data-en="' + escapeAttr(en) + '">' + escapeHtml(lang === 'en' ? en : ja) + '</div></details></div>';
  el.innerHTML = '<div class="panel-top"><span class="panel-num">' + String(num).padStart(3, '0') + '</span><span class="panel-shot">' + escapeHtml(SB_ENGINE.CAMS[c.cam].name) + '</span><span class="panel-time">' + (p.stampDriven ? '🎬 ' : '') + SB_TIMING.stampText(p.time) + '</span></div>'
    + '<div class="panel-art' + (ratioOf(c.ratio) < 1.3 ? ' tall' : '') + '" style="aspect-ratio:' + Math.max(1.3, ratioOf(c.ratio)).toFixed(3) + '">' + renderPanelSVG(p) + '</div>'
    + '<div class="panel-tools"><label class="panel-img-upload">📎 ' + (p.image ? '画像を替える' : '画像を付ける') + '<input type="file" accept="image/*" onchange="attachPanelImage(this)"></label>' + (p.image ? '<button type="button" onclick="removePanelImage(this)">外す</button>' : '') + '<button type="button" class="panel-dl-btn jpeg" aria-label="この絵を JPEG で保存" onclick="downloadPanelJPEG(this)">↓ JPEG</button><button type="button" class="panel-dl-btn" aria-label="この絵を PNG で保存" onclick="downloadPanelPNG(this)">↓ PNG</button></div>'
    + '<div class="panel-body">' + songPositionHtml(p)
    + '<div class="panel-scene">' + escapeHtml(p.jaDesc) + '</div>'
    + (c.sing ? '<div class="panel-note">歌うカット（口を曲に合わせる）</div>' : '') + (c.caution ? '<div class="panel-note">気をつける所：' + escapeHtml(c.caution) + '</div>' : '')
    + (c.memo ? '<div class="panel-memo">メモ：' + escapeHtml(c.memo) + '</div>' : '')
    + box('panel-image-prompt', '画像プロンプト', p.prompt, p.promptEn) + box('panel-move-prompt', '動きのプロンプト', move.ja, move.en)
    + '<div class="panel-fold"><button class="copy-inline-btn bg" onclick="copyPanelPrompt(this,\'.panel-bg-prompt\')">⧉ コピー</button><details class="panel-more"><summary>背景だけのプロンプト</summary><div class="panel-bg-label">人物や物を後から重ねるとき用</div><div class="panel-bg-prompt" data-ja="' + escapeAttr(p.bgPrompt) + '" data-en="' + escapeAttr(p.bgPromptEn) + '">' + escapeHtml(lang === 'en' ? p.bgPromptEn : p.bgPrompt) + '</div></details></div>'
    + '<label class="panel-done"><input type="checkbox" class="panel-check"' + (p.done ? ' checked' : '') + '> 完了チェック</label>'
    + '<div class="panel-acts"><button type="button" class="regen-btn edit" onclick="openDock(' + p.idx + ')">✎ 長さ・順番を直す</button><button type="button" class="regen-btn" onclick="regeneratePanel(this)">🔄 この1枚だけ別の案にする' + (c.retake ? '（いま：' + escapeHtml(c.retakeLabel) + '）' : '') + '</button></div></div>';
  el.querySelector('.panel-check').addEventListener('change', (e) => { allPanels[p.idx].done = e.target.checked; touchBoard(true); renderTimeline(); });
  if (p.image) showPanelImage(el.querySelector('.panel-art'), p.image);
  return el;
}
/** 付けた画像を下絵の上に重ねる。下絵は残しておき、画像の書き出しにも使えるようにする */
function showPanelImage(art, src) {
  const old = art.querySelector('.panel-ai-img');
  if (old) old.remove();
  const img = document.createElement('img');
  img.src = src; img.className = 'panel-ai-img'; img.alt = '付けた画像';
  art.insertBefore(img, art.firstChild);
}

/** 画面の比率を、横÷縦の数にする */
const ratioOf = (r) => { const [w, h] = String(r).split(':').map(Number); return w / h || 16 / 9; };
/** o = { plain:一覧用の軽い絵, id:同じ絵を別の場所にも出すときの名前, width:画像にするときの横幅 } */
function renderPanelSVG(p, o) {
  // 内がわにもう1つ枠を重ねて、選んだ比率の外を切る（置き場所の形がちがうと、写らない所まで見えてしまうため）
  const c = p.cut; const k = SB_SKETCH.draw(c, Object.assign({ ratio: c.ratio }, o)); const [x, y, w, h] = SB_SKETCH.boxOf(c.ratio);
  const size = o && o.width ? ' width="' + o.width + '" height="' + Math.round((o.width * h) / w) + '"' : '';
  return '<svg' + size + ' viewBox="' + [x, y, w, h].join(' ') + '" xmlns="http://www.w3.org/2000/svg"' + (o && o.plain ? ' aria-hidden="true"' : ' role="img" aria-label="' + escapeAttr('カット' + (p.idx + 1) + 'の下絵：' + p.jaDesc) + '"') + '><defs>' + k.defs + '</defs><svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" viewBox="' + [x, y, w, h].join(' ') + '"><rect width="320" height="180" fill="#f7f0e2"/>' + k.body
    + (o && o.plain ? '' : '<g transform="translate(' + x + ' ' + y + ')">' + cameraArrowSketch(SB_ENGINE.CAMS[c.cam].draw, w, h) + '</g>') + '</svg></svg>';
}

function togglePromptLang() {
  promptLang = promptLang === 'ja' ? 'en' : 'ja';
  $id('lang-toggle-btn').textContent = promptLang === 'ja' ? '🌐 プロンプトを英語にする' : '🌐 プロンプトを日本語にする';
  document.querySelectorAll('.panel-prompt, .panel-bg-prompt').forEach((el) => { const v = el.getAttribute(promptLang === 'ja' ? 'data-ja' : 'data-en'); if (v != null) el.textContent = v; });
}

/* ════ 5. 動画AIに渡す ════ */
const send = { dest: 'seedance', model: '', refs: 'people', sound: 'none', goal: 15, takes: 2, lang: 'en', from: 1, to: 0, last: null };

/** コピーできたら知らせる。できない環境では、選んだ状態にして手でコピーできるようにする */
async function copyText(btn, text) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const t = document.createElement('textarea');
    t.value = text; t.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
    (btn.closest('.vp-overlay') || document.body).appendChild(t); t.select();
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    t.remove();
  }
  const org = btn.dataset.label || btn.textContent;
  btn.dataset.label = org;
  btn.textContent = ok ? '✓ コピーしました' : 'コピーできませんでした。文を長押しで選んでください';
  clearTimeout(btn._t);
  btn._t = setTimeout(() => { btn.textContent = org; }, 1800);
}

function openSendModal() {
  if (!board) { showError('先に絵コンテを作ってください。'); return; }
  if (!send.to || send.to > allPanels.length || send.board !== board.song) { send.from = 1; send.to = allPanels.length; }
  send.board = board.song;
  $id('send-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  renderSend();
  $id('send-close').focus({ preventScroll: true });
}
function closeSendModal() { $id('send-overlay').classList.add('hidden'); document.body.style.overflow = ''; }

function sendResult() {
  const cuts = board.cuts.slice(send.from - 1, send.to);
  return SB_SEND.build(cuts, { dest: send.dest, model: send.model, title: savedState.artist, ratio: board.song.ratio, request: savedState.genre, refs: send.refs, sound: send.sound, goal: send.goal, takes: send.takes, lang: send.lang }, FACTS());
}
const optionsHtml = (list, now) => list.map(([v, t]) => '<option value="' + escapeAttr(v) + '"' + (String(v) === String(now) ? ' selected' : '') + '>' + escapeHtml(t) + '</option>').join('');
const field = (label, html) => '<label class="send-field"><span>' + label + '</span>' + html + '</label>';

function renderSend() {
  const models = SB_SEND.modelsFor(FACTS(), send.dest);
  if (!models.some((m) => m.id === send.model)) send.model = models[0] ? models[0].id : '';
  const r = sendResult(); send.last = r;
  const parts = [['all', '全部のカット']].concat(boardSections().map((b) => [b.from + '-' + b.to, b.label + '（' + b.from + '〜' + b.to + '）']));
  const now = send.from === 1 && send.to === allPanels.length ? 'all' : send.from + '-' + send.to;
  if (!parts.some((p) => p[0] === now)) parts.push([now, 'カット' + send.from + '〜' + send.to]);
  $id('send-dests').innerHTML = SB_SEND.DESTS.map((d) => '<button type="button" role="radio" aria-checked="' + (d.id === send.dest) + '" class="send-dest' + (d.id === send.dest ? ' on' : '') + '" data-dest="' + d.id + '"><b>' + escapeHtml(d.name) + '</b><small>' + escapeHtml(d.hint) + '</small></button>').join('');
  $id('send-options').innerHTML = field('カットの範囲', '<select data-key="range">' + optionsHtml(parts, now) + '</select>')
    + (models.length > 1 ? field('使う動画AI', '<select data-key="model">' + optionsHtml(models.map((m) => [m.id, m.name + '（1回' + m.minSec + '〜' + m.maxSec + '秒）']), send.model) + '</select>') : '')
    + (send.dest === 'seedance' ? field('入れる画像', '<select data-key="refs">' + optionsHtml([['people', '人物と場所の絵'], ['stills', 'カットの絵を1枚ずつ'], ['none', '画像は使わない']], send.refs) + '</select>') + field('1本の長さ', '<select data-key="goal">' + optionsHtml([[10, '10秒くらいまで'], [15, '15秒くらいまで'], [30, '30秒くらいまで']], send.goal) + '</select>') + field('音', '<select data-key="sound">' + optionsHtml([['none', '入れない（あとで曲をのせる）'], ['ambient', '場所の環境音だけ']], send.sound) + '</select>') : '')
    + (/seedance|domoai|other/.test(send.dest) ? field('文の言葉', '<select data-key="lang">' + optionsHtml([['en', '英語（おすすめ）'], ['ja', '日本語']], send.lang) + '</select>') : '')
    + (r.estimate ? field('1カットを作る回数', '<select data-key="takes">' + optionsHtml([[1, '1回'], [2, '2回くらい'], [3, '3回くらい']], send.takes) + '</select>') : '');
  $id('send-body').innerHTML = estimateHtml(r) + (r.warnings.length ? '<ul class="send-warn">' + r.warnings.map((w) => '<li>' + escapeHtml(w) + '</li>').join('') + '</ul>' : '')
    + '<ol class="send-steps">' + r.steps.map((s) => '<li>' + escapeHtml(s) + '</li>').join('') + '</ol>'
    + '<div class="send-all"><button type="button" class="send-main" data-act="all">📋 ' + (r.blocks.length > 1 ? r.blocks.length + '本ぶんを全部コピー' : 'この文をコピー') + '</button><button type="button" data-act="txt">💾 テキストで保存</button>' + (/seedance|domoai|other/.test(send.dest) ? '<button type="button" data-act="zip">📦 AIエージェント用のZIP</button>' : '') + '</div>'
    + r.blocks.map(blockHtml).join('');
}
function boardSections() {
  const out = [];
  board.cuts.forEach((c) => { const b = out[out.length - 1]; if (b && b.block === c.block) b.to = c.i + 1; else out.push({ block: c.block, label: c.label, from: c.i + 1, to: c.i + 1 }); });
  return out;
}
const comma = (n) => Number(n).toLocaleString('ja-JP');
function estimateHtml(r) {
  const e = r.estimate;
  if (!e) return '';
  const f = FACTS(); const day = (d) => (f.formatChecked ? f.formatChecked(d) : d);
  const rate = e.rates.length ? '<ul>' + e.rates.map((x) => '<li>' + escapeHtml(x.where) + '：1秒 ' + x.per + ' ' + escapeHtml(x.unit) + ' として、1回ずつで約' + comma(x.once) + (e.takes > 1 ? '、' + e.takes + '回ずつで約' + comma(x.all) : '') + '（' + day(x.checkedAt) + ' 確認・<a href="' + escapeAttr(x.url) + '" target="_blank" rel="noopener">出典</a>）</li>').join('') + '</ul>' : '<p>この動画AIの1秒あたりの費用は、確かめられていません。作る前に、公式の画面で見てください。</p>';
  return '<div class="send-cost"><p><b>作る回数のめやす</b>　動画 ' + comma(e.runs) + '本（合計' + comma(e.seconds) + '秒ぶん）' + (e.takes > 1 ? ' × ' + e.takes + '回 ＝ 約' + comma(e.allRuns) + '回' : '') + '。画像は、カットの絵を1枚ずつ作るなら' + comma(e.stills) + '枚。</p>' + rate
    + '<p class="send-small">' + (e.stale ? '確認から90日を過ぎたので、変わっているかもしれません。' : '') + '費用は変わりやすいので、めやすです。' + (r.model ? escapeHtml(r.model.name) + 'の秒数は ' + day(f.video.checkedAt) + ' 確認（<a href="' + escapeAttr(r.model.sourceUrl) + '" target="_blank" rel="noopener">出典</a>）。' : '') + '</p></div>';
}
function blockHtml(b, i) {
  const refs = b.refs.length && send.refs !== 'none' ? '<p class="send-refs"><b>入れる画像</b>　' + b.refs.map((x) => (send.dest === 'seedance' ? '<code>@Image ' + x.n + '</code> ' : '') + escapeHtml(x.ja)).join('　／　') + '</p>' : '';
  const pre = (key, label) => '<div class="send-text"><div class="send-text-head"><span>' + label + '</span><button type="button" data-act="copy" data-i="' + i + '" data-key="' + key + '">⧉ コピー</button></div><pre>' + escapeHtml(key === 'image' ? b.image[send.lang] : b[send.lang]) + '</pre></div>';
  return '<section class="send-block"><h4>' + escapeHtml(b.title) + '<small>' + escapeHtml(b.meta) + '</small></h4>' + refs + (b.image ? pre('image', '画像の文') : '') + pre('text', b.image ? '動きの文' : '渡す文')
    + (b.use.length ? '<details><summary>編集で置く場所</summary><ul>' + b.use.map((u) => '<li>' + escapeHtml(u) + '</li>').join('') + '</ul></details>' : '') + '</section>';
}
function onSendChange(e) {
  const key = e.target.dataset.key;
  if (!key) return;
  const v = e.target.value;
  if (key === 'range') { if (v === 'all') { send.from = 1; send.to = allPanels.length; } else { const p = v.split('-').map(Number); send.from = p[0]; send.to = p[1]; } }
  else send[key] = key === 'goal' || key === 'takes' ? Number(v) : v;
  renderSend();
  const again = $id('send-options').querySelector('[data-key="' + key + '"]');
  if (again) again.focus({ preventScroll: true });
}
function onSendClick(e) {
  const dest = e.target.closest('[data-dest]');
  if (dest) { send.dest = dest.dataset.dest; send.model = ''; renderSend(); const b = $id('send-dests').querySelector('.on'); if (b) b.focus({ preventScroll: true }); return; }
  const b = e.target.closest('[data-act]');
  if (!b || !send.last) return;
  const act = b.dataset.act;
  if (act === 'copy') { const x = send.last.blocks[Number(b.dataset.i)]; copyText(b, b.dataset.key === 'image' ? x.image[send.lang] : x[send.lang]); }
  if (act === 'all') copyText(b, SB_SEND.wholeText(send.last, { lang: send.lang }));
  if (act === 'txt') _sbDownloadBlob(new Blob(['\ufeff' + SB_SEND.wholeText(send.last, { lang: send.lang })], { type: 'text/plain;charset=utf-8' }), 'storyboard-' + send.dest + '-' + send.from + '-' + send.to + '.txt');
  if (act === 'zip') {
    const zip = SB_SEND.bundleFiles(board.cuts.slice(send.from - 1, send.to), send.last, { title: savedState.artist, style: (MV_STYLES[savedState.styleKey] || {}).label || '', duration: savedState.duration });
    _sbDownloadBlob(_sbMakeZip(zip), 'seedance-storyboard-' + send.from + '-' + send.to + '.zip');
    sdToast('ZIPを保存しました。中の README.md に使い方があります。');
  }
}

/* ════ 6. 場所の絵 ════ */
/** 同じ場所・同じ時刻のカットをまとめて、背景の絵の文を1つずつ出す。場所の参照画像を作るときに使う */
function openLocationModal() {
  if (!board) { showError('先に絵コンテを作ってください。'); return; }
  const map = new Map();
  board.cuts.forEach((c) => { const k = c.placeId + ':' + c.time + ':' + (c.weather || ''); if (!map.has(k)) map.set(k, []); map.get(k).push(c); });
  const list = [...map.values()].sort((a, b) => b.length - a.length).map((cs) => { const c = Object.assign({}, cs[0], { comp: 'wide', human: false }); return { c, cs, p: SB_ENGINE.backgroundPrompt(c) }; });
  const lang = promptLang === 'en' ? 'en' : 'ja'; const W = { rain: '・雨', snow: '・雪' };
  $id('loc-modal-body').innerHTML = '<p class="send-small">場所の絵を先に1枚ずつ作り、参照画像として毎回渡すと、カットが変わっても同じ場所に見えます。</p>' + list.map((x, i) => '<section class="send-block"><h4>' + escapeHtml(x.c.place.ja) + '<small>' + SB_ENGINE.TIME_NAME[x.c.time].split('|')[0] + (W[x.c.weather] || '') + '・' + x.cs.length + 'カット（' + x.cs.slice(0, 8).map((c) => c.i + 1).join('・') + (x.cs.length > 8 ? ' ほか' : '') + '）</small></h4><div class="send-text"><div class="send-text-head"><span>場所の絵の文</span><button type="button" data-loc="' + i + '">⧉ コピー</button></div><pre>' + escapeHtml(x.p[lang]) + '</pre></div></section>').join('');
  $id('loc-modal-body').onclick = (e) => { const b = e.target.closest('[data-loc]'); if (b) copyText(b, list[Number(b.dataset.loc)].p[lang]); };
  $id('loc-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}
function closeLocationModal() { $id('loc-overlay').classList.add('hidden'); document.body.style.overflow = ''; }
function locOverlayClose(e) { if (e.target === $id('loc-overlay')) closeLocationModal(); }

document.addEventListener('DOMContentLoaded', () => {
  $id('look-select').innerHTML = Object.keys(SB_ENGINE.LOOKS).map((k) => '<option value="' + k + '">' + SB_ENGINE.LOOKS[k].name + '</option>').join('');
  const RATIO_NAME = { '2.39:1': '2.39:1（映画の横長）', '16:9': '16:9（YouTube の横）', '9:16': '9:16（縦・ショート）', '1:1': '1:1（正方形）', '4:5': '4:5（少し縦長）' };
  $id('ratio-select').innerHTML = $id('sb-ratio').innerHTML = SB_ENGINE.RATIOS.map((r) => '<option value="' + r + '">' + (RATIO_NAME[r] || r) + '</option>').join('');
  $id('bpm-row').addEventListener('click', (e) => { const b = e.target.closest('[data-bpm]'); if (b) setBeats(audioFeatures.bpmNow * Number(b.dataset.bpm)); });
  $id('send-options').addEventListener('change', onSendChange);
  $id('send-overlay').addEventListener('click', (e) => { if (e.target === $id('send-overlay')) closeSendModal(); else onSendClick(e); });
  $id('lyrics-input').addEventListener('paste', () => setTimeout(absorbTimedLyrics, 0));
  document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!$id('send-overlay').classList.contains('hidden') || !$id('loc-overlay').classList.contains('hidden')) { closeSendModal(); closeLocationModal(); } else closeDock(); });
});
