/* ════════════════════════════════════════════════════════════════
   歌詞テロップ生成ツール：時刻合わせの頭脳（画面にさわらない部分だけ）

   ・画面（index.html）と、解析を裏で走らせる Worker の両方から読む。node のテストからも読める。
   ・正しい歌詞の文字は絶対に書き換えない。AI の聞き取りは「いつ歌ったか」を知るためだけに使う。
   ・時刻に自信がない行は conf:'check' と理由（why）を必ず返す。画面はそれを隠さず見せること。
   ・同じ入力なら同じ答え。外との通信はしない。
════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LyricTiming = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
'use strict';

/* ════ 1. 歌詞の行を読む（[Verse] などのタグを分ける） ════ */
const SECTION_JA = 'イントロ|前奏|アウトロ|後奏|間奏|サビ|大サビ|落ちサビ|ラスサビ|ラストサビ|[A-DＡ-Ｄa-d]メロ|ブリッジ|フック|ソロ|Cメロ';
const SECTION_EN = 'intro|outro|verse|pre[- ]?chorus|post[- ]?chorus|chorus|final chorus|last chorus|hook|bridge|interlude|instrumental|refrain|breakdown|break|drop|build[- ]?up|solo|guitar solo|rap|end|ending|fade[- ]?out';
const RE_SECTION = new RegExp('^\\s*(?:' + SECTION_JA + '|' + SECTION_EN + ')\\s*[0-9０-９]*\\s*(?:[:：].*)?$', 'i');
const RE_BRACKET_LINE = /^\s*[\[［]([^\]］]*)[\]］]\s*$/;
const RE_BRACKETS = /[\[［][^\]］]*[\]］]/g;

/**
 * 歌詞の1行を「字幕に出す文字」と「区切りのタグ」に分ける。
 * Suno の歌詞は [Verse 1] や [Chorus: powerful] のように角かっこで指示を書く決まりなので、角かっこは字幕に出さない。
 * 丸かっこは「(Oh yeah)」のように実際に歌うことが多いので、(Chorus) のような区切りの名前のときだけタグとみなす。
 */
function splitTag(raw) {
  const s = String(raw == null ? '' : raw);
  const t = s.trim();
  if (!t) return { tag: null, text: s };
  let m = t.match(RE_BRACKET_LINE);
  if (m) return { tag: m[1].trim() || '区切り', text: '' };
  m = t.match(/^[（(【〔]\s*([^）)】〕]*?)\s*[）)】〕]$/);
  if (m && RE_SECTION.test(m[1])) return { tag: m[1], text: '' };
  m = t.match(/^(.*?)\s*[:：]$/);
  if (m && RE_SECTION.test(m[1])) return { tag: m[1], text: '' };
  // かっこ無しは、歌詞の言葉と取り違えない日本語の区切り名と「Verse 1」の形だけ
  if (new RegExp('^(?:' + SECTION_JA + ')\\s*[0-9０-９]*$').test(t) || /^(?:verse|chorus|bridge|hook)\s*[0-9]+$/i.test(t)) return { tag: t, text: '' };
  RE_BRACKETS.lastIndex = 0;
  if (RE_BRACKETS.test(s)) {
    RE_BRACKETS.lastIndex = 0;
    const text = s.replace(RE_BRACKETS, ' ').replace(/[ 　]{2,}/g, ' ').trim();
    return { tag: null, text: text };
  }
  return { tag: null, text: s };
}

/* ════ 2. 照合の単位に分ける ════
   日本語は1文字ずつ、英語は1単語ずつ。英語を1文字ずつ比べると、関係のない単語でも文字がたまたま一致してしまう。 */

// 歌詞によく出る漢字の読み。ひらがなで書いた歌詞（読みを Suno に正しく歌わせるための書き方）と、
// AI が漢字で聞き取った結果を同じものとして比べるため。両方に同じ置きかえをかけるので、読みが違っても害はない。
const YOMI_SRC = '君きみ 僕ぼく 私わたし 俺おれ 貴方あなた 誰だれ 何なに 今日きょう 明日あした 昨日きのう 今いま 夜よる 朝あさ 昼ひる 夕ゆう 夢ゆめ 空そら 海うみ 星ほし 月つき 太陽たいよう 光ひかり 影かげ 風かぜ 雨あめ 雪ゆき 花はな 桜さくら 春はる 夏なつ 秋あき 冬ふゆ 声こえ 歌うた 音おと 心こころ 胸むね 手て 目め 瞳ひとみ 涙なみだ 顔かお 指ゆび 背中せなか 愛あい 恋こい 想おも 思おも 願ねが 祈いの 笑わら 泣な 歩ある 走はし 飛と 見み 聞き 聴き 言い 会あ 逢あ 知し 忘わす 覚おぼ 信しん 待ま 探さが 抱だ 触ふ 届とど 伸の 叫さけ 呼よ 眠ねむ 生い 死し 消き 変か 始はじ 終お 続つづ 止と 動うご 開あ 閉と 閉じと 落お 上あ 下した 前まえ 後うし 中なか 外そと 奥おく 遠とお 近ちか 高たか 深ふか 強つよ 弱よわ 長なが 短みじか 新あたら 古ふる 白しろ 黒くろ 赤あか 青あお 色いろ 街まち 町まち 道みち 部屋へや 窓まど 扉とびら 鍵かぎ 駅えき 橋はし 川かわ 山やま 森もり 鳥とり 猫ねこ 犬いぬ 人ひと 一人ひとり 二人ふたり 世界せかい 時間じかん 時とき 日ひ 季節きせつ 永遠えいえん 言葉ことば 約束やくそく 名前なまえ 写真しゃしん 手紙てがみ 記憶きおく 傷きず 痛いた 嘘うそ 本当ほんとう 本ほん 理由りゆう 意味いみ 場所ばしょ 自分じぶん 未来みらい 過去かこ 最後さいご 最初さいしょ 大丈夫だいじょうぶ 全部ぜんぶ 少すこ 優やさ 寂さび 淋さび 悲かな 嬉うれ 楽たの 苦くる 切せつ 静しず 輝かがや 揺ゆ 燃も 溶と 重かさ 繋つな 離はな 隣となり 側そば 傍そば 瞬間しゅんかん 出で 行い 来き 帰かえ 踊おど 奏かな 響ひび 描えが 繰く 返かえ 限かぎ 果は 回まわ 残のこ 駆か 抜ぬ 登のぼ 坂さか 映うつ 水みず 溜た 込こ 決き 進すす 向む 働はたら 晩ばん 帰かえ 傘かさ 靴くつ 追お 逃に 捨す 拾ひろ 選えら 迷まよ 転ころ 立た 座すわ 渡わた 越こ 超こ 叶かな 誓ちか 守まも 壊こわ 失うしな 奪うば 許ゆる 隠かく 鳴な 吹ふ 降ふ 積つ 散ち 咲さ 枯か 照て 染そ 濡ぬ 乾かわ 温あたた 熱あつ 寒さむ 涼すず 甘あま 辛つら 儚はかな 遥はる 彼方かなた 欠片かけら 狭せま 広ひろ 低ひく 早はや 速はや 遅おそ 近ちか 丸まる 真まこと 黙だま 語かた 話はな 笑顔えがお 頬ほお 髪かみ 肩かた 腕うで 足あし 膝ひざ 唇くちびる 耳みみ 鼓動こどう 魂たましい 神かみ 悪わる 良い 好す 嫌きら 会い 金かね 車くるま 船ふね 旅たび 地図ちず 鏡かがみ 炎ほのお 波なみ 砂すな 石いし 雲くも 虹にじ 霧きり 闇やみ 銀ぎん 夕日ゆうひ 朝日あさひ 夏休なつやす 友とも 友達ともだち 家族かぞく 母はは 父ちち 子供こども 大人おとな 奇跡きせき 希望きぼう 自由じゆう 勇気ゆうき 孤独こどく 幸しあわ 運命うんめい 物語ものがたり 魔法まほう 音楽おんがく 夜明よあ 夜空よぞら 夜風よかぜ 夕焼ゆうや 夕暮ゆうぐ 今夜こんや 毎日まいにち 毎朝まいあさ 明あ 温ぬく 暖あたた 冷つめ 息いき 命いのち 灯ともしび 灯り あかり';
const YOMI = (function () {
  const m = new Map();
  const toks = YOMI_SRC.split(/\s+/);
  for (const w of toks) { const k = w.match(/^([一-鿿々]+(?:り|じ)?)([ぁ-ん]+)$/); if (k) m.set(k[1], k[2]); }
  m.set('灯り', 'あかり'); m.set('閉じ', 'とじ'); m.set('一つ', 'ひとつ'); m.set('二つ', 'ふたつ');
  return m;
})();
const YOMI_MAX = 3;

const isLatin = c => /[a-z0-9'’]/.test(c);
const isKana = c => /[ぁ-ゖー]/.test(c);
const isWordCh = c => /[ぁ-ゖー一-鿿々〆a-z0-9'’À-ɏͰ-ϿЀ-ӿ가-힣ᄀ-ᇿ]/i.test(c);

// 1文字あたりの拍（モーラ）のめやす。漢字は平均すると2拍弱
function moraOf(c) {
  if (/[ぁぃぅぇぉゃゅょゎ]/.test(c)) return 0.15;
  if (isKana(c)) return 1;
  if (/[가-힣]/.test(c)) return 1;
  return 1.8;
}
function syllables(w) {
  const g = w.replace(/['’]/g, '').replace(/e$/, '').match(/[aeiouy]+/g);
  return Math.max(1, g ? g.length : 1);
}

/** 文字列 → [{s:照合用の文字, lat:英単語か, w:照合の重み, m:拍数, i:元の位置, e:元の終わり}] */
function toUnits(text) {
  const src = String(text || '');
  const cs = [];   // 正規化した1文字ずつ
  for (let i = 0; i < src.length;) {
    const cp = src.codePointAt(i), ch = String.fromCodePoint(cp), len = ch.length;
    let n = ch.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, k => String.fromCharCode(k.charCodeAt(0) - 0x60));
    if (n === '’') n = "'";
    for (const c of n) cs.push({ c: c, i: i, e: i + len });
    i += len;
  }
  const out = [];
  for (let k = 0; k < cs.length;) {
    const c = cs[k].c;
    if (!isWordCh(c)) { k++; continue; }
    if (isLatin(c)) {
      let j = k, w = '';
      while (j < cs.length && isLatin(cs[j].c)) { w += cs[j].c; j++; }
      const s = w.replace(/'/g, '');
      if (s) { const sy = /^[0-9]+$/.test(s) ? s.length * 2 : syllables(w); out.push({ s: s, lat: true, w: Math.max(1, sy), m: sy * 1.25, i: cs[k].i, e: cs[j - 1].e }); }
      k = j; continue;
    }
    let hit = null;
    if (/[一-鿿々]/.test(c)) {
      for (let L = Math.min(YOMI_MAX, cs.length - k); L >= 1 && !hit; L--) {
        let key = ''; for (let z = 0; z < L; z++) key += cs[k + z].c;
        const y = YOMI.get(key); if (y) hit = { L: L, y: y };
      }
    }
    if (hit) {   // 読みに置きかえ。元の位置は比例で割り当てる
      const y = Array.from(hit.y);
      for (let z = 0; z < y.length; z++) {
        const a = k + Math.min(hit.L - 1, Math.floor(z * hit.L / y.length));
        out.push({ s: y[z], lat: false, w: 1, m: moraOf(y[z]), i: cs[a].i, e: cs[a].e, sub: (z * hit.L / y.length) % 1 });
      }
      k += hit.L; continue;
    }
    out.push({ s: c, lat: false, w: 1, m: moraOf(c), i: cs[k].i, e: cs[k].e });
    k++;
  }
  return out;
}
const sumM = (u, a, b) => { let s = 0; for (let i = a || 0; i < (b == null ? u.length : b); i++) s += u[i].m; return s; };
const sumW = u => { let s = 0; for (const x of u) s += x.w; return s; };

const DAKU = {}; 'かがきぎくぐけげこごさざしじすずせぜそぞただちぢつづてでとどはばひびふぶへべほぼはぱひぴふぷへぺほぽあぁいぃうぅえぇおぉやゃゆゅよょつっ'.match(/../g).forEach(p => { DAKU[p] = 1; DAKU[p[1] + p[0]] = 1; });
const NEAR = { 'はわ': 1, 'わは': 1, 'をお': 1, 'おを': 1, 'へえ': 1, 'えへ': 1, 'ずづ': 1, 'づず': 1, 'じぢ': 1, 'ぢじ': 1 };
function lev(a, b) {
  const n = b.length; let p = []; for (let j = 0; j <= n; j++) p[j] = j;
  for (let i = 1; i <= a.length; i++) { let d = p[0]; p[0] = i; for (let j = 1; j <= n; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } }
  return p[n];
}
// 日本語として聴いている AI が、かけ声の英語を書くときの形。くらべるためだけに使い、字幕の文字は変えない
const INTERJ = { oh: 'おー おお', ah: 'あー ああ', yeah: 'いえー いえい', hey: 'へい へー', baby: 'べいびー べいべー', hello: 'はろー', wow: 'わお', no: 'のー', go: 'ごー', hi: 'はい', bye: 'ばい', la: 'ら', woo: 'うー' };
const _sim = new Map();
/** 2つの単位の近さ 0〜1。0 は「別のもの」 */
function sim(a, b) {
  if (a.s === b.s) return 1;
  if (a.lat !== b.lat) return 0;
  if (a.lat) {
    const k = a.s < b.s ? a.s + ' ' + b.s : b.s + ' ' + a.s; let v = _sim.get(k);
    if (v === undefined) { const r = 1 - lev(a.s, b.s) / Math.max(a.s.length, b.s.length); v = r >= 0.6 ? r : 0; if (_sim.size > 20000) _sim.clear(); _sim.set(k, v); }
    return v;
  }
  const p = a.s + b.s;
  return NEAR[p] ? 0.9 : DAKU[p] ? 0.6 : 0;
}

/* ════ 3. 音から「声の出入り」を調べる ════ */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, cosT = fft.c[len] || (fft.c[len] = Float64Array.from({ length: h }, (_, k) => Math.cos(2 * Math.PI * k / len))), sinT = fft.s[len] || (fft.s[len] = Float64Array.from({ length: h }, (_, k) => -Math.sin(2 * Math.PI * k / len)));
    for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) {
      const a = i + k, b = a + h, wr = cosT[k], wi = sinT[k], vr = re[b] * wr - im[b] * wi, vi = re[b] * wi + im[b] * wr;
      re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi;
    }
  }
}
fft.c = {}; fft.s = {};
const ENV_HOP = 0.01;   // 声の強さは10ミリ秒きざみ

/**
 * 左右の音から「まん中で鳴っている声の帯域の強さ」を測る。歌はふつう左右のまん中に置かれ、
 * ギターやシンセは左右に広がるので、左右で同じ成分だけを残すと声の出入りが見えやすくなる。
 * 返すもの env: 10msごとの強さ(dB) / onsets: 音の立ち上がり [{t, s}]
 */
function analyzeVoice(L, R, sr) {
  const N = 512, hop = Math.round(sr * ENV_HOP), H = N >> 1, nF = Math.max(0, Math.floor((L.length - N) / hop) + 1);
  const env = new Float32Array(nF), flux = new Float32Array(nF);
  if (nF < 5) return { env: env, onsets: [] };
  const han = new Float32Array(N); for (let i = 0; i < N; i++) han[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
  const re = new Float64Array(N), im = new Float64Array(N), prev = new Float32Array(H);
  const lo = Math.ceil(220 * N / sr), hi = Math.floor(4000 * N / sr), stereo = !!R;
  for (let f = 0; f < nF; f++) {
    const o = f * hop;
    for (let i = 0; i < N; i++) { re[i] = L[o + i] * han[i]; im[i] = stereo ? R[o + i] * han[i] : 0; }
    fft(re, im);
    let e = 0, fl = 0;
    for (let k = lo; k <= hi; k++) {
      let mag;
      if (stereo) {   // 1回のFFTで左右2本ぶんを取り出す
        const a = re[k], b = im[k], c = re[N - k], d = im[N - k];
        const lr = (a + c) / 2, li = (b - d) / 2, rr = (b + d) / 2, ri = (c - a) / 2;
        const ml = Math.hypot(lr, li), mr = Math.hypot(rr, ri), df = Math.hypot(lr - rr, li - ri), sm = Math.hypot(lr + rr, li + ri) / 2;
        const g = Math.max(0, 1 - 1.6 * df / (ml + mr + 1e-9)); mag = sm * g;
      } else mag = Math.hypot(re[k], im[k]);
      e += mag * mag; const dm = Math.sqrt(mag) - prev[k]; if (dm > 0) fl += dm; prev[k] = Math.sqrt(mag);
    }
    env[f] = 10 * Math.log10(e + 1e-7); flux[f] = fl;
  }
  let mx = 0; for (let i = 1; i < nF; i++) if (flux[i] > mx) mx = flux[i];
  const onsets = [], w = 18;
  if (mx > 0) for (let i = 2; i < nF - 1; i++) {
    if (!(flux[i] > flux[i - 1] && flux[i] >= flux[i + 1] && flux[i] > mx * 0.06)) continue;
    let m = 0, c = 0; for (let k = Math.max(0, i - w); k <= Math.min(nF - 1, i + w); k++) { m += flux[k]; c++; }
    if (flux[i] > 1.35 * m / c) onsets.push({ t: +(i * ENV_HOP + 0.012).toFixed(3), s: +(flux[i] / mx).toFixed(3) });
  }
  return { env: env, onsets: onsets };
}
function envMean(env, a, b) {
  let i = Math.max(0, Math.round(a / ENV_HOP)), j = Math.min(env.length, Math.round(b / ENV_HOP)); if (j <= i) return null;
  let s = 0; for (let k = i; k < j; k++) s += env[k]; return s / (j - i);
}
/** t で声が立ち上がった大きさ(dB)。直前0.22秒と直後0.12秒の差 */
function riseAt(env, t) {
  const a = envMean(env, t + 0.01, t + 0.13), b = envMean(env, t - 0.24, t - 0.02);
  return a == null || b == null ? 0 : a - b;
}

/* ════ 4. AI の聞き取り結果をならす ════ */
/**
 * Whisper は、無音や間奏のあとの最初の語の「始まり」を、無音の頭まで引き延ばして返す
 * （例：本当は8.0秒に歌い出した「夜」が 3.94〜8.10秒 になる）。そのまま使うと何秒も早く字幕が出るので、
 * 長すぎる語は、語の中で声が立ち上がった所を探してそこを始まりにする。分からなければ語の終わりの少し手前。
 */
function fixWordStart(w, env, next) {
  // その歌の語の速さ（続く4語の長さのまん中）から、最初の語のふつうの長さを見積もる
  const nd = (next || []).map(x => x.e - x.s).filter(d => d > 0.03 && d < 1.5).sort((a, b) => a - b);
  const need = Math.max(0.12, Math.min(0.5, (nd.length ? nd[nd.length >> 1] : 0.18) * 0.9)), dur = w.e - w.s;
  if (dur <= need + 0.16) return w.s;
  const back = Math.max(w.s, w.e - need);
  if (!env || !env.length) return back;
  let best = null, bs = -1e9; const ref = envMean(env, w.e - 0.04, w.e + 0.35);
  for (let t = Math.max(w.s, w.e - 6); t <= w.e - 0.06; t += ENV_HOP) {
    const r = riseAt(env, t); if (r < 2.5) continue;
    // 立ち上がったあと語の終わりまで声が続いていること（途中のドラムに引っかからない）
    const lvl = envMean(env, t + 0.02, t + 0.12), rest = envMean(env, t + 0.12, w.e); if (rest != null && w.e - t > 0.3 && rest < lvl - 7) continue;
    const off = Math.abs(w.e - need - t), far = off * 9.5;   // 長く伸ばす歌い出しもあるので、遠いほど減点にとどめる
    const thin = ref == null ? 0 : Math.max(0, ref - lvl - 3);   // 歌声より明らかに小さい立ち上がりは伴奏
    const sc = Math.min(r, 10) - far - thin * 1.2;
    if (sc > bs) { bs = sc; best = t; }
  }
  return best != null && bs > 0 ? Math.min(best + 0.01, w.e - 0.05) : back;
}

/**
 * 「回れ回れ回れ…」と、歌える速さをはるかに超えて同じ言葉が続くのは AI の幻聴。残すと、そのあいだに
 * 本当に歌っている行を押しのけてしまうので、長さのない語がまとまって続く所を外す。
 */
function dropLoops(chunks) {
  const c = chunks.filter(x => x && (x.timestamp || x.start != null)), out = [], len = x => { const t = x.timestamp || [x.start, x.end]; return (t[1] == null ? t[0] : t[1]) - t[0]; };
  for (let i = 0; i < c.length;) {
    let hit = 0;
    for (let p = 1; p <= 18 && !hit; p++) {
      let j = i + p; while (j < c.length && c[j].text === c[j - p].text) j++;
      const reps = (j - i) / p; if (reps < 5 || j - i < 10) continue; let z = 0; for (let k = i; k < j; k++) if (len(c[k]) < 0.03) z++;
      if (z > (j - i) * 0.4) hit = j;
    }
    if (hit) { for (let k = i; k < hit; k++) if (len(c[k]) >= 0.06) out.push(Object.assign({}, c[k], { bad: true })); i = hit; } else out.push(c[i++]);
  }
  return out;
}

/** 聞き取り結果 [{text,timestamp:[s,e]}] → 時刻つきの単位の列 */
/** 時刻が後ろの語と逆転していて、長さもない語の並び：AI が置き場所を見失ったもの。時刻を信じると前後の行まで巻きこむので使わない */
function dropSlips(ch) {
  const ts = c => c.timestamp || [c.start, c.end], keep = ch.map(() => true);
  for (let i = 0; i < ch.length;) {
    const a = ts(ch[i])[0]; let j = i + 1; while (j < ch.length && Math.abs(ts(ch[j])[0] - a) < 0.35 && (ts(ch[j])[1] || 0) - ts(ch[j])[0] < 0.03) j++;
    const nx = ch[j] ? ts(ch[j])[0] : Infinity, pv = i ? ts(ch[i - 1])[0] : -1; if (nx < a - 0.5 || (a < pv - 0.5 && (ts(ch[i])[1] || a) - a < 0.03)) for (let k = i; k < j; k++) keep[k] = false; i = j;
  }
  return ch.filter((c, i) => keep[i]);
}
/** 声が続いている途中を「歌い出し」とし、すぐあとに息つぎがある：AI が前の行の終わりの声を拾ったしるし。息つぎの後ろを返す */
function afterBreath(env, t, te) {
  const v = []; for (let x = t; x < te; x += 0.05) v.push(envMean(env, x, x + 0.05)); if (v.length < 12) return null; const w = v.slice().sort((a, b) => a - b), th = w[Math.floor(w.length * 0.75)] - 10;
  for (let x = t - 0.25; x < t + 0.1; x += 0.05) if (envMean(env, x, x + 0.05) < th) return null;   // すぐ前が静かなら、そこが本当の歌い出し
  let q = -1; for (let i = 0; i < v.length; i++) { if (v[i] < th) { if (q < 0) { if (i > 10) return null; q = i; } } else if (q >= 0) { if (i - q >= 5 && i - q <= 30) return t + i * 0.05; q = -1; } } return null;
}
/** 句の頭の時刻。「ん」「はい」のような1〜2音だけの聞き取りは、伴奏のまちがいが多いので手がかりにしない */
function phraseHeads(A) { const o = []; for (let i = 0; i < A.length; i++) if (A[i].phrase && !A[i].bad) { let j = i + 1, m = A[i].m; while (j < A.length && !A[j].phrase) m += A[j++].m; if (m >= 3) o.push(A[i].t); } return o; }
/**
 * 間奏のあとの歌い出しは、AI が頭の「お」や「行」を間奏の始まりまで引きのばして書くことがある（5秒早い字幕になる）。
 * 声のしていない所で始まっている語は、次に声が始まる所へ移す。
 */
function wakeAt(words, islands) {
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i]; for (let k = 1; k < islands.length; k++) {
      const s = islands[k].s, e = islands[k - 1].e; if (s - e < 1.5 || w.s < e - 0.25 || w.s > s - 1) continue;
      const nx = words[i + 1]; if (!(nx && nx.s < s - 0.05) && (w.e >= s || (nx && nx.s - s < 0.4))) { w.s = s; w.e = Math.max(w.e, s); w.woke = true; }
      break;
    }
  }
}
/**
 * 「Oh」だけの行を聴き直すと、AI が1語を 34.0〜45.0秒 のように、まわりの無音ごと1つにして返すことがある。後ろに続く語もないので、
 * 語の終わりはあてにならない（いつもの「終わりの少し手前」に置くと9秒おくれる）。声が最初に立ち上がった所に置き、「確か」とは言わない。
 */
function lostWord(w, pv, nx) { return (w.e - w.s > 3 || (w.over && w.e - w.s > 1.5)) && (!pv || w.s - pv.e > 0.28) && (!nx || nx.s - w.e > 1); }
function buildHeard(chunks, opt) {
  const words = []; let text = ''; if (!opt.exact) chunks = dropSlips(dropLoops(chunks || []));
  let ix = -1; for (const c of chunks || []) { ix++;
    const ts = c.timestamp || [c.start, c.end]; let s = ts[0], e = ts[1]; if (typeof s !== 'number' || !isFinite(s)) continue;
    if (typeof e !== 'number' || !isFinite(e) || e < s) e = s;
    const t = String(c.text || ''); if (!t) continue;
    if (opt.duration && s > opt.duration + 0.05) continue;   // 曲が終わったあとの時刻は AI の見失い
    const over = !!opt.duration && e > opt.duration + 0.3; if (over && !opt.exact) e = Math.max(s, opt.duration);   // 聴かせた区間より後ろまで続く語は、AI が終わりを見失っている
    if (!opt.exact && /[a-z]$/.test(text) && /^[A-Z]/.test(t)) text += ' ';   // 「F・ore・ver・F・ore・ver」が forever 2回でなく1つの長い単語にならないように切る
    words.push({ ix: ix, s: s, e: e, a: text.length, b: text.length + t.length, m: 0, bad: !!c.bad, line: !!c.line, edge: !!c.edge, over: over }); text += t;
  }
  const units = toUnits(text), out = [];
  let wi = 0; const own = units.map(u => { while (wi < words.length - 1 && words[wi].b <= u.i) wi++; return wi; });
  units.forEach((u, k) => { words[own[k]].m += u.m; });
  if (opt.wordLevel && !opt.exact) for (let i = 0; i < words.length; i++) {
    const w = words[i], nx = words[i + 1]; w.raw = w.s; w.lost = lostWord(w, words[i - 1], nx);
    if (w.lost) { const st = opt.env ? shortStarts(opt.env, Math.max(0, w.s - 0.3), w.e) : []; if (st.length) w.s = Math.max(w.s, st[0]); w.moved = true; continue; }
    w.s = fixWordStart(w, opt.env, words.slice(i + 1, i + 5)); w.moved = w.s - w.raw > 0.15;
  }
  if (!opt.exact && opt.islands) wakeAt(words, opt.islands);
  // 長さ0の語が続く所は、AI が時刻を見失った所。時刻は使うが「確か」とは数えない
  for (let i = 0; i < words.length; i++) if (words[i].e - words[i].s < 0.015) { let j = i; while (j < words.length && words[j].e - words[j].s < 0.015) j++; if (j - i >= 3 && !opt.exact) for (let k = i; k < j; k++) words[k].bad = true; i = j; }
  const seen = {};
  units.forEach((u, k) => {
    const w = words[own[k]], done = seen[own[k]] || 0, tot = w.m || 1, sp = w.e - w.s;
    out.push(Object.assign({}, u, { t: w.s + sp * done / tot, te: w.s + sp * Math.min(1, (done + u.m) / tot), head: done === 0, word: own[k], ix: w.ix, bad: w.bad, line: w.line, edge: w.edge && done === 0, lost: !!w.lost, pull: done === 0 && w.raw != null ? w.s - w.raw : 0 }));
    seen[own[k]] = done + u.m;
  });
  for (let k = 0; k < out.length; k++) {   // 句の頭（前に間がある）か
    const p = out[k - 1]; out[k].phrase = out[k].head && (!p || out[k].t - p.te > 0.28 || words[out[k].word].moved);
  }
  return out;
}

/* ════ 5. 歌詞の行を、聞き取り結果のどこに置くか決める ════ */
const GAP_FREE = 1.6;   // 行の途中でもこのくらいの間はふつうに空く
const JUMP = 5;         // 1行の途中で、これより長くだまることはまずない
/** 行の途中の間の減点。AI の長い聞き取りは、同じサビが何度も出る曲で「まだ間に」から20秒先の「合うと信じて」へ飛ぶことがある。
    飛んだ先までを1行とみなすと、続く行も全部となりのサビの時刻になるので、AI の聞き取り（strict）では行をまたがせない */
function gapCost(a, b, strict) { const g = b.t - a.te; if (g < -0.8) return 4; if (strict && g > JUMP) return 40; return g > GAP_FREE ? Math.min(6, 0.6 + (g - GAP_FREE) * 0.7) : 0; }

/** 1行を聞き取り結果のあらゆる場所に当ててみた点数。E[j]=j番目で終わるときの点、S[j]=そのときの始まり */
function fitLine(u, A) {
  const m = u.length, n = A.length, E = new Float32Array(n + 1).fill(-1e9), S = new Int32Array(n + 1);
  let H = new Float32Array(n + 1), P = new Int32Array(n + 1); for (let j = 0; j <= n; j++) P[j] = j;
  for (let i = 1; i <= m; i++) {
    const a = u[i - 1], H2 = new Float32Array(n + 1), P2 = new Int32Array(n + 1); H2[0] = H[0] - 0.4 * a.w; P2[0] = 0;
    for (let j = 1; j <= n; j++) {
      const b = A[j - 1], s = sim(a, b), g = P[j - 1] < j - 1 ? gapCost(A[j - 2], b, A.strict) : 0;
      let v = H[j - 1] + (s ? s * a.w : -0.45 * a.w) - g, p = P[j - 1];
      const up = H[j] - 0.4 * a.w; if (up > v) { v = up; p = P[j]; }
      const g2 = P2[j - 1] < j - 1 ? gapCost(A[j - 2], b, A.strict) : 0, lf = H2[j - 1] - 0.4 * b.w - g2; if (lf > v) { v = lf; p = P2[j - 1]; }
      H2[j] = v; P2[j] = p;
    }
    H = H2; P = P2;
  }
  for (let j = 1; j <= n; j++) { E[j] = H[j]; S[j] = P[j]; }
  return { E: E, S: S };
}
/**
 * 「…あと少し／信号の…」のように、前の行の終わりの音と次の行の頭の音が同じだと、AI が1回だけ聞き取った「し」を次の行が取ってしまい、
 * 次の行が1秒近く早く出る。前の行と切れ目なくつながっていて、前の行にその音が足りないなら、前の行に返す。
 */
function giveBack(pr, k, place, U, A, L) {
  const q = L[k - 1]; if (!q || !q.pr || pr.length < 2) return; const f = pr[0], z = q.z, rest = U[k - 1][z[0] + 1];
  if (f[1] !== z[1] + 1 || A[f[1]].phrase || !rest || sim(rest, A[f[1]]) < 0.9 || pr[1][1] === f[1] + 1 && !A[pr[1][1]].phrase) return;
  pr.shift(); const w = sim(rest, A[f[1]]) * rest.w; q.pr.push([z[0] + 1, f[1], sim(rest, A[f[1]])]); q.z = q.pr[q.pr.length - 1]; q.ratio += w / sumW(U[k - 1]);
}
/** 行の頭が「いけよ いけよ」のように同じ言葉の2回くり返しなら、その1回ぶんの長さ */
function twice(u) { for (let n = 2; n * 2 < u.length; n++) { let i = 0; while (i < n && u[i].s === u[n + i].s) i++; if (i === n) return n; } return 0; }
/**
 * 「Higher, higher 雲の高さまで」のように英語で始まる行の、歌い出しを探す。
 * 日本語として聴いている AI は、頭の英語を「ハイヤー」「早い早い」のように書いたり、書きもらしたりする。歌詞とは照らし合わせられないので、
 * 放っておくと日本語が聞こえた所が行の頭になり、2秒近くおくれる。前の行の終わりから、照らし合わせられた所までの間にある声を、英語の部分とみなす。
 * j0:照らし合わせられた最初の番号 / prevJ:前の行が使った最後の番号 / whole:前の行は終わりまで聞き取れているか / miss:聞き取れなかった頭の拍数
 */
function latinHead(A, j0, prevJ, prevEnd, whole, miss, env) {
  const t0 = A[j0].t, far = t0 - (miss * 0.35 + 1.2), near = t0 - miss * 0.05; let i = j0;   // 英語は伸ばして歌うことも、歌詞より1回多く歌うこともあるので、長めに見る
  while (i - 1 > prevJ && A[i - 1].t >= prevEnd - 0.05 && A[i].t - A[i - 1].te < 1.2) i--;
  const run = []; for (let j = i; j < j0; j++) if (A[j].t >= far && A[j].t <= near && !/^[ーっんぁぃぅぇぉゃゅょ]$/.test(A[j].s) && (A[j].phrase || (j === i && whole))) run.push(A[j]);
  if (run.length) {   // 前の行が終わりまで聞き取れていれば、残りの声はぜんぶこの行のもの。そうでなければ前の行の終わりがまじるので、英語の長さに合う句の頭を選ぶ
    const want = t0 - miss * 0.3, x = whole ? run[0] : run.reduce((p, q) => Math.abs(q.t - want) < Math.abs(p.t - want) ? q : p);
    return { t: x.t, sure: !x.edge && !x.bad && (whole || run.length === 1) };
  }
  const st = env ? shortStarts(env, Math.max(0, prevEnd - 0.1, far), t0).filter(t => t <= near) : [];   // 何も書かれていなければ、声の立ち上がりまで戻す。「確か」とは言わない
  return st.length ? { t: st[0], sure: false } : null;
}
/** 「Higher, higher」と書いてあっても、3回歌うことがある。AI がぜんぶ聞き取っていると歌詞は後ろの2回に当たるので、続いている同じ言葉の頭まで戻す */
function latinRepeat(u, A, j, prevJ, prevEnd) {
  while (j - 1 > prevJ && A[j - 1].lat && A[j - 1].s.length > 1 && !A[j - 1].edge && sim(u[0], A[j - 1]) >= 0.75 && A[j - 1].t >= prevEnd - 0.05 && A[j].t - A[j - 1].te < 1) j--;
  return j;
}
/** 前の行の終わりと次の行の頭が同じ英語か（「言えない forever」→「Forever ここに」）。重なっている単語の数 */
function sameJoint(p, u) { for (let n = Math.min(4, p.length, u.length); n > 0; n--) { let i = 0; while (i < n && u[i].lat && p[p.length - n + i].lat && sim(p[p.length - n + i], u[i]) >= 0.75) i++; if (i === n) return n; } return 0; }
/** 決まった範囲の中で、どの文字がどの文字に当たったか */
function pairUp(u, A, a, b) {
  const m = u.length, n = b - a, W = n + 1, H = new Float32Array((m + 1) * W), D = new Uint8Array((m + 1) * W);
  for (let i = 1; i <= m; i++) { H[i * W] = H[(i - 1) * W] - 0.4 * u[i - 1].w; D[i * W] = 2; }
  for (let j = 1; j <= n; j++) { H[j] = H[j - 1] - 0.4 * A[a + j - 1].w; D[j] = 3; }
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const s = sim(u[i - 1], A[a + j - 1]), g = j > 1 ? gapCost(A[a + j - 2], A[a + j - 1], A.strict) : 0;
    let v = H[(i - 1) * W + j - 1] + (s ? s * u[i - 1].w : -0.45 * u[i - 1].w) - g, d = 1;
    const up = H[(i - 1) * W + j] - 0.4 * u[i - 1].w; if (up > v) { v = up; d = 2; }
    const lf = H[i * W + j - 1] - 0.4 * A[a + j - 1].w - g; if (lf > v) { v = lf; d = 3; }
    H[i * W + j] = v; D[i * W + j] = d;
  }
  const out = []; let i = m, j = n;
  while (i > 0 && j > 0) { const d = D[i * W + j]; if (d === 1) { const s = sim(u[i - 1], A[a + j - 1]); if (s) out.push([i - 1, a + j - 1, s]); i--; j--; } else if (d === 2) i--; else j--; }
  return out.reverse();
}

const WHY = {
  unheard: '聞き取れなかった行です。前後の行から時刻を推定しました',
  few: '聞き取れた文字が少ない行です',
  head: '歌い出しが聞き取れず、行の途中から逆算しました',
  pace: '歌う長さが、文字数のわりに不自然です',
  split: '元の時刻データの行の途中にあたるため、文字数で割った推定です',
  far: '元の時刻データに見つからない行です。前後の行から推定しました',
  repeat: '同じ言葉のくり返しなので、間隔をそろえて置きました',
  bad: '時刻データの中で、時刻があやしい所です',
  fill: '前後の行から推定した時刻です',
  gap: '同じ歌詞のほかの所とくらべて、前の行からの間が長すぎます。別のくり返しの時刻かもしれません',
  alone: '前の行から間が空きすぎています。その間にも声が聞こえるので、時刻がちがうかもしれません',
  mono: '同じ音のくり返しは、AIが回数を数えまちがえやすい行です',
  joint: '前の行の終わりと同じ言葉で始まるので、前の行の時刻と取り違えているかもしれません',
  mark: '記号だけの行なので、前後の行から時刻を置きました',
};

/**
 * 「Oh」「Yeah」だけの行は、日本語として聴いている AI が「おー」「いえー」と書くので、英語のままくらべると見つからず、
 * 次に出てくる Oh まで飛んで、あいだの行もいっしょにずれてしまう。英語で書かれた所がなければ、かなの形で探す（句の頭だけ）。
 */
function kanaLine(u, A) {
  if (!u.length || u.length > 3 || !u.every(x => x.lat && INTERJ[x.s]) || A.some(x => x.lat && u.some(y => sim(x, y) >= 0.75))) return null;
  for (let v = 0; v < 2; v++) {
    const k = []; for (const x of u) { const w = INTERJ[x.s].split(' '), s = Array.from(w[Math.min(v, w.length - 1)]); s.forEach(c => k.push({ s: c, lat: false, w: x.w / s.length, m: x.m / s.length, i: x.i, e: x.e, kana: true })); }
    for (let j = 0; j + k.length <= A.length; j++) if (A[j].phrase && k.every((x, i) => A[j + i].s === x.s)) return k;
  }
  return null;
}
/**
 * 歌詞の行に時刻を付ける。
 * @param {string[]} lines 歌詞の行（空行やタグの行は '' ）
 * @param {Array} chunks 聞き取り結果、または時刻データ [{text, timestamp:[start,end]}]
 * @param {object} opt wordLevel:語ごとの時刻か / exact:時刻データ（補正しない）/ env,onsets:analyzeVoice の結果 /
 *   duration:曲の長さ / locked:{行番号:時刻} 利用者が自分で決めた行（動かさない）/ lead:少し早めに出す秒数
 * @returns {{lines:Array, ok:number, check:number, total:number, verdict:'good'|'partial'|'bad', heard:number}}
 */
function alignLines(lines, chunks, opt) {
  opt = opt || {}; const exact = !!opt.exact, wordLevel = opt.wordLevel !== false, dur = opt.duration > 0 ? opt.duration : Infinity, locked = opt.locked || {};
  const res = lines.map(() => null), idx = [], U = [];
  lines.forEach((t, i) => { const u = toUnits(t); if (u.length) { idx.push(i); U.push(u); } });
  const N = idx.length; if (!N) return { lines: res, ok: 0, check: 0, total: 0, verdict: 'bad', heard: 0, heads: [] };
  const A = buildHeard(chunks, { wordLevel: wordLevel, exact: exact, env: opt.env, islands: opt.islands, duration: opt.duration }), n = A.length; A.strict = !exact;
  if (!exact) U.forEach((u, k) => { const v = kanaLine(u, A); if (v) U[k] = v; });
  const blankBefore = idx.map((x, k) => k === 0 || x - idx[k - 1] > 1);
  const lock = idx.map(x => typeof locked[x] === 'number' ? locked[x] : null);
  const loB = new Array(N).fill(-Infinity), hiB = new Array(N).fill(Infinity);   // 手で決めた行の前後関係は必ず守る
  for (let k = 0, v = -Infinity; k < N; k++) { loB[k] = v; if (lock[k] != null) v = lock[k] + 0.2; }
  for (let k = N - 1, v = Infinity; k >= 0; k--) { hiB[k] = v; if (lock[k] != null) v = lock[k] - 0.1; }

  /* 5-1. 行の並び順を守りながら、全体でいちばん点の高い置き方を選ぶ。
     「1文字ずつの最長一致」だと、同じサビが何度も出る曲で別のサビに引っぱられ、そこから先が総崩れになっていた。 */
  const W = n + 1, C = new Float32Array((N + 1) * W), B = new Int8Array((N + 1) * W), Bs = new Int32Array((N + 1) * W);
  const LL = new Int32Array((N + 1) * W).fill(-1), LT = new Float32Array((N + 1) * W);
  const mor = U.map(u => sumM(u)), wt = U.map(sumW);
  if (n) for (let k = 0; k < N; k++) {
    const r = (k + 1) * W, q = k * W, f = lock[k] == null ? fitLine(U[k], A) : null, min = Math.max(0.24 * wt[k], Math.min(0.9, wt[k] * 0.9));
    C[r] = C[q]; B[r] = 2; LL[r] = LL[q]; LT[r] = LT[q];
    for (let j = 1; j <= n; j++) {
      let v = C[q + j], b = 2, bs = 0, ll = LL[q + j], lt = LT[q + j];
      if (C[r + j - 1] >= v) { v = C[r + j - 1]; b = 1; ll = LL[r + j - 1]; lt = LT[r + j - 1]; }
      if (f && f.E[j] >= min) {
        const s = f.S[j], T = A[s].t, p = LL[q + s], pt = p < 0 ? 0 : LT[q + s], av = T - pt;
        let pen = 0;
        if ((p >= 0 && av < -0.5) || T < loB[k] - 0.3 || T > hiB[k]) pen = 1e3;
        let need = 0; for (let z = p + 1; z < k; z++) need += 0.1 + mor[z] * 0.085;
        if (need && av < need) pen += 0.8 * (k - p - 1) * (1 - Math.max(0, av) / need);          // 飛ばした行を歌う時間がない
        if (!need && p >= 0) pen += (blankBefore[k] ? 0.03 : 0.1) * Math.min(4, Math.max(0, av - 2.5)); // 行が続いているのに間が空きすぎ
        const c = C[q + s] + f.E[j] - pen;
        if (c > v) { v = c; b = 3; bs = s; ll = k; lt = A[j - 1].te; }
      }
      C[r + j] = v; B[r + j] = b; Bs[r + j] = bs; LL[r + j] = ll; LT[r + j] = lt;
    }
  }
  const place = new Array(N).fill(null);
  for (let k = N, j = n; k > 0 && n;) { const b = B[k * W + j]; if (b === 3) { const s = Bs[k * W + j]; place[k - 1] = [s, j]; j = s; k--; } else if (b === 1 && j > 0) j--; else k--; }

  /* 5-2. 置いた行ごとに、歌い出しと歌い終わりを読む */
  const L = new Array(N).fill(null), rates = [];
  for (let k = 0; k < N; k++) {
    if (!place[k]) continue; const pr = pairUp(U[k], A, place[k][0], place[k][1]); if (!pr.length) continue;
    if (!exact) giveBack(pr, k, place, U, A, L); if (!pr.length) continue;
    let mw = 0; for (const p of pr) mw += p[2] * U[k][p[0]].w; const a = pr[0], z = pr[pr.length - 1], mm = sumM(U[k], a[0], z[0]);
    L[k] = { pr: pr, ratio: mw / wt[k], a: a, z: z }; if (mm > 3) rates.push((A[z[1]].t - A[a[1]].t) / mm);
  }
  rates.sort((x, y) => x - y); const gRate = opt.rate && !rates.length ? opt.rate : Math.min(0.4, Math.max(0.07, rates.length ? rates[rates.length >> 1] : 0.16));
  let prevJ = -1, prevEnd = 0;
  for (let k = 0; k < N; k++) {
    if (lock[k] != null) { L[k] = { t: lock[k], end: (opt.lockedEnd && opt.lockedEnd[idx[k]]) || lock[k] + mor[k] * gRate + 0.2, conf: 'ok', why: null, locked: true }; prevEnd = lock[k] + 0.2; continue; }
    const q = L[k]; if (!q) continue; const u = U[k], a = q.a, z = q.z, miss = sumM(u, 0, a[0]); let t = A[a[1]].t, sure = true, split = false;
    const span = sumM(u, a[0], z[0]), rate = span > 3 ? Math.min(0.45, Math.max(0.06, (A[z[1]].t - A[a[1]].t) / span)) : gRate;
    if (miss > 0) {   // 行の頭が聞き取れていない：聞き違えた文字の時刻か、句の頭を探す
      const pred = t - miss * Math.min(rate, 0.3); let bk = null, bc = 1e9;
      for (let j = a[1]; j > prevJ && j >= a[1] - 40; j--) {
        if (A[j].t < prevEnd - 0.05) break; if (j < a[1] && A[j + 1].t - A[j].te > 1.2) break;
        if (A[j].edge) continue; const c = Math.abs(A[j].t - pred) - (A[j].phrase ? 0.35 : 0); if (c < bc) { bc = c; bk = j; }
      }
      if (bk != null && bk < a[1] && bc < 0.35 + 0.05 * miss) { t = A[bk].t; sure = (A[bk].phrase || miss <= 2.5) && !(miss > 2.5 && q.ratio < 0.6); }   // 頭も中身もあまり聞き取れていない行は「確か」と言わない
      else { t = bk === a[1] && A[a[1]].phrase && miss <= 1.2 ? t : Math.max(prevEnd, pred, 0); sure = miss <= 1.2; }
    }
    if (!exact && u[0].lat) {
      const q0 = k ? L[k - 1] : null, whole = q0 && q0.z ? q0.z[0] === U[k - 1].length - 1 : k <= 1 && !!opt.clean;
      // 前の行の終わりが同じ英語で、それがまだ聞き取れていなければ、最初の1回ぶんは前の行のもの。そこまでは戻さない
      const same = q0 && q0.z && !whole ? sameJoint(U[k - 1], u) : 0, pEnd = same ? Math.max(prevEnd, A[q0.z[1]].te + sumM(U[k - 1], q0.z[0] + 1) * Math.min(rate, 0.3)) : prevEnd;
      if (miss > 0) {
        const h = latinHead(A, a[1], prevJ, pEnd, whole, miss, opt.env); let g = 0; while (g < a[0] && u[g].lat) g++;
        // 英語のあとの日本語も聞き取れていないのに、戻れたのがその日本語のぶんだけなら、英語の歌い出しはもっと前にある
        const short = h && sumM(u, g, a[0]) > 0 && A[a[1]].t - h.t < sumM(u, g, a[0]) * Math.min(gRate, 0.25) + 0.15;
        if (h) { t = h.t; sure = h.sure && !short && !same && (!!(q0 && q0.z) || q.ratio >= 0.65); } else sure = false;   // 前の行の裏づけがなく、残りの聞き取りもあやしいときは「確か」と言わない
      }
      else { const j = latinRepeat(u, A, a[1], prevJ, pEnd); if (j < a[1]) t = A[j].t; }
    }
    // 終わりを見失った語・かなで見つけたかけ声は「確か」と言わない。1語だけの行は、その語が大きく引きのばされていて、置いた所で歌っていないときも
    if (A[a[1]].lost || u[0].kana) sure = false;
    if (u.length === 1 && A[a[1]].pull > 0.8 && (opt.islands ? !opt.islands.some(x => t > x.s - 0.15 && t < x.e) : A[a[1]].pull > 1.5)) sure = false;
    // 最初の1語だけが次の語から遠く離れているのは、AI がその語の時刻を取り違えたしるし（別の言葉の歌のあとで起きやすい）
    if (!exact && miss <= 0 && q.pr.length > 2) {
      let g = 0; while (g + 1 < q.pr.length && A[q.pr[g + 1][1]].t - A[q.pr[g][1]].te < (A[a[1]].edge ? 0.35 : Math.max(0.7, gRate * 4))) g++;
      // あいだに、歌詞に当てはまらない別の言葉をはさんでいるときも、頭の1語は前の行の聞きちがいに当たっている（"ever wondered why, and the letter …" の ever）
      const other = g + 1 < q.pr.length && q.pr[g + 1][1] - q.pr[g][1] > 3 && A[q.pr[g + 1][1]].t - A[q.pr[g][1]].te > 1.2;
      const lone = g + 1 < q.pr.length && (A[q.pr[g][1]].te - A[a[1]].t < 0.22 || A[a[1]].edge || other) && A[q.pr[g][1]].word === A[a[1]].word && sumM(u, 0, q.pr[g][0] + 1) <= 4, nx = q.pr[g + 1];
      if (lone && !(u[0].lat ? /[\/／,]/ : /[\s\/／、,]/).test(lines[idx[k]].slice(u[q.pr[g][0]].e, u[nx[0]].i))) { t = Math.max(prevEnd, A[nx[1]].t - sumM(u, 0, nx[0]) * Math.min(gRate, 0.25)); sure = false; }
    }
    if (!exact && miss <= 0 && q.ratio < 0.6 && !(q.pr[1] && a[2] >= 0.9 && q.pr[1][2] >= 0.9 && q.pr[1][0] - a[0] === 1)) sure = false;   // 行の頭があやふやで、中身もあまり合っていない
    // 「いけよ いけよ 海まで」の「いけよ」が1回しか聞き取れていなければ、それは2回目のほう。1回ぶん前から始まる
    const rp = exact || miss > 0 ? 0 : twice(u);
    if (rp && sumM(u, 0, rp) >= 3 && q.pr.filter(p => p[0] < rp * 2).length <= rp && q.pr.some(p => p[0] >= rp * 2)) {
      const g = Math.max(prevEnd, t - sumM(u, 0, rp) * Math.min(gRate, 0.25)), is = (opt.islands || []).find(x => x.s >= prevEnd - 0.1 && Math.abs(x.s - g) < 0.9); t = is ? is.s : g; sure = false;
    }
    if (!exact && opt.env) { const t2 = afterBreath(opt.env, t, A[z[1]].te); if (t2 != null) t = t2; }
    if (exact && !A[a[1]].head) { split = A[a[1]].line; }
    const tailMiss = sumM(u, z[0] + 1); let end = A[z[1]].te + tailMiss * Math.min(rate, 0.3);
    const m = mor[k]; let bad = 0; for (const p of q.pr) if (A[p[1]].bad) bad++;
    let why = null;
    if (q.ratio < (wt[k] <= 3 ? 0.75 : 0.5)) why = 'few';
    else if (bad > q.pr.length * 0.4 || (A[a[1]].bad && exact)) why = 'bad';
    else if (split) why = 'split';
    else if (!sure) why = 'head';
    else if (!exact && m >= 4 && ((end - t) / m < 0.045 || (end - t) / m > 1.1)) why = 'pace';
    q.t = t; q.end = Math.max(end, t + 0.15); q.conf = why ? 'check' : 'ok'; q.why = why; q.rate = rate;
    q.chars = q.pr; prevJ = z[1]; prevEnd = A[z[1]].te;
  }

  /* 5-3. 聞き取れなかった行を、前後の行のあいだに置く */
  const need = k => Math.max(0.5, mor[k] * gRate + 0.25);
  for (let k = 0; k < N;) {
    if (L[k] && L[k].t != null) { k++; continue; }
    let e = k; while (e < N && !(L[e] && L[e].t != null)) e++;
    const from = k > 0 ? Math.max(L[k - 1].end, L[k - 1].t + 0.3) + 0.1 : 0.1, to = e < N ? L[e].t - 0.1 : (isFinite(dur) ? dur - 0.3 : from + 1e4), cnt = e - k, total = (() => { let s = 0; for (let z = k; z < e; z++) s += need(z); return s; })();
    // 手がかり：同じ範囲で、歌詞に当てはまらなかった聞き取りの「句の頭」
    const heads = []; for (const t of phraseHeads(A).concat(exact ? [] : opt.heads || []).sort((x, y) => x - y)) if (t >= from - 0.15 && t <= to - 0.25 && !(heads.length && t - heads[heads.length - 1].t < 0.4)) heads.push({ t: t, w: 0.25, c: 0 });
    if (!exact) for (const x of opt.islands || []) if (x.s >= from - 0.15 && x.s <= to - 0.25 && x.e - x.s >= 0.9 && !heads.some(h => Math.abs(h.t - x.s) < 0.6)) heads.push({ t: x.s, w: 0.12, c: 0.04 });
    if (heads.length < cnt && opt.env && !exact) for (const t of voiceStarts(opt.env, from, to)) if (!heads.some(h => Math.abs(h.t - t) < 0.6)) heads.push({ t: t, w: 0.04, c: 0.12 });   // 音の立ち上がりだけの手がかりは弱めに扱う
    heads.sort((x, y) => x.t - y.t);
    const at = assignHeads(heads, cnt, z => lines[idx[k + z]], z => need(k + z), from, to, z => blankBefore[k + z], e >= N || blankBefore[e], k === 0);
    if (at) { for (let z = k; z < e; z++) L[z] = { t: at[z - k], conf: 'check', why: exact ? 'far' : 'unheard', guess: true }; }
    else {
      const span = to - from; const T = new Array(cnt);
      if (span <= total * 1.4 || cnt === 0) { let s = from; for (let z = k; z < e; z++) { T[z - k] = s; s += need(z) * Math.max(0.05, span) / total; } }
      else {   // 間奏がある：空行の手前は前の行に、空行の後ろは次の行に寄せる
        let cut = e; if (e < N) { cut = k; for (let z = k; z <= e && z < N; z++) if (blankBefore[z]) { cut = z; break; } if (k > 0 && !blankBefore.slice(k, e + 1).some(Boolean)) cut = e; }
        let s = from + 0.1; for (let z = k; z < cut; z++) { T[z - k] = s; s += need(z); }
        let r = to; for (let z = e - 1; z >= cut; z--) { r -= need(z); T[z - k] = r; }
      }
      for (let z = k; z < e; z++) L[z] = { t: Math.max(0, T[z - k]), conf: 'check', why: exact ? 'far' : 'unheard', guess: true };
    }
    for (let z = k; z < e; z++) L[z].end = L[z].t + mor[z] * gRate + 0.1;
    k = e;
  }

  if (!exact) evenRepeats(U, L, A, blankBefore, dur, mor, gRate);

  /* 5-4. 打点に合わせ、順番を整える */
  const lead = opt.lead || 0; let pv = -Infinity;
  for (let k = 0; k < N; k++) {
    const q = L[k]; let t = q.t;
    if (!exact && !q.locked && !q.guess && opt.onsets && opt.onsets.length) t = snap(t, opt.onsets, 0.2);
    if (!q.locked) t = Math.max(0, t - lead);
    if (t < pv + 0.12) { if (!q.locked) t = pv + 0.12; if (!exact && q.conf === 'ok' && pv - q.t > 0.4) { q.conf = 'check'; q.why = 'pace'; } }
    pv = t; const d = t - q.t; q.t = t;
    const nx = L[k + 1] ? L[k + 1].t : dur; q.end = Math.max(t + 0.2, Math.min(q.end, isFinite(nx) ? Math.max(nx, t + 0.2) : q.end));
    res[idx[k]] = { t: +t.toFixed(3), tEnd: +q.end.toFixed(3), conf: q.conf, why: q.why ? WHY[q.why] : null, code: q.why, guess: !!q.guess, locked: !!q.locked, span: exact && q.pr ? [A[q.pr[0][1]].ix, A[q.pr[q.pr.length - 1][1]].ix] : undefined, ratio: q.ratio == null ? 0 : +q.ratio.toFixed(2), upTo: q.z ? [q.z[0], +A[q.z[1]].t.toFixed(2), +A[q.z[1]].te.toFixed(2)] : null, ct: q.pr ? charTimes(lines[idx[k]], U[k], q.pr, A, t, q.end, d) : null };
  }
  let ok = 0, heard = 0; res.forEach(r => { if (r) { if (r.conf === 'ok') ok++; if (!r.guess && !r.locked) heard++; } });
  const share = ok / N;
  return { lines: res, ok: ok, check: N - ok, total: N, heard: heard, verdict: share >= 0.7 ? 'good' : share >= 0.3 ? 'partial' : 'bad', rate: gRate, heads: phraseHeads(A) };
}
/**
 * 「まわれまわれ」のような同じ行が3つ以上続く所は、AI が回数を数えまちがえやすい。
 * 同じ言葉のくり返しは等間隔で歌うことが多いので、聞き取れた句の頭にいちばんよく合う間隔を探して並べる。
 */
function evenRepeats(U, L, A, blank, dur, mor, rate) {
  const key = U.map(u => u.map(x => x.s).join(' '));
  for (let k = 0; k < U.length;) {
    let e = k + 1; while (e < U.length && key[e] === key[k] && !blank[e]) e++;
    const K = e - k; if (K < 3 || L.slice(k, e).some(q => q.locked)) { k = e; continue; }
    const iv = []; for (let z = k + 1; z < e; z++) iv.push(L[z].t - L[z - 1].t);
    if (L.slice(k, e).every(q => q.conf === 'ok') && Math.max.apply(null, iv) < Math.min.apply(null, iv) * 1.3) { k = e; continue; }
    const lo = k ? L[k - 1].end - 0.2 : 0, hi = (() => { let z = e, s = 0; while (z < U.length && L[z].guess) { s += mor[z] * rate + 0.2; z++; } return (z < U.length ? L[z].t : Math.min(dur, 1e9)) - s; })();
    const hs = A.filter(x => x.phrase && x.t >= lo && x.t < hi - 0.1).map(x => x.t).concat(L.slice(k, e).filter(q => q.pr && q.ratio >= 0.75 && !A[q.a[1]].bad).map(q => q.t)).sort((x, y) => x - y).filter((t, i, z) => !i || t - z[i - 1] > 0.12), pmin = Math.max(0.35, mor[k] * rate * 0.7), pmax = mor[k] * rate * 2.2 + 0.9;
    let best = null;
    for (let i = 0; i < Math.min(4, hs.length); i++) for (let j = i + 1; j < Math.min(hs.length, i + 40); j++) for (let q = 1; q < K; q++) {
      const p = (hs[j] - hs[i]) / q; if (p < pmin || p > pmax || hs[i] + (K - 1) * p + pmin * 0.7 > hi + 0.2) continue;
      let sc = 0, n = 0; for (let z = 0; z < K; z++) { let d = 1e9; for (const h of hs) d = Math.min(d, Math.abs(h - hs[i] - z * p)); if (d < p * 0.15 + 0.03) { n++; sc += 1 - d / (p * 0.2 + 0.05); } }
      sc -= i * 0.3 + q * 0.01; if (!best || sc > best.sc) best = { sc: sc, a: hs[i], p: p, n: n };
    }
    if (best && best.n >= Math.max(2, K * 0.5)) for (let z = 0; z < K; z++) {
      const t = best.a + z * best.p; let near = null; for (const h of hs) if (Math.abs(h - t) < best.p * 0.15 + 0.03 && (near == null || Math.abs(h - t) < Math.abs(near - t))) near = h;
      const q = L[k + z], sure = near != null && best.n >= K * 0.75; q.t = near == null ? t : near; q.end = q.t + Math.min(best.p * 0.95, mor[k] * rate + 0.25); q.pr = null; q.guess = false; q.ratio = q.ratio || 0.5;
      q.conf = sure ? 'ok' : 'check'; q.why = sure ? null : 'repeat';
    }
    k = e;
  }
}
function snap(t, on, win) {
  let best = null, bs = -1e9;
  for (const o of on) { const d = Math.abs(o.t - t); if (d > win) continue; const s = o.s - 0.9 * d / win; if (s > bs) { bs = s; best = o.t; } }
  return best != null ? best : t;
}
/** 静かな所から声が立ち上がった時刻（聞き取りの手がかりが何もないときだけ使う） */
function voiceStarts(env, from, to) {
  const a = Math.max(0, Math.floor(from / ENV_HOP)), b = Math.min(env.length, Math.ceil(to / ENV_HOP)); if (b - a < 60) return [];
  const v = Array.from(env.slice(a, b)).sort((x, y) => x - y), lo = v[Math.floor(v.length * 0.15)], hi = v[Math.floor(v.length * 0.9)]; if (hi - lo < 9) return [];
  const th = lo + (hi - lo) * 0.55, out = []; let quiet = 40;
  for (let i = a; i < b - 25; i++) { const on = envMean(env, i * ENV_HOP, i * ENV_HOP + 0.06) > th; if (on) { if (quiet >= 35) out.push(i * ENV_HOP); quiet = 0; } else quiet++; }
  return out;
}
/**
 * 声がしている区間のまとまり [{s,e}]。1.2秒より短い息つぎはつなげる。声と伴奏の差がはっきりしない曲では null。
 * AI は、伴奏だけの所から聴き始めると「(音楽)」とだけ答えて歌を聞きもらすので、聴き直しはここから始める。
 */
function voiceIslands(env) {
  if (!env || env.length < 300) return null; const st = 5, m = []; for (let i = 0; i + st <= env.length; i += st) { let x = 0; for (let k = 0; k < st; k++) x += env[i + k]; m.push(x / st); }
  const v = m.slice().sort((a, b) => a - b), lo = v[Math.floor(v.length * 0.12)], hi = v[Math.floor(v.length * 0.93)]; if (hi - lo < 8) return null;
  const th = lo + (hi - lo) * 0.5, H = st * ENV_HOP, out = []; let on = 0;
  for (let i = 0; i < m.length; i++) { on = 0; for (let k = i; k < i + 5 && k < m.length; k++) on += m[k] > th ? 1 : 0; if (on < 3) continue; const a = i * H, e = (i + 5) * H, p = out[out.length - 1]; if (p && a - p.e < 1.2) p.e = e; else out.push({ s: a, e: e }); }
  return out.filter(x => x.e - x.s > 0.5);
}
/**
 * cnt 行を、句の頭 heads に順番どおり割り当てる。「/」で切った行は、途中でも息つぎがあるものとして扱う。無理なら null。
 * 空行をはさまずに続く行は、続けて歌うのがふつうなので、間が空くほど減点する。
 */
function assignHeads(heads, cnt, textOf, needOf, from, to, blankOf, looseEnd, looseStart) {
  const M = heads.length, seg = []; if (!M || cnt > 40) return null;
  for (let z = 0; z < cnt; z++) { const p = String(textOf(z)).split(/[\/／]/).map(x => sumM(toUnits(x))).filter(x => x > 0), all = p.reduce((x, y) => x + y, 0) || 1; (p.length ? p : [1]).forEach((m, i) => seg.push({ first: i === 0, gap: i === 0 && blankOf(z) ? 0.01 : 0.12, need: needOf(z) * (p.length ? m / all : 1) })); }
  if (looseStart) seg[0].gap = 0.01;
  // F[i][j]: i 個目までの句を置き、最後に j 番目の頭を使ったときの点（小さいほど良い）
  const K = seg.length, F = Array.from({ length: K + 1 }, () => new Array(M + 1).fill(1e9)), Bk = Array.from({ length: K + 1 }, () => new Array(M + 1).fill(0)), sk = [0]; for (let j = 0; j < M; j++) sk.push(sk[j] + heads[j].w);
  F[0][0] = 0;
  for (let i = 1; i <= K; i++) for (let j = 0; j <= M; j++) {
    let v = F[i - 1][j] + (seg[i - 1].first ? 0.9 : 0.25) + (i === 1 && j === 0 ? 0.2 : 0), b = -1;   // 手がかりなしで続けて置く
    if (j) for (let q = 0; q < j; q++) {
      if (F[i - 1][q] >= 1e9) continue; const t = heads[j - 1].t, p = q ? heads[q - 1].t : from; let nd = 0, w = i - 2; if (q) { for (; w >= 0 && Bk[w + 1][q] === -1; w--) nd += seg[w].need; if (w >= 0) nd += seg[w].need; }
      const idle = Math.max(0, t - p - nd), tight = Math.max(0, nd - (t - p)), c = F[i - 1][q] + (sk[j - 1] - sk[q]) + heads[j - 1].c + Math.min(1.6, idle * seg[i - 1].gap) + Math.min(1.5, tight / Math.max(0.5, nd) * 1.6);
      if (c < v) { v = c; b = q; }
    }
    F[i][j] = v; Bk[i][j] = b;
  }
  let bj = 0, bv = 1e9; for (let j = 0; j <= M; j++) { const idle = Math.max(0, to - (j ? heads[j - 1].t : from) - seg[K - 1].need), v = F[K][j] + (sk[M] - sk[j]) + Math.min(1.6, idle * (looseEnd ? 0.01 : 0.12)) + (seg[K - 1].need > (to - (j ? heads[j - 1].t : from)) * 1.4 ? 0.6 : 0); if (v < bv) { bv = v; bj = j; } }
  const T = new Array(K).fill(null); for (let i = K, j = bj; i > 0; i--) { const b = Bk[i][j]; if (b >= 0) { T[i - 1] = heads[j - 1].t; j = b; } }
  if (T.every(x => x == null)) return null;
  for (let z = 0; z < K; z++) if (T[z] == null) {
    let y = z; while (y < K && T[y] == null) y++;
    if (z === 0) { let r = T[y]; for (let x = y - 1; x >= 0; x--) { r -= seg[x].need; T[x] = Math.max(0.05 * (x + 1), r); } }
    else { let sp = 0; for (let x = z - 1; x < y; x++) sp += seg[x].need; const room = (y < K ? T[y] : to) - T[z - 1], sc = Math.min(1, room / sp); for (let x = z; x < y; x++) T[x] = T[x - 1] + seg[x - 1].need * sc; }
    z = y;
  }
  return T.filter((t, z) => seg[z].first);
}
/** 1文字ごとの時刻（カラオケ表示・語ごとの書き出し用）。[...text] の順に並ぶ */
function charTimes(text, u, pr, A, t0, t1, shift) {
  const xs = [], ts = []; let acc = 0; const pos = u.map(x => { const p = acc; acc += x.m; return p; });
  const add = (x, t) => { if (!xs.length || (x > xs[xs.length - 1] && t >= ts[ts.length - 1])) { xs.push(x); ts.push(t); } };
  add(0, t0); for (const p of pr) if (p[0] > 0) { const t = Math.min(t1, A[p[1]].t + (Math.abs(shift) < 0.3 ? 0 : shift)); if (t >= t0) add(pos[p[0]], t); } add(acc, Math.max(t1, ts[ts.length - 1]));
  const f = x => { let i = 0; while (i < xs.length - 2 && xs[i + 1] < x) i++; const d = xs[i + 1] - xs[i] || 1; return ts[i] + (ts[i + 1] - ts[i]) * Math.max(0, Math.min(1, (x - xs[i]) / d)); };
  const out = []; let ui = 0, last = t0, off = 0;
  for (const ch of text) {
    while (ui < u.length - 1 && u[ui].e <= off) ui++;
    const q = u[ui]; if (q && off >= q.i && off < q.e) { const inU = q.lat && q.e > q.i ? (off - q.i) / (q.e - q.i) : 0; last = f(pos[ui] + q.m * inU); }
    out.push(+last.toFixed(2)); off += ch.length;
  }
  return out;
}

/* ════ 6. もう一度だけ聴き直す所を選ぶ ════ */
/** 歌の言葉を歌詞の文字から決める。日英まじりは、歌う量の多いほう */
function guessLanguage(lines) {
  let ja = 0, en = 0; for (const t of lines) for (const u of toUnits(t)) if (u.lat) { if (/[a-z]/.test(u.s)) en += u.m; } else ja += u.m;
  return en > ja ? 'english' : 'japanese';
}
/**
 * 要確認の行のまわりだけ、切り出して聴き直す計画。英語まじりの行は英語で聴き直す。
 * 長い区間をまとめて聴かせると、AI が同じ言葉をくり返す幻聴を起こしやすいので、1回は16秒までに切る。
 * heardAt は、もう聴き直した区間の記録 [{from,to,lang,again}]。同じ所は、切り出し方を変えて2回まで。
 */
const WIN = 16;
/**
 * lo〜hi を、AI に聴かせる長さに切る。同じ所でも切り方で聞き取れたり聞き取れなかったりするので、回ごとに変える。
 * 1回目：声の区間に合わせて16秒まで。2回目：静かな所で切って10秒まで。3回目：1つ前の行（ctx から）も含めて流れごと。
 */
function cutWindows(lo, hi, again, dur, islands, env, ctx) {
  const out = [], pad = again > 1 ? 1 : 0.45, max = again === 2 ? 10 : WIN;
  if (again === 3) { const f = Math.max(0, ctx), t = Math.min(dur, hi + 0.9, f + 26); return t - f < 1.5 ? out : [[f, t]]; }
  let runs = [[lo, hi]];
  if (islands) {
    const g = []; for (const x of islands) { const s = Math.max(lo, x.s - pad), e = Math.min(hi, x.e + 0.6); if (e - s < 0.8) continue; const p = g[g.length - 1]; if (p && s - p[1] < 3 && e - p[0] <= max + 1) p[1] = e; else g.push([s, e]); }
    if (g.length) runs = g;
  }
  for (const r of runs) {
    let f = r[0];
    while (r[1] - f > max + 3) {   // 長い区間は、いちばん静かな所で切る
      let c = f + max, bv = 1e9; if (env) for (let t = f + max * 0.55; t <= f + max; t += 0.05) { const v = envMean(env, t, t + 0.25); if (v < bv) { bv = v; c = t; } }
      out.push([f, c + 0.35]); f = env ? c - 0.1 : c - 3;
    }
    if (r[1] - f >= 0.8) out.push([f, r[1]]);
  }
  return out;
}
function planRetries(lines, result, mainLang, dur, heardAt, islands, env) {
  const out = [], R = result.lines, idx = lines.map((t, i) => i).filter(i => R[i]), lg = k => guessLanguage([lines[idx[k]]]), open = k => R[idx[k]].conf !== 'ok' && !R[idx[k]].locked && R[idx[k]].code !== 'mono';
  heardAt = heardAt || [];
  const covered = (f, t, lang, again) => { let c = 0; for (const h of heardAt) if (h.lang === lang && h.again === again) c = Math.max(c, (Math.min(t, h.to) - Math.max(f, h.from)) / (t - f)); return c > 0.7; };
  for (let k = 0; k < idx.length; k++) {
    if (!open(k)) continue; const L0 = lg(k); let e = k;
    while (e + 1 < idx.length && open(e + 1) && lg(e + 1) === L0) e++;
    let a = k - 1; while (a >= 0 && R[idx[a]].guess) a--; let b = e + 1; while (b < idx.length && R[idx[b]].guess) b++;
    const floor = a >= 0 ? R[idx[a]].tEnd : 0, ceil = b < idx.length ? R[idx[b]].t : dur, first = R[idx[k]], last = R[idx[e]];
    // どこで歌ったか分からない行は前後の確かな行のあいだ全部、場所の見当がついている行はそのまわりだけ
    let lo = floor - 0.4, hi = ceil + 0.3; const far = x => x.guess || x.code === 'gap' || x.code === 'alone'; if (!far(first)) lo = Math.max(Math.min(lo, first.t - 0.4), first.t - 7); if (!far(last)) hi = Math.min(hi, last.tEnd + 6); lo = Math.max(0, lo); hi = Math.min(dur, hi);
    for (let again = 1, hit = false; again <= 3 && !hit; again++) for (const w of cutWindows(lo, hi, again, dur, islands, env, a >= 0 ? R[idx[a]].t - 0.3 : lo - 2)) if (!covered(w[0], w[1], L0, again)) { out.push({ from: +w[0].toFixed(2), to: +w[1].toFixed(2), lang: L0, lines: idx.slice(k, e + 1), alt: L0 !== mainLang, again: again }); hit = true; break; }
    k = e;
  }
  return out.sort((x, y) => (x.again - y.again) || (y.alt - x.alt) || (x.from - y.from));
}
/** 聴き直した結果で、良くなった行だけ差し替える */
function mergeRetry(lines, result, win, chunks, opt) {
  // 1つ前の行の終わりが区間に入っているなら、その行もいっしょに当てはめる（前の行の終わりの音を、次の行の頭と取り違えない）
  let bf = win.lines[0] - 1; while (bf >= 0 && !result.lines[bf]) bf--; if (bf >= 0 && (result.lines[bf].guess || result.lines[bf].tEnd < win.from + 0.2)) bf = -1;
  let pv = win.lines[0] - 1; while (pv >= 0 && !result.lines[pv]) pv--; const clean = pv >= 0 && !result.lines[pv].guess && result.lines[pv].tEnd < win.from + 0.6;   // 前の行は、この区間のほぼ手前で終わっている：区間の頭の声は、この行のもの
  const sub = lines.map((t, i) => i === bf || win.lines.indexOf(i) >= 0 ? t : ''), cs = (chunks || []).map((c, i) => ({ text: c.text, edge: i === 0 && win.from > 0 && c.timestamp[0] < 0.06, timestamp: [c.timestamp[0] + win.from, (c.timestamp[1] == null ? c.timestamp[0] : c.timestamp[1]) + win.from] }));
  const r = alignLines(sub, cs, Object.assign({}, opt, { locked: null, duration: win.to, rate: result.rate, clean: clean })); let n = 0; const R = result.lines.map(x => x && Object.assign({}, x));
  const edge = win.from > 0 ? win.from + 0.1 : -1, heads = (result.heads || []).filter(t => t < win.from + 0.3 || t > win.to - 0.3).concat(r.heads.filter(t => t > edge)).sort((x, y) => x - y);
  for (const i of win.lines) {
    const a = R[i], b = r.lines[i]; if (!b || b.guess) continue;
    const p = prevT(R, i), q = nextT(R, i);
    // 別の言葉として聴き直すと、AI は前の行の終わりを「I love you」と聞きちがえることがある。前の行をまだ歌っている間に始まる答えは使わない
    if (win.alt && pv >= 0 && i === win.lines[0] && !result.lines[pv].guess && b.t < result.lines[pv].tEnd - 0.5) continue;
    if ((b.conf === 'ok' || (b.ratio >= 0.4 && b.ratio > a.ratio + 0.15)) && b.t > p && b.t < q) { R[i] = b; n++; }
  }
  return finish(R, n, lines, Object.assign({}, opt, { rate: result.rate, heads: heads }));
}
/**
 * 自動の時刻合わせ全体の流れ。listen(from, to, lang, again) は「その区間を AI に聴かせて [{text,timestamp}] を返す」関数で、
 * 画面では Worker、テストでは保存した結果を渡す。
 */
async function autoAlign(lines, opt) {
  const dur = opt.duration, lang = opt.lang || guessLanguage(lines), islands = voiceIslands(opt.env), base = { env: opt.env, islands: islands, onsets: opt.onsets, duration: dur, lead: opt.lead, wordLevel: true };
  const first = await opt.listen(0, dur, lang, 0); base.wordLevel = first.wordLevel !== false;
  let r = alignLines(lines, first.chunks, Object.assign({ locked: opt.locked }, base)); r = finish(r.lines, 0, lines, Object.assign({}, base, { rate: r.rate, heads: r.heads })); let left = Math.min(240, Math.max(80, dur * 1.4)), done = 0; const heardAt = [];
  for (let guard = 0; guard < 16; guard++) {   // 1か所直るたびに、残りの計画を立て直す（前後の行が決まると、次はもっと狭く聴ける）
    const plan = planRetries(lines, r, lang, dur, heardAt, islands, opt.env), w = plan.find(x => x.to - x.from <= left); if (!w) break;
    left -= w.to - w.from; done++; heardAt.push(w);
    if (opt.onRetry) opt.onRetry(done, w, done + plan.length - 1);
    const c = await opt.listen(w.from, w.to, w.lang, w.again); r = mergeRetry(lines, r, w, c.chunks, Object.assign({}, base, { wordLevel: c.wordLevel !== false }));
  }
  r.retries = done; r.lang = lang; return r;
}
function prevT(R, i) { for (let k = i - 1; k >= 0; k--) if (R[k] && !R[k].guess) return R[k].t; return -1; }
function nextT(R, i) { for (let k = i + 1; k < R.length; k++) if (R[k] && !R[k].guess) return R[k].t; return Infinity; }
/** 「ラララ ラララ」「la la la」のように、同じ音をくり返すだけの行か */
function isMono(u) { for (const p of [1, 2]) if (u.length >= p * 3 && u.every((x, i) => i < p || x.s === u[i - p].s)) return true; return false; }
/** from〜to で、少し静かになってから声が立ち上がり、そのまま続いた時刻。息つぎの短い「ラララ／ラララ」を分けるために使う */
function shortStarts(env, from, to) {
  const a = Math.max(0, Math.floor(from / ENV_HOP)), b = Math.min(env.length, Math.ceil(to / ENV_HOP)); if (b - a < 80) return [];
  const v = Array.from(env.slice(a, b)).sort((x, y) => x - y), lo = v[Math.floor(v.length * 0.2)], hi = v[Math.floor(v.length * 0.85)]; if (hi - lo < 6) return [];
  const th = lo + (hi - lo) * 0.6, on = i => envMean(env, i * ENV_HOP, i * ENV_HOP + 0.08) > th, out = []; let quiet = 40, run = 0;
  for (let i = a; i < b; i++) if (on(i)) { run++; if (run === 25 && quiet >= 18) { out.push((i - 24) * ENV_HOP); quiet = 0; } else if (run > 25) quiet = 0; } else { quiet += run < 25 ? run + 1 : 1; run = 0; }
  return out;
}
/**
 * 「ラララ ラララ」のような行が続く所は、聞き取った文字ではどれが何行目か決められない。
 * 声の出だしが行の数だけ見つかったら、その順に置く。見つからなければ、いまの推定のまま。
 */
function placeMono(R, lines, opt) {
  if (!opt.env) return; const ids = R.map((r, i) => i).filter(i => R[i]), mono = ids.map(i => isMono(toUnits(lines[i])) && !R[i].locked), rate = opt.rate || 0.16;
  for (let k = 0; k < ids.length; k++) {
    if (!mono[k]) continue; let e = k; while (e < ids.length && mono[e]) e++; const K = e - k; if (K < 2) continue;
    const p = k ? R[ids[k - 1]] : null, from = p ? Math.max(p.t + sumM(toUnits(lines[ids[k - 1]])) * Math.min(rate, 0.12), p.tEnd - 0.5) : 0, to = e < ids.length ? R[ids[e]].t - 0.25 : Math.min(opt.duration || 1e9, R[ids[e - 1]].t + 8);
    const st = shortStarts(opt.env, from, to), sm = sumM(toUnits(lines[ids[k]])) * 0.05; let best = null;
    for (let i = 0; i + K <= st.length; i++) { const iv = []; for (let z = 1; z < K; z++) iv.push(st[i + z] - st[i + z - 1]); const mx = Math.max.apply(null, iv), mn = Math.min.apply(null, iv); if (mn < sm || mx > mn * 1.8 + 0.2) continue; if (!best || mx - mn < best.d) best = { d: mx - mn, i: i }; }
    if (best) for (let z = 0; z < K; z++) { const i = ids[k + z], t = Math.max(0, (opt.onsets ? snap(st[best.i + z], opt.onsets, 0.1) : st[best.i + z]) - (opt.lead || 0)); R[i] = Object.assign({}, R[i], { t: +t.toFixed(3), tEnd: +(t + Math.max(0.4, sumM(toUnits(lines[i])) * rate)).toFixed(3), conf: 'check', code: 'mono', why: WHY.mono, guess: false, ct: null }); }
    k = e;
  }
}
/**
 * 「確か」と言えるかを、行どうしの間隔で見直す。1行だけ見ると正しく聞き取れていても、となりのサビの時刻ということがある。
 * ・同じ2行の並びがほかにもあれば、間隔をくらべる（1回目のサビでは5秒、2回目では23秒なら、2回目はあやしい）
 * ・くらべる相手がなくても、くり返し出てくる歌詞の前が長く空き、その間に声が聞こえるなら、1つ先のくり返しへ飛んだのかもしれない
 */
function doubtGaps(R, lines, opt) {
  const ids = R.map((r, i) => i).filter(i => R[i]), key = ids.map(i => keyOf(lines[i])), rate = opt.rate || 0.16, sure = r => !r.guess && !r.locked;
  ids.forEach((i, k) => { if (R[i].code === 'gap' || R[i].code === 'alone') R[i] = Object.assign({}, R[i], { conf: 'ok', code: null, why: null }); });
  const d = ids.map((i, k) => k && i - ids[k - 1] === 1 && !R[i].guess && !R[ids[k - 1]].guess ? R[i].t - R[ids[k - 1]].t : null), bad = (k, code) => { const i = ids[k]; if (sure(R[i]) && R[i].conf === 'ok') R[i] = Object.assign({}, R[i], { conf: 'check', code: code, why: WHY[code] }); };
  for (let k = 1; k < ids.length; k++) {
    if (d[k] == null) continue; let ref = null; for (let q = 1; q < ids.length; q++) if (q !== k && d[q] != null && key[q] === key[k] && key[q - 1] === key[k - 1]) ref = ref == null ? d[q] : Math.min(ref, d[q]);
    const a = Math.max(R[ids[k - 1]].tEnd, R[ids[k - 1]].t + sumM(toUnits(lines[ids[k - 1]])) * rate) + 0.8, b = R[ids[k]].t - 0.8; let v = opt.islands ? 0 : 99; for (const x of opt.islands || []) v += Math.max(0, Math.min(b, x.e) - Math.max(a, x.s));
    let code = null; if (ref != null) { if (d[k] > ref * 1.7 + 2 && v > 1) code = 'gap'; } else if (opt.islands && d[k] > 8 && b - a > 3 && v > 2.5 && key.indexOf(key[k]) !== key.lastIndexOf(key[k])) code = 'alone';
    if (!code) continue; bad(k, code); for (let q = k + 1; q < ids.length && d[q] != null && code === 'gap'; q++) bad(q, code);   // 飛んだ行に続く行も、いっしょに飛んでいる
  }
  // AI が2回目のサビをまるごと聞きもらすと、2回目の歌詞が3回目のサビに当たり、3回目の歌詞は行き場がなくなる。
  // 「手前に当てはまっていない声があり、同じ歌詞が後ろで聞き取れていない」なら、1つ先のサビに当たっているとみる
  if (opt.islands) for (let k = 1; k < ids.length; k++) {
    const r = R[ids[k]]; if (r.guess || r.locked) continue; const later = z => key.some((x, q) => q > z && x === key[z] && R[ids[q]].guess); if (!later(k)) continue;
    let p = k - 1, need = 0; while (p >= 0 && R[ids[p]].guess) need += sumM(toUnits(lines[ids[p--]])) * rate; const a = p < 0 ? 0 : R[ids[p]].tEnd + 0.8, b = r.t - 0.8; let v = 0; for (const x of opt.islands) v += Math.max(0, Math.min(b, x.e) - Math.max(a, x.s));
    if (v - need > 3) for (let q = k; q < ids.length && !R[ids[q]].guess && (q === k || later(q)); q++) bad(q, 'alone');
  }
}
/**
 * 「ふたりの影が I love you」の次が「I love you」のとき、AI が1回しか書かないと、前の行の終わりの声に次の行が当たって2秒近く早く出る。
 * 前の行の「I love you」がまだ聞き取れていないのに、そのすぐ後ろで始まっている行は、次に声が立ち上がる所へ移し、「確か」とは言わない。
 */
function doubtJoint(R, lines, opt) {
  const ids = R.map((r, i) => i).filter(i => R[i]), rate = Math.min(0.3, opt.rate || 0.16);
  for (let k = 1; k < ids.length; k++) {
    const p = R[ids[k - 1]], r = R[ids[k]]; if (p.guess || r.guess || r.locked || !p.upTo || !r.upTo) continue;
    const pu = toUnits(lines[ids[k - 1]]), n = sameJoint(pu, toUnits(lines[ids[k]])); if (!n) continue;
    const left = sumM(pu, p.upTo[0] + 1), done = p.upTo[0] >= pu.length - n, end = done ? p.upTo[1] + 0.2 : p.upTo[2] + Math.max(0.5, left * rate * 0.8); if (r.t >= end) continue;
    const own = sumM(toUnits(lines[ids[k]])) * rate * 0.6, nx = R[ids[k + 1]], to = Math.min(nx ? nx.t - 0.3 : opt.duration || 1e9, r.t + 6), rise = x => envMean(opt.env, x, x + 0.3) - envMean(opt.env, x - 0.4, x - 0.02); let t = r.t, best = 4;
    if (opt.env) for (let x = end - 0.2; x < to - own && x + 0.3 < opt.env.length * ENV_HOP; x += 0.02) { const v = rise(x); if (v > best) { best = v; t = x; } }   // いちばんはっきり息をついだ所
    R[ids[k]] = Object.assign({}, r, { t: +t.toFixed(3), tEnd: +Math.max(t + 0.4, r.tEnd).toFixed(3), conf: 'check', code: 'joint', why: WHY.joint, ct: t === r.t ? r.ct : null });
  }
}
/** 確かな行を動かさず、推定の行だけを置き直してから数える */
function finish(R, changed, lines, opt) {
  const ids = R.map((r, i) => i).filter(i => R[i]), need = i => sumM(toUnits(lines[i])) * 0.05;
  for (let again = true; again;) {   // 歌えないほど詰まった2行は、どちらかの時刻がまちがい
    again = false; let p = -1, sp = 0;
    for (const i of ids) { if (R[i].guess) { sp += need(i); continue; } if (p >= 0 && R[i].t - R[p].t < sp + need(p)) { const a = R[p], b = R[i], x = a.locked ? i : b.locked ? p : ((a.conf === 'ok') - (b.conf === 'ok') || a.ratio - b.ratio) >= 0 ? i : p; if (!R[x].locked) { R[x] = Object.assign({}, R[x], { guess: true, conf: 'check', code: 'unheard', why: WHY.unheard, ct: null }); again = true; break; } } p = i; sp = 0; }
  }
  if (ids.some(i => R[i].guess) && ids.some(i => !R[i].guess)) {
    const lk = {}, le = {}; ids.forEach(i => { if (!R[i].guess) { lk[i] = R[i].t; le[i] = R[i].tEnd; } });
    const f = alignLines(lines, [], Object.assign({}, opt, { locked: lk, lockedEnd: le, lead: 0, exact: false })); ids.forEach(i => { if (R[i].guess && f.lines[i]) R[i] = f.lines[i]; });
  }
  placeMono(R, lines, opt); doubtJoint(R, lines, opt); doubtGaps(R, lines, opt); ids.forEach((i, k) => {   // 同じ音のくり返しが続く行は、置けていても「確か」とは言わない
    const m = j => ids[j] != null && isMono(toUnits(lines[ids[j]])); if (R[i].conf === 'ok' && !R[i].locked && m(k) && (m(k - 1) || m(k + 1))) R[i] = Object.assign({}, R[i], { conf: 'check', code: 'mono', why: WHY.mono });
  });
  let ok = 0, heard = 0, pv = null; for (const i of ids) { const r = R[i]; if (pv && r.t < pv.t + 0.12 && !r.locked) { r.t = +(pv.t + 0.12).toFixed(3); r.tEnd = Math.max(r.tEnd, r.t + 0.2); } if (pv && pv.tEnd > r.t) pv.tEnd = Math.max(pv.t + 0.12, r.t); if (r.conf === 'ok') ok++; if (!r.guess && !r.locked) heard++; pv = r; }
  const N = ids.length, sh = ok / Math.max(1, N); return { lines: R, ok: ok, check: N - ok, total: N, heard: heard, changed: changed || 0, rate: opt.rate, heads: opt.heads, verdict: sh >= 0.7 ? 'good' : sh >= 0.3 ? 'partial' : 'bad' };
}

/** 時刻のない行だけ、前後の行から推定して埋める（行を足したときに使う） */
function fillMissing(lines, times, dur) {
  const pad = lines.map(x => String(x).trim() && !toUnits(x).length ? 'ら' : x);   // 「♪♪♪」のような記号だけの行にも、短い1行ぶんの場所を取る
  const lk = {}; let any = false; times.forEach((t, i) => { if (typeof t === 'number' && toUnits(pad[i]).length) { lk[i] = t; any = true; } }); if (!any) return null;
  const r = alignLines(pad, [], { locked: lk, duration: dur }); r.lines.forEach((x, i) => { if (x && !x.locked) { x.code = pad[i] === lines[i] ? 'fill' : 'mark'; x.why = WHY[x.code]; x.ct = null; } }); return r.lines;
}

/* ════ 7. 歌詞を書きかえたとき、同じ行に時刻を付け替える ════ */
const keyOf = t => { const u = toUnits(t); return u.length ? u.map(x => x.s).join('|') : ''; };
function lineSim(a, b) {   // 文字の重なりの割合（0〜1）
  const x = toUnits(a).map(u => u.s), y = toUnits(b).map(u => u.s); if (!x.length || !y.length) return 0;
  let p = new Array(y.length + 1).fill(0); for (const c of x) { const q = [0]; for (let j = 1; j <= y.length; j++) q[j] = c === y[j - 1] ? p[j - 1] + 1 : Math.max(p[j], q[j - 1]); p = q; }
  return Math.max(2 * p[y.length] / (x.length + y.length), p[y.length] / Math.min(x.length, y.length) * (Math.min(x.length, y.length) >= 4 ? 0.8 : 0.4));
}
/**
 * 前の行（old）と新しい行（now）を文面で突き合わせ、新しい行ごとに「前のどの行か」（なければ -1）を返す。
 * 行番号で引き継ぐと、途中に1行足しただけで後ろの時刻が全部ずれていた。
 */
function matchLines(oldT, nowT) {
  const n = oldT.length, m = nowT.length, map = new Array(m).fill(-1), a = oldT.map(keyOf), b = nowT.map(keyOf);
  let s = 0; while (s < n && s < m && a[s] === b[s]) { map[s] = s; s++; }
  let e = 0; while (e < n - s && e < m - s && a[n - 1 - e] === b[m - 1 - e]) { map[m - 1 - e] = n - 1 - e; e++; }
  const N = n - s - e, M = m - s - e; if (N <= 0 || M <= 0) return map;
  // 同じ文面の行を順番どおりに結ぶ
  const D = Array.from({ length: N + 1 }, () => new Uint16Array(M + 1));
  const wgt = i => a[s + i] ? 3 : 1;
  for (let i = N - 1; i >= 0; i--) for (let j = M - 1; j >= 0; j--) D[i][j] = a[s + i] === b[s + j] ? D[i + 1][j + 1] + wgt(i) : Math.max(D[i + 1][j], D[i][j + 1]);
  for (let i = 0, j = 0; i < N && j < M;) { if (a[s + i] === b[s + j] && D[i][j] === D[i + 1][j + 1] + wgt(i)) { map[s + j] = s + i; i++; j++; } else if (D[i + 1][j] >= D[i][j + 1]) i++; else j++; }
  const real = map.filter((x, j) => x >= 0 && b[j]).length, now = b.filter(Boolean).length;
  // 残りの区間：似ている行どうしを結ぶ。数が同じで、ほかの行がほとんど変わっていなければ「その行を書き直した」とみなす
  let j = 0;
  while (j < m) {
    if (map[j] >= 0) { j++; continue; }
    let k = j; while (k < m && map[k] < 0) k++;
    const lo = j > 0 ? map[j - 1] + 1 : 0, hi = k < m ? map[k] : n, cntO = hi - lo, cntN = k - j;
    if (cntO > 0) {
      const G = Array.from({ length: cntO + 1 }, () => new Float32Array(cntN + 1)), sm = (x, y) => { const v = lineSim(oldT[lo + x], nowT[j + y]); return v >= 0.5 ? v : 0; }, sv = [];
      for (let x = cntO - 1; x >= 0; x--) { sv[x] = []; for (let y = cntN - 1; y >= 0; y--) { const v = cntO * cntN < 40000 ? sm(x, y) : 0; sv[x][y] = v; G[x][y] = Math.max(G[x + 1][y], G[x][y + 1], v ? G[x + 1][y + 1] + v : 0); } }
      for (let x = 0, y = 0; x < cntO && y < cntN;) { if (sv[x][y] && Math.abs(G[x][y] - G[x + 1][y + 1] - sv[x][y]) < 1e-4) { map[j + y] = lo + x; x++; y++; } else if (G[x + 1][y] >= G[x][y + 1]) x++; else y++; }
      const same = cntO === cntN, few = cntN <= 2 && real >= 2 && real >= now * 0.5;
      // 並べ替えただけの行（同じ文面が、まだ結ばれずにほかの場所に残っている）を「書き直した行」と取り違えると、別の行の時刻が付く
      const moved = (x, y) => b.some((t, q) => t && t === a[x] && map[q] < 0) || a.some((t, q) => t && t === b[y] && map.indexOf(q) < 0);
      if (same && few) for (let y = 0; y < cntN; y++) if (map[j + y] < 0 && map.indexOf(lo + y) < 0 && !moved(lo + y, j + y)) map[j + y] = lo + y;
    }
    j = k;
  }
  return map;
}

/* ════ 8. 時刻データを読む（JSON・LRC・SRT・VTT） ════ */
function parseClock(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = String(v == null ? '' : v).trim().replace(',', '.'); if (!s) return null;
  const m = s.match(/^(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/); if (m) return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]);
  const x = s.match(/^(-?\d+(?:\.\d+)?)\s*(ms|s|秒)?$/i); return x ? (+x[1]) / (x[2] && x[2].toLowerCase() === 'ms' ? 1000 : 1) : null;
}
const K_TEXT = ['word', 'text', 'lyric', 'lyrics', 'line', 'content', 'value', 'sentence', 'token', 'char', 'c', 'w', 'label', 'punctuated_word', 'words'];
const K_START = ['start_s', 'start', 'start_time', 'startTime', 'startSec', 'start_sec', 'begin', 'from', 'time', 't', 'ts', 'start_ms', 'startMs', 'startTimeMs', 'offset'];
const K_END = ['end_s', 'end', 'end_time', 'endTime', 'endSec', 'end_sec', 'to', 'stop', 'finish', 'end_ms', 'endMs', 'endTimeMs'];
const K_DUR = ['duration', 'dur', 'duration_s', 'duration_ms', 'durationMs', 'd'];
function pick(o, keys, test) { for (const k of keys) if (Object.prototype.hasOwnProperty.call(o, k) && test(o[k])) return k; return null; }
const isStr = v => typeof v === 'string', isTime = v => (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && parseClock(v) != null);
function readItem(o) {
  if (!o || typeof o !== 'object') return null;
  if (Array.isArray(o)) {   // [開始, 終了, "文字"] や ["文字", 開始, 終了]
    const s = o.filter(isStr), nums = o.filter(v => typeof v === 'number'); return s.length === 1 && nums.length ? { text: s[0], s: nums[0], e: nums.length > 1 ? nums[1] : null, ms: false } : null;
  }
  const kt = pick(o, K_TEXT, isStr); if (!kt) return null;
  if (Array.isArray(o.timestamp)) return isTime(o.timestamp[0]) ? { text: o[kt], s: parseClock(o.timestamp[0]), e: parseClock(o.timestamp[1]), ms: false } : { text: o[kt], s: null, e: null, bad: true };
  const ks = pick(o, K_START, isTime) || (isTime(o.timestamp) ? 'timestamp' : null), ok = o.success !== false;
  if (!ks) return pick(o, K_START, v => v === null) ? { text: o[kt], s: null, e: null, bad: true } : null;
  const ke = pick(o, K_END, isTime), kd = ke ? null : pick(o, K_DUR, isTime), ms = /ms$/i.test(ks), s = parseClock(o[ks]);
  let e = ke ? parseClock(o[ke]) : null; if (e != null && /ms$/i.test(ke) !== ms) e = /ms$/i.test(ke) ? e / 1000 : e * 1000;
  if (kd) { let d = parseClock(o[kd]); if (/ms$/i.test(kd) !== ms) d = /ms$/i.test(kd) ? d / 1000 : d * 1000; e = s + d; }
  return { text: o[kt], s: s, e: e, ms: ms, bad: !ok };
}
/** JSON の中から「文字と時刻の並び」を探す。語ごとの並びがあればそちらを優先 */
function findTimed(node, depth) {
  const found = [];
  (function walk(v, d) {
    if (!v || typeof v !== 'object' || d > 7) return;
    if (Array.isArray(v)) {
      const items = v.map(readItem), good = items.filter(x => x && x.s != null).length;
      if (v.length && good >= Math.max(1, v.length * 0.5)) {
        const kids = v.map(o => { if (!o || typeof o !== 'object' || Array.isArray(o)) return null; for (const k of ['words', 'chars', 'tokens', 'syllables', 'children', 'segs']) if (Array.isArray(o[k]) && o[k].length) { const w = o[k].map(readItem); if (w.filter(x => x && x.s != null).length >= o[k].length * 0.5) return w.filter(Boolean); } return null; });
        const owned = v.map((o, i) => items[i] && items[i].s != null && o && typeof o === 'object' && !Array.isArray(o) && toUnits(items[i].text).length > 0), charry = v.filter((o, i) => owned[i] && Array.isArray(o.chars) && o.chars.length).length, named = v.some((o, i) => owned[i] && isStr(o.section) && o.section.trim());
        if (owned.filter(Boolean).length >= v.length * 0.8 && (charry >= Math.max(1, v.length * 0.3) || (named && !kids.some(Boolean) && rowish(items.filter(Boolean))))) {   // 行の文字と時刻が正。chars は1文字ごとの時刻としてだけ使う
          const meta = []; v.forEach((o, i) => { if (!owned[i]) return; meta.push(Object.assign({}, items[i], { section: isStr(o.section) && o.section.trim() ? o.section.trim() : null, chars: Array.isArray(o.chars) ? o.chars.map(readItem) : null })); });
          found.push({ words: meta, meta: true, rows: true, n: v.length + 2e4 }); return;
        }
        if (kids.filter(Boolean).length >= v.length * 0.5) { const w = []; kids.forEach((ks, i) => { const l = ks || (items[i] ? [Object.assign({ whole: true }, items[i])] : []); l.forEach((x, z) => w.push(Object.assign({}, x, { nl: z === 0 }))); }); found.push({ words: w, rows: true, n: w.length + 1e4 }); }
        else found.push({ words: items.filter(Boolean), rows: false, n: good });
        return;
      }
      v.forEach(x => walk(x, d + 1)); return;
    }
    for (const k of Object.keys(v)) walk(v[k], d + 1);
  })(node, 0);
  if (!found.length) return null; found.sort((a, b) => b.n - a.n); const f = found[0];
  if (!f.rows) {   // [{words:[…]}, {words:[…]}] のように分かれている並びはつなげる
    const same = found.filter(x => !x.rows); if (same.length > 1) { const all = [].concat.apply([], same.slice().sort((a, b) => (a.words.find(w => w.s != null) || { s: 0 }).s - (b.words.find(w => w.s != null) || { s: 0 }).s).map(x => x.words)); let ord = true; for (let i = 1, p = -1; i < all.length; i++) { if (all[i].s == null) continue; if (all[i].s < p - 0.5) ord = false; p = all[i].s; } if (ord) f.words = all; }
  }
  return f;
}
/**
 * 1項目が1行ぶんのデータか、1語ぶんのデータか。終わりの時刻がないデータでは、次の項目までの間を長さとみなす。
 * 語ごとなら、1項目は1秒より短いか1語だけ。行ごとの短い行（「走れ」など）がまじっていても、全体として見れば見分けられる。
 */
function rowish(words, unit) {
  const w = words.filter(x => x.s != null && toUnits(x.text).length); if (!w.length) return false; const len = x => toUnits(x.text).length;
  if (w.filter(x => len(x) > 6 || (len(x) >= 4 && x.e != null && x.e - x.s >= 1.5)).length > w.length * 0.4) return true;
  if (w.length < 2) return false; const k = unit || (w.some(x => x.ms) || w[w.length - 1].s > 3600 ? 1000 : 1), d = w.map((x, i) => ((x.e != null ? x.e : w[i + 1] ? w[i + 1].s : NaN) - x.s) / k).filter(v => v >= 0).sort((a, b) => a - b);
  return d.length > 0 && d[d.length >> 1] >= 1 && w.filter(x => len(x) >= 2).length >= w.length * 0.5;
}
const latinEdge = (a, b) => /[A-Za-z0-9'’,.!?;:)]$/.test(a) && /^[A-Za-z0-9'’(]/.test(b);

/** 語の並び → 行の並び [{text, start, end, words:[{text,start,end,bad}]}] */
function groupWords(words, rows) {
  const lines = []; let cur = null, prev = null, guessed = false;
  const breaks = rows || words.some(w => /\n/.test(w.text)), wordy = !breaks && rowish(words, 1);
  const lat = words.filter(w => /[A-Za-z]/.test(w.text)), spell = lat.length > 3 && lat.filter(w => w.text.trim().length === 1).length > lat.length * 0.6;   // 1文字ずつの並びなら、つづりの間に空白を入れない
  const open = () => { cur = { text: '', words: [] }; lines.push(cur); };
  for (const w of words) {
    const parts = String(w.text).replace(/\r/g, '').split('\n');
    if (w.nl || !cur || wordy) open();
    else if (!breaks && prev && w.s != null) {   // 改行の印がないデータ：間が空いた所で行を分ける
      const len = toUnits(cur.text).length, gap = w.s - (prev.e != null ? prev.e : prev.s + Math.max(0.3, sumM(toUnits(prev.text)) * 0.3)); if (gap > 0.9 || (gap > 0.35 && len >= 10) || len >= 28) { open(); guessed = true; }
    }
    parts.forEach((p, i) => {
      if (i) open(); if (!p) return;
      const t = splitTag(p); if (t.tag != null && !t.text) { cur.tag = t.tag; open(); return; }
      let s = t.text; if (cur.text && !spell && latinEdge(cur.text, s)) s = ' ' + s;
      const last = i === parts.length - 1; cur.text += s;
      if (s.trim()) cur.words.push({ text: s, start: last ? w.s : null, end: last ? w.e : null, bad: !!w.bad || !last, line: wordy || !!w.whole });
    });
    if (w.s != null) prev = w;
  }
  lines.forEach(l => { l.text = l.text.trim(); });
  return { lines: lines.filter(l => l.text || l.tag), guessed: guessed, joined: !breaks && !wordy && !guessed && words.length > 1, unit: wordy ? 'line' : 'word' };
}
/** 行の文字を正とするデータ（lyrics.json など）→ 行の並び。英語のつづりは1語にまとめて、語の頭の時刻だけを使う */
function metaLines(rows) {
  const out = []; let sec = null, chars = false;
  for (const r of rows) {
    if (r.section && r.section !== sec) out.push({ text: '', tag: r.section, start: r.s }); if (r.section) sec = r.section;
    const st = splitTag(r.text), text = st.text.trim(); if (!text) { if (st.tag != null) out.push({ text: '', tag: st.tag, start: r.s }); continue; }
    const cs = (r.chars || []).filter(Boolean), good = cs.length > 0 && cs.every(c => c.s != null) && cs.map(c => c.text).join('') === r.text, l = { text: text, start: r.s, words: [] };
    if (good) {
      chars = true; cs.forEach((c, i) => { const p = l.words[l.words.length - 1]; if (p && (!c.text.trim() || (/[A-Za-z0-9'’]$/.test(p.text) && /^[A-Za-z0-9'’]/.test(c.text)))) p.text += c.text; else if (c.text.trim()) l.words.push({ text: c.text, start: c.s, end: null }); });
      l.words.forEach((w, i) => { w.end = l.words[i + 1] ? l.words[i + 1].start : r.e; }); if (text === r.text) l.ct = [].concat.apply([], cs.map(c => [...c.text].map(() => c.s)));
    } else l.words.push({ text: text, start: r.s, end: r.e, line: true });
    out.push(l);
  }
  return { lines: out, unit: chars ? 'word' : 'line', guessed: false };
}
/** Suno の時刻データにたまに混じる「一瞬だけの、離れた語」と、時刻のない語を直して印を付ける */
function repairWords(ws) {
  for (let i = 0; i < ws.length; i++) { const w = ws[i]; if (w.start != null && w.end != null && w.end < w.start) w.end = w.start; }
  const near = (i, d) => { for (let k = i + d; k >= 0 && k < ws.length; k += d) if (ws[k].start != null && !ws[k].lost) return ws[k]; return null; };
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i]; if (w.start == null || w.end == null || w.end - w.start > 0.03) continue; const p = near(i, -1), n = near(i, 1);
    const gp = p ? w.start - (p.end == null ? p.start : p.end) : 0, gn = n ? n.start - w.end : 0;
    if ((p && gp < -0.05) || (gp > 0.8 && (!n || gn > 0.8))) w.lost = true;
  }
  for (let i = 0; i < ws.length; i++) if (ws[i].start == null || ws[i].lost) {
    let j = i; while (j < ws.length && (ws[j].start == null || ws[j].lost)) j++;
    const p = i ? ws[i - 1] : null, n = ws[j] || null, a = p ? (p.end == null ? p.start + 0.1 : p.end) : (n ? Math.max(0, n.start - 0.2 * (j - i)) : 0), room = n ? Math.max(0, n.start - a) : Infinity;
    // 行の頭の語は次の語に寄せる。そうでなければ前の語の直後へ
    const headish = n && ws[i].lineHead, step = Math.min(0.2, room / (j - i)), base = headish ? Math.max(a, n.start - step * (j - i)) : a;
    for (let k = i; k < j; k++) { ws[k].start = base + step * (k - i); ws[k].end = ws[k].start + step * 0.9; ws[k].bad = true; delete ws[k].lost; } i = j;
  }
  return ws;
}

function parseJson(text) {
  let j; try { j = JSON.parse(text); } catch (e) {
    const a = text.search(/[\[{]/), b = Math.max(text.lastIndexOf(']'), text.lastIndexOf('}')); if (a < 0) return null;
    try { j = JSON.parse(text.slice(a, b + 1)); } catch (e2) {
      const rows = text.split('\n').map(l => { try { return JSON.parse(l.replace(/,\s*$/, '')); } catch (e3) { return null; } }).filter(x => x && typeof x === 'object');   // 1行に1つずつの形
      if (rows.length >= 2) j = rows; else return { error: 'JSON の途中が欠けているようです。もう一度、最初から最後までコピーして貼ってください。' };
    }
  }
  const f = findTimed(j); if (!f && j && /process|pending|queue|running/i.test(String(j.status || ''))) return { error: 'まだ時刻の用意が終わっていないデータです（status が完了になっていません）。少し待って、もう一度取り直してください。' };
  if (!f) return { error: 'この JSON の中に、文字と時刻（start / end など）の組が見つかりませんでした。' };
  const st = f.words.map(w => w.s).filter(v => v != null), mx = Math.max.apply(null, st), ms = f.words.some(w => w.ms) || (mx > 3600) || (st.length > 2 && st.every(v => Number.isInteger(v)) && mx / st.length > 60);
  const wd = f.words.map(w => Object.assign({}, w, { s: w.s == null ? null : ms ? w.s / 1000 : w.s, e: w.e == null ? null : ms ? w.e / 1000 : w.e }));
  if (f.meta && ms) wd.forEach(w => (w.chars || []).forEach(c => { if (c && c.s != null) c.s /= 1000; }));
  const g = f.meta ? metaLines(wd) : groupWords(wd, f.rows); return { format: 'json', unit: g.unit, guessed: g.guessed, joined: !!g.joined && g.lines.filter(l => l.text).length === 1, lines: g.lines };
}
const RE_LRC = /[\[]\s*(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\s*[\]]/g, RE_LRCW = /[<＜]\s*(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\s*[>＞]/g;
const lrcT = (m, s, f) => +m * 60 + +s + (f ? +('0.' + f) : 0);
function parseLrc(text) {
  let off = 0; const ev = []; let words = false;
  text.split(/\r?\n/).forEach(raw => {
    const o = raw.match(/^\s*\[\s*offset\s*:\s*([+-]?\d+)\s*\]/i); if (o) { off = -o[1] / 1000; return; }   // ＋なら早く出す、が LRC の決まり
    let r = raw.trim(); const heads = []; let m;
    while ((m = r.match(/^\[\s*(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\s*\]\s*/))) { heads.push(lrcT(m[1], m[2], m[3])); r = r.slice(m[0].length); }
    if (!heads.length) return;
    const parts = [], re = /[<＜\[]\s*(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\s*[>＞\]]/g; let p = 0, t = heads[0], x;
    while ((x = re.exec(r))) { const s = r.slice(p, x.index); if (s) parts.push({ text: s, start: t }); t = lrcT(x[1], x[2], x[3]); p = re.lastIndex; }
    const rest = r.slice(p); if (parts.length || p) { if (rest) parts.push({ text: rest, start: t }); else parts.end = t; words = true; } else if (rest) parts.push({ text: rest, start: t });
    heads.forEach(h => { const d = h - heads[0], pp = parts.map(q => ({ text: q.text, start: q.start + d })); ev.push({ t: h, parts: pp, end: parts.end == null ? null : parts.end + d }); });
  });
  if (!ev.length) return null; ev.sort((a, b) => a.t - b.t);
  const lines = ev.map((e, i) => {
    const st = splitTag(e.parts.map(p => p.text).join('')), nx = ev.slice(i + 1).find(z => z.t > e.t + 0.01); if (!st.text.trim()) return { text: '', tag: st.tag, start: e.t + off };
    const single = e.parts.length === 1, ps = e.parts.filter(p => p.text.trim()), mor = sumM(toUnits(st.text)), cap = e.end != null ? e.end : Math.min(nx ? nx.t : Infinity, ps[ps.length - 1].start + Math.max(1.2, (single ? mor : sumM(toUnits(ps[ps.length - 1].text))) * 0.34));
    return { text: st.text.trim(), words: ps.map((p, k) => ({ text: single ? st.text : p.text.replace(RE_BRACKETS, ''), start: Math.max(0, p.start + off), end: Math.max(0, (k + 1 < ps.length ? ps[k + 1].start : cap) + off), line: single, open: k === ps.length - 1 && e.end == null })) };
  });
  return { format: 'lrc', unit: words ? 'word' : 'line', lines: lines.filter(l => l.text || l.tag) };
}
/**
 * YouTube の自動字幕は、前の行を上に残したまま次の行を足していくので、同じ文が何度も出てくる。
 * 前の字幕の最後の行と同じ文が頭にあれば外す（早いほうの時刻が残る）。
 * ふつうの字幕で同じ歌詞が続くのは本当にくり返して歌っている所なので、この形だと分かるデータにだけ行う。
 */
function unroll(raws) {
  const plain = x => x.replace(/<[^>]*>/g, '').trim(), last = i => { for (let k = i - 1; k >= 0 && k >= i - 2; k--) if (raws[k].src.length) return raws[k]; return null; };
  raws.forEach(c => { c.src = c.body.map(plain).filter(Boolean); });
  const near = (c, p) => p && c.s - p.e < 0.06 && c.src.length > 0 && c.src[0] === p.src[p.src.length - 1], hit = raws.filter((c, i) => near(c, last(i))).length, inline = raws.some(c => c.body.some(x => /<\d{1,2}:\d/.test(x))), brief = raws.some((c, i) => c.e - c.s <= 0.05 && near(c, last(i)));
  if (!(hit >= 1 && (brief || (hit >= raws.length * 0.4 && (inline || raws.filter((c, i) => c.src.length > 1 && near(c, last(i))).length >= raws.length * 0.3))))) return;
  for (let i = raws.length - 1; i > 0; i--) if (near(raws[i], last(i))) { const k = raws[i].body.findIndex(x => plain(x)); raws[i].body.splice(0, k + 1); }
}
function parseCues(text, vtt) {
  const T = '(?:(\\d+):)?(\\d{1,2}):(\\d{1,2})[.,](\\d{1,3})', re = new RegExp('^\\s*' + T + '\\s*-->\\s*' + T), rows = text.replace(/\r\n?/g, '\n').split('\n'), cues = [], raws = [];
  const tm = (h, m, s, f) => +(h || 0) * 3600 + +m * 60 + +s + +('0.' + f);
  for (let i = 0; i < rows.length; i++) {
    const m = rows[i].match(re); if (!m) continue; const s = tm(m[1], m[2], m[3], m[4]), e = tm(m[5], m[6], m[7], m[8]), body = []; let k = i + 1;
    // YouTube の自動字幕は、時刻のすぐ下が空の行になることがある。その次が別の字幕（番号や時刻）でなければ、続きの文字とみなす
    let q0 = k; while (q0 < rows.length && rows[q0].trim() === '') q0++; if (q0 > k && q0 - k <= 2 && q0 < rows.length && !re.test(rows[q0]) && !(rows[q0 + 1] != null && re.test(rows[q0 + 1])) && !/^(NOTE|STYLE|REGION)\b/.test(rows[q0])) k = q0;
    for (; k < rows.length && rows[k].trim() !== '' && !re.test(rows[k]); k++) body.push(rows[k]);
    if (k < rows.length && re.test(rows[k]) && body.length && /^\s*\d+\s*$/.test(body[body.length - 1])) body.pop();   // 空行のない SRT
    i = k - 1; raws.push({ s: s, e: e, body: body.filter(x => x.trim()) });
  }
  unroll(raws);
  for (const c of raws) {
    const s = c.s, e = c.e, raw = c.body.join('/').replace(/\{\\[^}]*\}/g, ''), words = [], wt = /<(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})>/g; let p = 0, t = s, x;
    const cl = z => z.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
    while ((x = wt.exec(raw))) { const q = cl(raw.slice(p, x.index)); if (q) words.push({ text: q, start: t }); t = tm(x[1], x[2], x[3], x[4]); p = wt.lastIndex; }
    const q = cl(raw.slice(p)); if (q) words.push({ text: q, start: t }); words.forEach((w, z) => { w.end = z + 1 < words.length ? words[z + 1].start : e; w.line = words.length === 1; });
    const st = splitTag(words.map(w => w.text).join('')); if (st.text.trim()) cues.push({ text: st.text.trim(), cueEnd: e, words: words.map(w => Object.assign(w, { text: w.text.replace(RE_BRACKETS, '') })) }); else if (st.tag) cues.push({ text: '', tag: st.tag, start: s });
  }
  return cues.length ? { format: vtt ? 'vtt' : 'srt', unit: cues.some(c => c.words && c.words.length > 1) ? 'word' : 'line', lines: cues } : null;
}
/**
 * 貼られた文字が時刻データなら読む。ただの歌詞なら null。
 * 返すもの：{format, unit:'word'|'line', guessed, lines:[{text,tag,words}]} か {error}
 */
function parseTimed(input) {
  const text = String(input || '').replace(/^﻿/, '').replace(/^\s*```[a-z]*\s*\n/i, '').replace(/\n```\s*$/, '').trim(); if (!text) return null; let r = null;
  if (/^WEBVTT/.test(text)) r = parseCues(text, true) || { error: 'この VTT の中に字幕が見つかりませんでした。' };
  else if (/\d{1,2}:\d{1,2}[.,]\d{1,3}\s*-->/.test(text)) r = parseCues(text, false);
  else if ((text.match(/^\s*\[\s*\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\s*\]/gm) || []).length >= Math.min(2, Math.max(1, text.split('\n').filter(l => l.trim()).length * 0.3))) r = parseLrc(text);
  else if (/^[{\[]/.test(text) && /["':]/.test(text) && /[}\],]/.test(text) && /"[^"]*"\s*:|\[\s*(?:\[|\{)/.test(text)) r = parseJson(text);
  else if (/[{\[]/.test(text) && /"(?:start|begin|word|time)[^"]*"\s*:/i.test(text)) r = parseJson(text);   // AI の返事ごと、前後の説明文つきで貼られたもの
  if (!r || r.error) return r;
  const ws = []; r.lines.forEach(l => (l.words || []).forEach((w, i) => { w.lineHead = i === 0; ws.push(w); })); repairWords(ws);
  ws.forEach((w, i) => { if (w.end != null) return; const nx = ws.slice(i + 1, i + 40).find(z => z.start > w.start + 0.01); w.end = Math.min(nx ? nx.start : Infinity, w.start + Math.max(0.3, sumM(toUnits(w.text)) * 0.34)); w.open = true; });
  r.lines.forEach(l => { if (l.words && l.words.length) { const z = l.words[l.words.length - 1]; l.start = l.words[0].start; l.end = z.end; l.endSure = !z.open && !z.bad; } });
  r.count = r.lines.filter(l => l.text).length; r.repaired = ws.filter(w => w.bad).length;
  if (!r.count) return { error: '時刻は読めましたが、歌詞の文字が入っていませんでした。' }; return r;
}
/** 読んだ時刻データを、手元の歌詞の行に当てる（文字は手元の歌詞のまま） */
function matchTimed(lines, data, dur) {
  const ch = [], own = []; data.lines.forEach((l, li) => (l.words || []).forEach((w, i) => { if (!String(w.text || '')) return; own.push(li); ch.push({ text: (i === 0 && ch.length ? '\n' : '') + w.text, timestamp: [w.start, w.end == null ? w.start : w.end], bad: w.bad, line: w.line }); }));
  const r = alignLines(lines, ch, { exact: true, wordLevel: true, duration: dur }); let m = 0;
  const last = r.lines.map(x => x && !x.guess && x.span ? own[x.span[1]] : -1);
  r.lines.forEach((x, i) => {
    if (!x) return; if (x.guess) { x.endSure = false; return; } m++; const l = data.lines[last[i]]; x.endSure = data.unit === 'word'; if (l && l.words.every(w => w.line)) x.ct = null;   // 1行ごとの時刻しかない行に、1文字ごとの時刻を作らない
    // 行の最後まで使った行は、終わりの時刻もデータのまま。字幕ファイルなら「画面から消える時刻」
    if (l && last.indexOf(last[i], i + 1) < 0) { const end = l.cueEnd != null ? l.cueEnd : l.endSure ? l.end : null; if (end != null && end > x.t) { x.tEnd = +end.toFixed(3); x.endSure = true; x.cueEnd = l.cueEnd != null; } else if (l.endSure === false) x.endSure = false; }
  });
  r.matched = m; r.rate = m / Math.max(1, r.total); return r;
}
/** 手元に歌詞がないとき：データの文字をそのまま歌詞の欄に入れる形にする */
function timedToLyrics(data) {
  const text = [], lines = []; let tagged = false;
  data.lines.forEach((l, i) => {
    if (l.tag) { if (text.length && text[text.length - 1] !== '') { text.push(''); lines.push(null); } text.push('[' + l.tag + ']'); lines.push(null); tagged = true; }
    if (l.text) { const p = data.lines[i - 1]; if (!tagged && !l.tag && p && p.end != null && l.start - p.end > 5) { text.push(''); lines.push(null); } text.push(l.text); const bad = l.words[0].bad;
      const own = l.ct && l.ct.length === [...l.text].length ? l.ct : null, m = own ? null : matchTimed([l.text], { lines: [l], unit: data.unit }).lines[0], end = l.cueEnd != null ? l.cueEnd : l.end;
      lines.push({ t: +l.start.toFixed(3), tEnd: end != null ? +Math.max(end, l.start + (l.cueEnd != null ? 0.05 : 0.2)).toFixed(3) : null, conf: bad ? 'check' : 'ok', why: bad ? WHY.bad : null, endSure: l.cueEnd != null || !!l.endSure, cueEnd: l.cueEnd != null, ct: own || (m && !l.words.every(w => w.line) ? m.ct : null) }); }
  });
  return { text: text.join('\n'), lines: lines };
}

return { shortStarts, splitTag, toUnits, sim, analyzeVoice, voiceIslands, buildHeard, alignLines, guessLanguage, planRetries, mergeRetry, autoAlign, fillMissing, matchLines, lineSim, parseTimed, matchTimed, timedToLyrics, parseClock, normCount: t => toUnits(t).length, morae: t => sumM(toUnits(t)), ENV_HOP, WHY };
});
