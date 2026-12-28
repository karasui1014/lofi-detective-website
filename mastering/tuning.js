/*
 * 音の「さじ加減」の数字は、すべてこのファイルにあります。
 * 計算のしかたは dsp.js、画面は index.html。強さを変えたいときは、ここだけ直してください。
 *
 * ■ 高域の刺さりを抑える部品（tame）の読み方
 *   f      … どの高さから上を抑えるか（Hz）。type が 'bell' のときは、その高さのまわりだけ
 *   over   … これより大きい音だけを抑える（dB）。曲の音量を -14 LUFS にそろえてから比べるので、
 *            小さい曲でも大きい曲でも同じ意味になる。数字を上げる（-26 → -22）ほど、かかりにくい
 *   rel    … まわりの音と比べて、この差より目立つときだけ抑える（dB）。上げる（-12 → -8）ほど、かかりにくい
 *   ratio  … 超えた分をどれだけ縮めるか。2 なら半分、4 なら 1/4
 *   max    … 抑える量の上限（dB）。いちばん効く「強さのつまみ」。迷ったらここだけ動かす
 *   小さい音には何もしない（0 dB）。持ち上げることも、しくみの上で起きない。
 */
(function (root) {
  'use strict';

  /* 全体に効く数字 */
  const ENGINE = {
    refLufs: -14,        // 強弱や刺さりを判断する前に、曲をいったんこの音量にそろえる
    neutralLufs: -14,    // 「かかり具合」0% のときの音量。Spotify の公式の目安と同じ
    tpMarginDb: 0.2,     // True Peak の天井に持たせる余裕。測る道具ごとの読みの差（実測で最大0.15dB）を吸収する
    lookaheadMs: 3,      // リミッターが先を見る時間。短いほど音圧は出るが歪みやすい
    releaseMs: 90,       // リミッターが元に戻る時間。短いほど音圧は出るがせわしなくなる
    limitMaxDb: 7,       // リミッターで抑えてよい量（全体の95%の時間がこれ以内）。超えるなら音量を諦める
    maxGainDb: 40,       // とても小さい曲を持ち上げる上限
    satScale: 2.6,       // drive（倍音の量）の効き。大きいほど濃くなる
  };

  /*
   * 「AI曲クリーン」の3段階。
   * v6.1 でこもりなどが改善されたので、既定は「弱め」。
   *   lowMid … こもりの帯域をいつも下げる量 ／ mud … こもりが膨らんだときだけ下げる上限
   *   air    … いちばん上の帯域をいつも下げる量 ／ harsh・grain … 刺さり・ざらつきを抑える上限
   */
  const CLEAN_LEVELS = {
    soft:   { label: '弱め',   lowMid: -0.7, mud: 1.5, air: -0.5, harsh: 2.5, grain: 2.5, lowpass: null },
    normal: { label: 'ふつう', lowMid: -1.1, mud: 2.5, air: -1.0, harsh: 4.5, grain: 4.5, lowpass: null },
    strong: { label: '強め',   lowMid: -1.6, mud: 3.5, air: -2.0, harsh: 7.0, grain: 7.0, lowpass: 17000 },
  };
  const DEFAULT_CLEAN = 'soft';

  /*
   * 12スタイル。
   *   lufs … 仕上げる音量の目標 ／ ceilingDb … True Peak の天井
   *   -14 LUFS より大きく仕上げるものは、Spotify の案内に合わせて天井を -2 にする（CD マスターだけは盤用なので別）
   */
  const PRESETS = [
    { id: 'clean', emoji: '🎚️', name: 'クリーン', tag: '自然', special: false,
      note: '音色はほとんど変えず、音量と低音の落ち着きだけを整えます。迷ったらこれ。',
      highpass: { f: 30 }, lowShelf: { f: 90, gain: 1.0 }, lowMid: { f: 350, gain: -0.8, q: 1.0 }, presence: { f: 4000, gain: 0.8, q: 0.9 }, air: { f: 12000, gain: 1.0 },
      tame: [], lowpass: null, drive: 0, comp: { threshold: -24, knee: 30, ratio: 1.5, attack: 0.02, release: 0.25 }, width: 1.03, bassMonoHz: 110, lufs: -14, ceilingDb: -1.0 },

    { id: 'cdmaster', emoji: '💿', name: 'CD マスター', tag: 'CD・手元', special: false,
      note: '低音と輪郭を少し強めた、しっかりした音。CD に焼くときや、手元で鳴らすときに。',
      highpass: { f: 20 }, lowShelf: { f: 60, gain: 1.5 }, lowMid: { f: 300, gain: -0.8, q: 1.0 }, presence: { f: 4000, gain: 1.2, q: 0.9 }, air: { f: 14000, gain: 1.8 },
      tame: [{ type: 'shelf', f: 8000, over: -25, rel: -11, ratio: 3, max: 3 }], lowpass: null, drive: 0.06, comp: { threshold: -20, knee: 18, ratio: 2.2, attack: 0.01, release: 0.15 }, width: 1.05, bassMonoHz: 100, lufs: -11, ceilingDb: -0.3, releaseMs: 80, limitMaxDb: 9 },

    { id: 'youtube', emoji: '▶️', name: 'YouTube', tag: '動画', special: false,
      note: '動画で聴きやすいように、低音と声の輪郭を少しはっきりさせます。強弱も軽く整えます。',
      highpass: { f: 28 }, lowShelf: { f: 80, gain: 1.5 }, lowMid: { f: 350, gain: -1.0, q: 1.0 }, presence: { f: 3500, gain: 1.2, q: 1.0 }, air: { f: 12000, gain: 1.3 },
      tame: [{ type: 'shelf', f: 7500, over: -26, rel: -12, ratio: 3, max: 3 }], lowpass: null, drive: 0.04, comp: { threshold: -22, knee: 20, ratio: 2.2, attack: 0.01, release: 0.16 }, width: 1.05, bassMonoHz: 110, lufs: -14, ceilingDb: -1.0 },

    { id: 'desizzle', emoji: '✨', name: 'AI曲クリーン', tag: 'AI曲', special: true,
      note: 'Suno などのAI曲向け。こもり・刺さり・ざらつきが目立ったところだけを、少し抑えます。小さな雑音を持ち上げることはありません。',
      highpass: { f: 30 }, lowShelf: { f: 95, gain: 0.8 }, lowMid: { f: 380, gain: 0, q: 1.0 }, presence: { f: 2800, gain: 0.3, q: 0.9 }, air: { f: 12000, gain: 0 },
      tame: [
        { key: 'mud',   type: 'bell',  f: 280,   q: 0.9, over: -18, rel: -1.5, ratio: 2.5, max: 0 },
        { key: 'harsh', type: 'bell',  f: 6500,  q: 0.8, over: -27, rel: -12, ratio: 4,   max: 0 },
        { key: 'grain', type: 'shelf', f: 10000,         over: -30, rel: -15, ratio: 4,   max: 0 },
      ],
      lowpass: null, drive: 0, comp: { threshold: -22, knee: 28, ratio: 1.6, attack: 0.02, release: 0.25 }, width: 1.0, bassMonoHz: 110, lufs: -14, ceilingDb: -1.0 },

    { id: 'warm', emoji: '🟤', name: 'ウォーム', tag: 'おだやか', special: false,
      note: '丸くてなめらかな音。低めの音をふっくらさせ、高い音をやわらげます。Lo-Fi・チル向き。',
      highpass: { f: 35 }, lowShelf: { f: 120, gain: 2.0 }, lowMid: { f: 250, gain: 0.8, q: 0.9 }, presence: { f: 3000, gain: -1.0, q: 1.0 }, air: { f: 10000, gain: -2.5 },
      tame: [], lowpass: { f: 15500 }, drive: 0.10, comp: { threshold: -22, knee: 30, ratio: 1.8, attack: 0.02, release: 0.25 }, width: 0.96, bassMonoHz: 110, lufs: -15, ceilingDb: -1.0 },

    { id: 'vintage', emoji: '📻', name: 'ヴィンテージ', tag: 'テープ風', special: false,
      note: 'カセットやレコード風。いちばん高い音と低い音を削り、少しざらっとした味を足します。変化は大きめです。',
      highpass: { f: 45 }, lowShelf: { f: 130, gain: 2.0 }, lowMid: { f: 280, gain: 1.2, q: 0.8 }, presence: { f: 2500, gain: -1.0, q: 1.0 }, air: { f: 8500, gain: -4.0 },
      tame: [], lowpass: { f: 13000 }, drive: 0.18, comp: { threshold: -20, knee: 24, ratio: 2.2, attack: 0.015, release: 0.2 }, width: 0.90, bassMonoHz: 120, lufs: -14, ceilingDb: -1.0 },

    { id: 'acoustic', emoji: '🎸', name: 'アコースティック', tag: '生楽器', special: false,
      note: 'ギターやピアノの弾き語り向き。抑揚と空気感を残して、軽く整えるだけにします。',
      highpass: { f: 28 }, lowShelf: { f: 90, gain: 0.5 }, lowMid: { f: 300, gain: -0.5, q: 1.0 }, presence: { f: 4000, gain: 1.0, q: 0.9 }, air: { f: 13000, gain: 1.5 },
      tame: [{ type: 'shelf', f: 7000, over: -24, rel: -10, ratio: 2, max: 2 }], lowpass: null, drive: 0, comp: { threshold: -26, knee: 30, ratio: 1.3, attack: 0.02, release: 0.3 }, width: 1.05, bassMonoHz: 90, lufs: -16, ceilingDb: -1.0 },

    { id: 'bassrich', emoji: '🔊', name: '低音リッチ', tag: '低音', special: false,
      note: '低音を中央にまとめて、少し持ち上げます。どっしりした音にしたいときに。',
      highpass: { f: 24 }, lowShelf: { f: 75, gain: 3.0 }, lowMid: { f: 180, gain: 0.8, q: 0.8 }, presence: { f: 3500, gain: 0.4, q: 1.0 }, air: { f: 12000, gain: 0.8 },
      tame: [], lowpass: null, drive: 0.05, comp: { threshold: -22, knee: 26, ratio: 2.0, attack: 0.012, release: 0.18 }, width: 1.0, bassMonoHz: 130, lufs: -14, ceilingDb: -1.0 },

    { id: 'vocal', emoji: '🎤', name: 'ボーカル', tag: '歌', special: false,
      note: '歌が前に出やすい仕上げ。声のまわりのこもりを減らし、「さ行」の刺さりは目立つときだけ抑えます。',
      highpass: { f: 34 }, lowShelf: { f: 85, gain: 1.0 }, lowMid: { f: 400, gain: -2.0, q: 1.1 }, presence: { f: 3200, gain: 2.0, q: 1.0 }, air: { f: 12000, gain: 1.8 },
      tame: [{ type: 'shelf', f: 6500, over: -26, rel: -11, ratio: 3, max: 4 }], lowpass: null, drive: 0, comp: { threshold: -22, knee: 22, ratio: 2.2, attack: 0.01, release: 0.16 }, width: 1.0, bassMonoHz: 110, lufs: -14, ceilingDb: -1.0 },

    { id: 'bright', emoji: '💎', name: 'ブライト', tag: '明るい', special: false,
      note: '明るくて抜けのよい音。高い音を上げながら、刺さりそうな瞬間だけ抑えます。',
      highpass: { f: 30 }, lowShelf: { f: 90, gain: 0.5 }, lowMid: { f: 350, gain: -1.0, q: 1.1 }, presence: { f: 5000, gain: 1.5, q: 1.1 }, air: { f: 13000, gain: 2.8 },
      tame: [{ type: 'shelf', f: 7800, over: -25, rel: -10, ratio: 3, max: 4 }], lowpass: null, drive: 0, comp: { threshold: -22, knee: 24, ratio: 1.8, attack: 0.01, release: 0.18 }, width: 1.08, bassMonoHz: 110, lufs: -14, ceilingDb: -1.0 },

    { id: 'loud', emoji: '📢', name: 'ラウド', tag: '迫力', special: false,
      note: '強弱を詰めて、迫力を出します。音量をそろえる配信サービスでは下げて再生されるので、大きく聞こえるとは限りません。',
      highpass: { f: 30 }, lowShelf: { f: 65, gain: 2.0 }, lowMid: { f: 300, gain: -0.5, q: 1.0 }, presence: { f: 3800, gain: 1.2, q: 1.0 }, air: { f: 11000, gain: 1.5 },
      tame: [{ type: 'shelf', f: 7500, over: -23, rel: -10, ratio: 3, max: 3 }], lowpass: null, drive: 0.06, comp: { threshold: -24, knee: 14, ratio: 2.8, attack: 0.005, release: 0.10 }, width: 1.05, bassMonoHz: 110, lufs: -10.5, ceilingDb: -2.0, releaseMs: 60, limitMaxDb: 10 },

    { id: 'wide', emoji: '🌐', name: 'ワイド', tag: '広がり', special: false,
      note: '左右に広げます。低音は真ん中に残すので、土台は崩れにくいです。モノラルの曲では広がりません。',
      highpass: { f: 30 }, lowShelf: { f: 80, gain: 1.0 }, lowMid: { f: 300, gain: -1.0, q: 1.0 }, presence: { f: 4000, gain: 1.0, q: 1.0 }, air: { f: 12000, gain: 2.0 },
      tame: [], lowpass: null, drive: 0.04, comp: { threshold: -22, knee: 26, ratio: 1.7, attack: 0.012, release: 0.2 }, width: 1.45, bassMonoHz: 130, lufs: -14, ceilingDb: -1.0 },
  ];

  const lerp = (a, b, t) => a + (b - a) * t;

  /** スタイル・かかり具合・AI曲クリーンの段階から、実際に使う数字を作る */
  function resolve(preset, amount, cleanLevel) {
    const k = Math.min(1, Math.max(0, amount));
    let p = preset;
    if (p.id === 'desizzle') {
      const c = CLEAN_LEVELS[cleanLevel] || CLEAN_LEVELS[DEFAULT_CLEAN];
      p = { ...p,
        lowMid: { ...p.lowMid, gain: c.lowMid }, air: { ...p.air, gain: c.air },
        tame: p.tame.map(t => ({ ...t, max: c[t.key] })),
        lowpass: c.lowpass ? { f: c.lowpass } : null };
    }
    /* 0% は、音色の部品を1つも通さない（低音を真ん中にまとめる処理も、かかり具合に合わせて弱める） */
    return { ...p,
      highpass: k && p.highpass ? { f: lerp(20, p.highpass.f, k) } : null,
      lowpass: k && p.lowpass ? { f: lerp(20000, p.lowpass.f, k) } : null,
      lowShelf: { ...p.lowShelf, gain: p.lowShelf.gain * k },
      lowMid: { ...p.lowMid, gain: p.lowMid.gain * k },
      presence: { ...p.presence, gain: p.presence.gain * k },
      air: { ...p.air, gain: p.air.gain * k },
      tame: k ? p.tame.map(t => ({ ...t, max: t.max * k })) : [], // 0% では調べてもいないので、「刺さりは見つかりませんでした」と言わせない
      drive: p.drive * k,
      comp: { ...p.comp, ratio: lerp(1, p.comp.ratio, k) },
      width: 1 + (p.width - 1) * k,
      bassMonoHz: k && p.bassMonoHz ? lerp(20, p.bassMonoHz, k) : 0,
      lufs: lerp(ENGINE.neutralLufs, p.lufs, k),
      releaseMs: p.releaseMs || ENGINE.releaseMs,
      limitMaxDb: p.limitMaxDb || ENGINE.limitMaxDb };
  }

  const api = { ENGINE, PRESETS, CLEAN_LEVELS, DEFAULT_CLEAN, resolve };
  root.MASTER_TUNING = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
