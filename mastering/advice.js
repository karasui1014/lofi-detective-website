/*
 * 測った数字を、やさしい言葉に直す係（画面にはさわらない）。
 * 曲の診断・おすすめのスタイル・仕上がりの確認・メモ・「好きな曲に近づける」の計算を、ここに集める。
 * AI は使わない。同じ曲なら、いつも同じ答えになる。
 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const D = node ? require('./dsp.js') : root.MASTER_DSP, PL = node ? require('./places.js') : root.MASTER_PLACES;
  const abs1 = v => Math.abs(v).toFixed(1);
  const r1 = v => { const x = Math.round(v * 10) / 10; return (x === 0 ? 0 : x).toFixed(1); };
  const ceil1 = v => { const x = r1(Math.ceil(v * 10 - 1e-6) / 10); return x > 0 ? '+' + x : x; }; // 山の高さは、低く見せないように切り上げる。0 を超えたら + を付けて目立たせる
  const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  /*
   * 音のかたより。真ん中（400〜2000Hz）を 0 として、ほかの高さがどれだけ大きいか。
   * guide は、1オクターブで約5dBずつ下がる「ヒット曲の平均」の形（places.js の BALANCE_SOURCE）を、
   * 1/3オクターブごとの大きさに直したもの。width はジャンルの差を見込んだ「気にしなくてよい幅」で、このツールが決めた。
   */
  const ZONES = [
    { key: 'bass', name: '低音', lo: 50, hi: 125, guide: 7, width: 6 },
    { key: 'mud', name: 'こもりやすい所', lo: 160, hi: 400, guide: 3.5, width: 4.5 },
    { key: 'pres', name: '声の輪郭', lo: 2500, hi: 4000, guide: -3.7, width: 6 },
    { key: 'high', name: '高い音', lo: 5000, hi: 10000, guide: -8.3, width: 5.5 },
    { key: 'air', name: 'いちばん高い音', lo: 12500, hi: 16000, guide: -14, width: 8 },
  ];
  function level(bands, lo, hi) { let s = 0, c = 0; D.THIRDS.forEach((f, i) => { if (f >= lo && f <= hi && Number.isFinite(bands[i])) { s += Math.pow(10, bands[i] / 10); c++; } }); return c ? 10 * Math.log10(s / c) : null; }
  function rough(bands) { const mid = bands ? level(bands, 400, 2000) : null; return mid === null || mid < -100 ? null : ZONES.map(z => { const v = level(bands, z.lo, z.hi); return v === null ? null : v - mid - z.guide; }); }
  /**
   * 目安からのずれ（dB）。プラスなら多め。
   * 仕上がりを見るときは、base に元の曲の帯域を渡す。基準を別々に決めると、こもりを多く減らしたスタイルのほうが
   * 「直っていない」と出ることがある（ほかの帯域が動いた分だけ、基準のほうがずれるため）。
   */
  function balance(bands, base = bands) {
    const mine = rough(bands), ref = rough(base); if (!mine || !ref) return null;
    // 基準は「真ん中の高さ」ひとつに頼らず、5か所のずれの中央値にする。こもった曲では真ん中も一緒にふくらみ、ほかが全部「少ない」と出てしまうため
    const sorted = [0, ...ref.slice(0, 4)].filter(v => v !== null).sort((a, b) => a - b), off = sorted[Math.floor(sorted.length / 2)];
    return ZONES.map((z, i) => { const dev = mine[i] === null ? null : Math.max(-30, Math.min(30, mine[i] - off)); return { key: z.key, name: z.name, width: z.width, dev, out: dev === null ? 0 : dev > z.width ? 1 : dev < -z.width ? -1 : 0 }; });
  }
  const zone = (b, k) => (b && b.find(z => z.key === k)) || { dev: 0, out: 0 };

  /** 仕上げで、その帯域が元の曲から何dB変わったか（マイナスなら減った）。比べられないときは null */
  function changeOf(key, before, after) { const a = balance(before), b = balance(after, before); if (!a || !b) return null; const x = zone(a, key).dev, y = zone(b, key).dev; return Number.isFinite(x) && Number.isFinite(y) ? y - x : null; }
  const CLEAR = 0.5; // これより小さい変化は「ほとんど変わっていない」と言う

  const LOSSY = /\.(mp3|m4a|aac|ogg|opus)$/i;
  /**
   * 曲の診断。s は dsp.js の analyze() の結果。
   * state … ok（問題なし）／ info（知っておくとよい）／ care（気になる）。 by … 'tool'（仕上げで動く所）・'you'（自分で確かめる）
   * done は仕上げたあとの { r: 結果, styleId, styleName }。「整えました」「抑えました」は、測った結果を見てからだけ言う
   * （スタイルによっては、こもりや刺さりがまったく減らないため）。
   */
  function diagnose(s, { place, fileName = '', srcRate = 0, done = null }) {
    if (s.silent) return { silent: true, items: [], headline: '音が入っていないようです。別のファイルを選んでください。' };
    const items = [], add = (key, title, state, short, text, more = {}) => items.push({ key, title, state, short, text, ...more });
    const target = place.lufs === null ? null : place.lufs, T = target === null ? -14 : target, d = s.lufs - T, plr = s.tpDb - s.lufs, b = balance(s.bands), long = s.seconds >= 15;
    const r = done && done.r && !done.r.silent ? done.r : null;
    const moved = key => { const c = r ? changeOf(key, s.bands, r.bands) : null; return c === null ? {} : { change: c, after: Math.abs(c) < CLEAR ? 'いまの仕上がりでは、ほとんど変わっていません。' : `いまの仕上がりでは、${abs1(c)}dB ${c < 0 ? '減っています' : '増えています'}。` }; };
    const to = target === null ? 'スタイルの音量にそろえます' : `${place.use}の ${T} まで${d > 0 ? '下げます' : '上げます'}`;

    if (s.lufs > -8) add('loud', '音量', 'care', 'かなり大きい', `目安の ${T} より ${abs1(d)}dB 大きく、もう限界近くまで大きくしてある曲です。仕上げで、${to}。すでにつぶれた音は、元には戻せません。`, { term: 'lufs', by: 'tool' });
    else if (d > 1) add('loud', '音量', 'info', '大きめ', `目安の ${T} より ${abs1(d)}dB 大きめです。仕上げで、${to}。`, { term: 'lufs', by: 'tool' });
    else if (d < -1) { const lack = plr + T > -1 + 7; add('loud', '音量', d < -4 ? 'care' : 'info', '小さめ', `目安の ${T} より ${abs1(d)}dB 小さめです。仕上げで、${to}。${lack ? 'ただ、瞬間的な山が高い曲なので、手前で止まることがあります。' : ''}`, { term: 'lufs', by: lack ? 'you' : 'tool' }); }
    else add('loud', '音量', 'ok', 'ちょうどよい', `目安の ${T} とほぼ同じ大きさです。`, { term: 'lufs' });
    items[0].value = r1(s.lufs) + ' LUFS';

    const pv = { term: 'tp', value: ceil1(s.tpDb) + ' dBTP' };
    if (s.fullScale >= 20 && !LOSSY.test(fileName)) add('peak', '音の山', 'care', '上限に張りつき', `音の上限いっぱいに張りついた所が見つかりました。元の曲の時点で、音が割れているかもしれません。サビで「バリッ」と聞こえないか確かめてください。仕上げでは元に戻せません。`, { ...pv, by: 'you' });
    else if (s.tpDb > 0) add('peak', '音の山', 'care', '0 を超えている', `いちばん高い山が 0dB を ${abs1(Math.ceil(s.tpDb * 10 - 1e-6) / 10)}dB 超えています。このまま配信や動画に使うと、圧縮されたときに割れやすい状態です。仕上げで天井の下に収めます。`, { ...pv, by: 'tool' });
    else if (s.tpDb > -1) add('peak', '音の山', 'info', 'ぎりぎり', '0dB は超えていませんが、余裕が少なめです。仕上げで天井の下に収めます。', { ...pv, by: 'tool' });
    else add('peak', '音の山', 'ok', '余裕あり', '音割れの心配が少ない高さです。', pv);

    const dv = { term: 'lra', value: long ? r1(s.lra) + ' LU' : '—' };
    if (plr < 8) add('dyn', '強弱', 'care', '平ら', '音の山と平均の差が小さく、ずっと押しつぶされたような形です。「ラウド」や「CD マスター」は避けるほうが、聴き疲れしにくいです。', { ...dv, by: 'you' });
    else if (long && s.lra >= 12) add('dyn', '強弱', 'info', '差が大きい', '静かな所と大きい所の差が大きい曲です。スマホで聴くと、静かな所が小さく感じることがあります。抑揚を残したいなら、このままで大丈夫です。', { ...dv, by: 'you' });
    else if (long && s.lra < 2) add('dyn', '強弱', 'ok', '変化が少なめ', '最初から最後まで、だいたい同じ大きさの曲です。', dv);
    else add('dyn', '強弱', 'ok', '自然', long ? '静かな所と大きい所の差は、ふつうの範囲です。' : '短い音なので、強弱の幅は測っていません。', dv);

    if (b) {
      const bass = zone(b, 'bass'), mud = zone(b, 'mud'), high = zone(b, 'high'), air = zone(b, 'air'), pres = zone(b, 'pres'), sg = v => (v > 0 ? '+' : '') + Math.round(v) + 'dB';
      if (mud.out > 0) add('low', '低い音', 'care', 'こもり気味', `200〜400Hz のあたりが、目安より ${Math.round(mud.dev)}dB 多めです。声や楽器がもわっとして聞こえることがあります。`, { term: 'balance', value: sg(mud.dev), by: 'tool', ...moved('mud') });
      else if (bass.out > 0) add('low', '低い音', 'info', '多め', `低音が目安より ${Math.round(bass.dev)}dB 多めです。迫力は出ますが、スマホや小さいスピーカーでは割れて聞こえることがあります。`, { term: 'balance', value: sg(bass.dev), by: 'you' });
      else if (bass.out < 0) add('low', '低い音', 'info', '少なめ', `低音が目安より ${Math.round(-bass.dev)}dB 少なめです。弾き語りなどなら自然です。ドラムやベースのある曲なら、軽く聞こえるかもしれません。`, { term: 'balance', value: sg(bass.dev), by: 'you' });
      else if (mud.out < 0) add('low', '低い音', 'info', 'すっきり', `200〜400Hz のあたりが、目安より ${Math.round(-mud.dev)}dB 少なめです。すっきりした音ですが、少し薄く聞こえるかもしれません。`, { term: 'balance', value: sg(mud.dev), by: 'you' });
      else add('low', '低い音', 'ok', '目安の幅', '低音もこもりやすい所も、目安の幅に入っています。', { term: 'balance', value: sg(bass.dev) });
      const jump = s.harshAt >= 0 && s.harshOverDb > 2 && s.seconds > 8 ? { at: s.harshAt } : {};
      if (high.out > 0) add('high', '高い音', 'care', '多め', `5〜10kHz が目安より ${Math.round(high.dev)}dB 多めです。シンバルや「さ行」がシャリついたり、耳に刺さったりすることがあります。`, { term: 'balance', value: sg(high.dev), by: 'tool', ...moved('high'), ...jump });
      else if (air.out > 0) add('high', '高い音', 'info', 'いちばん高い音が多め', `12kHz より上が目安より ${Math.round(air.dev)}dB 多めです。サーッというざらつきとして聞こえることがあります。`, { term: 'balance', value: sg(air.dev), by: 'tool', ...moved('air'), ...jump });
      else if (high.dev < -20) add('high', '高い音', 'info', 'ほとんどない', '5〜10kHz の音が、ほとんど入っていません。低い音だけの素材なら自然です。', { term: 'balance', value: sg(high.dev), by: 'you' });
      else if (high.out < 0) add('high', '高い音', 'info', '少なめ', `5〜10kHz が目安より ${Math.round(-high.dev)}dB 少なめです。落ち着いた音ですが、少しこもって聞こえるかもしれません。`, { term: 'balance', value: sg(high.dev), by: 'you' });
      else if (air.out < 0) add('high', '高い音', 'info', 'いちばん高い音が少なめ', `12kHz より上が、目安より ${Math.round(-air.dev)}dB 少なめです。落ち着いた音色の曲や、MP3 などに圧縮した曲では、よくあることです。`, { term: 'balance', value: sg(air.dev), by: 'you' });
      else add('high', '高い音', 'ok', '目安の幅', '刺さりやすい所も、いちばん高い音も、目安の幅に入っています。', { term: 'balance', value: sg(high.dev) });
      if (pres.out < 0 && pres.dev > -20) add('pres', '声の輪郭', 'info', '控えめ', `声や楽器の輪郭が出る 2.5〜4kHz が、目安より ${Math.round(-pres.dev)}dB 少なめです。歌が奥に聞こえるかもしれません。`, { term: 'balance', value: sg(pres.dev), by: 'you' });
      else if (pres.out > 0) add('pres', '声の輪郭', 'info', '強め', `2.5〜4kHz が、目安より ${Math.round(pres.dev)}dB 多めです。声が近く聞こえる半面、長く聴くと耳が疲れやすいことがあります。`, { term: 'balance', value: sg(pres.dev), by: 'you' });
    }

    const wv = { term: 'width', by: 'you' };
    if (s.oneSided) add('width', '左右', 'care', '片方だけ', '左右の片方からしか音が出ていません。書き出しや変換のときに失敗しているかもしれません。元のファイルを確かめてください。', wv);
    else if (s.mono) add('width', '左右', 'info', 'モノラル', '左右が同じ音の、モノラルの曲です。「ワイド」を選んでも広がりません。', wv);
    else if (s.corr < 0 || s.sideDb > 0) add('width', '左右', 'care', '広がりすぎ', '左右で打ち消し合う成分が多めです。スマホなど1つのスピーカーで鳴らすと、声や楽器が小さくなることがあります。', wv);
    else if (Math.abs(s.balanceDb) > 2) add('width', '左右', 'care', s.balanceDb > 0 ? '左にかたより' : '右にかたより', `${s.balanceDb > 0 ? '左' : '右'}が ${abs1(s.balanceDb)}dB 大きめです。ねらった配置でなければ、元の曲を確かめてください。このツールでは左右の大きさは直しません。`, wv);
    else if (s.sideDb < -18) add('width', '左右', 'info', 'せまめ', '音が真ん中に集まっています。声が主役の曲なら自然です。広げたいなら「ワイド」を試せます。', wv);
    else add('width', '左右', 'ok', '自然', '左右の広がりは、ふつうの範囲です。', wv);

    const head = s.headSec > 0.8, tail = s.tailSec > 4;
    if (head || tail) add('silence', '前後の無音', 'info', [head && `頭 ${abs1(s.headSec)}秒`, tail && `お尻 ${abs1(s.tailSec)}秒`].filter(Boolean).join('・'), `${head ? '曲が始まる前' : ''}${head && tail ? 'と、' : ''}${tail ? '終わったあと' : ''}に、ほぼ無音の時間があります。${place.keepLength ? 'MVの映像とずれないように、そのまま残します。' : '保存するときに、短くすることもできます。'}`, { by: 'you', trim: true });
    else add('silence', '前後の無音', 'ok', '短い', '頭とお尻に、長い無音はありません。', {});

    if (place.maxSeconds && s.seconds > place.maxSeconds) add('file', '曲の長さ', 'care', mmss(s.seconds), `${place.name}の案内は ${Math.round(place.maxSeconds / 60)}分以内です（TuneCore Japan の場合）。曲を分けるか、出す先の決まりを確かめてください。`, { by: 'you' });
    else if (s.cutHz) add('file', 'ファイル', 'info', '高い音が切れている', `約${Math.round(s.cutHz / 1000)}kHz より上の音が入っていません。${LOSSY.test(fileName) ? 'MP3 などの圧縮したファイルでは、よくあることです。同じ曲の WAV があれば、そちらを入れるのがおすすめです。' : '一度 MP3 などに圧縮された音かもしれません。'}`, { by: 'you' });
    else if (srcRate && srcRate < 44100) add('file', 'ファイル', 'info', srcRate / 1000 + 'kHz', '記録の細かさが低めのファイルです。もっと高い音質の元ファイルがあれば、そちらを入れてください。', { by: 'you' });
    else if (LOSSY.test(fileName)) add('file', 'ファイル', 'ok', '圧縮した形式', 'このままでも仕上げられます。同じ曲の WAV があれば、そちらのほうが音の傷みが少なくなります。', {});

    const care = items.filter(i => i.state === 'care'), names = l => l.map(i => i.title).join('・'), about = (l, x = 'は、') => (care.length === 1 ? '' : names(l) + x); // 1つだけのときは、同じ言葉をくり返さない
    let headline = `大きく気になる所は、見つかりませんでした。音量と山の高さを、${target === null ? 'スタイル' : '出す場所'}に合わせて整えます。`;
    if (care.length) {
      const mine = care.filter(i => i.by === 'you'), tool = care.filter(i => i.by === 'tool'), say = [`気になる所は ${care.length} つ：${names(care)}。`];
      if (tool.length && !r) say.push(`${about(tool, 'が')}どこまで整ったかは、仕上がるとここに出ます。`);
      if (tool.length && r) {
        const isZone = i => i.key === 'low' || i.key === 'high', fine = tool.filter(i => !isZone(i) && (i.key !== 'loud' || r.reached)), short = tool.filter(i => i.key === 'loud' && !r.reached), less = tool.filter(i => isZone(i) && i.change <= -CLEAR), same = tool.filter(i => isZone(i) && !(i.change <= -CLEAR));
        if (fine.length) say.push(`${about(fine)}仕上げで整えました。`);
        if (less.length) say.push(`${about(less)}仕上げで少し抑えました。`);
        if (short.length) say.push(`${about(short)}目標の手前で止めました。`);
        if (same.length) say.push(`${about(same)}いまのスタイル「${done.styleName}」では、ほとんど減っていません。${done.styleId === 'desizzle' ? '' : same.some(i => i.key === 'high') ? 'おすすめの「AI曲クリーン」なら、少し抑えられます。' : 'おすすめの「AI曲クリーン」も試せます。'}`);
      }
      if (mine.length) say.push(`${mine.length === care.length ? '' : about(mine)}仕上げだけでは直りにくいので、下の説明を読んで確かめてください。`);
      headline = say.join('');
    }
    return { silent: false, items, headline, balance: b };
  }

  /** おすすめのスタイルを1つ。理由は、いちばん効いた数字だけを言う */
  function recommend(s) {
    if (s.silent) return null; const b = balance(s.bands), plr = s.tpDb - s.lufs, z = k => zone(b, k), n = v => Math.round(Math.abs(v));
    if (!b || s.seconds < 3) return { id: 'clean', why: '短い音なので、色を付けない「クリーン」が無難です。' };
    const strong = z('high').dev > z('high').width + 2.5 || z('mud').dev > z('mud').width + 3;
    const lvl = strong ? 'normal' : 'soft';
    if (z('high').out > 0 && z('mud').out > 0) return { id: 'desizzle', clean: lvl, why: '高い音の刺さりと、低い音のこもりの両方が、目安より多めだからです。目立つ所だけを、少し抑えます。' };
    if (z('high').out > 0) return { id: 'desizzle', clean: lvl, why: `高い音（5〜10kHz）が、目安より ${n(z('high').dev)}dB 多めだからです。刺さる所だけを、少し抑えます。` };
    if (z('mud').out > 0) return { id: 'desizzle', clean: lvl, why: `こもりやすい所（200〜400Hz）が、目安より ${n(z('mud').dev)}dB 多めだからです。ふくらんだ所だけを、少し抑えます。` };
    if (plr >= 16 && s.lra >= 8) return { id: 'acoustic', why: '静かな所と大きい所の差が大きい曲だからです。抑揚をできるだけ残します。' };
    if (z('air').out > 0) return { id: 'desizzle', clean: 'soft', why: 'いちばん高い音（12kHz より上）が、目安より多めだからです。ざらつきを少しだけ抑えます。' };
    if (b.some(x => x.dev !== null && x.dev < -20)) return { id: 'clean', why: '入っている音の高さがかたよっていて、ふつうの曲とは比べにくいからです。色を付けずに、音量と山の高さだけを整えます。' };
    if (z('high').out < 0) return { id: 'bright', why: `高い音（5〜10kHz）が、目安より ${n(z('high').dev)}dB 少なめだからです。抜けのよい、明るい音に寄せます。` };
    if (z('pres').out < 0) return { id: 'vocal', why: `声の輪郭（2.5〜4kHz）が、目安より ${n(z('pres').dev)}dB 少なめだからです。歌が前に出やすくなります。` };
    if (z('pres').out > 0) return { id: 'warm', why: `耳につきやすい 2.5〜4kHz が、目安より ${n(z('pres').dev)}dB 多めだからです。丸い音に寄せて、やわらげます。` };
    if (z('bass').out < 0) return { id: 'bassrich', why: `低音が、目安より ${n(z('bass').dev)}dB 少なめだからです。土台を少し足します。` };
    if (!s.mono && !s.oneSided && s.sideDb < -18 && s.corr > 0) return { id: 'wide', why: '音が真ん中に集まっているからです。低音は中央に残したまま、左右に少し広げます。' };
    return { id: 'clean', why: '低い音と高い音のバランスに、大きな崩れがないからです。音色はほとんど変えずに、音量と山の高さを整えます。' };
  }

  /** 配信で音量をそろえられたあとの、上げ下げの量。小さい曲は、山が天井に当たる手前までしか上がらない */
  function streamGainDb(lufs, tpDb, stream = PL.STREAM) {
    if (!(lufs > -69.9)) return 0; const g = stream.lufs - lufs; return g <= 0 ? g : Math.max(0, Math.min(g, stream.headroomDb - tpDb));
  }
  function streamText(orig, mas) {
    const say = g => (Math.abs(g) < 0.05 ? 'そのままの大きさ' : g < 0 ? `${abs1(g)}dB 下げて再生` : `${abs1(g)}dB 上げて再生`);
    const a = streamGainDb(orig.lufs, orig.tpDb), b = streamGainDb(mas.lufs, mas.tpDb);
    return `${PL.STREAM.name}で聴いた場合：原音は${say(a)}、マスター後は${say(b)}。`;
  }

  /** 仕上がりが、出す場所の数字に合っているか。1つずつ確かめる */
  function checkResult({ place, r, rate, bit, seconds, styleName = '' }) {
    if (r.silent) return { state: 'care', verdict: '音が入っていないようです。', rows: [] };
    const off = r.lufs - r.target, rows = [], add = (label, ok, value, note) => rows.push({ label, ok, value, note });
    add('音量', r.reached, r1(r.lufs) + ' LUFS', r.reached ? `目標 ${r1(r.target)} に届きました` : `目標 ${r1(r.target)} より ${abs1(off)}dB 小さめ`);
    add('音の山', r.tpDb <= r.ceilingDb, ceil1(r.tpDb) + ' dBTP', `天井 ${r1(r.ceilingDb)} の下に収まりました`);
    const wantRate = place.rate === 'source' ? null : place.rate;
    add('kHz', !wantRate || rate === wantRate, rate / 1000 + 'kHz', wantRate ? (rate === wantRate ? (place.id === 'self' ? 'CD と同じです' : '動画に合う形です') : `${place.use}には ${wantRate / 1000}kHz がおすすめです`) : '元の曲に合わせています');
    const bitNote = (place.bitNotes || {})[bit]; // 出す先の決まりと合わない bit のまま「すべて収まりました」と言わない
    rows.push({ label: 'bit', ok: !(bitNote && bitNote.fix), value: bit + 'bit', note: bitNote ? bitNote.t : bit === 16 ? 'CD と同じ細かさです' : '編集に向く細かさです', fixBit: bitNote && bitNote.fix });
    if (place.maxSeconds) add('長さ', seconds <= place.maxSeconds, mmss(seconds), seconds <= place.maxSeconds ? `${place.maxSeconds / 60}分以内です` : `${place.maxSeconds / 60}分を超えています`);
    const bad = rows.filter(x => !x.ok), forWhom = place.id === 'style' ? `「${styleName}」の数字` : `${place.use}の数字`;
    let verdict;
    if (!bad.length) verdict = `${forWhom}に、すべて収まりました。あとは耳で確かめて、よければ保存へ。`;
    else if (bad.length === 1 && !r.reached) verdict = `音量だけ、目標より ${abs1(off)}dB 小さい所で止めました。${off > -3 ? 'このまま出せますが、ほかの曲より少し小さく聞こえることがあります。' : '瞬間的な山がとても高い曲で、これ以上は無理に大きくしません。ほかの曲よりかなり小さく聞こえます。元の曲に「プチッ」「ドン」という飛び出た音がないか、確かめてみてください。'}`;
    else verdict = `${bad.map(x => x.label).join('・')}が、おすすめと違います。下を確かめてください。`;
    return { state: bad.length ? 'care' : 'ok', verdict, rows };
  }

  /** 仕上げで何をしたか */
  function resultNotes(s) {
    if (s.silent) return []; const li = [];
    if (!s.reached) li.push(['warn', `瞬間的な山が高い曲なので、目標より ${abs1(s.lufs - s.target)}dB 小さい所で止めました。これ以上大きくすると、音がつぶれて聞こえやすくなります。`]);
    const mud = s.tame.find(t => t.key === 'mud'), hi = s.tame.filter(t => t.key !== 'mud');
    if (hi.length) { const t = hi.reduce((a, b) => (b.maxDb * b.share > a.maxDb * a.share ? b : a)), sh = Math.round(t.share * 100); li.push(['', sh < 1 ? '高い音の刺さりは、ほとんど見つかりませんでした（抑えていません）。' : `${sh >= 35 ? '高い音が全体に強めの曲です。目立つ所を、' : '高い音が目立つ所だけ、'}最大 ${t.maxDb.toFixed(1)}dB 抑えました（曲の約${sh}%）。`]); }
    if (mud && mud.share >= 0.01) li.push(['', `低い音がこもった所を、最大 ${mud.maxDb.toFixed(1)}dB 抑えました（曲の約${Math.round(mud.share * 100)}%）。`]);
    if (s.limitMaxDb >= 0.5) li.push(['', `音割れを防ぐため、いちばん高い山を ${s.limitMaxDb.toFixed(1)}dB 下げました。`]);
    return li;
  }

  /**
   * 仕上げたあとも高い音・こもりが目安より多いとき、次に試すことを1つだけ言う。
   * すすめるのは、試すと約1dB以上変わるものだけ（試験音12種で測って決めた）。
   *   高い音 … 弱め→ふつう で 0.9〜1.4dB。ただし弱めが 1.5dB 効いていない曲では 0.3〜0.5dB しか変わらない。ふつう→強め は 0.1〜1.1dB。8k を 2dB 下げると 1.0〜1.5dB
   *   こもり … 段階を上げても 0.1〜0.2dB。250 を 2dB 下げると 0.8〜1.2dB
   */
  function nextStep(r, { styleId, cleanLevel, amount = 100, eq = [] }, origBands) {
    const b = r.silent ? null : balance(r.bands, origBands), a = b && balance(origBands); if (!a) return '';
    const isHi = zone(b, 'high').out > 0, z = isHi ? zone(b, 'high') : zone(b, 'mud').out > 0 ? zone(b, 'mud') : null; if (!z) return '';
    const key = isHi ? 'high' : 'mud', knob = isHi ? '8k（刺さり・シャリ）' : '250（厚み・こもり）', set = (eq.find(e => e.label === (isHi ? '8k' : '250')) || { gain: 0 }).gain;
    const what = `${isHi ? '高い音' : '低い音のこもり'}は、${zone(a, key).out > 0 ? 'まだ' : ''}目安より ${Math.round(z.dev)}dB 多めです。`, if0 = '聴いて気になるなら、';
    if (set > 0) return what + `「もっと細かく整える」で ${knob}を ${set}dB 上げている分もあります。${if0}0 に近づけてみてください。`;
    if (set <= -3) return what + `${knob}は、もう ${-set}dB 下げてあります。これ以上は音が${isHi ? 'こもり' : '薄くなり'}やすいので、耳で確かめて決めてください。`;
    if (isHi && styleId !== 'desizzle') return what + if0 + '「AI曲クリーン」も試してみてください。';
    if (isHi && amount < 80) return what + if0 + '「かかり具合」を上げてみてください。';
    if (isHi && cleanLevel === 'soft' && z.dev - zone(a, key).dev <= -1.5) return what + if0 + '「AI曲クリーンの強さ」を「ふつう」に上げてみてください。';
    return what + if0 + `「もっと細かく整える」の ${knob}を、2〜3dB 下げてみてください。`;
  }

  /*
   * つまみ（手動EQ）を次の曲へ持ちこすときの決まり。
   * お手本の曲に合わせた値はその曲だけのものなので、次の曲では合わせる前（before）に戻す。手で動かした値は残すが、必ず知らせる。
   */
  const eqList = (gains, knobs) => knobs.map((b, i) => [b.label, gains[i]]).filter(x => x[1]).map(([l, v]) => `${l} ${v > 0 ? '+' : ''}${v}dB`).join('、');
  function carryEq({ gains, before, knobs }) {
    const now = (before || gains).slice(), kept = eqList(now, knobs), dropped = before && gains.some((v, i) => v !== before[i]) ? gains.slice() : null;
    const text = (dropped ? '前の曲でお手本に合わせた調整は、外しました。' : '') + (kept ? `手で動かした調整が残っていて、この曲にも効いています（${kept}）。` : '');
    return { gains: now, dropped, kept: !!kept, text };
  }

  /** 前後の無音を短くするときの範囲。頭は 0.1 秒、お尻は 1.5 秒残す */
  function trimRange(s, length, fs) {
    const start = s.headSec > 0.8 ? Math.max(0, Math.floor((s.headSec - 0.1) * fs)) : 0, end = s.tailSec > 4 ? Math.min(length, Math.ceil(length - (s.tailSec - 1.5) * fs)) : length;
    return end - start > fs ? { start, end } : { start: 0, end: length };
  }
  const wavBytes = (frames, bit) => 44 + frames * 2 * bit / 8;
  const mb = bytes => { const v = bytes / 1e6; return (v < 10 ? Math.max(0.1, v).toFixed(1) : Math.round(v)) + 'MB'; };
  /* 配信代行の画面でも扱いやすいように、付け足す部分は半角にそろえる */
  function fileName({ song, styleId, placeId, rate, bit }) {
    const base = String(song || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '').trim().slice(0, 120) || 'master';
    return `${base}_mastered_${placeId === 'style' ? '' : placeId + '_'}${styleId}_${rate / 1000}k_${bit}bit.wav`;
  }

  /** 仕上がりメモ（文字だけ） */
  function memo({ song, date, place, styleName, cleanLabel, amount, eq, orig, r, rate, bit, seconds, file, trimmed }) {
    if (orig.silent || r.silent) return `【仕上がりメモ】\n曲：${song}\n音が入っていないようです。`; // 無音の -70 や -180 は、意味のない数字なので書かない
    const L = ['【仕上がりメモ】', `曲：${song}`, `日付：${date}`, `出す場所：${place.name}`, `スタイル：${styleName}${cleanLabel ? `（${cleanLabel}）` : ''}・かかり具合 ${amount}%`];
    const on = (eq || []).filter(e => e.gain); L.push('手動の調整：' + (on.length ? on.map(e => `${e.label} ${e.gain > 0 ? '+' : ''}${e.gain}dB`).join('、') : 'なし'));
    L.push('', '元の曲 → 仕上がり', `音量：${r1(orig.lufs)} → ${r1(r.lufs)} LUFS（目標 ${r1(r.target)}）`, `音の山：${ceil1(orig.tpDb)} → ${ceil1(r.tpDb)} dBTP（天井 ${r1(r.ceilingDb)}）`);
    if (seconds >= 15) L.push(`強弱の幅：${r1(orig.lra)} → ${r1(r.lra)} LU`);
    L.push(`書き出し：WAV・${rate / 1000}kHz・${bit}bit・ステレオ・${mmss(seconds)}${trimmed ? '（前後の無音を短くしています）' : ''}`, `ファイル名：${file}`);
    const n = resultNotes(r); if (n.length) L.push('', 'したこと', ...n.map(x => '・' + x[1]));
    L.push('', 'この仕上げは端末の中の計算だけで行い、AI は使っていません。曲そのものを AI で作った場合の申告は、別に必要です。');
    return L.join('\n');
  }

  /**
   * 好きな曲のバランスに近づける EQ。高い音と低い音の割合だけを比べ、9つのつまみの値（最大±4dB）にする。
   * 差の7割だけ近づける。全部合わせると、編成の違う曲では不自然になりやすいため。
   */
  function matchEq({ ref, cur, refCutHz = 0, styleDb, knobs, fs = 48000, max = 4, amount = 0.7 }) {
    const idx = D.THIRDS.map((f, i) => i).filter(i => D.THIRDS[i] >= 50 && D.THIRDS[i] <= 16000 && Number.isFinite(ref[i]) && Number.isFinite(cur[i]) && !(refCutHz && D.THIRDS[i] * 1.12 > refCutHz));
    const now = i => cur[i] + (styleDb ? styleDb[i] : 0), core = idx.filter(i => D.THIRDS[i] >= 200 && D.THIRDS[i] <= 5000); if (core.length < 8) return null;
    const mean = (f, a) => a.reduce((s, i) => s + f(i), 0) / a.length, mr = mean(i => ref[i], core), mc = mean(now, core), raw = i => (ref[i] - mr) - (now(i) - mc);
    const want = idx.map((i, k) => { const n = [idx[k - 1], i, idx[k + 1]].filter(x => x !== undefined); return Math.max(-9, Math.min(9, mean(raw, n) * amount)); }); // となり同士でならして、1つの音の山に引っぱられないように
    const R = knobs.map(b => idx.map(i => D.responseDb(D.biquadCoefs(b.type, b.f, fs, b.q, 1), D.THIRDS[i], fs))), g = knobs.map(() => 0), pull = 0.15;
    for (let it = 0; it < 200; it++) for (let b = 0; b < g.length; b++) { let a = pull, c = 0; for (let k = 0; k < idx.length; k++) { let e = want[k]; for (let j = 0; j < g.length; j++) if (j !== b) e -= g[j] * R[j][k]; a += R[b][k] * R[b][k]; c += R[b][k] * e; } g[b] = Math.max(-max, Math.min(max, c / a)); }
    const near = g.every(v => Math.abs(v) < 0.8); // どのつまみも1dBに届かないなら、もう近い。動かしても聴き分けにくい
    return { gains: g.map(v => { const x = near ? 0 : Math.round(v * 2) / 2; return x === 0 ? 0 : x; }), before: Math.sqrt(mean(i => raw(i) ** 2, idx)), after: Math.sqrt(idx.reduce((s, i, k) => s + (raw(i) - g.reduce((t, v, b) => t + v * R[b][k], 0)) ** 2, 0) / idx.length) };
  }

  const api = { ZONES, balance, changeOf, diagnose, recommend, streamGainDb, streamText, checkResult, resultNotes, nextStep, eqList, carryEq, trimRange, wavBytes, mb, fileName, memo, matchEq, mmss, r1, ceil1 };
  root.MASTER_ADVICE = api;
  if (node) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
