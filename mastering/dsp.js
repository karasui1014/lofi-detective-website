/*
 * 音の計算だけを集めたファイル（画面にはさわらない）。
 * ブラウザの Web Worker・画面側・node のテストの、どこでも同じ結果になるように、
 * ブラウザ任せの部品（DynamicsCompressorNode など）を使わず、すべてここで計算する。
 * 以前は、その部品が小さい音を自動で持ち上げるせいで、ノイズを増やしてしまっていた。
 *
 * 音の「さじ加減」の数字は tuning.js にある。
 */
(function (root) {
  'use strict';

  const dbToGain = db => Math.pow(10, db / 20);
  const gainToDb = g => 20 * Math.log10(Math.max(g, 1e-9));
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const BLOCK = 16;           // 音量の上げ下げを決める細かさ（48kHz で約0.3ミリ秒）
  const CHUNK = 131072;       // 1回に進める長さ（約2.7秒）。この区切りごとに「やめる」を受け付ける
  const SQRT_HALF = Math.SQRT1_2;

  class Cancelled extends Error { constructor() { super('cancelled'); this.name = 'Cancelled'; } }

  /* ───────── 音量（ITU-R BS.1770-4）───────── */
  /* K特性フィルタ（De Manのバイリニア変換式・任意サンプルレートで48k公表係数と一致）。式は変えないこと */
  function kwShelfCoefs(fs) {
    const f0 = 1681.9744509555319, G = 3.999843853973347, Q = 0.7071752369554196;
    const K = Math.tan(Math.PI * f0 / fs), Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.499666774155), a0 = 1 + K / Q + K * K;
    return [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  }
  function kwHighpassCoefs(fs) {
    const f0 = 38.13547087602444, Q = 0.5003270373238773;
    const K = Math.tan(Math.PI * f0 / fs), a0 = 1 + K / Q + K * K;
    return [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  }
  const msToLufs = ms => -0.691 + 10 * Math.log10(Math.max(ms, 1e-12));

  /* 100ミリ秒ごとの大きさから、統合ラウドネス（400msブロック・-70絶対/-10相対ゲート）を出す */
  function integrated(hopSq, nHops, hop, n) {
    const nB = nHops - 3;
    if (nB < 1) { let tot = 0; for (let h = 0; h < nHops; h++) tot += hopSq[h]; return n ? Math.max(-70, msToLufs(tot / n)) : -70; }
    const blen = hop * 4, ms = new Float64Array(nB);
    for (let j = 0; j < nB; j++) ms[j] = (hopSq[j] + hopSq[j + 1] + hopSq[j + 2] + hopSq[j + 3]) / blen;
    let sum = 0, cnt = 0;
    for (let j = 0; j < nB; j++) if (msToLufs(ms[j]) > -70) { sum += ms[j]; cnt++; }
    if (!cnt) return -70;
    const rel = msToLufs(sum / cnt) - 10; let s2 = 0, c2 = 0;
    for (let j = 0; j < nB; j++) { const l = msToLufs(ms[j]); if (l > -70 && l > rel) { s2 += ms[j]; c2++; } }
    return c2 ? msToLufs(s2 / c2) : msToLufs(sum / cnt);
  }
  /* 強弱の幅（EBU Tech 3342。3秒ごとの音量の、下から10%と95%の差） */
  function loudnessRange(hopSq, nHops, hop) {
    const nB = nHops - 29; if (nB < 1) return 0;
    const l = []; let acc = 0, sum = 0, cnt = 0;
    for (let h = 0; h < nHops; h++) { acc += hopSq[h]; if (h >= 30) acc -= hopSq[h - 30]; if (h >= 29) { const ms = Math.max(0, acc) / (hop * 30); if (msToLufs(ms) > -70) { l.push(ms); sum += ms; cnt++; } } }
    if (!cnt) return 0;
    const rel = msToLufs(sum / cnt) - 20, g = l.map(msToLufs).filter(v => v > rel).sort((a, b) => a - b);
    if (g.length < 2) return 0;
    const at = p => g[Math.round((g.length - 1) * p)];
    return at(0.95) - at(0.10);
  }

  class LoudnessMeter {
    constructor(fs, length) {
      this.hs = kwShelfCoefs(fs); this.hp = kwHighpassCoefs(fs);
      this.hop = Math.max(1, Math.round(fs * 0.1)); this.nHops = Math.max(1, Math.floor(length / this.hop));
      this.hopSq = new Float64Array(this.nHops); this.length = length; this.pos = 0;
      this.st = [new Float64Array(8), new Float64Array(8)];
    }
    /* blockSq を渡すと、BLOCK ごとの大きさも記録する（リミッターの計算を速く回すため） */
    push(L, R, n, blockSq) {
      const [a0, a1, a2, b1, b2] = this.hs, [c0, c1, c2, d1, d2] = this.hp, pos = this.pos;
      for (let c = 0; c < 2; c++) {
        const d = c ? R : L, s = this.st[c]; let [x1, x2, y1, y2, u1, u2, v1, v2] = s, i = 0;
        while (i < n) {
          const h = Math.floor((pos + i) / this.hop); let e = Math.min(n, (h + 1) * this.hop - pos);
          if (blockSq) e = Math.min(e, i + BLOCK - ((pos + i) % BLOCK));
          let acc = 0; const at = i;
          for (; i < e; i++) {
            const x = d[i], y = a0 * x + a1 * x1 + a2 * x2 - b1 * y1 - b2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y;
            const z = c0 * y + c1 * u1 + c2 * u2 - d1 * v1 - d2 * v2; u2 = u1; u1 = y; v2 = v1; v1 = z; acc += z * z;
          }
          if (h < this.nHops) this.hopSq[h] += acc;
          if (blockSq) blockSq[Math.floor((pos + at) / BLOCK)] += acc;
        }
        s.set([x1, x2, y1, y2, u1, u2, v1, v2]);
      }
      this.pos += n;
    }
    get lufs() { return integrated(this.hopSq, this.nHops, this.hop, this.length); }
    get lra() { return loudnessRange(this.hopSq, this.nHops, this.hop); }
  }

  /* ───────── True Peak（サンプルの間に隠れた山）───────── */
  /* 64点の補間で、8倍の細かさまで調べる。全部を調べると重いので、12点の粗い見積もりで高そうな所だけにしぼる */
  const TAPS = 64;
  function bessel0(x) { let s = 1, t = 1; for (let k = 1; k < 40; k++) { t *= (x / (2 * k)) * (x / (2 * k)); s += t; if (t < 1e-14 * s) break; } return s; }
  function interpKernel(frac, taps, beta, cut = 1) {
    const c = new Float64Array(taps), half = taps / 2; let sum = 0;
    for (let k = 0; k < taps; k++) {
      const t = k - (half - 1) - frac, x = Math.PI * t * cut, r = t / half;
      c[k] = (Math.abs(t) < 1e-9 ? 1 : Math.sin(x) / x) * (Math.abs(r) >= 1 ? 0 : bessel0(beta * Math.sqrt(1 - r * r)) / bessel0(beta)); sum += c[k];
    }
    for (let k = 0; k < taps; k++) c[k] /= sum; return c;
  }
  const K4 = [0.25, 0.5, 0.75].map(f => interpKernel(f, TAPS, 5)), K8 = [0.125, 0.375, 0.625, 0.875].map(f => interpKernel(f, TAPS, 5));
  /* ffmpeg の測定と同じ形の補間（32点・少し広めに通す）。超高域のノイズが多い音では上の補間より高く読むので、高い方を採る */
  const K4F = [0.25, 0.5, 0.75].map(f => interpKernel(f, 32, 9, 0.97));
  const K4Q = [0.25, 0.5, 0.75].map(f => interpKernel(f, 12, 1));
  /* 粗い見積もりは、超高域までノイズがある音だと最悪で 0.885 倍に低く出る（実測）。見落とさないよう 0.8 で線を引く */
  const ROUGH = 0.8, [Q1, Q2, Q3] = K4Q;
  function roughMax(d, i) {
    const s = i - 5; if (s < 0 || s + 12 > d.length) return interpMax(d, i, K4Q); let a = 0, b = 0, c = 0;
    for (let t = 0; t < 12; t++) { const x = d[s + t]; a += Q1[t] * x; b += Q2[t] * x; c += Q3[t] * x; }
    if (a < 0) a = -a; if (b < 0) b = -b; if (c < 0) c = -c; return a > b ? (a > c ? a : c) : b > c ? b : c;
  }
  function interpMax(d, i, ks) { // d[i] と d[i+1] の間の山。端は無音として扱う
    let m = 0; const T = ks[0].length, s = i - T / 2 + 1, n = d.length;
    for (let p = 0; p < ks.length; p++) {
      const k = ks[p]; let v = 0;
      if (s >= 0 && s + T <= n) for (let t = 0; t < T; t++) v += k[t] * d[s + t];
      else for (let t = 0; t < T; t++) { const j = s + t; if (j >= 0 && j < n) v += k[t] * d[j]; }
      if (v < 0) v = -v; if (v > m) m = v;
    }
    return m;
  }
  class TruePeakMeter {
    constructor() { this.tp = 0; this.sp = 0; this.over = 0; this.buf = [new Float32Array(CHUNK + 2 * TAPS), new Float32Array(CHUNK + 2 * TAPS)]; this.held = 2 * TAPS; }
    push(L, R, n) {
      const h = 2 * TAPS;
      for (let c = 0; c < 2; c++) { const b = this.buf[c]; b.set((c ? R : L).subarray(0, n), h); this._scan(b, h + n); b.copyWithin(0, n, n + h); }
    }
    _scan(b, end) { // 前の区切りの残り（TAPS分）から始め、右側の材料がそろう所まで調べる
      let tp = this.tp, sp = this.sp; const s = TAPS, e = end - TAPS, view = b.subarray(0, end);
      for (let i = 2 * TAPS; i < end; i++) { const a = b[i] < 0 ? -b[i] : b[i]; if (a > sp) sp = a; if (a >= 0.9999) this.over++; }
      if (sp > tp) tp = sp;
      const gate = Math.max(0.03, tp * 0.45);
      for (let i = s; i < e; i++) {
        const x = b[i] < 0 ? -b[i] : b[i], y = b[i + 1] < 0 ? -b[i + 1] : b[i + 1]; if ((x < gate && y < gate) || roughMax(view, i) < tp * ROUGH) continue;
        let m = interpMax(view, i, K4); if (m > tp * 0.85) m = Math.max(m, interpMax(view, i, K8), interpMax(view, i, K4F));
        if (m > tp) tp = m;
      }
      this.tp = tp; this.sp = sp;
    }
    finish() { const z = new Float32Array(2 * TAPS); this.push(z, z, z.length); return this.tp; }
  }

  /* ───────── 音のかたより・広がり（曲の診断と「好きな曲に近づける」に使う）───────── */
  const FRAME = 4096;
  /* 1/3オクターブごとの中心の高さ（Hz）。bands はこの並びで返す */
  const THIRDS = [25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000];
  const FFT_COS = new Float64Array(FRAME / 2), FFT_SIN = new Float64Array(FRAME / 2), HANN = new Float64Array(FRAME), REV = new Uint16Array(FRAME);
  for (let i = 0; i < FRAME / 2; i++) { FFT_COS[i] = Math.cos(2 * Math.PI * i / FRAME); FFT_SIN[i] = -Math.sin(2 * Math.PI * i / FRAME); }
  for (let i = 0, bits = Math.log2(FRAME); i < FRAME; i++) { HANN[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / FRAME); let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); REV[i] = r; }
  function fft(re, im) {
    for (let size = 2; size <= FRAME; size *= 2) { const h = size / 2, st = FRAME / size;
      for (let a = 0; a < FRAME; a += size) for (let k = 0; k < h; k++) { const c = FFT_COS[k * st], s = FFT_SIN[k * st], i = a + k, j = i + h, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } }
  }
  class SpectrumMeter {
    constructor(fs, length) {
      this.fs = fs; this.pow = new Float64Array(FRAME / 2 + 1); this.l = new Float64Array(FRAME); this.r = new Float64Array(FRAME); this.held = 0; this.re = new Float64Array(FRAME); this.im = new Float64Array(FRAME);
      this.ll = 0; this.rr = 0; this.lr = 0; this.per = Math.max(1, Math.round(fs / FRAME)); this.frames = 0; const n = Math.ceil(length / FRAME / this.per) + 1; this.hi = new Float64Array(n); this.mid = new Float64Array(n);
      const bin = f => Math.min(FRAME / 2, Math.round(f / fs * FRAME)); this.h0 = bin(5000); this.h1 = bin(12000); this.m0 = bin(300); this.m1 = bin(3000);
    }
    push(L, R, n) {
      let i = 0; while (i < n) { const k = Math.min(n - i, FRAME - this.held); for (let j = 0; j < k; j++) { this.l[this.held + j] = L[i + j]; this.r[this.held + j] = R[i + j]; } this.held += k; i += k; if (this.held === FRAME) this._frame(); }
    }
    _frame() {
      const { l, r, re, im, pow } = this; let ll = 0, rr = 0, lr = 0;
      for (let i = 0; i < FRAME; i++) { const a = l[i], b = r[i]; ll += a * a; rr += b * b; lr += a * b; const j = REV[i], w = HANN[i]; re[j] = a * w; im[j] = b * w; }
      this.ll += ll; this.rr += rr; this.lr += lr; fft(re, im); let hi = 0, mid = 0; // 左を実部、右を虚部に入れて、1回で両方を調べる
      for (let k = 1; k < FRAME / 2; k++) { const m = FRAME - k, p = re[k] * re[k] + im[k] * im[k] + re[m] * re[m] + im[m] * im[m]; pow[k] += p; if (k >= this.h0 && k < this.h1) hi += p; if (k >= this.m0 && k < this.m1) mid += p; }
      const s = Math.floor(this.frames++ / this.per); this.hi[s] += hi; this.mid[s] += mid; this.held = 0;
    }
    result() {
      if (this.held > FRAME / 4 || !this.frames) { this.l.fill(0, this.held); this.r.fill(0, this.held); this._frame(); }
      const { pow, fs } = this, hz = fs / FRAME, dens = (a, b) => { const i = Math.max(1, Math.ceil(a / hz)), j = Math.min(FRAME / 2 - 1, Math.floor(b / hz)); let v = 0; for (let k = i; k <= j; k++) v += pow[k]; return j >= i ? v / (j - i + 1) : 0; };
      const bands = THIRDS.map(f => { const a = f * Math.pow(2, -1 / 6), b = f * Math.pow(2, 1 / 6); if (b > fs * 0.5) return null; const i = a / hz, j = b / hz; let v = 0; // 端の区切りは、かかっている分だけ数える
        for (let k = Math.max(1, Math.floor(i + 0.5)); k <= Math.min(FRAME / 2 - 1, Math.floor(j + 0.5)); k++) v += pow[k] * Math.max(0, Math.min(j, k + 0.5) - Math.max(i, k - 0.5)); return 10 * Math.log10(v + 1e-12); });
      // 上の方が切り落とされているか（MP3 などでよく起きる）。1kHz の間に急に小さくなる所を探す
      let cutHz = 0; const ref = dens(9000, 11000); if (ref > 1e-9) for (let f = 12000; f + 1500 < Math.min(fs / 2 - 300, 20500); f += 250) if (dens(f + 1000, f + 1500) < dens(f - 500, f) / 300 && dens(f + 1000, fs / 2 - 300) < ref / 1e4) { cutHz = f + 500; break; }
      const m = (this.ll + this.rr + 2 * this.lr) / 4, sd = (this.ll + this.rr - 2 * this.lr) / 4, one = Math.min(this.ll, this.rr) < Math.max(this.ll, this.rr) * 1e-6;
      // 高い音がまわりより目立つ瞬間（1秒ごと）。静かな所は数えない
      const nS = Math.ceil(this.frames / this.per); let sh = 0, sm = 0; for (let i = 0; i < nS; i++) { sh += this.hi[i]; sm += this.mid[i]; }
      let at = -1, best = 0; const avg = sh / (sm + 1e-12); for (let i = 0; i < nS; i++) { if (this.mid[i] + this.hi[i] < (sh + sm) / nS * 0.2) continue; const v = this.hi[i] / (this.mid[i] + sm / nS * 0.05 + 1e-12); if (v > best) { best = v; at = i; } }
      return { bands, cutHz, sideDb: 10 * Math.log10((sd + 1e-12) / (m + 1e-12)), corr: this.lr / Math.sqrt(this.ll * this.rr + 1e-12), balanceDb: 10 * Math.log10((this.ll + 1e-12) / (this.rr + 1e-12)), oneSided: one,
        mono: sd <= m * 1e-7, harshAt: at < 0 ? -1 : at * this.per * FRAME / fs, harshOverDb: at < 0 ? 0 : 10 * Math.log10((best + 1e-12) / (avg + 1e-12)) };
    }
  }
  /* いちばん大きく聞こえる3秒間の始まり（サビから聴き比べるため） */
  function loudestAt(lm) { let s = 0, best = -1, at = 0; for (let h = 0; h < lm.nHops; h++) { s += lm.hopSq[h] - (h >= 30 ? lm.hopSq[h - 30] : 0); if (s > best * 1.0005) { best = s; at = Math.max(0, h - 29); } } return at * 0.1; }

  /* ───────── フィルター ───────── */
  /* lowpass/highpass の q は普通の Q（0.7071 で平ら）。WebAudio の同じ名前の部品は dB で渡す決まりなので注意 */
  function biquadCoefs(type, f, fs, q, gainDb) {
    const w = 2 * Math.PI * clamp(f, 1, fs * 0.49) / fs, cw = Math.cos(w), sw = Math.sin(w), A = Math.pow(10, (gainDb || 0) / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lowshelf' || type === 'highshelf') {
      const al = sw / 2 * Math.SQRT2, sq = 2 * Math.sqrt(A) * al, s = type === 'lowshelf' ? 1 : -1;
      b0 = A * ((A + 1) - s * (A - 1) * cw + sq); b1 = s * 2 * A * ((A - 1) - s * (A + 1) * cw); b2 = A * ((A + 1) - s * (A - 1) * cw - sq);
      a0 = (A + 1) + s * (A - 1) * cw + sq; a1 = -s * 2 * ((A - 1) + s * (A + 1) * cw); a2 = (A + 1) + s * (A - 1) * cw - sq;
    } else {
      const al = sw / (2 * q);
      if (type === 'peaking') { b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cw; a2 = 1 - al / A; }
      else {
        a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al;
        if (type === 'lowpass') { b1 = 1 - cw; b0 = b2 = b1 / 2; }
        else if (type === 'highpass') { b1 = -(1 + cw); b0 = b2 = -b1 / 2; }
        else { b0 = al; b1 = 0; b2 = -al; } // bandpass（山の頂点が 0dB）
      }
    }
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  }
  function responseDb(coefs, f, fs) {
    const w = 2 * Math.PI * f / fs, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w), [b0, b1, b2, a1, a2] = coefs;
    const nr = b0 + b1 * c1 + b2 * c2, ni = b1 * s1 + b2 * s2, dr = 1 + a1 * c1 + a2 * c2, di = a1 * s1 + a2 * s2;
    return 10 * Math.log10(Math.max(1e-14, (nr * nr + ni * ni) / (dr * dr + di * di)));
  }
  class Biquad {
    constructor(c) { this.c = c; this.z = new Float64Array(4); }
    run(L, R, n, oL = L, oR = R) {
      const [b0, b1, b2, a1, a2] = this.c, z = this.z;
      let p = z[0], q = z[1];
      for (let i = 0; i < n; i++) { const x = L[i], y = b0 * x + p; p = b1 * x - a1 * y + q; q = b2 * x - a2 * y; oL[i] = y; }
      z[0] = p; z[1] = q; p = z[2]; q = z[3];
      for (let i = 0; i < n; i++) { const x = R[i], y = b0 * x + p; p = b1 * x - a1 * y + q; q = b2 * x - a2 * y; oR[i] = y; }
      z[2] = p; z[3] = q;
    }
  }

  /*
   * 目立つ音だけを抑える部品。
   * 「大きい」と「まわりより目立つ」の両方を満たした瞬間だけ、その帯域を下げる。
   * 下げる量が 0 のときは入ってきた音をそのまま出す式なので、小さい音を持ち上げることはない。
   */
  class Tamer {
    constructor(fs, t) {
      this.t = t; this.shelf = t.type === 'shelf'; this.q = t.q || SQRT_HALF; this.w = Math.tan(Math.PI * Math.min(t.f, fs * 0.45) / fs);
      this.det = new Biquad(biquadCoefs(this.shelf ? 'highpass' : 'bandpass', t.f, fs, this.q)); this.ref = new Biquad(biquadCoefs('highpass', 150, fs, SQRT_HALF));
      const co = ms => 1 - Math.exp(-BLOCK / (ms / 1000 * fs)); this.at = co(2); this.rl = co(45); this.ra = co(30);
      this.e = 0; this.r = 0; this.s = new Float64Array(4); this.m = [1, 0, 0];
      this.slope = 1 - 1 / Math.max(1, t.ratio); this.maxDb = 0; this.active = 0; this.blocks = 0;
      this.dL = new Float64Array(CHUNK); this.dR = new Float64Array(CHUNK); this.fL = new Float64Array(CHUNK); this.fR = new Float64Array(CHUNK);
    }
    run(L, R, n) {
      const { dL, dR, fL, fR, s, t, slope } = this; if (t.max < 0.01) return;
      this.det.run(L, R, n, dL, dR); this.ref.run(L, R, n, fL, fR);
      const kFix = 1 / this.q;
      for (let b = 0; b < n; b += BLOCK) {
        const e = Math.min(n, b + BLOCK), len = e - b; let el = 0, er = 0, rl = 0, rr = 0;
        for (let i = b; i < e; i++) { el += dL[i] * dL[i]; er += dR[i] * dR[i]; rl += fL[i] * fL[i]; rr += fR[i] * fR[i]; }
        const band = Math.max(el, er) / len, all = Math.max(rl, rr) / len;
        this.e += (band - this.e) * (band > this.e ? this.at : this.rl); this.r += (all - this.r) * this.ra;
        const lv = 10 * Math.log10(this.e + 1e-15), rf = 10 * Math.log10(this.r + 1e-15);
        const x = Math.min(lv - t.over, lv - rf - t.rel), knee = 6;
        const o = x <= -knee / 2 ? 0 : x >= knee / 2 ? x : (x + knee / 2) * (x + knee / 2) / (2 * knee);
        const want = o * slope, cut = want <= 0 ? 0 : t.max * (1 - Math.exp(-want / t.max)); // 上限へなめらかに近づける
        this.blocks++; if (cut > 0.5) this.active++; if (cut > this.maxDb) this.maxDb = cut;
        const A = Math.pow(10, -cut / 40), g = this.shelf ? this.w * Math.sqrt(A) : this.w, k = this.shelf ? kFix : kFix / A;
        const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
        const n0 = this.shelf ? A * A : 1, n1 = this.shelf ? k * (1 - A) * A : k * (A * A - 1), n2 = this.shelf ? 1 - A * A : 0;
        const [m0, m1, m2] = this.m, d0 = (n0 - m0) / len, d1 = (n1 - m1) / len, d2 = (n2 - m2) / len;
        for (let c = 0; c < 2; c++) {
          const d = c ? R : L; let p = s[c * 2], q = s[c * 2 + 1], x0 = m0, x1 = m1, x2 = m2;
          for (let i = b; i < e; i++) {
            const v0 = d[i], v3 = v0 - q, v1 = a1 * p + a2 * v3, v2 = q + a2 * p + a3 * v3; p = 2 * v1 - p; q = 2 * v2 - q;
            x0 += d0; x1 += d1; x2 += d2; d[i] = x0 * v0 + x1 * v1 + x2 * v2;
          }
          s[c * 2] = p; s[c * 2 + 1] = q;
        }
        this.m = [n0, n1, n2];
      }
    }
  }

  /* 全体の強弱をゆるく整える（左右同じ量なので、定位が動かない） */
  class Compressor {
    constructor(fs, c) {
      this.c = c; this.slope = 1 - 1 / Math.max(1, c.ratio); const co = s => 1 - Math.exp(-BLOCK / (s * fs));
      this.at = co(c.attack); this.rl = co(c.release); this.det = co(0.005); this.e = 0; this.gr = 0; this.g = 1;
    }
    run(L, R, n) {
      if (this.slope < 1e-4) return; const { threshold: th, knee } = this.c;
      for (let b = 0; b < n; b += BLOCK) {
        const e = Math.min(n, b + BLOCK), len = e - b; let el = 0, er = 0;
        for (let i = b; i < e; i++) { el += L[i] * L[i]; er += R[i] * R[i]; }
        this.e += (Math.max(el, er) / len - this.e) * this.det;
        const x = 10 * Math.log10(this.e + 1e-15) - th, o = x <= 0 ? 0 : x < knee ? x * x / (2 * knee) : x - knee / 2, want = o * this.slope;
        this.gr += (want - this.gr) * (want > this.gr ? this.at : this.rl);
        const to = Math.pow(10, -this.gr / 20), d = (to - this.g) / len; let g = this.g;
        for (let i = b; i < e; i++) { g += d; L[i] *= g; R[i] *= g; } this.g = to;
      }
    }
  }

  /* 倍音を足す。2倍の細かさで計算して、耳ざわりな折り返しを防ぐ。31サンプル遅れるので呼ぶ側で合わせる */
  const SAT_TAPS = 63, SAT_DELAY = (SAT_TAPS - 1) / 2;
  const HB = (() => { // 半分の帯域だけ通す係数（中心以外は1つおきに0）
    const c = new Float64Array(SAT_TAPS), m = SAT_DELAY; let sum = 0;
    for (let i = 0; i < SAT_TAPS; i++) { const t = i - m, r = t / (m + 1); c[i] = (t === 0 ? 0.5 : Math.sin(Math.PI * t / 2) / (Math.PI * t)) * bessel0(7.5 * Math.sqrt(1 - r * r)) / bessel0(7.5); if (t !== 0 && t % 2 === 0) c[i] = 0; if (t !== 0) sum += c[i]; }
    for (let i = 0; i < SAT_TAPS; i++) if (i !== m) c[i] *= 0.5 / sum; return c;
  })();
  const HB_ODD = []; for (let i = 0; i < SAT_TAPS; i += 2) HB_ODD.push(HB[i]);
  class Saturator {
    constructor(c) {
      this.k = c; const N = 4096; this.N = N; this.lim = 4; this.tab = new Float64Array(N + 2); // f(x)-x の表。-4〜+4
      for (let i = 0; i < N + 2; i++) { const x = i / N * 2 * this.lim - this.lim; this.tab[i] = Math.tanh(c * x) / c - x; }
      this.ch = [0, 1].map(() => ({ x: new Float64Array(CHUNK + 64), ev: new Float64Array(CHUNK + 64), od: new Float64Array(CHUNK + 64) }));
    }
    shape(x) { const p = clamp((x + this.lim) / (2 * this.lim) * this.N, 0, this.N), i = p | 0, f = p - i, t = this.tab; return t[i] + (t[i + 1] - t[i]) * f; }
    run(L, R, n) {
      const T = HB_ODD.length, H = 64; // T=32
      for (let c = 0; c < 2; c++) {
        const d = c ? R : L, { x, ev, od } = this.ch[c];
        for (let i = 0; i < n; i++) x[H + i] = d[i];
        // ev：元のサンプル位置（15.5サンプル前にそろえる代わりに、整数の遅れで組む） od：その中間
        for (let i = 0; i < n; i++) {
          const at = H + i; let v = 0; for (let t = 0; t < T / 2; t++) v += HB_ODD[t] * (x[at - t] + x[at - (T - 1) + t]);
          od[at] = this.shape(2 * v); ev[at] = this.shape(x[at - 15]);
        }
        for (let i = 0; i < n; i++) {
          const at = H + i; let v = 0; for (let t = 0; t < T / 2; t++) v += HB_ODD[t] * (od[at - t] + od[at - (T - 1) + t]);
          d[i] = x[at - SAT_DELAY] + 0.5 * ev[at - 16] + v;
        }
        x.copyWithin(0, n, n + H); ev.copyWithin(0, n, n + H); od.copyWithin(0, n, n + H);
      }
    }
  }

  /* 広がり。低音の左右差は消して中央にまとめる */
  class Width {
    constructor(fs, width, monoHz) { this.w = width; this.c = monoHz ? biquadCoefs('highpass', monoHz, fs, SQRT_HALF) : [1, 0, 0, 0, 0]; this.p = 0; this.q = 0; }
    run(L, R, n) {
      const [b0, b1, b2, a1, a2] = this.c, w = this.w; let p = this.p, q = this.q;
      for (let i = 0; i < n; i++) { const m = (L[i] + R[i]) / 2, x = (L[i] - R[i]) / 2, y = b0 * x + p; p = b1 * x - a1 * y + q; q = b2 * x - a2 * y; L[i] = m + y * w; R[i] = m - y * w; }
      this.p = p; this.q = q;
    }
  }

  /** スタイルの音色だけ（強弱で変わらない部分）のフィルター。画面の点線と、実際の処理で同じものを使う */
  function styleEq(P, fs) {
    const c = []; if (P.highpass) c.push(biquadCoefs('highpass', P.highpass.f, fs, SQRT_HALF));
    if (P.lowShelf.gain) c.push(biquadCoefs('lowshelf', P.lowShelf.f, fs, 0, P.lowShelf.gain));
    if (P.lowMid.gain) c.push(biquadCoefs('peaking', P.lowMid.f, fs, P.lowMid.q, P.lowMid.gain));
    if (P.presence.gain) c.push(biquadCoefs('peaking', P.presence.f, fs, P.presence.q, P.presence.gain));
    if (P.air.gain) c.push(biquadCoefs('highshelf', P.air.f, fs, 0, P.air.gain));
    return c;
  }
  const lowpassEq = (P, fs) => (P.lowpass && P.lowpass.f < fs * 0.45 && P.lowpass.f < 19990 ? [biquadCoefs('lowpass', P.lowpass.f, fs, SQRT_HALF)] : []);
  function styleResponseDb(P, freqs, fs = 48000) {
    const cs = [...styleEq(P, fs), ...lowpassEq(P, fs)]; return Float32Array.from(freqs, f => cs.reduce((a, c) => a + responseDb(c, f, fs), 0));
  }

  /* ───────── リミッター ───────── */
  /* BLOCK ごとの山の高さから、下げる量を決める。先を見て下げ始めるので、山を切り落とさない */
  function limiterGains(peaks, gain, ceil, fs, lookMs, relMs, out, tmp) {
    const nB = peaks.length, la = Math.max(2, Math.round(lookMs / 1000 * fs / BLOCK)), rel = 1 - Math.exp(-BLOCK / (relMs / 1000 * fs));
    let r = 1; for (let b = 0; b < nB; b++) { const p = peaks[b] * gain, d = p > ceil ? ceil / p : 1; r += (1 - r) * rel; if (d < r) r = d; out[b] = r; }
    // 先読み分の最小値
    const W = la + 2, dq = new Int32Array(W + 1); let h = 0, t = 0; const Q = W + 1;
    for (let j = 0; j < nB + W - 1; j++) {
      if (j < nB) { while (t > h && out[dq[(t - 1) % Q]] >= out[j]) t--; dq[t++ % Q] = j; }
      const s = j - W + 1; if (s >= 0) { while (dq[h % Q] < s) h++; tmp[s] = out[dq[h % Q]]; }
    }
    // 2回ならして角を取る（長さの合計が先読みと同じなので、山には必ず間に合う）
    const l1 = (la >> 1) + 1, l2 = la - (la >> 1) + 1;
    for (const [len, a, b] of [[l1, tmp, out], [l2, out, tmp]]) { let s = len * a[0]; for (let i = 0; i < nB; i++) { s += a[i] - (i >= len ? a[i - len] : a[0]); b[i] = s / len; } }
    out.set(tmp.subarray(0, nB)); return out;
  }

  /* ───────── まとめ役 ───────── */
  /*
   * io … { read(開始,長さ) → [L,R]（Promise）, write(開始,[L,R]), tick()（Promise。ほかの用事を先に通す）, progress(0〜1), cancelled() }
   */
  async function step(io, p) { if (io.progress) io.progress(p); if (io.tick) await io.tick(); if (io.cancelled && io.cancelled()) throw new Cancelled(); }

  /** 曲を測るだけ（何も変えない） */
  async function analyze(io, { length, fs }) {
    const lm = new LoudnessMeter(fs, length), tp = new TruePeakMeter(), sp = new SpectrumMeter(fs, length); let first = -1, last = -1; const quiet = dbToGain(-60);
    for (let s = 0; s < length; s += CHUNK) {
      const n = Math.min(CHUNK, length - s); await step(io, s / length); const [L, R] = await io.read(s, n);
      lm.push(L, R, n); tp.push(L, R, n); sp.push(L, R, n);
      if (first < 0) for (let i = 0; i < n; i++) if (Math.abs(L[i]) > quiet || Math.abs(R[i]) > quiet) { first = s + i; break; }
      for (let i = n - 1; i >= 0; i--) if (Math.abs(L[i]) > quiet || Math.abs(R[i]) > quiet) { last = s + i; break; }
    }
    const peak = tp.finish(); if (io.progress) io.progress(1); const lufs = lm.lufs;
    return { lufs, lra: lm.lra, tpDb: gainToDb(peak), spDb: gainToDb(tp.sp), fullScale: tp.over, silent: lufs <= -69.9 || first < 0,
      headSec: first < 0 ? length / fs : first / fs, tailSec: last < 0 ? length / fs : (length - 1 - last) / fs, seconds: length / fs, ...sp.result(), loudAt: loudestAt(lm) };
  }

  /**
   * 仕上げる。P は MASTER_TUNING.resolve() の結果、eq は手動EQ [{type,f,q,gain}]。
   * srcLufs は analyze() の値。返り値の reached が false なら、目標の音量まで上げると不自然になる曲。
   */
  async function master(io, { length, fs, P, eq = [], srcLufs, engine: E }) {
    if (!length) throw new Error('empty');
    if (!(srcLufs > -69.9)) { // 無音。持ち上げるとノイズだけになるので、そのまま返す
      for (let s = 0; s < length; s += CHUNK) { const n = Math.min(CHUNK, length - s); await step(io, s / length); const [L, R] = await io.read(s, n); await io.write(s, [Float32Array.from(L), Float32Array.from(R)]); }
      return { lufs: -70, tpDb: -180, lra: 0, target: P.lufs, ceilingDb: P.ceilingDb, reached: false, silent: true, tame: [], limitDb: 0, limitMaxDb: 0, passes: 1 };
    }
    const stages = [...styleEq(P, fs).map(c => new Biquad(c)), ...eq.filter(b => b.gain).map(b => new Biquad(biquadCoefs(b.type, b.f, fs, b.q, b.gain)))];
    const tamers = P.tame.map(t => new Tamer(fs, t)); stages.push(...tamers, ...lowpassEq(P, fs).map(c => new Biquad(c)));
    const sat = P.drive > 0.0005 ? new Saturator(E.satScale * Math.sqrt(P.drive)) : null; if (sat) stages.push(sat);
    stages.push(new Compressor(fs, P.comp), new Width(fs, P.width, P.bassMonoHz));
    const lat = sat ? SAT_DELAY : 0, nB = Math.ceil(length / BLOCK);

    // 1周目：音色と強弱。仕上げの音量はまだ決めない
    const pre = [new Float32Array(length), new Float32Array(length)], peaks = new Float32Array(nB), energy = new Float32Array(nB);
    const L = new Float64Array(CHUNK), R = new Float64Array(CHUNK), g0 = dbToGain(E.refLufs - srcLufs), total = length + lat;
    for (let s = 0; s < total; s += CHUNK) {
      const n = Math.min(CHUNK, total - s), have = Math.max(0, Math.min(n, length - s)); await step(io, s / total * 0.6);
      L.fill(0); R.fill(0); if (have) { const [a, b] = await io.read(s, have); for (let i = 0; i < have; i++) { L[i] = a[i] * g0; R[i] = b[i] * g0; } }
      for (const st of stages) st.run(L, R, n);
      for (let i = Math.max(0, lat - s); i < n; i++) { const o = s + i - lat; pre[0][o] = L[i]; pre[1][o] = R[i]; }
    }
    const lm = new LoudnessMeter(fs, length), sp = new SpectrumMeter(fs, length);
    for (let s = 0; s < length; s += CHUNK) {
      await step(io, 0.6 + s / length * 0.1); const n = Math.min(CHUNK, length - s), a = pre[0].subarray(s, s + n), b = pre[1].subarray(s, s + n); lm.push(a, b, n, energy); sp.push(a, b, n);
      for (let i = 0; i < n; i++) { const x = Math.max(Math.abs(a[i]), Math.abs(b[i])), k = (s + i) / BLOCK | 0; if (x > peaks[k]) peaks[k] = x; }
    }
    const preLufs = lm.lufs; let targetNow = P.lufs, ceilDb = P.ceilingDb - E.tpMarginDb - 0.05;
    const gains = new Float32Array(nB), tmp = new Float32Array(nB), hopSq = new Float64Array(lm.nHops);
    const estimate = gDb => { // この音量で通したら、どんな大きさになるか（実際の音は作らずに見積もる）
      limiterGains(peaks, dbToGain(gDb), dbToGain(ceilDb), fs, E.lookaheadMs, P.releaseMs, gains, tmp);
      hopSq.fill(0); const g2 = Math.pow(10, gDb / 10); let hard = 0; const lim = dbToGain(-P.limitMaxDb);
      for (let b = 0; b < nB; b++) { const h = Math.floor(b * BLOCK / lm.hop); if (h < lm.nHops) hopSq[h] += energy[b] * gains[b] * gains[b] * g2; if (gains[b] < lim) hard++; }
      return { lufs: integrated(hopSq, lm.nHops, lm.hop, length), tooHard: hard > nB * 0.05 };
    };
    const gHi = clamp(P.lufs - preLufs + P.limitMaxDb + 3, -60, E.maxGainDb);
    const solve = () => { // 目標の音量になる上げ幅を探す。capped は、目標まで上げると抑えすぎになる曲
      let lo = clamp(targetNow - preLufs - 1, -60, E.maxGainDb), hi = Math.max(lo, gHi), capped = true;
      for (let k = 0; k < 16 && hi - lo > 0.004; k++) { const mid = (lo + hi) / 2, r = estimate(mid); if (r.tooHard) hi = mid; else if (r.lufs < targetNow) lo = mid; else { hi = mid; capped = false; } }
      return { gDb: lo, capped };
    };
    // リミッターに引っかかりそうな所だけ、サンプルの間の山も調べる
    const gate = dbToGain(ceilDb - solve().gDb - 1) * 0.5, near = gate * 1.7;
    for (let s = 0; s < length; s += CHUNK) {
      await step(io, 0.7 + s / length * 0.1); const e = Math.min(length - 1, s + CHUNK);
      for (let c = 0; c < 2; c++) { const d = pre[c]; for (let i = s; i < e; i++) {
        if (Math.abs(d[i]) < gate && Math.abs(d[i + 1]) < gate) continue;
        const k = i / BLOCK | 0, k2 = (i + 1) / BLOCK | 0; if (roughMax(d, i) < peaks[k] * ROUGH) continue;
        let m = interpMax(d, i, K4); if (m > near) m = Math.max(m, interpMax(d, i, K8), interpMax(d, i, K4F)); if (m > peaks[k]) peaks[k] = m; if (m > peaks[k2]) peaks[k2] = m;
      } }
    }
    let res, passes = 0, capped = false, trim = 0;
    for (;;) {
      const found = solve(), gDb = found.gDb; capped = found.capped;
      estimate(gDb); passes++;
      const g = dbToGain(gDb + trim), m2 = new LoudnessMeter(fs, length), tp = new TruePeakMeter(); let last = gains[0];
      for (let s = 0; s < length; s += CHUNK) {
        await step(io, Math.min(0.99, 0.8 + (passes - 1) * 0.07 + s / length * 0.12)); const n = Math.min(CHUNK, length - s), a = new Float32Array(n), b = new Float32Array(n), x = pre[0], y = pre[1];
        for (let i = 0; i < n; i += BLOCK) { const e = Math.min(n, i + BLOCK), to = gains[(s + i) / BLOCK | 0], d = (to - last) / (e - i); for (let j = i; j < e; j++) { last += d; a[j] = x[s + j] * last * g; b[j] = y[s + j] * last * g; } last = to; }
        m2.push(a, b, n); tp.push(a, b, n); await io.write(s, [a, b]);
      }
      const tpDb = gainToDb(tp.finish()), lufs = m2.lufs, over = tpDb - (P.ceilingDb - E.tpMarginDb), off = P.lufs - lufs;
      res = { lufs, tpDb, lra: m2.lra };
      if (over <= 0 && (capped || trim || Math.abs(off) < 0.08 || passes >= 4)) break;
      if (passes >= 4) { trim -= over + 0.01; continue; } // 何度やっても天井をわずかに超える曲は、最後に全体を下げて必ず収める
      if (over > 0) ceilDb -= over + 0.03; if (!capped) targetNow += off;
    }
    let deep = 1; for (let b = 0; b < nB; b++) if (gains[b] < deep) deep = gains[b];
    const sorted = Float32Array.from(gains).sort(), p95 = sorted[Math.floor(nB * 0.05)];
    if (io.progress) io.progress(1);
    return { ...res, target: P.lufs, ceilingDb: P.ceilingDb, reached: Math.abs(res.lufs - P.lufs) <= 0.3, silent: false, passes, bands: sp.result().bands,
      limitDb: -gainToDb(p95), limitMaxDb: -gainToDb(deep),
      tame: tamers.map(t => ({ key: t.t.key || 'harsh', f: t.t.f, maxDb: t.maxDb, share: t.blocks ? t.active / t.blocks : 0 })) };
  }

  /* ───────── WAV の書き出し ───────── */
  function wavHeader(frames, fs, bits, ch = 2) {
    const v = new DataView(new ArrayBuffer(44)), data = frames * ch * bits / 8, str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + data, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
    v.setUint32(24, fs, true); v.setUint32(28, fs * ch * bits / 8, true); v.setUint16(32, ch * bits / 8, true); v.setUint16(34, bits, true); str(36, 'data'); v.setUint32(40, data, true);
    return new Uint8Array(v.buffer);
  }
  /* 16bit のときの、ごく小さい雑音（ディザ）。毎回同じ並びにして、同じ曲なら同じファイルになるようにする */
  function makeDither(seed = 0x2f6e2b1) { let s = seed >>> 0; const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; return () => r() + r() - 1; }
  function encodePcm(L, R, bits, dither) {
    const n = L.length;
    if (bits === 16) { const o = new Int16Array(n * 2); for (let i = 0; i < n; i++) { o[i * 2] = clamp(Math.round(L[i] * 32768 + dither()), -32768, 32767); o[i * 2 + 1] = clamp(Math.round(R[i] * 32768 + dither()), -32768, 32767); } return new Uint8Array(o.buffer); }
    const o = new Uint8Array(n * 6); let p = 0;
    for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) { const v = clamp(Math.round((c ? R : L)[i] * 8388608), -8388608, 8388607); o[p++] = v & 255; o[p++] = (v >> 8) & 255; o[p++] = (v >> 16) & 255; }
    return o;
  }

  /* ───────── ファイルの kHz を読む ───────── */
  /* ブラウザの読み込みは端末の kHz に勝手に合わせてしまうので、先にファイルの頭から本当の値を読む。分からなければ 0 */
  function sniffSampleRate(u8) {
    const n = u8.length, v = new DataView(u8.buffer, u8.byteOffset, n), tag = (o, s) => { if (o < 0 || o + s.length > n) return false; for (let i = 0; i < s.length; i++) if (u8[o + i] !== s.charCodeAt(i)) return false; return true; };
    if (n < 16) return 0;
    if ((tag(0, 'RIFF') || tag(0, 'RF64')) && tag(8, 'WAVE')) { for (let o = 12; o + 16 <= n;) { if (tag(o, 'fmt ')) return v.getUint32(o + 12, true); const z = v.getUint32(o + 4, true); o += 8 + z + (z & 1); } return 0; }
    if (tag(0, 'FORM') && (tag(8, 'AIFF') || tag(8, 'AIFC'))) { for (let o = 12; o + 26 <= n;) { if (tag(o, 'COMM')) { const e = v.getUint16(o + 16) & 0x7fff; return Math.round(v.getUint32(o + 18) * Math.pow(2, e - 16383 - 31)); } const z = v.getUint32(o + 4); o += 8 + z + (z & 1); } return 0; }
    if (tag(0, 'OggS')) { for (let o = 27; o < Math.min(n - 16, 400); o++) { if (tag(o, 'OpusHead')) return 48000; if (u8[o] === 1 && tag(o + 1, 'vorbis')) return v.getUint32(o + 12, true); if (u8[o] === 0x7f && tag(o + 1, 'FLAC')) { const q = o + 9 + 4 + 4 + 10; return (u8[q] << 12) | (u8[q + 1] << 4) | (u8[q + 2] >> 4); } } return 0; }
    if (tag(4, 'ftyp')) {
      const walk = (s, e) => { for (let o = s; o + 8 <= e;) { let z = v.getUint32(o), h = 8; if (z === 1 && o + 16 <= e) { z = v.getUint32(o + 8) * 4294967296 + v.getUint32(o + 12); h = 16; } if (z === 0) z = e - o; if (z < h) return 0;
        const end = Math.min(e, o + z); let r = 0;
        if (['moov', 'trak', 'mdia', 'minf', 'stbl'].some(t => tag(o + 4, t))) r = walk(o + h, end);
        else if (tag(o + 4, 'stsd')) r = walk(o + h + 8, end);
        else if (['mp4a', 'alac', 'fLaC', 'Opus'].some(t => tag(o + 4, t)) && o + 36 <= n) r = v.getUint16(o + 32);
        if (r) return r; o += z; } return 0; };
      return walk(0, n);
    }
    let o = 0; if (tag(0, 'ID3')) o = 10 + ((u8[6] & 127) << 21 | (u8[7] & 127) << 14 | (u8[8] & 127) << 7 | (u8[9] & 127));
    if (tag(o, 'fLaC')) { const q = o + 8 + 10; return q + 3 <= n ? (u8[q] << 12) | (u8[q + 1] << 4) | (u8[q + 2] >> 4) : 0; }
    for (const end = Math.min(n - 4, o + 65536); o < end; o++) {
      if (u8[o] !== 0xff || (u8[o + 1] & 0xe0) !== 0xe0) continue; const b = u8[o + 1], idx = (u8[o + 2] >> 2) & 3;
      if ((b & 0xf6) === 0xf0) { const r = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000][(u8[o + 2] >> 2) & 15]; if (r) return r; continue; } // AAC（ADTS）
      const ver = (b >> 3) & 3, layer = (b >> 1) & 3, br = u8[o + 2] >> 4; if (ver === 1 || layer === 0 || idx === 3 || br === 0 || br === 15) continue;
      return [44100, 48000, 32000][idx] / (ver === 3 ? 1 : ver === 2 ? 2 : 4);
    }
    return 0;
  }

  /** 聴き比べの音量。大きい方を小さい方まで下げる（上げると音が割れるため） */
  function matchGainsDb(origLufs, masterLufs) {
    if (!(origLufs > -69.9) || !(masterLufs > -69.9)) return { original: 0, master: 0 };
    const t = Math.min(origLufs, masterLufs); return { original: t - origLufs, master: t - masterLufs };
  }

  const api = { BLOCK, CHUNK, THIRDS, SpectrumMeter, Cancelled, LoudnessMeter, TruePeakMeter, Tamer, Saturator, SAT_DELAY, biquadCoefs, responseDb, styleResponseDb, limiterGains, analyze, master, wavHeader, makeDither, encodePcm, sniffSampleRate, matchGainsDb, dbToGain, gainToDb };
  root.MASTER_DSP = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
