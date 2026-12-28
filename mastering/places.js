/*
 * 「どこに出す？」の数字と、その根拠。変わりやすい情報なので、ここに集めて確認日と出典を付ける。
 * 数字を直したら checkedAt も必ず直す。90日を過ぎると、画面が自分から「古いかもしれません」と出す。
 *
 *   lufs / ceilingDb … 仕上げる音量と、音の山の天井。null は「スタイルの数字をそのまま使う」
 *   rate / bit       … 書き出しの kHz と bit。'source' は元のファイルのまま
 *   official         … 音量の数字を、サービス自身が公表しているか（していないものは、画面で必ず「目安」と言う）
 *   use            … 文の中での呼び方
 *   bitNotes       … その bit を選んだときに添える言葉。fix があれば「おすすめと違う」と出し、直すボタンを付ける
 *   maxSeconds       … 受け付ける長さの目安（秒）
 */
(function (root) {
  'use strict';
  const checkedAt = '2026-12-28';
  const SRC = {
    spotify: { t: 'Spotify for Artists「Loudness normalization」', u: 'https://support.spotify.com/us/artists/article/loudness-normalization/' },
    youtube: { t: 'YouTube ヘルプ「推奨されるアップロード エンコード設定」', u: 'https://support.google.com/youtube/answer/1722171' },
    tunecore: { t: 'TuneCore Japan ヘルプ（音源の形式）', u: 'https://support.tunecore.co.jp/hc/ja/articles/4413996303641' },
    tunecoreAi: { t: 'TuneCore Japan ヘルプ（AIを使った作品の申告）', u: 'https://support.tunecore.co.jp/hc/ja/articles/63703120745625' },
    apple: { t: 'Apple「Apple Digital Masters」資料（音量の数字の記載なし）', u: 'https://www.apple.com/apple-music/apple-digital-masters/docs/apple-digital-masters.pdf' },
  };
  const BORROW = '公式の目標値は見つかっていません。-14 は、公式に数字を出している Spotify に合わせた目安です。';
  const VIA = '配信代行に出すときは、代行の決まりに合わせてください（TuneCore Japan の通常の配信は 16bit です）';
  const PLACES = [
    { id: 'youtube', use: 'YouTube 向け', emoji: '▶️', name: 'YouTube', sub: '曲や動画を投稿', lufs: -14, ceilingDb: -1, rate: 48000, bit: 24, official: false,
      lead: BORROW + '48kHz は YouTube の案内どおりです。',
      points: ['YouTube のヘルプに、音量の目標値は見つかりませんでした。', '動画の音は 48kHz がすすめられています。'], sources: [SRC.youtube, SRC.spotify] },
    { id: 'spotify', use: 'Spotify 向け', emoji: '🎧', name: 'Spotify', sub: '音楽配信', lufs: -14, ceilingDb: -1, rate: 'source', bit: 24, official: true, bitNotes: { 24: { t: VIA } },
      lead: 'Spotify が公表している数字（-14 LUFS・天井 -1 dBTP）に合わせます。',
      points: ['-14 より大きく仕上げるときは、天井を -2 以下にするよう案内されています。', '聴く人の設定が「ふつう」なら、どの曲も -14 にそろえて再生されます。Web プレーヤーやテレビなどでは、そろえません。', '曲を届けるのは配信代行なので、kHz と bit はそちらの決まりに合わせてください。'], sources: [SRC.spotify] },
    { id: 'apple', use: 'Apple Music 向け', emoji: '🎵', name: 'Apple Music', sub: '音楽配信', lufs: -14, ceilingDb: -1, rate: 'source', bit: 24, official: false, bitNotes: { 24: { t: VIA } },
      lead: BORROW + '同じファイルを Spotify にも出しやすい形です。',
      points: ['「-16 くらい」という話をよく見かけますが、Apple の資料では確かめられませんでした。', '-14 で仕上げておけば、もし -16 にそろえられても、少し下げて再生されるだけです。'], sources: [SRC.apple, SRC.spotify] },
    { id: 'distro', use: '配信代行向け', emoji: '📦', name: '配信代行', sub: 'TuneCore Japan など', lufs: -14, ceilingDb: -1, rate: 'source', bit: 16, official: false, maxSeconds: 600,
      bitNotes: { 16: { t: 'TuneCore Japan の「通常」の配信に合う細かさです' }, 24: { t: 'TuneCore Japan では「ハイレゾ」の扱いです。通常の配信で出すなら、16bit にしてください。', fix: 16 } },
      lead: 'いろいろなサービスへ同じファイルが届くので、Spotify の公式の数字に合わせます。形は TuneCore Japan の案内に合う WAV です。',
      points: ['TuneCore Japan の案内：WAV・16／24／32bit・44.1〜192kHz・ステレオ・10分以内。', '16bit が「通常」、24bit 以上が「ハイレゾ」とされています。ここでは、通常の 16bit にしてあります。ハイレゾで出すときは、「保存の形を変える」で 24bit を選んでください。', 'AI で作った曲は、AI を使ったことの申告が必要です（ジャケット・音源・作詞・作曲）。このツールの仕上げは計算だけで、AI は使っていません。'], sources: [SRC.tunecore, SRC.tunecoreAi, SRC.spotify] },
    { id: 'mv', use: 'MV用', emoji: '🎬', name: 'MV用', sub: '動画編集ソフトに入れる', lufs: -14, ceilingDb: -1, rate: 48000, bit: 24, official: false, keepLength: true,
      lead: '動画に合う 48kHz にします。曲の長さは変えないので、作った映像とずれません。-14 は YouTube に出す前提の目安です。',
      points: ['編集ソフトの音量は 0dB（そのまま）で使うと、この仕上がりが保たれます。', '効果音やセリフを重ねるときは、書き出したあとの全体の音量も確かめてください。'], sources: [SRC.youtube, SRC.spotify] },
    { id: 'self', use: '自分で聴く用', emoji: '🏠', name: '自分で聴く', sub: 'スマホ・CD・車', lufs: -12, ceilingDb: -1, rate: 44100, bit: 16, official: false,
      lead: '配信より少し大きめの -12 LUFS。CD と同じ 44.1kHz・16bit なので、いろいろな機器で鳴らせます。',
      points: ['決まった数字はないので、このツールで選んだ大きさです。もっと大きくしたいときは「スタイルのまま」で「ラウド」や「CD マスター」を選んでください。'], sources: [] },
    { id: 'style', use: '', emoji: '🎛️', name: 'スタイルのまま', sub: '自分で決める', lufs: null, ceilingDb: null, rate: 'source', bit: 24, official: false,
      lead: '出す場所に合わせず、選んだスタイルの音量と天井をそのまま使います。', points: [], sources: [] },
  ];
  /* 「配信での聞こえ方」は、公式に決まりを出している Spotify の「ふつう」の再生をまねる */
  const STREAM = { name: 'Spotify の「ふつう」', lufs: -14, headroomDb: -1, source: SRC.spotify };
  /* 音のかたよりの目安の出どころ。100〜4000Hz は1オクターブで約5dBずつ下がり、その上はもっと急に下がる */
  const BALANCE_SOURCE = { t: 'Pestana ほか（2013）全米・全英1位の772曲の平均', u: 'https://joshreiss.github.io/documents/2013/Pestana%20Ma%20Reiss%20-%20AES135.pdf' };
  /* 専門用語。押すと出る短い説明 */
  const TERMS = {
    lufs: ['LUFS（ラウドネス）', '耳で感じる音量を、曲全体で平均した数字です。0 に近いほど大きく、-14 より -10 のほうが大きい音です。'],
    tp: ['True Peak（トゥルーピーク）', 'いちばん高い音の山です。0 を超えると、配信用に圧縮されたときに音割れしやすくなります。-1 以下にしておくと安心です。'],
    ceiling: ['天井', '音の山をここより上に出さない、という線です。-1 なら、いちばん高い山が -1dB までに収まります。'],
    lra: ['強弱の幅', '静かな所と大きい所の差です。大きいほど、抑揚のある曲です。よい・悪いではなく、曲の個性です。'],
    khz: ['kHz（サンプルレート）', '音を1秒に何回きざんで記録するか、です。動画は 48kHz、CD は 44.1kHz。元の曲より上げても、音がよくなるわけではありません。'],
    bit: ['bit（ビット深度）', '音の大きさをどれだけ細かく記録するか、です。24bit は編集向けの細かさです。16bit は CD と同じで、ファイルが 2/3 の大きさになります。'],
    balance: ['音のかたより', '低い音・真ん中・高い音の割合です。目安は、ヒット曲の平均を調べた研究をもとに、このツールが決めた幅です。ジャンルによっては、外れていて自然です。'],
    width: ['左右の広がり', '左右のスピーカーで音がどれだけ違うか、です。スマホのスピーカーなど1つで鳴らすと、左右の違いは消えます。'],
    style: ['かかり具合', 'スタイルをどれだけ強く効かせるか、です。0% にすると音色は変えず、音量と山の高さだけを整えます。'],
    eq: ['イコライザー（EQ）', '低い音から高い音までを、9か所に分けて上げ下げする道具です。まずは ±1〜2dB くらいから試すと、失敗しにくいです。'],
  };
  const api = { checkedAt, PLACES, STREAM, TERMS, BALANCE_SOURCE, byId: id => PLACES.find(p => p.id === id) };
  root.MASTER_PLACES = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
