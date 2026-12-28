/*
 * 絵コンテツール：できたカットを、いまの動画AIにそのまま貼れる文にする。
 * 渡す先は Seedance 2.6 / Suno の Visuals（Sequence）/ DomoAI / そのほかの動画AI / AIチャット。
 *
 * 版・秒数・歌への向き不向きは shared/ai-facts.js を読む（ここには書かない）。
 * 料金だけは ai-facts.js に無いので、下の RATES に確認日と出典をつけて置く。変わったらここだけ直す。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./storyboard-engine.js'), require('./storyboard-timing.js'));
  else root.SB_SEND = factory(root.SB_ENGINE, root.SB_TIMING);
})(typeof self !== 'undefined' ? self : this, function (E, T) {
'use strict';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const no = (c) => 'S' + String(c.i + 1).padStart(2, '0');
const time = (t) => T.stampText(t);
const near1 = (n) => Math.round(n * 10) / 10;
const uniqBy = (list, key) => list.filter((x, i, a) => a.findIndex((y) => key(y) === key(x)) === i);

const DESTS = [
  { id: 'seedance', name: 'Seedance 2.6', hint: '数カットを1本の動画にまとめて作る' },
  { id: 'suno', name: 'Suno の Visuals', hint: '曲に合わせて、カットを並べてもらう' },
  { id: 'domoai', name: 'DomoAI', hint: '絵を1枚ずつ動かす' },
  { id: 'other', name: 'そのほかの動画AI', hint: 'Kling・MiniMax・Muse Video など' },
  { id: 'chat', name: 'AIチャット', hint: 'ChatGPT や Claude に相談する' },
];

/* ════ 料金の目安（変わりやすいので、確認日と出典をいっしょに出す） ════ */
const RATES = [
  { dest: 'seedance', model: 'seedance-2.6', where: 'Dreamina（720p）', per: 37, unit: 'クレジット', checkedAt: '2026-12-28', url: 'https://dreamina.capcut.com/seedance/seedance-2-6' },
  { dest: 'seedance', model: 'seedance-2.6', where: 'DomoAI（Omni Reference・720p）', per: 35, unit: 'クレジット', checkedAt: '2026-12-28', url: 'https://www.domoai.app/blog/seedance-2-6-whats-new' },
  { dest: 'seedance', model: 'seedance-2.6-flash', where: 'Dreamina（720p）', per: 14, unit: 'クレジット', checkedAt: '2026-12-28', url: 'https://dreamina.capcut.com/seedance/seedance-2-6' },
  { dest: 'seedance', model: 'seedance-2.6-flash', where: 'DomoAI（Omni Reference・720p）', per: 15, unit: 'クレジット', checkedAt: '2026-12-28', url: 'https://www.domoai.app/blog/seedance-2-6-whats-new' },
  { dest: 'suno', model: 'seedance-2.6', where: 'Suno Visuals（720p）', per: 115, unit: 'Visual credits', checkedAt: '2026-12-28', url: 'https://suno.com/visuals' },
  { dest: 'suno', model: 'muse-video-2', where: 'Suno Visuals（720p）', per: 30, unit: 'Visual credits', checkedAt: '2026-12-28', url: 'https://suno.com/visuals' },
  { dest: 'suno', model: 'happywan', where: 'Suno Visuals（720p）', per: 40, unit: 'Visual credits', checkedAt: '2026-12-28', url: 'https://suno.com/visuals' },
  { dest: 'suno', model: 'kling-4.5-preview', where: 'Suno Visuals（480p）', per: 15, unit: 'Visual credits', checkedAt: '2026-12-28', url: 'https://suno.com/visuals' },
  { dest: 'other', model: 'magi-2', where: 'DomoAI', per: 11, unit: 'クレジット', checkedAt: '2026-12-28', url: 'https://www.domoai.app/pricing' },
];
/** Suno の Sequence の決まり */
const SEQUENCE = { shots: 40, perCall: 8, noteChars: 1000, refImages: 3, checkedAt: '2026-12-28', connect: 'https://suno.com/mcp' };

const modelOf = (facts, id) => (((facts || {}).video || {}).models || []).find((m) => m.id === id) || null;
/** その渡す先で選べる動画AI */
function modelsFor(facts, dest) {
  const all = ((facts || {}).video || {}).models || [];
  if (dest === 'seedance') return all.filter((m) => /^seedance-2\.6/.test(m.id));
  if (dest === 'suno') return ['muse-video-2', 'seedance-2.6', 'happywan', 'kling-4.5-preview'].map((id) => modelOf(facts, id)).filter(Boolean);
  if (dest === 'domoai') return all.filter((m) => m.id === 'domoai-2.6');
  if (dest === 'other') return all.filter((m) => !/^(seedance-2\.6|domoai)/.test(m.id));
  return [];
}

/* ════ 1回の生成にまとめる ════ */
/**
 * AIの動画は最初の少しが止まって見え、最後が崩れやすい。
 * 秒は切り上げて、どのカットも曲で使う長さより少し長く作る。編集で良い所だけ切って使う。
 */
const roomy = (sec, least) => Math.max(least, Math.ceil(sec - 0.05));

/** 1カットが上限より長いときは、続きのある2本以上に分ける */
function pieces(cuts, max, least) {
  return cuts.flatMap((c) => {
    const len = c.end - c.start;
    const n = Math.max(1, Math.ceil((len - 0.05) / max));
    return Array.from({ length: n }, (_, p) => {
      const from = c.start + (len * p) / n; const to = c.start + (len * (p + 1)) / n;
      return { c, part: p + 1, parts: n, from, to, sec: Math.min(max, roomy(to - from, least)) };
    });
  });
}
/** 数カットを1本にまとめる。区切り（Aメロ・サビ）と場所の変わり目で、なるべく切る */
function bundle(cuts, o) {
  const min = o.min; const max = o.max; const goal = Math.min(max, Math.max(min, o.goal || 15));
  const out = [];
  let cur = [];
  const total = () => cur.reduce((n, p) => n + p.sec, 0);
  pieces(cuts, max, 2).forEach((p) => {
    const last = cur[cur.length - 1];
    if (last && (total() + p.sec > goal || ((last.c.block !== p.c.block || last.c.placeId !== p.c.placeId) && total() >= Math.max(min, goal * 0.5)))) { out.push(cur); cur = []; }
    cur.push(p);
  });
  if (cur.length) out.push(cur);
  return out.map((list, g) => {
    let at = 0;
    const shots = list.map((p) => { const s = Object.assign({}, p, { a: at, b: at + p.sec }); at += p.sec; return s; });
    // いちばん短い秒数に足りない分は、最後のカットをのばす
    if (at < min) { shots[shots.length - 1].b += min - at; at = min; }
    return { g, shots, sec: at, from: shots[0].from, to: shots[shots.length - 1].to };
  });
}

/* ════ 音 ════ */
const SOUNDS = [
  [/^x-car$/, '走る車の低い音|the low hum of a moving car'], [/^free-band$/, 'アンプの小さなうなり|quiet amplifier hum'], [/^free-studio$/, '広い部屋の静かな音|quiet tone of a large room'], [/desert|ruins|battlefield|castle/, '低い風の音|low wind'],
  [/platform|station|train/, '駅の低いざわめき|low station hum'], [/sea|beach|breakwater|lighthouse|island|underwater/, '波の音|gentle waves'], [/forest|mountain|meadow|flowerfield|ricefield|park/, '風と葉の音|wind in the leaves'],
  [/city|alley|crossing|road|highway|konbini|rooftop|bridge/, '遠くの車の音|distant traffic'], [/livehouse|club|theater/, '客席のざわめき|crowd murmur'], [/cafe|bar/, '食器の小さな音|soft clinking of cups'],
];
function soundOf(c) {
  if (c.weather === 'rain') return ['雨の音', 'steady rain'];
  if (c.weather === 'snow') return ['かすかな風の音', 'faint wind'];
  const hit = SOUNDS.find(([re]) => re.test(c.placeId));
  return (hit ? hit[1] : 'しずかな部屋の音|quiet room tone').split('|');
}

/** 画面にその比率が無いときに選ぶもの。よくある設定は 21:9・16:9・4:3・1:1・3:4・9:16 */
const NEAR_RATIO = { '2.39:1': '2.39:1 が無ければ 21:9 を選びます（ほとんど同じ形です）。', '4:5': '4:5 が無ければ 3:4 を選び、上下を編集で少し切ります。' };

/* ════ Seedance ════ */
/** 参照画像の割り当て。mode 'people'＝人物と場所だけ / 'stills'＝カットの絵を1枚ずつ */
function refsOf(gen, mode) {
  const refs = [];
  const people = uniqBy(gen.shots.filter((s) => s.c.human).map((s) => s.c.who), (w) => w.ja);
  people.forEach((w) => refs.push({ kind: 'who', key: w.ja, ja: w.ja + 'の全身が分かる絵', en: w.en }));
  if (mode === 'stills') uniqBy(gen.shots, (s) => s.c.i).forEach((s) => refs.push({ kind: 'still', key: s.c.i, ja: no(s.c) + ' の絵', en: '' }));
  else uniqBy(gen.shots.map((s) => s.c), (c) => c.placeId).forEach((c) => refs.push({ kind: 'place', key: c.placeId, ja: c.place.ja + 'の絵', en: c.place.en }));
  return refs.map((r, i) => Object.assign(r, { n: i + 1 }));
}
const LOOK_EN = (c) => (E.LOOKS[c.look] || E.LOOKS.none).en;
const LOOK_JA = (c) => (E.LOOKS[c.look] || E.LOOKS.none).ja;

/** 時刻で区切った1本ぶんの文。順番は、参照の役割 → 全体 → 時刻ごと → 補足 */
function timedPrompt(gen, o) {
  const refs = o.refs === 'none' ? [] : refsOf(gen, o.refs);
  const first = gen.shots[0].c;
  const oneLook = uniqBy(gen.shots.map((s) => s.c), (c) => c.look).length === 1;
  const places = uniqBy(gen.shots.map((s) => s.c), (c) => c.placeId + c.time);
  const T_EN = (c) => E.TIME_NAME[c.time].split('|')[1]; const T_JA = (c) => E.TIME_NAME[c.time].split('|')[0];
  const tag = (kind, key) => { const r = refs.find((x) => x.kind === kind && x.key === key); return r ? '@Image ' + r.n : ''; };
  const manyWho = refs.filter((r) => r.kind === 'who').length > 1;
  const roleEn = refs.filter((r) => r.kind !== 'still').map((r) => (r.kind === 'who' ? `@Image ${r.n} is ${r.en}. Follow its face, hair and outfit exactly.` : `@Image ${r.n} is the place: ${r.en}.`));
  const roleJa = refs.filter((r) => r.kind !== 'still').map((r) => (r.kind === 'who' ? `@Image ${r.n} は${r.ja.replace('の全身が分かる絵', '')}です。顔・髪・服をこの絵に合わせます。` : `@Image ${r.n} は場所（${r.ja.replace(/の絵$/, '')}）です。`));
  const head = {
    en: `${/^(8|11|18)$/.test(String(gen.sec)) ? 'An' : 'A'} ${gen.sec}-second music video passage in ${gen.shots.length} ${gen.shots.length === 1 ? 'shot' : 'shots'}, set at ${places.map((c) => c.place.en + ' (' + T_EN(c) + ')').join(', then ')}.${oneLook && LOOK_EN(first) ? ' ' + cap(LOOK_EN(first)) + '.' : ''}${first.look === 'mono' ? '' : ' Color: ' + first.color.en + '.'}`,
    ja: `${gen.sec}秒のミュージックビデオの一部。${gen.shots.length}カット。場所は${places.map((c) => c.place.ja + '（' + T_JA(c) + '）').join('、次に')}。${oneLook && LOOK_JA(first) ? LOOK_JA(first) + '。' : ''}${first.look === 'mono' ? '' : '色は' + first.color.ja + '。'}`,
  };
  const row = (s) => {
    const c = s.c; const comp = E.COMPS[c.comp]; const cam = E.CAMS[c.cam]; const still = tag('still', c.i);
    const who = c.human && manyWho ? tag('who', c.who.ja) : '';
    const cont = s.part > 1;
    return {
      en: `${s.a}–${s.b}s: ${still ? 'Start from ' + still + '. ' : cap(comp.en) + '. '}${cont ? 'The same shot continues. ' : ''}${c.en}${who ? ' (' + who + ')' : ''}. ${cap(cam.en)}.`,
      ja: `${s.a}–${s.b}秒：${still ? still + ' から始める。' : comp.ja + '。'}${cont ? '前のカットの続き。' : ''}${c.ja}${who ? '（' + who + '）' : ''}。カメラは${cam.ja}。`,
    };
  };
  const rows = gen.shots.map(row);
  const sound = soundOf(first);
  const tail = {
    en: [gen.shots.length > 1 ? 'Hard cut between shots.' : '', o.sound === 'ambient' ? `Sound: <${sound[1]}>. No background music, no speech.` : 'No background music, no speech, no sound effects.', 'No subtitles, no on-screen text, no logos.'],
    ja: [gen.shots.length > 1 ? 'カットの間は、パッと切り替える。' : '', o.sound === 'ambient' ? `音は <${sound[0]}> だけ。音楽と話し声は入れない。` : '音楽・話し声・効果音は入れない。', '字幕・画面の文字・ロゴは入れない。'],
  };
  const build = (role, h, k, t) => [role.join('\n'), h, rows.map((r) => r[k]).join('\n'), t.filter(Boolean).join(' ')].filter(Boolean).join('\n\n');
  return { refs, en: build(roleEn, head.en, 'en', tail.en), ja: build(roleJa, head.ja, 'ja', tail.ja) };
}

/* ════ 1カットずつ動かす先（DomoAI・そのほか） ════ */
const LOCKED = { en: 'Locked-off camera, the framing stays the same from the first frame to the last', ja: 'カメラは固定。最初から最後まで、画面の枠を動かさない' };
const H3_CAM = { fixed: '[static]', in: '[push in]', out: '[pull out]', pan: '[pan right]', tilt: '[tilt up]', hand: '[shake]', up: '[pedestal up]', down: '[pedestal down]', orbit: '', follow: '[tracking shot]', back: '[tracking shot]', focus: '[static]' };
function singlePrompt(p, o) {
  const m = E.motionPrompt(p.c);
  const cam = E.CAMS[p.c.cam];
  let en = m.en; let ja = m.ja;
  if (/^(fixed|focus)$/.test(p.c.cam)) { en = en.replace(cap(E.CAMS.fixed.en), LOCKED.en); ja = ja.replace('カメラは' + E.CAMS.fixed.ja, LOCKED.ja); }
  if (o.model === 'minimax-h3') { const t = H3_CAM[p.c.cam]; if (t) en = en.replace(cap(cam.en), t + ' ' + cap(cam.en)); }
  if (p.part > 1) { en = 'Continue from the last frame of the previous clip. ' + en; ja = '前の動画の最後のコマから続ける。' + ja; }
  return { en, ja };
}

/* ════ 見積もり ════ */
/**
 * 生成の回数と費用の目安。takes は「1カットに何回くらい作り直すか」。
 * 単価が確かめられていない先では、金額を作らずに「未確認」と返す。
 */
function estimate(cuts, gens, o, facts) {
  const takes = Math.max(1, o.takes || 2);
  const seconds = gens.reduce((n, g) => n + g.sec, 0);
  const rates = RATES.filter((r) => r.dest === o.dest && r.model === o.model).map((r) => Object.assign({}, r, { once: Math.round(seconds * r.per), all: Math.round(seconds * r.per * takes) }));
  const useSec = cuts.length ? cuts[cuts.length - 1].end - cuts[0].start : 0;
  return { runs: gens.length, seconds, useSec: Math.round(useSec), takes, allRuns: gens.length * takes, stills: cuts.length, rates, stale: facts && facts.isStale ? rates.some((r) => facts.isStale(r.checkedAt)) : false };
}

/* ════ 渡す文をまとめて作る ════ */
const titleOf = (o) => (o.title && o.title.trim() ? '「' + o.title.trim() + '」' : '（曲名は未入力）');
const lyricOf = (c) => (c.lines.length ? c.lines.join('／') + (c.parts > 1 ? '（' + c.part + '/' + c.parts + '）' : '') : '');

/**
 * o = { dest, model, title, ratio, lang:'en'|'ja', refs:'people'|'stills'|'none', sound:'none'|'ambient', goal:秒, takes, hero }
 * 返すもの：{ model, blocks:[{title, meta, prompt, ja, en, refs, imgs, notes}], steps:[文], warnings:[文], estimate, facts:{checkedAt} }
 */
function build(cuts, o, facts) {
  const opt = Object.assign({ dest: 'seedance', lang: 'en', refs: 'people', sound: 'none', goal: 15, takes: 2, ratio: (cuts[0] && cuts[0].ratio) || E.RATIOS[0] }, o);
  const list = modelsFor(facts, opt.dest);
  const model = list.find((m) => m.id === opt.model) || list[0] || null;
  opt.model = model ? model.id : '';
  const min = model ? model.minSec : 4;
  let max = model ? model.maxSec : 15;
  // Suno の Visuals では、HappyWan の720p以上は1回15秒まで
  if (opt.dest === 'suno' && opt.model === 'happywan') max = Math.min(max, 15);
  const warnings = [];
  const singing = cuts.filter((c) => c.sing);
  if (!cuts.length) return { model, blocks: [], steps: [], warnings: ['カットが選ばれていません。'], estimate: null };
  if (singing.length && model && opt.dest !== 'chat') {
    const label = { good: '歌にほぼ合います', partial: '条件つきで合います', no: '口が歌に合いません', unknown: '口が歌に合うかは確かめられていません' }[model.singing];
    const better = ((facts || {}).video || {}).models ? facts.video.models.find((m) => m.singing === 'good') : null;
    warnings.push(`歌っているカットが${singing.length}つあります（${singing.slice(0, 6).map(no).join('・')}${singing.length > 6 ? ' ほか' : ''}）。${model.name} は${model.singing === 'good' && model.singingNote ? model.singingNote : label + (model.singingNote ? '（' + model.singingNote + '）' : '')}。${model.singing !== 'good' && better ? '口を合わせたいカットだけ ' + better.name + ' で作る方法があります。' : ''}`);
  }

  if (opt.dest === 'suno') return sunoSequence(cuts, opt, model, { min, max }, facts, warnings);
  if (opt.dest === 'chat') return { model: null, blocks: [chatBrief(cuts, opt)], steps: ['下の文をコピーして、ChatGPT や Claude に貼ります。', '返ってきた直しは、カット番号（S01 など）で見くらべてください。'], warnings, estimate: null };

  let gens; let blocks; let steps;
  if (opt.dest === 'seedance') {
    gens = bundle(cuts, { min, max, goal: opt.goal });
    blocks = gens.map((g) => {
      const p = timedPrompt(g, opt);
      return {
        title: '動画' + (g.g + 1), sec: g.sec, cuts: g.shots.map((s) => s.c.i), from: g.from, to: g.to, ja: p.ja, en: p.en, refs: p.refs,
        meta: `長さ ${g.sec}秒・比率 ${opt.ratio}・曲の ${time(g.from)}〜${time(g.to)}`,
        use: g.shots.map((s) => `${no(s.c)}${s.parts > 1 ? '（' + s.part + '/' + s.parts + '）' : ''}：この動画の ${s.a}–${s.b}秒から ${near1(s.to - s.from)}秒を、曲の ${time(s.from)} に置く`),
      };
    });
    const most = Math.max(...blocks.map((b) => b.refs.length));
    if (model && model.refs && most > model.refs) warnings.push(`参照画像が1回${model.refs}枚までのところ、${most}枚になる動画があります。1本の長さを短くしてください。`);
    steps = [
      opt.refs === 'none' ? '参照画像は使いません。人物の顔は、動画ごとに少し変わります。' : opt.refs === 'stills' ? '先に、各カットの「画像プロンプト」で絵を作り、「入れる画像」の順に入れます。' : '人物と場所の絵を1枚ずつ用意して、「入れる画像」の順に入れます。',
      `長さと比率（${opt.ratio}）は、文ではなく画面の設定で選びます。${NEAR_RATIO[opt.ratio] || ''}`,
      '秒は、曲で使う長さより少し長めにしてあります。動きが自然な所を切って、書いてある曲の時刻に置きます。',
    ];
    if (opt.refs !== 'none') warnings.push('実在の人の顔の写真は、参照画像に使えません。');
  } else {
    gens = pieces(cuts, max, min).map((p, i) => ({ g: i, sec: Math.max(min, p.sec), shots: [p], from: p.from, to: p.to }));
    blocks = gens.map((g) => {
      const p = g.shots[0]; const m = singlePrompt(p, opt);
      return {
        title: no(p.c) + (p.parts > 1 ? '（' + p.part + '/' + p.parts + '）' : ''), sec: g.sec, cuts: [p.c.i], from: p.from, to: p.to, ja: m.ja, en: m.en,
        refs: [{ n: 1, kind: 'still', ja: p.part > 1 ? '前の動画の最後のコマ' : no(p.c) + ' の絵', en: '' }], meta: `長さ ${g.sec}秒・曲の ${time(p.from)}〜${time(p.to)}（使うのは ${near1(p.to - p.from)}秒）`, image: p.part > 1 ? null : E.imagePrompt(p.c), use: [],
      };
    });
    steps = [
      '先に「画像の文」で絵を作ります。人物は、いつも同じ参照画像をつけると顔がそろいます。',
      opt.dest === 'domoai' ? 'DomoAI の Image to Video に、その絵と「動きの文」を入れます。' : '動画AIに、その絵と「動きの文」を入れます。',
      '動きの文には、絵に描いてあることを書き直していません。同じことをもう一度書くと、別の人の顔になりやすいためです。',
    ];
    if (opt.dest === 'domoai') { warnings.push('DomoAI 2.6 の Image to Video にかかるクレジットは、公開の資料で確かめられていません。作る前に画面の表示を見てください。'); }
  }
  const est = estimate(cuts, gens, opt, facts);
  return { model, opt, blocks, steps, warnings, estimate: est, gens, checkedAt: facts && facts.video ? facts.video.checkedAt : '' };
}

/* ════ Suno の Visuals（Sequence） ════ */
/** 40カットごとに、区切りの切れ目で分ける */
function splitCuts(cuts, max) {
  if (cuts.length <= max) return [cuts];
  const goal = cuts.length / Math.ceil(cuts.length / max);
  const out = []; let cur = [];
  const groups = [];
  cuts.forEach((c) => { const g = groups[groups.length - 1]; if (g && g[0].block === c.block) g.push(c); else groups.push([c]); });
  groups.forEach((g) => {
    const over = cur.length + g.length;
    if (cur.length && (over > max || over - goal > goal - cur.length)) { out.push(cur); cur = []; }
    g.forEach((c) => { if (cur.length >= max) { out.push(cur); cur = []; } cur.push(c); });
  });
  if (cur.length) out.push(cur);
  return out;
}
function sequenceNote(c) {
  const m = E.motionPrompt(c).en;
  const note = `${cap(E.COMPS[c.comp].en)}. ${m} ${cap(c.light.en)}.${c.sing ? ' The character is singing; match the mouth to the vocal.' : ''}`;
  return note.length > SEQUENCE.noteChars ? note.slice(0, SEQUENCE.noteChars - 1) + '…' : note;
}
function sunoSequence(cuts, opt, model, range, facts, warnings) {
  const parts = splitCuts(cuts, SEQUENCE.shots);
  const people = uniqBy(cuts.filter((c) => c.human).map((c) => c.who), (w) => w.ja).map((w, i) => Object.assign({ id: 'P' + (i + 1) }, w));
  const count = {};
  cuts.forEach((c) => { count[c.placeId] = (count[c.placeId] || 0) + 1; });
  const places = uniqBy(cuts, (c) => c.placeId).sort((a, b) => count[b.placeId] - count[a.placeId]).slice(0, 6).map((c, i) => ({ id: 'L' + (i + 1), key: c.placeId, ja: c.place.ja, en: c.place.en, prompt: E.backgroundPrompt(c, { noRatio: true }).en }));
  const main = cuts[0];
  const sings = cuts.filter((c) => c.sing);
  const aspect = /^(1:1|9:16|16:9)$/.test(opt.ratio) ? opt.ratio : opt.ratio === '4:5' ? '9:16' : '16:9';
  if (aspect !== opt.ratio) warnings.push(`Suno の Sequence で選べる比率は 16:9・9:16・1:1 なので、いちばん近い ${aspect} にしました。上下は編集で切って、${opt.ratio} にそろえます。大事な物は、上下のはしに置かないようにします。`);
  const ref = (c) => [`${no(c)}`, near1(c.end - c.start) + '秒', c.human ? 'characters: ' + people.find((p) => p.ja === c.who.ja).id : 'characters: なし', (places.find((p) => p.key === c.placeId) ? 'set: ' + places.find((p) => p.key === c.placeId).id : 'set: なし'), sequenceNote(c)].join('｜');
  const intro = (part, i) => [
    `Suno の Visuals（Sequence）で、曲${titleOf(opt)}のMVの下書きを組んでください。下の計画の順番と秒数を守ってください。${parts.length > 1 ? `（カットが多いので、${parts.length}回に分けます。これは${i + 1}回目です）` : ''}`,
    '', '■ 進め方',
    '1. 私の Suno のライブラリから曲を探し、曲名と長さを見せて「この曲で合っていますか」と聞く',
    '2. 曲の区間と拍を調べ、下の秒数とずれている所があれば、直す案を先に見せる',
    people.length ? `3. 人物と場所の参照画像を、私が持っているか聞く（1つにつき1〜${SEQUENCE.refImages}枚）。無ければ、どんな見た目にするかを私に聞いてから作る` : '3. 人物は出しません。場所の参照画像だけを使う',
    '4. 各カットの静止画だけで、仮つなぎを見せる。動画にするのは、私が選んだカットから',
    `5. 画像や動画を作る前に、毎回、かかる Visual credits と残りを見せて、私の返事を待つ（まとめて作るのは1回${SEQUENCE.perCall}カットまで）`,
    '', '■ 全体の決まり',
    `- aspect: ${aspect}`, model ? `- 使う動画AI: ${model.name}` : '', `- song_start_s: ${near1(part[0].start)}（曲の ${time(part[0].start)} から）`,
    LOOK_EN(main) ? `- look: ${LOOK_EN(main)}` : '', main.look === 'mono' ? '- palette: black and white' : `- palette: ${main.color.en}`,
    '- rules: No text, captions or logos in any shot. Keep the same character design and the same places throughout.',
    sings.length ? '- 歌：notes に「singing」と書いたカットだけ口を合わせる。ほかのカットでは歌わせない' : '- 歌：画面の中で歌う人はいない',
    ...(people.length ? ['', '■ 登場人物（characters）', ...people.map((p) => `- ${p.id}：${p.ja}（${p.en}）`)] : []),
    '', '■ 場所（sets）', ...places.map((p) => `- ${p.id}：${p.ja} … ${p.prompt}`),
    '', `■ カット（${part.length}カット。番号｜秒｜人物｜場所｜notes）`,
  ].filter((l, k, a) => l !== '' || a[k - 1] !== '');
  const blocks = parts.map((part, i) => {
    const text = [...intro(part, i), ...part.map(ref)].join('\n');
    return { title: parts.length > 1 ? `Sequence その${i + 1}` : 'Sequence に渡す文', sec: 0, cuts: part.map((c) => c.i), from: part[0].start, to: part[part.length - 1].end, ja: text, en: text, refs: [], use: [], meta: `${part.length}カット・曲の ${time(part[0].start)}〜${time(part[part.length - 1].end)}` };
  });
  const long = cuts.filter((c) => c.end - c.start > range.max);
  if (long.length && model) warnings.push(`${long.slice(0, 5).map(no).join('・')} は、${model.name} の1回の上限（${range.max}秒）より長いカットです。カット数を増やすと収まります。`);
  if (model && model.id === 'kling-4.5-preview' && sings.length) warnings.push('このモデルは曲を聞かないので、歌うカットは別のモデルで作ってください。');
  const gens = cuts.map((c) => ({ sec: Math.min(range.max, roomy(c.end - c.start, range.min)) }));
  return {
    model, opt, blocks, warnings, gens, checkedAt: SEQUENCE.checkedAt,
    steps: ['Suno とつないだ AIチャット（Claude・ChatGPT など）に、下の文を貼ります。つなぎ方は ' + SEQUENCE.connect + ' にあります。', 'まず静止画を並べた仮つなぎで流れを見て、気に入ったカットだけを動画にすると、むだが減ります（静止画を作るぶんの Visual credits はかかります）。', 'Visual credits は、曲を作るクレジットとは別のものです。'],
    estimate: estimate(cuts, gens, opt, facts),
  };
}

/* ════ AIチャット ════ */
function chatBrief(cuts, opt) {
  const main = cuts[0]; let block = -1;
  const rows = cuts.flatMap((c) => {
    const head = c.block !== block ? [`【${c.label}】`] : []; block = c.block;
    return head.concat(`${no(c)} ${time(c.start)}〜（${near1(c.end - c.start)}秒）${c.ja}｜${E.COMPS[c.comp].ja}・カメラは${E.CAMS[c.cam].ja}${c.sing ? '・歌うカット' : ''}${c.lines.length ? '｜歌詞「' + lyricOf(c) + '」' : '｜歌なし'}`);
  });
  const text = [
    'あなたは、ミュージックビデオの監督の相談相手です。下の絵コンテを読んで、もっと「この曲だけの映像」になるように手伝ってください。', '',
    '■ 曲', `- 曲名：${titleOf(opt)}`, `- この絵コンテの範囲：${time(cuts[0].start)}〜${time(cuts[cuts.length - 1].end)}（${cuts.length}カット）`, `- 比率：${opt.ratio}`, LOOK_JA(main) ? `- 絵の感じ：${LOOK_JA(main)}` : '', `- 主な場所：${uniqBy(cuts, (c) => c.placeId).slice(0, 5).map((c) => c.place.ja).join('、')}`, opt.request ? `- 私の要望：${opt.request}` : '', '',
    '■ カット表', ...rows, '',
    '■ 守ってほしいこと', '- 人物のカットを2つ続けない。同じ構図・同じカメラの動きを続けない', '- カットの始まりの時刻は、曲に合わせてあるので動かさない', '- 1カットの動きは1つ、カメラの動きも1つにする', '- 画面に文字を描かせない（歌詞と曲名は編集で載せる）', '',
    '■ お願いしたいこと（1つずつ、私の返事を待ちながら進めてください）',
    '1. 歌詞と合っていないカット、ほかの曲でも使えそうなありふれたカットを、理由つきで5つまで挙げる', '2. 挙げたカットの代わりを、同じ秒数で2案ずつ出す（だれが・どこで・何をするかまで具体的に）', '3. 私が選んだら、カット表と同じ形（S番号・秒数・場面・構図・カメラ）で、直した行だけを書く',
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
  return { title: 'AIチャットに渡す文', sec: 0, cuts: cuts.map((c) => c.i), from: cuts[0].start, to: cuts[cuts.length - 1].end, ja: text, en: text, refs: [], use: [], meta: `${cuts.length}カット` };
}

/** コピー・保存用に、全部を1つの文にする */
function wholeText(r, opt) {
  const lang = (opt && opt.lang) || 'en';
  return r.blocks.map((b) => [
    r.blocks.length > 1 || b.refs.length ? `■ ${b.title}（${b.meta}）` : '', b.refs.length ? '入れる画像：' + b.refs.map((x) => (r.opt && r.opt.dest === 'seedance' ? '@Image ' + x.n + '＝' : '') + x.ja).join(' ／ ') : '',
    b.image ? '画像の文：\n' + b.image[lang] + '\n動きの文：' : '', b[lang], b.use.length ? '編集：\n' + b.use.join('\n') : '',
  ].filter(Boolean).join('\n')).join('\n\n');
}

/* ════ AIエージェントに渡す一式 ════ */
/**
 * Claude Code や Codex に、フォルダごと渡して作ってもらうためのファイル。
 * 動画AIの API を自分で書かせるのではなく、公式のつなぎ口（DomoAI の MCP・CLI など）を使ってもらう。
 */
function bundleFiles(cuts, r, info) {
  const lang = r.opt.lang; const two = (n) => String(n).padStart(2, '0');
  const list = r.blocks.map((b, i) => ({
    id: 'video-' + two(i + 1), title: b.title, seconds: b.sec, song_from: near1(b.from), song_to: near1(b.to), cuts: b.cuts.map((n) => 'S' + two(n + 1)),
    prompt_file: 'prompts/video-' + two(i + 1) + '.txt', images: b.refs.map((x) => ({ slot: x.n, what: x.ja })), edit: b.use,
  }));
  const manifest = {
    title: (info && info.title) || '', style: (info && info.style) || '', ratio: r.opt.ratio, model: r.model ? r.model.name : '', model_checked_at: r.checkedAt, song_seconds: near1((info && info.duration) || 0),
    videos: list, cuts: cuts.map((c) => ({ id: no(c), start: near1(c.start), end: near1(c.end), section: c.label, lyric: c.lines.join(' / '), scene: c.ja, singing: Boolean(c.sing), image_prompt_file: 'prompts/image-' + no(c) + '.txt' })),
  };
  const domo = r.opt.dest === 'domoai';
  const agents = [
    '# AGENTS.md：このフォルダを受け取ったAIエージェントへ', '',
    'ミュージックビデオの絵コンテ（' + cuts.length + 'カット）です。manifest.json が正しい一覧です。', '',
    '## 進め方',
    '1. manifest.json と prompts/ を読み、作る動画の本数・秒数・必要な画像を、利用者に表で見せる。',
    '2. 使える作り方を確かめる。' + (domo ? 'DomoAI の公式の MCP か CLI（domoai）がつながっていれば、それを使う。' : '使う動画AI（' + manifest.model + '）の公式の MCP・CLI がつながっていれば、それを使う。DomoAI の公式の MCP か CLI からも、多くの動画AIを使える。') + 'つながっていなければ、利用者が画面に貼れる形で、1本ずつ文を出す。',
    '3. 画像や動画を作る前に、毎回、かかるクレジットと残りを見せて、利用者の返事を待つ。返事がないまま作らない。',
    '4. 先に prompts/image-*.txt で静止画を作る。人物は、最初に決めた1枚をいつも参照画像につけて、顔をそろえる。',
    '5. まず video-01 だけを作って見せ、よければ続きを作る。秒数は manifest.json の seconds、比率は ' + r.opt.ratio + ' を画面か引数で指定する。',
    '6. 編集するときは、各動画の edit に書いてある秒を切り取り、曲の時刻に置く。音は、もとの曲だけを使う。', '',
    '## 守ること', '- 画面に文字・字幕・ロゴを描かせない。', '- カットの始まりの時刻は、曲に合わせてあるので動かさない。', '- 実在の人の顔の写真を、参照画像に使わない。', '- API のキーを、ファイルや会話に書かない。', '',
  ].join('\n');
  const readme = [
    '# 絵コンテの一式', '', 'AI音楽部の絵コンテツールで作った、' + cuts.length + 'カット・動画' + list.length + '本ぶんの文です。', '',
    '## 使い方A：AIエージェントに任せる', 'Claude Code や Codex で、新しいフォルダにこのZIPの中身を出し、「AGENTS.md を読んで進めて」と頼みます。DomoAI の公式の MCP か CLI をつないでおくと、そのまま作れます（クレジットがかかります）。', '',
    '## 使い方B：Suno の Visuals で組む', 'ツールの「動画AIに渡す」で「Suno」を選ぶと、曲に合わせて並べる Sequence 用の文が出ます。曲も絵も Suno の中でそろえたいときは、こちらが手軽です。', '',
    '## 使い方C：自分で貼る', 'prompts/ の文を、1つずつ動画AIに貼ります。入れる画像と、編集で置く場所は manifest.json の images と edit にあります。', '',
    '## 中身', '- manifest.json：カットと動画の一覧', '- prompts/image-S01.txt など：カットの絵の文', '- prompts/video-01.txt など：動画の文', '- AGENTS.md：AIエージェントへの説明', '',
    (r.model ? r.model.name + ' の秒数は ' + r.checkedAt.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1年$2月$3日') + ' 確認。' : '') + '仕様や費用は変わりやすいので、作る前に公式の画面で見てください。', '',
  ].join('\n');
  return [{ name: 'README.md', content: readme }, { name: 'AGENTS.md', content: agents }, { name: 'manifest.json', content: JSON.stringify(manifest, null, 2) }]
    .concat(cuts.map((c) => ({ name: 'prompts/image-' + no(c) + '.txt', content: E.imagePrompt(c)[lang] })), r.blocks.map((b, i) => ({ name: list[i].prompt_file, content: b[lang] })));
}

return { bundleFiles, DESTS, RATES, SEQUENCE, modelsFor, build, bundle, pieces, estimate, wholeText, splitCuts };
});
