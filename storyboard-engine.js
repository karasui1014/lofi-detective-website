/*
 * 絵コンテツール：カットごとに「何を・どこで・どう撮るか」を決めて、画像と動画のプロンプトを書く。
 * 画面には触らない。同じ入力なら、いつも同じ答えになる（乱数は使わず、seed だけで変わる）。
 *
 * 考え方（運営者が MV を作って確かめたコツを決まりにしている）
 *  - その行の歌詞に出てくる物・場所・動きを、そのカットの絵にする
 *  - 人物のカットを2つ続けない。間に物や景色をはさむ
 *  - 1つのカットに、動きは1つ、カメラの動きも1つ、レンズも1つ
 *  - 冒頭と最後は、同じ場所を同じ広さで見せる
 *  - 「シネマティック」「8K」のような、絵の決まらない言葉は書かない
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./storyboard-words.js'));
  else root.SB_ENGINE = factory(root.SB_WORDS);
})(typeof self !== 'undefined' ? self : this, function (W) {
'use strict';

const pair = (s) => { const c = s.match(/^([ndrw]):/); const b = c ? s.slice(2) : s; const at = b.indexOf('|'); return { ja: b.slice(0, at), en: b.slice(at + 1), when: c ? { n: 'night', d: 'day', r: 'rain', w: 'snow' }[c[1]] : undefined }; };
const pairs = (list) => list.map(pair);
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const at = (list, n) => list[((n % list.length) + list.length) % list.length];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ════ 1. 歌詞によく出るのに、辞書に無い言葉 ════ */
/**
 * 形：[id, 種類, 見つけ方, 日本語名, 英語名, 人のいないカット, 人のカット]
 * 種類 thing は物、idea は目に見えない言葉。idea は、歌詞の意味が伝わる物に置きかえて見せる。
 */
const EXTRA_WORDS = [
  ['breath', 'thing', /白い息|息が白|吐息|ため息/, '白い息', 'the white breath', ['冷たい空気の中に、白い息がひとつ、ほどけて消える|a single white breath loosens and fades in the cold air'], ['白い息をはいて、消えるまで見ている|breathes out white and watches it fade'], { season: 'winter' }],
  ['fireworks', 'thing', /(?:打ち上げ)?(?<!線香)花火/, '花火', 'the fireworks', ['大きな花火がひとつ、空いっぱいに開く|one huge firework opens across the whole sky', '花火の光の筋が、暗い空をまっすぐのぼっていく|a single trail of firework light climbs straight up the dark sky', '花火の光が、立っている所をいっせいに照らす|firework light floods the whole place at once', '開いた花火の火の粉が、ゆっくり落ちてくる|the sparks of a spent firework drift slowly down'], ['花火の光に照らされて、上を見ている|looks up, lit by the fireworks', '花火に背を向けたまま、立ち止まる|stops with the fireworks behind'], { id: 'fireworks' }],
  ['frog', 'thing', /カエル|かえる(?=が|の|と|も|は)|蛙/, 'カエル', 'the frog', ['葉っぱの上の小さなカエルが、ぴょんと跳ねる|a small frog on a leaf takes a little jump', '水たまりのふちで、カエルがのどをふくらませる|a frog puffs its throat at the edge of a puddle'], ['しゃがんで、小さなカエルと目を合わせる|crouches down, eye to eye with a small frog']],
  ['oildrum', 'thing', /ドラム缶/, 'ドラム缶', 'the oil drum', ['さびたドラム缶の中で、小さな火が揺れる|a small fire flickers inside a rusty oil drum'], ['ドラム缶のたき火に、両手をかざす|holds both hands out to the fire in an oil drum']],
  ['bench', 'thing', /ベンチ/, 'ベンチ', 'the bench', ['だれも座っていないベンチに、細い光が差す|a thin light falls on an empty bench', 'ベンチの端に、忘れられた手袋が片方だけある|one forgotten glove lies at the end of the bench'], ['ベンチのはしに、浅く腰かけている|sits at the very edge of the bench']],
  ['vending', 'thing', /自販機|自動販売機/, '自動販売機', 'the vending machine', ['自動販売機の明かりだけが、足もとの地面を白く照らす|only the vending machine lights the ground in front of it', '自動販売機のボタンの列が、ひとつずつ光る|the row of buttons on the vending machine glows'], ['自動販売機の前で、ひとつだけボタンを押す|presses one button on the vending machine']],
  ['can', 'thing', /缶コーヒー|缶ビール|缶ジュース|空き缶/, '缶コーヒー', 'the canned coffee', ['缶コーヒーが2本、となり合って置かれている|two cans of coffee stand side by side', '缶の口から、湯気が細く上がる|thin steam rises from an open can'], ['缶コーヒーを片手に持ち、口をつけずにいる|holds a can of coffee in one hand without drinking']],
  ['seat', 'thing', /隣の席|となりの席|空席|助手席/, 'となりの席', 'the empty seat beside', ['となりの席だけが、ぽっかり空いている|only the next seat is left empty', '空いた席の上を、窓の光がすべっていく|window light slides across an empty seat'], ['空いたとなりの席に、そっと目をやる|glances at the empty seat beside'],],
  ['shades', 'thing', /サングラス/, 'サングラス', 'the sunglasses', ['サングラスのレンズに、まわりの景色が丸く映る|the view curves across the lenses of the sunglasses'], ['サングラスを指で少し下げて、前を見る|lowers the sunglasses a little and looks ahead']],
  ['clock', 'thing', /(?<!砂|腕|懐中|目覚まし)時計(?!台|塔|回り)/, '時計', 'the clock', ['時計の針が、ひとつだけ進む|the hand of the clock moves forward by one', '時計の丸いガラスに、光がゆっくり映りこむ|light slowly reflects in the round glass of the clock'], ['立ち止まって、時計を見上げる|stops and looks up at the clock']],
  ['footprint', 'thing', /足跡|足あと/, '足跡', 'the footprints', ['まっさらな地面に、足跡がひとすじだけ続いている|a single line of footprints runs across untouched ground', '足跡のふちが、少しずつくずれていく|the edges of a footprint slowly crumble'], ['立ち止まって、自分の足跡をふり返る|stops and looks back at the footprints left behind']],
  ['train', 'thing', /(?:次の|最終|始発の|遠くの|行きの)?(?:電車|列車|汽車|快速)(?!の中|に乗|に揺|の窓|内)/, '電車', 'the train', ['遠くから、電車の明かりが近づいてくる|the lights of a train come closer from far away', '走り去る電車の赤い灯りが、小さくなっていく|the red tail lights of a train grow smaller'], ['近づいてくる電車のほうへ、顔を上げる|looks up toward the coming train']],
  ['sign', 'thing', /行き先|行先|標識|道しるべ|案内板/, '行き先の表示', 'the destination board', ['行き先の表示が、ぼんやりにじんで読めない|the destination board is blurred and cannot be read'], ['ぼやけた行き先の表示を、じっと見上げる|stares up at a blurred destination board']],
  ['foam', 'thing', /泡|炭酸|サイダー|ラムネ/, '泡', 'the bubbles', ['グラスの中を、細かい泡がまっすぐ上がっていく|fine bubbles rise straight up in a glass', '冷えたびんの口で、泡がはじける|bubbles burst at the mouth of a cold bottle'], ['冷えたびんを、太陽にかざす|holds a cold bottle up to the sun']],
  ['sneaker', 'thing', /スニーカー|靴ひも|靴紐/, 'スニーカー', 'the sneakers', ['はきつぶしたスニーカーが、並んで置いてある|a worn pair of sneakers sits side by side', '地面をけるスニーカーの底から、砂がはねる|sand kicks up from the sole of a sneaker'], ['しゃがんで、スニーカーのひもを結び直す|crouches to retie a sneaker']],
  ['accel', 'thing', /アクセル|ハンドル|エンジン|フロントガラス|バックミラー|ダッシュボード/, '運転席', 'the driver’s seat', ['速さのメーターの針が、ゆっくり上がる|the speedometer needle climbs slowly', 'フロントガラスの向こうで、道がまっすぐのびる|the road runs straight ahead beyond the windshield', 'バックミラーの中で、来た道が遠ざかる|the road behind shrinks in the rear-view mirror'], ['片手でハンドルを持ち、窓の外へ腕を出す|drives with one hand, the other arm out of the window']],
  ['volume', 'thing', /ボリューム|音量|スピーカー/, 'つまみ', 'the volume knob', ['丸いつまみが、右へゆっくり回る|a round knob turns slowly to the right', 'スピーカーの表面が、音に合わせてふるえる|the face of a speaker trembles with the sound'], ['音のつまみを回して、体を揺らしはじめる|turns up the volume and starts to move']],
  ['road', 'thing', /ロード|国道|アスファルト|轍|センターライン/, '道路', 'the road', ['まっすぐな道路の先が、熱でゆらめく|the far end of a straight road shimmers in the heat', '道路の白い線が、足もとから遠くへのびる|a white road line runs from our feet into the distance'], ['道路のまん中を、両手を広げて歩く|walks down the middle of the road with both arms spread']],
  ['blank', 'idea', /白紙|予定|スケジュール/, '白いままの予定表', 'the blank schedule', ['何も書かれていない予定表が、風でめくれる|a blank schedule page lifts in the breeze'], ['予定表を閉じて、机の上に置いていく|closes the schedule and leaves it behind']],
  ['laughter', 'idea', /笑い声|笑いあ|笑い合/, '笑い声', 'the laughter', ['日だまりの中を、笑い合う人たちの影が通る|the shadows of laughing friends cross a patch of sun'], ['肩をぶつけ合って、大きく笑う|bumps shoulders with a friend and laughs out loud']],
  ['words', 'idea', /言えな|言えず|言葉|ことば|セリフ|返事/, '言えなかった言葉', 'the unsaid words', ['書きかけの便せんの上に、ペンが置かれたままになっている|a pen rests on a half-written letter', '送られなかったメッセージの画面が、暗くなる|a phone with an unsent message goes dark'], ['何か言いかけて、口を閉じる|starts to speak, then closes the mouth']],
  ['throat', 'idea', /喉の奥|のどの奥|胸の奥|心の奥|胸に|胸の中/, '胸の奥', 'deep inside', ['閉じたままの箱に、細い光が差しこむ|a thin light enters a closed box'], ['胸もとに片手を当てて、目をふせる|rests one hand on the chest and lowers the eyes']],
  ['voice', 'idea', /声(?!優)|叫び/, '声', 'the voice', ['音もなく、遠くの窓がひとつだけ明るくなる|one distant window lights up without a sound'], ['口もとに片手をそえて、遠くへ呼びかける|cups one hand to the mouth and calls into the distance']],
  ['dream', 'idea', /夢/, '夢', 'the dream', ['まくら元の灯りが消えて、天井に光の模様が広がる|a bedside lamp goes out and patterns of light spread over the ceiling', '紙ひこうきが、ゆっくり空へ上がっていく|a paper plane climbs slowly into the sky'], ['目を閉じて、少しだけほほえむ|closes the eyes and smiles a little']],
  ['promise', 'idea', /約束|誓/, '約束', 'the promise', ['結び目をつけた赤い糸が、手すりで揺れる|a knotted red thread sways on a railing'], ['小指を立てて、しばらく見つめる|raises a little finger and looks at it for a while']],
  ['future', 'idea', /未来|明日|あした|これから|行く先/, '明日', 'tomorrow', ['道の先で、空が少しずつ明るくなる|the sky slowly brightens at the end of the road'], ['まぶしそうに、道の先を見る|squints toward the end of the road']],
  ['past', 'idea', /過去|あの日|あの頃|あのころ|昔|昨日|思い出|記憶/, 'あの日', 'that day', ['色あせた写真が1枚、伏せて置いてある|one faded photograph lies face down', '壁に残った古い落書きに、光が当たる|light falls on an old drawing left on a wall'], ['古い写真のうらを、指でなぞる|traces the back of an old photograph with a finger']],
  ['tears', 'idea', /涙|なみだ|泣/, '涙', 'the tears', ['手すりのつめたい金属に、光の粒がにじむ|points of light blur on a cold metal railing'], ['目をうるませたまま、顔を上げる|looks up with glistening eyes']],
  ['heart', 'idea', /心|ハート|想い|思い(?!出)|気持ち/, '心', 'the heart', ['暗い部屋の小さな灯りが、息をするように明るくなる|a small light in a dark room brightens as if breathing', '水の輪が、静かに広がっていく|a ring spreads quietly on still water'], ['立ち止まり、ゆっくり息をすいこむ|stops and slowly breathes in']],
  ['hand', 'thing', /手のひら|てのひら|指先|指|手を(?!振|つな|繋|叩|たた)/, '手', 'the hand', ['手すりに置かれた手の、すぐ横に光が落ちる|light falls just beside a hand resting on a railing'], ['片手を、光のほうへゆっくりのばす|slowly reaches one hand toward the light']],
  ['eyes', 'thing', /瞳|ひとみ|まなざし|眼差し/, '瞳', 'the eyes', ['窓の光が、丸くにじんで映っている|window light glows in a soft round blur'], ['まばたきをして、遠くを見る|blinks and looks into the distance']],
  ['back', 'thing', /背中|後ろ姿|うしろ姿/, '背中', 'the figure seen from behind', ['長い影だけが、道の先へのびている|only a long shadow stretches up the road'], ['ふり返らずに、まっすぐ歩いていく|walks straight on without looking back']],
  ['sky', 'thing', /青空|空(?!っぽ|席|港|き缶|虚|想|間|気|回|白|腹|手)/, '空', 'the sky', ['広い空を、雲がゆっくり横切る|clouds cross a wide sky', '電線のあいだに、空が細く見える|a strip of sky shows between the power lines'], ['立ち止まって、空を見上げる|stops and looks up at the sky']],
  ['tomorrowdoor', 'thing', /扉|ドア|玄関/, '扉', 'the door', ['少しだけ開いた扉から、光が細くもれる|a thin line of light spills from a door left ajar'], ['扉に手をかけて、一度だけ息をすう|puts one hand on the door and takes a breath']],
  ['key', 'thing', /合鍵|鍵|カギ/, '鍵', 'the key', ['鍵がひとつ、手前に置かれて鈍く光る|a single key lies in the foreground, shining dully'], ['鍵を見つめて、ポケットにしまう|looks at a key and slips it into a pocket']],
  ['awake', 'idea', /眠れな|眠れず|寝れな|寝付け|寝つけ/, '眠れない夜', 'a sleepless night', ['寝つけない部屋の天井を、光の筋がゆっくり動く|a strip of light moves slowly over the ceiling of a sleepless room', '灯りの消えた家の中で、窓がひとつだけ明るい|one window stays lit in a dark house'], ['目を開けたまま、何度も寝返りをうつ|turns over again and again with open eyes']],
  ['noise', 'idea', /音が消え|静寂|無音|静けさ|沈黙/, '静けさ', 'the silence', ['動くものがひとつもない景色が、しばらく続く|a view with nothing moving holds for a while'], ['足を止めて、耳をすます|stops and listens']],
  ['cold', 'idea', /冷め|冷たく|凍え|寒/, '冷たさ', 'the cold', ['くもったガラスのはしが、少しずつ白くなる|the edges of a fogged pane slowly turn white', '湯気が細くなって、消える|the steam thins and disappears'], ['両腕を体に寄せて、肩をすぼめる|draws both arms in against the cold']],
  ['party', 'idea', /騒ご|騒ぐ|騒い|はしゃ|パーティー?/, 'はしゃぐ', 'the party', ['色とりどりの光が、壁をぐるぐる回る|colorful lights spin around the walls', '並んだ影が、いっせいに高く跳ねる|a row of shadows leaps up all at once', '紙コップが並んだテーブルが、音に合わせて小さく揺れる|a table of paper cups shakes lightly with the beat'], ['友だちと、何度も高く跳ねる|jumps up and down with friends']],
  ['summer', 'idea', /サマータイム|サマー|夏休み/, '夏', 'summer', ['強い日ざしが、地面にくっきり影を落とす|strong sunlight throws sharp shadows on the ground', '麦わら帽子が、風に転がっていく|a straw hat rolls away in the wind'], ['日ざしに手をかざして、目を細める|raises a hand against the sun and squints'], { season: 'summer' }],
  ['speed', 'idea', /飛ばせ|ぶっ飛ば|加速|スピード|止められない|止まらない/, '速さ', 'the speed', ['道ばたの景色が、線になって流れる|the roadside blurs into lines', '砂ぼこりが、まっすぐ後ろへのびる|dust stretches straight out behind'], ['風を正面から受けて、笑う|faces straight into the wind and laughs'], { time: 'noon', soft: true }],
  ['wall', 'thing', /壁/, '壁', 'the wall', ['何もない壁に、窓の形の光が動いていく|a window-shaped light moves across a bare wall'], ['壁にもたれて、天井を見る|leans on the wall and looks up']],
  ['town', 'thing', /街並み|街角|街(?!灯)|町|ビル|都会/, '街', 'the town', ['街の屋根が、奥まで重なって見える|the rooftops of the town overlap into the distance', '交差点の信号が、だれもいない道に色を落とす|a traffic light colors an empty street'], ['街のほうを向いて、立ち止まる|stops, facing the town']],
];
/** 英語の歌詞でも同じ絵にする */
const ENGLISH = {
  past: 'photographs?|memor(?:y|ies)|yesterday|remember', tears: 'tears?|cry|crying', dream: 'dreams?|dreaming', heart: 'hearts?', road: 'roads?|highway', sky: 'sky|skies', hand: 'hands?', eyes: 'eyes',
  voice: 'voices?', footprint: 'footsteps?|footprints?', train: 'trains?', tomorrowdoor: 'doors?', town: 'city|streets?|town', words: 'words?|unsaid', promise: 'promises?|promised', future: 'tomorrow|future', awake: 'sleepless|awake',
  breath: 'breath', shades: 'sunglasses', clock: 'clocks?', laughter: 'laughter|laughing', noise: 'silence|silent', party: 'party', summer: 'summertime', key: 'keys?', back: 'walk away|walking away', bench: 'bench',
};
const EXTRAS = EXTRA_WORDS.map(([id, kind, re, ja, en, cuts, acts, o]) => Object.assign({ id: 'x-' + id, kind, re: ENGLISH[id] ? new RegExp(re.source + '|\\b(?:' + ENGLISH[id] + ')\\b', 'i') : re, ja, en, cuts: pairs(cuts), acts: pairs(acts), near: [] }, o || {}));
/** ほかの辞書の言葉（「コンビニの前」など）より、こちらを先に当てる語 */
const WEAK_PLACES = /ベンチ|自販機|自動販売機|電車|列車|ドア|扉|窓/;

/* ════ 2. MV のスタイルごとの味つけ ════ */
const STYLES = {
  rock: { place: 'livehouse', mood: 'hot', sing: true, tone: '明るい所と暗い所の差を大きく|strong contrast between light and dark', cams: ['hand', 'orbit', 'in'] },
  ballad: { place: 'window', mood: 'sad', sing: true, tone: 'やわらかい光と、淡い影|soft light and pale shadows', cams: ['in', 'fixed', 'out'] },
  emotional: { place: 'road', mood: 'emo', sing: false, tone: '逆光で、輪郭だけが明るい|backlit, with a bright outline', cams: ['in', 'hand', 'up'] },
  mysterious: { place: 'alley', mood: 'dark', sing: false, tone: 'うすい霧の中、見えない所を残す|thin fog, with parts left unseen', cams: ['fixed', 'in', 'down'] },
  performance: { place: 'rooftop', mood: 'cool', sing: true, dance: true, tone: '体の動きが見える、すっきりした背景|a clean background that shows the whole body', cams: ['follow', 'orbit', 'fixed'] },
  story: { place: 'road', mood: 'nostalgic', sing: false, tone: '自然な光と、生活の跡が見える小物|natural light and lived-in details', cams: ['in', 'pan', 'out'] },
  concept: { place: 'museum', mood: 'cool', sing: false, tone: '色は2色まで、まわりを大きく空ける|two colors at most, with a lot of empty space', cams: ['fixed', 'in', 'up'] },
  liveshow: { place: 'livehouse', mood: 'hot', sing: true, tone: 'ステージの照明が主役を照らす|stage lights on the performer', cams: ['hand', 'orbit', 'follow', 'up'] },
  bizarre: { place: 'dreamland', mood: 'dreamy', sing: false, odd: true, tone: 'ふつうの景色に、ひとつだけおかしな所がある|an ordinary scene with one thing wrong', cams: ['in', 'orbit', 'fixed'] },
};
/** 奇抜なスタイルで、4カットに1つ入れる「ありえない絵」。{t} にその行の言葉が入る */
const ODD = pairs([
  '{t}が、床から少しだけ浮いて止まっている|{t} floats a little above the floor and stays there', '同じ{t}が、奥までまっすぐ何十も並んでいる|dozens of {t} stand in a straight line into the distance',
  '{t}の影だけが、逆の向きへ動く|only the shadow of {t} moves the other way', 'とても大きな{t}が、街の屋根の向こうに見える|an enormous {t} rises beyond the rooftops', '天井と床が逆になった部屋に、{t}がある|{t} stands in a room where the ceiling and floor are swapped',
]);
const SING = pairs(['カメラの少し横を見ながら歌う|sings, looking just past the camera', '目を閉じて歌い、最後に開ける|sings with closed eyes and opens them at the end', '遠くへ届けるように歌う|sings as if to someone far away', '横を向いたまま歌う|sings while turned to the side', '一歩前へ出て、声を張る|steps forward and sings at full voice']);
const DANCE = pairs(['音の頭で大きくふみこみ、くるりと回る|steps in on the beat and spins', '腕を大きく広げて、体を波のように動かす|spreads the arms and moves the body like a wave', '低くかがんでから、いっきに伸び上がる|drops low and rises in one motion', '最後の形で、ぴたりと止まる|freezes in the final pose']);
const STAGE = pairs(['客席の後ろから、手を上げた人たちの影が見える|the shadows of raised hands, seen from the back of the crowd', '照明の光の筋が、煙の中を横切る|beams of stage light sweep through the haze', '足もとのケーブルに、ステージの色が反射する|stage colors shine on the cables on the floor', 'アンプの小さなランプが、赤く光っている|a small red lamp glows on an amplifier', 'ドラムのシンバルが、光をはね返して揺れる|a cymbal sways and throws back the light']);

/** 絵の感じ。画像AIと動画AIの両方に、同じ言葉で渡す */
const LOOKS = {
  anime: { name: 'アニメ調', ja: '手描きのアニメの絵。実写や3Dにしない', en: 'hand-drawn 2D anime illustration, not live action, not 3D' },
  live: { name: '実写', ja: '実写の写真。肌や布の質感は自然に', en: 'live-action photograph with natural skin and fabric' },
  paint: { name: '水彩・絵本', ja: '紙の質感が残る水彩画。輪郭はやわらかく', en: 'watercolor painting on textured paper with soft edges' },
  cg: { name: '3DCG', ja: 'やわらかい光の3Dアニメーション。実写にしない', en: '3D animated film style with soft lighting, not live action' },
  mono: { name: '白黒', ja: '白黒の写真。グレーの階調を残す', en: 'black-and-white photograph with a full range of grays' },
  none: { name: '指定しない', ja: '', en: '' },
};
/** 画面の比率。最初の 2.39:1 は、このツールが前から使ってきた比率 */
const RATIOS = ['2.39:1', '16:9', '9:16', '1:1', '4:5'];

/* ════ 3. 構図・レンズ・カメラ ════ */
/** shot は下絵の寄り引き（EWS=とても広い … ECU=大写し） */
const COMPS = {
  wide: { ja: '場所の全体が見える広い画', en: 'wide shot showing the whole place', shot: 'EWS', lens: 'wide' },
  side: { ja: '真横から見た広い画', en: 'wide side-on view', shot: 'WS', lens: 'wide' },
  low: { ja: '地面すれすれから見た広い画', en: 'wide shot from ground level', shot: 'WS', lens: 'wide' },
  high: { ja: '高い所から見下ろした画', en: 'high angle looking down', shot: 'EWS', lens: 'wide' },
  gap: { ja: '手前の物のすきまから見た画', en: 'seen through a gap in the foreground', shot: 'WS', lens: 'normal' },
  up: { ja: '下から見上げた画', en: 'low angle looking up', shot: 'WS', lens: 'wide' },
  front: { ja: '物を手前に置き、奥をぼかした画', en: 'the object in the foreground, the background out of focus', shot: 'CU', lens: 'close' },
  macro: { ja: '物の大写し', en: 'macro close-up of the object', shot: 'ECU', lens: 'macro' },
  top: { ja: '真上から見下ろした画', en: 'top-down view from directly above', shot: 'CU', lens: 'normal' },
  tiny: { ja: '広い景色の中に、人物が小さく見える画', en: 'extreme long shot with a small figure in a large space', shot: 'EWS', lens: 'wide' },
  full: { ja: '人物の全身が入る画', en: 'full body shot', shot: 'WS', lens: 'normal' },
  behind: { ja: '人物を後ろから見た画', en: 'medium shot from behind', shot: 'MS', lens: 'normal' },
  waist: { ja: '人物の腰から上の画', en: 'medium shot from the waist up', shot: 'MS', lens: 'normal' },
  bust: { ja: '人物の胸から上の画', en: 'medium close-up from the chest up', shot: 'CU', lens: 'close' },
  face: { ja: '顔の大写し', en: 'close-up of the face', shot: 'ECU', lens: 'close' },
  profile: { ja: '横顔の画', en: 'profile shot from the side', shot: 'CU', lens: 'close' },
  hands: { ja: '手元だけの画。顔は入れない', en: 'close-up of the hands only, face out of frame', shot: 'ECU', lens: 'macro' },
  shadow: { ja: '逆光で、人物が影になった画', en: 'backlit silhouette, long shot', shot: 'WS', lens: 'normal' },
};
const LENS = {
  wide: { ja: '広く写るレンズ（24mm）で、奥までピントを合わせる', en: '24mm wide lens, deep focus' },
  normal: { ja: '見た目に近いレンズ（35mm）で、背景を少しだけぼかす', en: '35mm lens, slightly soft background' },
  close: { ja: '寄って写すレンズ（85mm）で、背景を大きくぼかす', en: '85mm lens, shallow focus' },
  macro: { ja: '接写のレンズで、手前だけにピントを合わせる', en: 'macro lens, only the nearest edge in focus' },
};
/** draw は下絵に描く矢印の番号（storyboard.html の CAMERA_MOVES_DATA と同じ並び） */
const CAMS = {
  fixed: { ja: '動かさない', en: 'the camera stays completely still', draw: 0, name: '固定' },
  in: { ja: 'ゆっくり近づく', en: 'the camera slowly pushes in', draw: 1, name: '近づく' },
  out: { ja: 'ゆっくり離れる', en: 'the camera slowly pulls back', draw: 2, name: '離れる' },
  pan: { ja: '左から右へゆっくり振る', en: 'the camera pans slowly from left to right', draw: 3, name: '横に振る' },
  tilt: { ja: '下から上へゆっくり振る', en: 'the camera tilts up slowly', draw: 5, name: '上に振る' },
  hand: { ja: '手持ちで、わずかに揺れる', en: 'handheld camera with slight natural movement', draw: 7, name: '手持ち' },
  up: { ja: 'ゆっくり上がる', en: 'the camera slowly rises', draw: 8, name: '上がる' },
  down: { ja: 'ゆっくり下りる', en: 'the camera slowly descends', draw: 9, name: '下りる' },
  orbit: { ja: '主役のまわりを少しだけ回りこむ', en: 'the camera arcs a little way around the subject', draw: 10, name: '回りこむ' },
  follow: { ja: '横から同じ速さでついて行く', en: 'the camera tracks alongside at the same speed', draw: 11, name: '横から追う' },
  back: { ja: '後ろからついて行く', en: 'the camera follows from behind', draw: 17, name: '後ろから追う' },
  focus: { ja: '動かさず、手前から奥へピントを送る', en: 'the camera stays still while the focus shifts from the foreground to the background', draw: 12, name: 'ピント送り' },
};
const FACE = /顔|目を|目が|まばたき|口を|笑|息を|表情|うなず|ほほ|うるませ|つぶや|歌/;
const HANDS = /指|ひも|ページ|ボタン|つまみ|鍵|切符|写真|手紙|カップ|びん|缶/;
const MOVING = /走|歩[いくきけ]|かけ上|駆|進む|通りすぎ|おど|踊|泳|ふみ出|こぐ|ついて行/;
const SKYISH = /空(?![いっき])|星|月|雲|花火|太陽|朝日|夕日|虹|天井/;
/** 小さな物の話でも、広く撮らないと何が起きているか分からないもの */
const WIDEISH = /影だけ|影が(?!落ち)|地平|道|街|景色|遠く|空(?![いっき])|海|壁|床|電車|線路|足跡|波|屋根|通る|部屋|跳ねる|地面|雪原|草|走り去|砂ぼこり|花びら|風の/;
/** 屋根のない場所には無いもの */
const ROOFED = /壁|天井|まくら元|暗い部屋|寝つけない部屋|寝返り|窓の光の中|窓辺|窓から/;
const PEOPLE = /人(?!形)|影が|足もと|足だけ|手すりに置かれた手|手と手|観客|客席|だれか|友だち|親子|子ども|手を上げ/;

const LIGHT = {
  dawn: ['地平線から、細いオレンジの光が差す|a thin band of orange light from the horizon', '窓の外が白みはじめた、青くうす暗い光|dim blue light as the window begins to brighten'],
  morning: ['低い朝の光が、横から差す|low morning light from the side', '窓から、朝の光がななめに入る|morning light slanting in through the window'],
  noon: ['はっきりした昼の光、短い影|clear midday light with short shadows', '窓から、明るい昼の光が入る|bright daylight through the window'],
  dusk: ['低い夕日が差し、影が長い|low sunset light with long shadows', '窓から、夕日が差しこむ|sunset light coming through the window'],
  night: ['街灯だけの、夜の光|night, lit only by street lamps', '灯りがひとつだけの、夜の部屋|a room at night with a single lamp'],
};
const TIME_NAME = { dawn: '夜明け|dawn', morning: '朝|morning', noon: '昼|midday', dusk: '夕方|dusk', night: '夜|night' };
const MOON = pair('月明かりだけの、青い光|blue moonlight only');
const STAGE_LIGHT = pair('ステージの照明が、上から差す|stage lights from above');
const GRAY = pair('雲ごしの、やわらかく弱い光|soft, weak light through the clouds');
const STAGE_PLACES = { livehouse: 1, club: 1, karaoke: 1, theater: 1, circus: 1 };
const WILD_PLACES = { beach: 1, sea: 1, island: 1, lake: 1, mountain: 1, forest: 1, deepforest: 1, meadow: 1, flowerfield: 1, ricefield: 1, desert: 1, snowfield: 1, waterfall: 1, breakwater: 1, lighthouse: 1, northland: 1, tropics: 1 };
const SKY_PLACES = { space: 1, moonland: 1, mars: 1, abovecloud: 1, underwater: 1, sunkencity: 1, hell: 1 };

const ENDS = {
  face: pairs(['表情を保ったまま、動きが止まる|the expression holds and the movement comes to rest', '小さく息をはいて、そのまま止まる|the subject lets out a small breath and stays still']),
  body: pairs(['その姿勢で止まり、髪と服だけが揺れている|the pose holds while only the hair and clothes keep moving', '動きを終えて、静かに息をしている|the movement is finished and the subject breathes quietly']),
  go: pairs(['画面の外へ抜けて、景色だけが残る|the subject has left the frame and only the scenery remains', '遠ざかって、小さくなる|the subject is small in the distance']),
  move: pairs(['動きが静まり、光だけがゆっくり変わる|the motion settles and only the light keeps changing', '同じ速さのまま、静かに続いている|the same motion continues at the same speed', 'ほとんど動かなくなる|everything has almost come to a stop']),
  rest: pairs(['光だけが、ゆっくり変わっていく|only the light is slowly changing', 'そのままの形で、静かに続いている|everything stays quietly in place']),
};
/** 物や景色のほうが動いているカット。「物は動かさない」という指示を足すと、ぶつかる */
const THING_MOVES = /運ぶ|転が|落ち|めくれ|回る|揺れ|ゆれ|進む|はじけ|上がっ|上がる|のぼる|流れ|動く|閉じ|消え|近づ|遠ざ|走|くずれ|ほどけ|はねる|跳ね|横切|広がる|降|ふるえ|のびる|曲がっ|すべ|通る|とけ/;

/* ════ 4. 言葉を拾う ════ */
const HOURS = { dawn: 'dawn', morning: 'morning', noon: 'noon', dusk: 'dusk', night: 'night', midnight: 'night' };
const SEASON = { spring: 'spring', summer: 'summer', autumn: 'autumn', winter: 'winter', christmas: 'winter', newyear: 'winter', firstsunrise: 'winter', valentine: 'winter' };
const SKY_TIME = { stars: 'night', shootingstar: 'night', fireworks: 'night', moon: 'night', firefly: 'night', sun: 'noon', cicada: 'noon' };
/** 「あの日」「君の声」のように、辞書と自前の言葉が重なったら、長く当たったほうを残す */
/** 「サビしい」は、寂しいの書き方のひとつ（サビの話ではない） */
const plainLonely = (text) => String(text || '').replace(/サビし(?=い|く|さ|か|げ)/g, 'さびし');
/** 辞書に無い言い方を、辞書の言い方にそろえる。位置がずれないよう、文字数は変えない */
const sameWords = (text) => plainLonely(text).replace(/城門|城下/g, '城壁').replace(/スクランブル(?!交差点|エッグ)/g, '交差点　　　');
/** 「ネオンの海」「光の海」は、海の絵にしない */
const NOT_SEA = /(?:ネオン|光|灯り|明かり|人|人波|涙|星|雲|花|言葉|記憶|情報|群衆|雑踏|ビル|木々)の$/;
function findWords(text) {
  const src = sameWords(text);
  const found = [];
  EXTRAS.forEach((x) => {
    const m = src.match(x.re);
    if (m) found.push({ m: x, word: m[0], i: m.index, extra: true });
  });
  W.matchMotifs(src).forEach((x) => { if (!x.absent) found.push({ m: x.motif, word: x.word, i: x.index, extra: false }); });
  for (let i = found.length - 1; i >= 0; i--) if (found[i].m.id === 'sea' && NOT_SEA.test(src.slice(0, found[i].i))) found.splice(i, 1);
  // 「朝まで」「夜から」は、いまがその時刻という意味ではない
  for (let i = found.length - 1; i >= 0; i--) { const f = found[i]; if (f.m.kind === 'time' && HOURS[f.m.id] && /^(まで|から|になれば|が来るまで|を待)/.test(src.slice(f.i + f.word.length))) found.splice(i, 1); }
  // 「眠れない」「笑わない」を、眠る・笑う絵にしない
  for (let i = found.length - 1; i >= 0; i--) { const f = found[i]; if (f.m.kind === 'act' && !/な[い]?$/.test(f.word) && /^[らわかさたなまばがっ]?(ない|なく|なか|ず(?![っ])|ぬ(?![くぐ])|ません)/.test(src.slice(f.i + f.word.length))) found.splice(i, 1); }
  const hitTest = (a, b) => a.i < b.i + b.word.length && b.i < a.i + a.word.length;
  // 重なったとき：場所として弱い語（ベンチ・電車など）は自前の言葉を取り、それ以外は辞書のほうが詳しいので辞書を取る
  const keep = found.filter((a) => !found.some((b) => {
    if (a === b || !hitTest(a, b) || a.extra === b.extra) return false;
    const x = a.extra ? a : b;
    const w = a.extra ? b : a;
    const extraWins = (w.m.kind === 'place' && WEAK_PLACES.test(w.word)) || (x.word.length >= w.word.length && x.m.kind === 'thing') || w.m.kind === 'act';
    return a.extra ? !extraWins : extraWins;
  }));
  return keep.sort((a, b) => a.i - b.i);
}

/** 「古い切符」「錆びた時計」のような、物の前につく言葉。英語にできるものだけを使う */
function nounPhrases(text) {
  let story;
  try { story = W.parseStory(String(text)); } catch (e) { return { nouns: [], clauses: [] }; }
  const all = story.loose.concat(story.clauses.flatMap((c) => c.args.concat(c.head ? [c.head] : [])));
  const nouns = all.map((n) => {
    const mods = (n.mods || []).filter((x) => /^[ぁ-んァ-ヶ一-龯々]{1,5}[いなた]$/.test(x) || (W.ADJECTIVES[x] && !/の$/.test(x)));
    const en = W.nounEn({ head: n.head, mods, motif: n.motif, text: mods.join('') + n.head });
    return { head: n.head, ja: mods.join('') + n.head, en, mods, id: n.motif && n.motif.id, known: !!W.THINGS_EN[n.head], kind: n.kind };
  }).filter((n) => !/[“”]/.test(n.en));
  return { nouns, clauses: story.clauses.filter((c) => c.def && !c.reading.neg && !c.aside) };
}

/** 絵の文の中の物の名前を、歌詞の言い方に置きかえる（「切符」→「古い切符」） */
function dress(line, motif, nouns) {
  const n = nouns.find((x) => x.mods.length && (x.id === motif.id || x.head === motif.ja || (motif.ja && motif.ja.endsWith(x.head))));
  if (!n || !line.ja.includes(n.head)) return line;
  const last = n.en.replace(/^the /, '').split(' ').pop();
  const re = new RegExp('\\b(a|an|the)\\s+((?:\\w+\\s+)?)' + last + '\\b');
  if (!re.test(line.en)) return line;
  const adj = n.en.replace(/^the /, '').split(' ').slice(0, -1).join(' ');
  return {
    ja: line.ja.replace(new RegExp('(小さな|古い|ひとつの)?' + n.head), n.ja),
    en: line.en.replace(re, (_, a) => (a === 'the' ? 'the ' : /^[aeiou]/.test(adj) ? 'an ' : 'a ') + adj + ' ' + last), when: line.when,
  };
}

const NOT_A_THING = /光|声|言葉|夢|未来|過去|心|音|時間|明日|今日|昨日|世界|名前|答え|理由|意味|気持ち|想い|思い|愛|恋|歌|曲|朝|昼|夜|夏|冬|春|秋|日|年|自分|みんな|誰|何|ため|こと|もの|隣|北|南|真実|姿|声援|礼|感謝|別れ|戦争|授業|乗り方|歩き方|笑い方|頂上|呪文|終電|始発/;
const plainCuts = (n) => [
  { ja: n.ja + 'が、画面の手前に大きく映る', en: n.en + ' fills the foreground' },
  { ja: n.ja + 'の上を、光がゆっくり動く', en: 'light slowly moves over ' + n.en },
  { ja: n.ja + 'に、細い影が落ちる', en: 'a thin shadow falls across ' + n.en },
];

/* ════ 5. 要望欄を読む ════ */
const SCOPES = [
  ['last', /(?:最後の|ラストの|ラス|大)サビ/], ['chorus', /サビ(?!し|れ|つ|つい)/], ['open', /最初|冒頭|出だし|はじめは|始めは|イントロ|前奏|序盤/],
  ['middle', /間奏/], ['verse', /[AＡ]メロ/], ['pre', /[BＢ]メロ/], ['bridge', /[CＣ]メロ|ブリッジ/], ['end', /(?<![ァ-ヶー])ラスト(?!の?サビ)|最後(?!の?サビ|まで)|アウトロ|後奏|エンディング|終わり|結末/],
];
const NO_WAY = /^(?:の?(?:映像|絵|シーン|場面|カット))?(?:は|も|を|が|とか|など)*\s*(?:いらない|要らない|不要|なし|無し|NG|ＮＧ|出さない|入れない|映さない|使わない|避け|やめ|禁止|じゃな|ではな|よりも?|以外|抜き|嫌|いや)/;
const LOOK_WORDS = [['mono', /モノクロ|白黒/], ['anime', /アニメ(?!ーションと実写)|イラスト|手描き|セル画/], ['paint', /水彩|絵本|油絵|色鉛筆/], ['cg', /3D|３D|ＣＧ|CG/], ['live', /実写/]];
const CAM_WORDS = [['fixed', /固定カメラ|カメラ(?:は)?固定|定点/], ['hand', /手持ち/], ['orbit', /360度|回りこ|回り込/], ['up', /ドローン|空撮/], ['in', /ゆっくりとしたズーム|ズームイン/]];
const NO_ONE = /(?:人物|人|人間|キャラ(?:クター)?)(?:は|を|が)?(?:なし|無し|出さない|入れない|映さない|いらない|登場しない)|風景(?:だけ|のみ)|無人/;
const QUIET = /静か|しずか|穏やか|おだやか|落ち着/;
const LOUD = /力強|爆発|激し|盛り上|全開|弾け|派手|クライマックス|一気に|パワフル/;
/**
 * 絵の仕上げと動きの頼み方。[id, 言葉, 入れる所（img＝画像の文 / mov＝動きの文）, 文, 近い画だけ・広い画だけ]
 * ぶつかる指定を作らないよう、背景のぼかしは近い画だけ、左右対称は広い画だけに入れる。
 */
const TREATS = [
  ['slow', /スロー(?!ジャム|ライフ|ガン)/, 'mov', pair('動きはスローモーションで見せる|The movement plays in slow motion')],
  ['contrast', /ハイコントラスト|コントラスト|陰影/, 'img', pair('明るい所と暗い所の差を強くする|high contrast between light and shadow')],
  ['grain', /粒子感|粒状|フィルム(?:っぽ|風|の|調|グレイン)|アナログテープ|VHS|ビデオテープ/i, 'img', pair('古い映像のような、細かいざらつき|fine grain like old footage')],
  // ぼかしはレンズの文で伝える（imagePrompt）。文を足すと、同じ指定が2回並ぶため
  ['bokeh', /被写界深度(?:が|は|を)?浅|背景(?:を|が|は)?ぼ[かけ]|ボケ感/, 'img', pair('背景を大きくぼかす|the background is strongly blurred'), 'near'],
  ['mirror', /シンメトリ|左右対称/, 'img', pair('左右対称に置く|symmetrical composition'), 'far'],
  ['laser', /レーザー/, 'img', pair('レーザーの光の筋が何本も走る|several laser beams cut across the frame')],
  ['smoke', /煙幕|スモーク/, 'img', pair('スモークが足元を低く流れる|smoke drifts low across the floor')],
  ['floor', /床に映/, 'img', pair('みがかれた床に、姿が映りこむ|reflections on a polished floor')],
  ['wafu', /和風|和の(?:雰囲気|世界|空気)/, 'img', pair('木と紙と布の、和の質感を入れる|traditional Japanese textures of wood, paper and cloth')],
  ['doc', /ドキュメンタリー|記録映像/, 'img', pair('作りこまない、記録映像のような自然な画|unposed, like documentary footage')],
];
/** 曲調の言葉。絵の指示としては使えないので、使わなかったことを伝える */
const MUSIC_WORD = /(?:女性|男性|女|男)(?:の?(?:ボーカル|ヴォーカル|声))(?:ではなく?|じゃなく|より)(?:て)?、?(?:女性|男性|女|男)(?:の?(?:ボーカル|ヴォーカル|声))?(?:で|がいい)?|(?:[ぁ-ん]{2,8}ような)?(?:女性|男性|女の子|男の子|女|男|子ども)の(?:高い|低い)?声で?|転調|(?:だんだん|少しずつ|徐々に)?(?:速く|遅く)なる|作業用|BGM|バロック|トラップビート|洋楽(?:みたい|っぽ)?[いな]?|(?:女性|男性|女の子|男の子|少年|少女|ハスキー|高め|低め|高い|低い)?(?:の|な)?(?:ボーカル|ヴォーカル|歌声|声で歌)|(?<![ァ-ヶー])(?:(?:ハード|パンク|フォーク|ポスト|オルタナティブ)?ロック|ポップス?|ジャズ|テクノ|メタル|ラップ|ヒップホップ|ボカロ|レゲエ|ファンク|ソウル|ボサノバ|トランス|ハウス|トラップ|パンク(?!し|す))(?:風|調|感|な雰囲気|バンド)?(?![ァ-ヶー])|\b(?:EDM|R&B|BPM\s*\d*|lo-?fi)\b|(?:ピアノ|ギター|ベース|ドラム|シンセ|ストリングス)(?:の音|を強め|強め|メイン|主体|多め|が効いた?|(?=の?バラード))(?:に|で)?|スラップ(?:ベース|奏法)?|バラード|アップテンポ|アップビート/gi;

/**
 * 要望欄の文を、効く範囲（全体・サビ・最後など）ごとに分けて読む。
 * 読めなかった言葉は unused に入れて、画面で必ず伝える。だまって捨てない。
 */
function readRequest(text) {
  const src = String(text || '').trim();
  const parts = [];
  const unused = [];
  const used = [];
  const notes = [];
  if (!src) return { parts, used, unused, notes };
  const safe = W.neutralizeStyleText ? W.neutralizeStyleText(src) : { text: src, notes: [] };
  notes.push(...safe.notes);
  let scope = 'all';
  let said = false;
  // 作品名でまねると、その作品に似た絵になってしまう。名前は使わず、その後ろの言葉だけを読む
  const body0 = safe.text.replace(/[「『]([^」』]{1,30})[」』]\s*(?:みたいな?|のような|っぽい?|風の?)/g, (m, name) => { notes.push('作品名「' + name + '」は、絵の文には入れていません（その作品に似せた絵になるのを避けるためです）。どんな場所・光・色が好きかを書くと反映できます。'); return ''; });
  body0.split(/[。\n]/).forEach((sentence) => {
    scope = 'all';
    // 「最初は静かで最後のサビで爆発」のように、区切りなしで流れが書かれることがある。流れの言葉の前で切る
    const marks = [];
    SCOPES.forEach(([id, re]) => { const g = new RegExp(re.source, 'g'); let m = g.exec(sentence); while (m) { const from = m.index; const to = from + m[0].length; if (!marks.some((x) => from < x.to && x.from < to)) marks.push({ id, from, to }); m = g.exec(sentence); } });
    marks.sort((a, b) => a.from - b.from);
    const cuts = [];
    let p = 0;
    marks.forEach((m) => { if (m.from > p) cuts.push([null, sentence.slice(p, m.from)]); cuts.push([m.id, '']); p = m.to; });
    cuts.push([null, sentence.slice(p)]);
    cuts.forEach(([id, body]) => {
      if (id) { scope = id; said = false; return; }
      body.split(/[、,，・／/]|　| (?![a-z])/).forEach((raw) => {
        const bit = raw.replace(/^(?:で|は|に|では|には|の|が|を|も|から|だけ|と|や)(?=[^ぁ-ん]|$)/, '').trim();
        if (!bit || /^[ぁ-ん]{1,2}$/.test(bit)) return;
        // 「最後のサビで爆発、海辺で」の海辺は、サビだけの話とは決められない。場所と時刻は曲ぜんたいに効かせる
        const free = scope !== 'all' && said && /^[^はがを]{1,12}(?:で|に|の中)$/.test(bit) && findWords(bit).some((w) => w.m.kind === 'place' || w.m.kind === 'time');
        readBit(bit, free ? 'all' : scope, parts, used, unused);
        said = true;
      });
    });
  });
  return { parts, used, unused, notes };
}
function readBit(all, scope, parts, used, unused) {
  // 曲調の言葉を先に外す。「女性ボーカルのロックで」から、女性を画面に出さないため
  const music = (all.match(MUSIC_WORD) || []).filter((m) => !(/^パンク$/.test(m) && /タイヤ/.test(all)));
  let bit = all;
  music.forEach((m) => { unused.push({ text: m.replace(/^[のな]/, ''), why: 'music' }); bit = bit.replace(m, '　'); });
  bit = bit.replace(/^[　\s]+|[　\s]+[ぁ-ん]{0,2}$/g, '').replace(/^[ぁ-ん]{1,2}$/, '');
  if (!bit || /^[　\sぁ-ん・]{0,3}$/.test(bit)) return;
  const part = { scope, text: bit, words: [], avoid: [] };
  let hit = false;
  // 「男女どちらでも」は、主人公をどちらかに決める頼み方ではない
  if (/(?:男女|どちら|どっち)[^、]*でも/.test(bit)) { unused.push({ text: bit, why: 'free' }); return; }
  if (NO_ONE.test(bit)) { part.noPeople = true; hit = true; }
  else {
    // 「アニメ風」の風は天気の風ではない。「ストリートダンス」は、ダンスとして読む
    const plain = bit.replace(/(?<=[ァ-ヶーA-Za-z画絵調本])風(?=に|で|の|な|$)/g, '　').replace(/(?<=[ァ-ヶー])シーン/g, 'の場面').replace(/[ァ-ヶー]+ダンス(?!ミュージック)|バレエ/g, (m) => '　'.repeat(Math.max(0, m.length - 3)) + 'ダンス');
    findWords(plain).forEach((f) => {
      const after = plain.slice(f.i + f.word.length);
      if (NO_WAY.test(after)) part.avoid.push(f); else part.words.push(f);
      hit = true;
    });
    // 「雨はいらない」の雨は、ほかの言葉（傘など）で出てくることも止める
    if (!hit && NO_WAY.test(bit.replace(/^[^はをが]+/, ''))) { const w = bit.replace(/(?:は|を|が).*$/, ''); if (w) { part.avoid.push({ m: { id: 'free', ja: w, kind: 'thing' }, word: w }); hit = true; } }
  }
  LOOK_WORDS.forEach(([id, re]) => { if (!part.look && re.test(bit)) { part.look = id; hit = true; } });
  CAM_WORDS.forEach(([id, re]) => { if (!part.cam && re.test(bit)) { part.cam = id; hit = true; } });
  if (/アップ(?!ロード|デート|ル|ダウン)|寄り(?!添|道|かか|そ)/.test(bit)) { part.size = 'close'; hit = true; }
  if (/引きの|引きで|引き多|俯瞰|全体を見せ|広角/.test(bit)) { part.size = 'wide'; hit = true; }
  TREATS.forEach((t) => { if (t[1].test(bit)) { (part.treats = part.treats || []).push(t); hit = true; } });
  if (/逆光/.test(bit)) { part.light = pair('逆光で、輪郭だけが明るい|backlit with a bright outline'); hit = true; }
  if (/シルエット/.test(bit)) { part.comp = 'shadow'; hit = true; }
  if (/歌っている|歌うシーン|口パク|リップシンク/.test(bit)) { part.sing = true; hit = true; }
  if (QUIET.test(bit)) { part.power = -1; hit = true; }
  if (LOUD.test(bit)) { part.power = 1; hit = true; }
  const mood = QUIET.test(bit) || LOUD.test(bit) ? null : moodOf(bit);
  if (mood) { part.mood = mood; hit = true; }
  const color = bit.match(/(青|赤|緑|紫|黄色|ピンク|オレンジ|金色|銀色|セピア|パステル|水色)(?:っぽ|みがか|調|系|と|の色|カラー|の光|い光|を基調|く|$)/);
  if (color && !part.words.some((w) => w.word.includes(color[1]))) { part.color = pair(COLOR[color[1]]); hit = true; }
  if (hit) { parts.push(part); used.push(bit); } else unused.push({ text: bit, why: 'unknown' });
}
const COLOR = { 青: '青を中心にした色|a palette built on blue', 赤: '赤を中心にした色|a palette built on red', 緑: '緑を中心にした色|a palette built on green', 紫: '紫を中心にした色|a palette built on purple', 黄色: '黄色を中心にした色|a palette built on yellow', ピンク: 'ピンクを中心にした色|a palette built on pink', オレンジ: 'オレンジを中心にした色|a palette built on orange', 金色: '金色を中心にした色|a palette built on gold', 銀色: '銀色を中心にした色|a palette built on silver', セピア: 'セピアの色あせた色|faded sepia tones', パステル: '淡いパステルの色|pale pastel colors', 水色: '水色を中心にした色|a palette built on light blue' };
function moodOf(text) {
  let best = null; let n = 0;
  const t = plainLonely(text).toLowerCase();
  W.MOODS.forEach((m) => { let c = 0; m.keys.forEach((k) => { if (k && t.includes(k)) c += 1; }); if (c > n) { n = c; best = m; } });
  return best;
}
/** その要望が、このカットに効くか */
function inScope(scope, c, total) {
  if (scope === 'all') return true;
  if (scope === 'last') return c.lastChorus || (c.kind === 'chorus' && c.onlyChorus);
  if (scope === 'chorus') return c.kind === 'chorus';
  if (scope === 'open') return c.kind === 'intro' || c.start < Math.min(20, total * 0.12);
  if (scope === 'end') return c.kind === 'outro' || c.i === c.count - 1;
  if (scope === 'middle') return c.kind === 'interlude';
  return c.kind === scope;
}

/* ════ 6. カットを決める ════ */
const placeOf = (id) => W.motifById(id);
/** 「夜の高速道路」を、昼の場面では「高速道路」と呼ぶ */
function placeName(p, time) {
  if (time === 'night') return { ja: p.ja, en: p.en };
  return { ja: p.ja.replace(/^夜の/, ''), en: p.en.replace(/ at night\b/, '').replace(/\bnight /, '') };
}
function lightFor(place, time, weather) {
  if (place && STAGE_PLACES[place.id]) return STAGE_LIGHT;
  const inside = place && W.isIndoor({ ja: place.ja, motifs: [place] });
  if (!inside && weather && time !== 'night') return GRAY;
  if (time === 'night' && place && !inside && WILD_PLACES[place.id]) return MOON;
  return pair(LIGHT[time][inside ? 1 : 0]);
}

/** 曲ぜんたいで決めておくこと */
function readSong(cuts, o) {
  const req = readRequest(o.request);
  const style = STYLES[o.style] || STYLES.story;
  const seenLine = {};
  const lineInfo = (text) => { if (!seenLine[text]) { seenLine[text] = Object.assign({ words: findWords(text) }, nounPhrases(text)); } return seenLine[text]; };
  const uniq = [...new Set(cuts.flatMap((c) => c.lines))];
  const all = uniq.flatMap((l) => lineInfo(l).words);
  const whole = req.parts.filter((p) => p.scope === 'all');
  const reqPlace = whole.flatMap((p) => p.words).find((w) => w.m.kind === 'place');
  const count = {};
  all.filter((w) => w.m.kind === 'place').forEach((w, i) => { count[w.m.id] = (count[w.m.id] || 0) + 1 + (i ? 0 : 0.5); });
  const lyricPlace = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  let place = reqPlace ? reqPlace.m : lyricPlace ? placeOf(lyricPlace) : null;
  const guessedPlace = !place;
  // 場所が書かれていない歌詞では、出てくる物に合う場所を仮に置く
  if (!place) {
    const ids = all.map((w) => w.m.id);
    const near = ids.includes('x-accel') || ids.includes('x-road') || ids.includes('drive') ? 'highway' : ids.includes('x-train') ? 'platform' : ids.includes('x-bench') ? 'park' : ids.includes('x-vending') ? 'road' : ids.includes('x-town') ? 'city' : null;
    place = placeOf(near || style.place);
  }
  const times = {};
  all.forEach((w) => { const t = (w.m.kind === 'time' && HOURS[w.m.id]) || SKY_TIME[w.m.id] || (!w.m.soft && w.m.kind === 'thing' ? w.m.time : null); if (t) times[t] = (times[t] || 0) + (w.m.kind === 'time' ? 2 : 1); });
  const seasons = {};
  all.concat(whole.flatMap((p) => p.words)).forEach((w) => { const s = SEASON[w.m.id] || w.m.season; if (s) seasons[s] = (seasons[s] || 0) + 1; });
  const season = Object.keys(seasons).sort((a, b) => seasons[b] - seasons[a])[0] || null;
  const reqTime = whole.flatMap((p) => p.words).map((w) => (w.m.kind === 'time' && HOURS[w.m.id]) || SKY_TIME[w.m.id]).find(Boolean);
  const mood = whole.map((p) => p.mood).find(Boolean) || moodOf(uniq.join('\n')) || (season === 'summer' ? W.MOODS.find((m) => m.id === 'happy') : null) || W.MOODS.find((m) => m.id === style.mood) || W.MOODS[0];
  const time = reqTime || Object.keys(times).sort((a, b) => times[b] - times[a])[0] || (season === 'summer' ? 'noon' : place.time && HOURS[place.time] ? place.time : /sad|lonely|nostalgic|emo|regret/.test(mood.id) ? 'dusk' : /dark|cool|sexy/.test(mood.id) ? 'night' : 'noon');
  const people = whole.flatMap((p) => p.words).concat(all).filter((w) => w.m.kind === 'who');
  const lead = people.find((w) => !w.m.partner && !/^(you|couple|family|crowd|friend|birds|gull|butterfly|firefly|cicada|fishes|ghost|animals)$/.test(w.m.id) && whole.some((p) => p.words.includes(w)))
    || people.find((w) => /^(girl|boy|schoolgirl|student|woman|man|youngman|traveler|worker|detective|thief|witch|princess|robot|cat|dog)$/.test(w.m.id));
  const hero = lead ? { ja: lead.word.length > 1 ? lead.word : lead.m.ja, en: lead.m.en, creature: !!lead.m.creature, id: lead.m.id } : { ja: '主人公', en: 'the main character', creature: false, id: '' };
  const partner = people.find((w) => w.m.partner || /^(you|couple|friend)$/.test(w.m.id));
  const avoid = req.parts.flatMap((p) => p.avoid.map((a) => ({ scope: p.scope, id: a.m.id, word: a.m.ja, raw: a.word })));
  const look = whole.map((p) => p.look).find(Boolean) || o.look || 'anime';
  return { req, style, styleKey: o.style || 'story', lineInfo, place, guessedPlace, time, season, mood, hero, partner, avoid, look, ratio: RATIOS.includes(o.ratio) ? o.ratio : RATIOS[0], refColor: o.refColor || null, seed: (o.seed || 0) >>> 0, all, duration: cuts.length ? cuts[cuts.length - 1].end : 0, noPeople: whole.some((p) => p.noPeople) };
}

/** 歌詞から場所・時刻・天気を順に受けつぐ。「ホーム」と歌った次の行も、次の場所が出るまでホームにいる */
function readScenes(cuts, k) {
  let block = -1;
  let place = null;
  let time = null;
  let weather = null;
  return cuts.map((c) => {
    const words = c.lines.flatMap((l) => k.lineInfo(l).words);
    const parts = k.req.parts.filter((p) => inScope(p.scope, c, k.duration));
    if (c.block !== block) { block = c.block; place = null; time = null; weather = null; }
    const own = words.filter((w) => w.m.kind === 'place');
    // 1行に場所が2つあるときは、曲の中心の場所を優先する（「ホームのベンチ」で公園に飛ばないように）
    const p = own.find((w) => w.m.id === k.place.id) || own[0];
    if (p) place = p.m;
    const t = words.map((w) => (w.m.kind === 'time' && HOURS[w.m.id]) || SKY_TIME[w.m.id]).find(Boolean);
    if (t) time = t;
    const we = words.find((w) => w.m.weather || w.m.id === 'blizzard');
    if (we) weather = we.m.weather || 'snow';
    const local = parts.filter((x) => x.scope !== 'all').concat(parts.filter((x) => x.scope === 'all'));
    const rw = local.flatMap((x) => x.words);
    const rp = rw.find((w) => w.m.kind === 'place');
    const rt = rw.map((w) => (w.m.kind === 'time' && HOURS[w.m.id]) || SKY_TIME[w.m.id]).find(Boolean);
    const rr = rw.find((w) => w.m.weather);
    const banned = k.avoid.filter((a) => inScope(a.scope, c, k.duration));
    let wx = weather || (rr ? rr.m.weather : null);
    if (wx && banned.some((b) => (b.id === wx || (wx === 'rain' && /雨/.test(b.raw)) || (wx === 'snow' && /雪/.test(b.raw))))) wx = null;
    const localPlace = local.find((x) => x.scope !== 'all' && x.words.some((w) => w.m.kind === 'place'));
    const here = localPlace ? localPlace.words.find((w) => w.m.kind === 'place').m : place || (rp && rp.m) || k.place;
    return { words, parts: local, place: here, time: rt && local[0] && local[0].scope !== 'all' ? rt : time || rt || k.time, weather: SKY_PLACES[here.id] ? null : wx, banned };
  });
}

/** 道のある場所と、地平線まで見わたせる場所。駅のホームに曲がり角や地平線を出さないため */
const STREETS = new Set('city downtown alley crossing shotengai footbridge road busstop railcrossing parking konbini bridge riverside village eurocity bigcity futurecity harbor park schoolyard onsen ricefield highway shrine ruins oldhome'.split(' '));
const GROUNDS = new Set('forest deepforest meadow flowerfield mountain garden bamboo graveyard mansion castle northland battlefield sportsday'.split(' '));
const OPENS = new Set('sea beach breakwater lighthouse island lake mountain meadow flowerfield ricefield desert snowfield highway road rooftop riverside ship northland tropics bridge harbor battlefield abovecloud oasis'.split(' '));
const okFor = (k, s) => (line) => {
  const own = s.place.cuts.includes(line) || s.place.acts.includes(line);
  if (!own && /曲がり角|道の|道が|電線|街灯/.test(line.ja) && !STREETS.has(s.place.id)) return false;
  if (!own && /落ち葉|草の先|道を|木の葉|木漏れ日/.test(line.ja) && !STREETS.has(s.place.id) && !GROUNDS.has(s.place.id)) return false;
  if (!own && /地平|水平線/.test(line.ja) && !OPENS.has(s.place.id)) return false;
  if (W.offHours(line.ja, s.time)) return false;
  if (/朝日|朝もや|朝の/.test(line.ja) && !/^(dawn|morning)$/.test(s.time)) return false;
  if (/夕日|夕焼け|夕暮れ/.test(line.ja) && s.time !== 'dusk') return false;
  if (s.time !== 'night' && /夜(?!明け)|花火|星|月明か|ネオン/.test(line.ja)) return false;
  if (/手すり|曲がり角|道の|道が|電線|地平|水平線|並木|街灯|落ち葉|砂|草の先/.test(line.ja) && W.isIndoor({ ja: s.place.ja, motifs: [s.place] })) return false;
  // 音や匂いだけの文は、絵にならない
  if (/足音|物音|聞こえ|匂い|香り/.test(line.ja)) return false;
  if (ROOFED.test(line.ja) && !W.isIndoor({ ja: s.place.ja, motifs: [s.place] })) return false;
  if (line.when === 'night' && s.time !== 'night') return false;
  if (line.when === 'day' && s.time !== 'noon' && s.time !== 'morning') return false;
  if (line.when === 'rain' && s.weather !== 'rain') return false;
  if (line.when === 'snow' && s.weather !== 'snow') return false;
  if (s.weather !== 'rain' && /雨|傘|水たまり/.test(line.ja)) return false;
  if (k.season === 'summer' && /雪|こたつ|マフラー|白い息|湯気|暖炉/.test(line.ja)) return false;
  if (k.season === 'winter' && /セミ|日焼け|かき氷|入道雲|風鈴/.test(line.ja)) return false;
  if (s.banned.some((b) => line.ja.includes(b.raw) || (b.word && line.ja.includes(b.word)))) return false;
  return W.suits({ ja: line.ja, en: line.en }, { ja: s.place.ja, motifs: [s.place] }) || s.place.cuts.includes(line) || s.place.acts.includes(line);
};

/** その場面で撮れるものを、歌詞に近い順の重みをつけて並べる */
function options(c, s, k, section) {
  const still = [];
  const human = [];
  // 冷めたコーヒーの歌に、湯気は出さない
  const cold = c.lines.some((l) => /冷め|冷えた/.test(l));
  const fits = okFor(k, s);
  const ok = (line) => fits(line) && !(cold && /湯気/.test(line.ja));
  const infos = c.lines.map(k.lineInfo);
  const nouns = infos.flatMap((x) => x.nouns);
  const add = (list, line, w, o) => {
    if (!line || !ok(line)) return;
    list.push(Object.assign({ ja: line.ja, en: line.en, key: line.ja, w }, o));
  };
  const from = (motif, word, w, near) => {
    // 場所の言葉は、いまいる場所のカットだけを使う。ほかの場所の絵が急に混ざらないようにする
    if (motif.kind === 'place' && motif.id !== s.place.id) return;
    const o = { word, id: motif.id, thing: motif, near };
    motif.cuts.forEach((l) => add(still, dress(l, motif, near ? [] : nouns), w, Object.assign({}, o, { key: l.ja })));
    const who = motif.kind === 'who' && motif.id !== k.hero.id ? (motif.id === 'you' || motif.partner ? { ja: motif.id === 'you' ? '相手の人' : motif.ja, en: motif.id === 'you' ? 'the other person' : motif.en } : { ja: motif.ja, en: motif.en }) : null;
    if (!(who && /^(crowd|family|animals)$/.test(motif.id))) motif.acts.forEach((l) => add(human, dress(l, motif, near ? [] : nouns), w + (motif.kind === 'act' ? 0.4 : 0) + (motif.big ? (c.kind === 'chorus' ? 0.6 : -0.5) : 0), Object.assign({}, o, { key: l.ja, who, animal: !!(motif.creature && who) })));
  };
  s.words.forEach((f) => from(f.m, f.word, f.m.kind === 'idea' ? 5.4 : f.m.kind === 'time' ? 4.2 : 6, false));
  // 辞書にカットが無い物は、歌詞の言い方のまま大きく映す
  nouns.filter((n) => n.known && !NOT_A_THING.test(n.head) && !W.motifById(n.id || '-') && !s.words.some((f) => n.head.includes(f.word) || f.word.includes(n.head)))
    .forEach((n) => plainCuts(n).forEach((l) => add(still, l, 5, { word: n.head, id: 'n-' + n.head, thing: { ja: n.ja, en: n.en, kind: 'thing' } })));
  infos.flatMap((x) => x.clauses).forEach((cl) => {
    const d = cl.def;
    const o = { word: cl.raw || cl.plain, id: 'v-' + d.id, verb: true };
    d.before.concat(d.alts, d.after).forEach((l) => {
      const line = { ja: l.ja.replace(/\{B\}/g, '相手').replace(/\{A\}/g, '相手'), en: l.en.replace(/\{B\}/g, 'the other person').replace(/\{A\}/g, 'the other person') };
      if (/[{}]/.test(line.ja + line.en)) return;
      if (l.role === 'A') add(human, line, /相手/.test(line.ja) && !k.partner ? 0 : 5.6, Object.assign({}, o, { key: l.ja }));
      else if (l.role === '-') add(still, line, k.partner || !/ふたつの/.test(line.ja) ? 5 : 0, Object.assign({}, o, { key: l.ja }));
    });
  });
  // 要望欄に書かれた物や人
  s.parts.forEach((p) => p.words.forEach((f) => { if (f.m.kind !== 'time') from(f.m, f.word, p.scope === 'all' ? 3.4 : 5.8, true); }));
  if (s.parts.some((p) => p.sing) || (k.style.sing && c.lines.length)) SING.forEach((l) => add(human, l, s.parts.some((p) => p.sing) ? 5 : c.kind === 'chorus' ? 4.6 : 3, { id: 'sing', sing: true }));
  if (k.style.dance) DANCE.forEach((l) => add(human, l, c.kind === 'chorus' ? 6 : 3.6, { id: 'dance', big: true }));
  if (STAGE_PLACES[s.place.id] && (k.styleKey === 'liveshow' || k.styleKey === 'rock')) STAGE.forEach((l) => add(still, l, 3.4, { id: 'stage' }));
  // 同じ区切りのほかの行の言葉。1行の言葉が少ないカットや、行の途中で切ったカットに使う
  section.forEach((f) => { if (!s.words.includes(f)) from(f.m, f.word, 2.8, true); });
  from(s.place, '', 2.6, true);
  k.all.forEach((f) => { if (f.m.kind !== 'time' && !s.words.includes(f)) from(f.m, f.word, 1.7, true); });
  W.TIME_MOTIFS.filter((m) => (HOURS[m.id] || '') === s.time).forEach((m) => m.cuts.forEach((l) => add(still, l, 1.5, { id: m.id })));
  k.mood.cuts.forEach((l) => add(still, l, 1.6, { id: 'mood' }));
  (c.kind === 'chorus' ? k.mood.peaks : k.mood.acts).forEach((l) => add(human, l, 2.4, { id: 'mood' }));
  (s.place.near || []).map(placeOf).filter((m) => m && m.kind !== 'who' && m.kind !== 'act' && !m.weather).forEach((m) => { if (m.kind !== 'place') from(m, '', 1.2, true); });
  // 歌のない所は、物の寄りより、場所や空気が伝わる絵を優先する
  if (!c.lines.length) still.forEach((o) => { if (o.thing && o.thing.kind !== 'place' && o.thing.kind !== 'nature') o.w -= 0.7; else if (o.thing) o.w += 0.9; });
  return { still, human };
}

const NEAR_SHOT = { EWS: 0, WS: 1, MS: 2, CU: 3, ECU: 4 };
function compsFor(o, human, c, s) {
  const size = (s.parts.find((p) => p.size) || {}).size;
  let list;
  if (human) {
    if (HANDS.test(o.ja) && !MOVING.test(o.ja)) list = ['waist', 'hands', 'bust', 'behind'];
    else if (MOVING.test(o.ja)) list = ['full', 'side', 'behind', 'tiny', 'low'];
    else if (FACE.test(o.ja)) list = c.kind === 'chorus' ? ['bust', 'waist', 'face', 'profile'] : ['profile', 'bust', 'waist', 'face'];
    else list = c.kind === 'chorus' ? ['waist', 'full', 'up', 'shadow'] : ['behind', 'waist', 'tiny', 'full', 'profile'];
    if (o.big) list = ['full', 'up', 'low', 'side'];
  } else if (SKYISH.test(o.ja)) list = ['up', 'wide', 'low'];
  else if (o.thing && o.thing.kind !== 'place' && o.thing.kind !== 'nature' && !WIDEISH.test(o.ja)) list = ['front', 'macro', 'top', 'gap'];
  else list = ['wide', 'side', 'gap', 'low', 'high'];
  if (size) { const want = list.filter((x) => (size === 'close' ? NEAR_SHOT[COMPS[x].shot] >= 3 : NEAR_SHOT[COMPS[x].shot] <= 1)); list = want.length ? want : human ? (size === 'close' ? ['bust', 'face', 'profile'] : ['full', 'tiny', 'side']) : size === 'close' ? ['front', 'macro'] : ['wide', 'high']; }
  const forced = s.parts.find((p) => p.comp);
  return forced && human ? [forced.comp] : list;
}
function camsFor(o, human, comp, c, s, k) {
  const want = s.parts.find((p) => p.cam);
  if (want) return [want.cam];
  const power = (s.parts.find((p) => p.power) || {}).power || 0;
  if (power < 0) return ['fixed', 'in', 'out'];
  if (power > 0 && human) return MOVING.test(o.ja) ? ['follow', 'hand', 'orbit'] : ['hand', 'orbit', 'in'];
  if (comp === 'macro' || comp === 'top' || comp === 'hands') return ['fixed', 'in', 'focus'];
  if (comp === 'front') return ['fixed', 'focus', 'in', 'pan'];
  if (human && MOVING.test(o.ja)) return comp === 'behind' ? ['back', 'fixed'] : comp === 'tiny' ? ['fixed', 'out'] : ['follow', 'fixed', 'pan'];
  if (!human && SKYISH.test(o.ja)) return ['tilt', 'fixed', 'up'];
  if (c.kind === 'chorus' && !c.quiet) return human ? k.style.cams.concat(['orbit', 'in']) : ['in', 'pan', 'up'];
  return human ? ['fixed', 'in', 'out'] : k.style.cams.filter((x) => !/follow|orbit|hand/.test(x)).concat(['pan', 'fixed', 'out', 'down']);
}

/**
 * カット全部に、絵の中身を付ける。
 * cuts は SB_TIMING.layout の結果。o = { style, request, look, ratio, seed }
 */
function design(cuts, o) {
  const k = readSong(cuts, o || {});
  const lastChorusCount = cuts.filter((c) => c.lastChorus).length;
  const list = cuts.map((c, i) => Object.assign({}, c, { i, count: cuts.length, onlyChorus: !lastChorusCount }));
  const scenes = readScenes(list, k);
  const state = { used: {}, comps: {}, cams: {}, ids: {} };
  const sections = {};
  list.forEach((c, i) => { sections[c.block] = (sections[c.block] || []).concat(scenes[i].words.filter((w) => !(sections[c.block] || []).includes(w))); });
  const plan = planPeople(list, scenes, k);
  const out = [];
  list.forEach((c, i) => {
    const prev = out[i - 1];
    out.push(shoot(c, scenes[i], k, { prev, state, sections, want: plan[i], turn: 0 }));
  });
  return { cuts: out, song: k, scenes };
}

/** サビの頭は人物、冒頭と最後は景色。残りは、となりが人物でない所に入れる */
function planPeople(cuts, scenes, k) {
  const plan = cuts.map(() => 'any');
  const last = cuts.length - 1;
  cuts.forEach((c, i) => {
    if (k.noPeople || scenes[i].parts.some((p) => p.noPeople)) plan[i] = 'never';
    else if (i === 0 || i === last) plan[i] = 'still';
    else if (c.kind === 'chorus' && c.head) plan[i] = 'human';
  });
  cuts.forEach((c, i) => { if (plan[i] === 'human') { if (plan[i - 1] === 'any') plan[i - 1] = 'still'; if (plan[i + 1] === 'any') plan[i + 1] = 'still'; } });
  return plan;
}

/** 1カットを決める。turn は「別パターンを生成」を押した回数 */
function shoot(c, s, k, ctx) {
  const { prev, next, state, want, turn } = ctx;
  const section = ctx.sections[c.block] || [];
  const opt = options(c, s, k, section);
  const salt = hash(k.seed + ':' + c.i + ':' + turn);
  const push = (s.parts.find((p) => p.power) || {}).power || 0;
  const score = (o, j) => o.w + (o.thing && o.thing.big ? push * 1.4 : 0) + (push > 0 && MOVING.test(o.ja) ? 0.8 : 0) - (state.used[o.key] || 0) * 3.2 - (o.id && state.ids[o.id] ? Math.min(1.2, state.ids[o.id] * 0.12) : 0)
    - (prev && prev.optId && prev.optId === o.id ? 2.2 : 0) + (((salt >>> (j % 23)) + j * 7) % 10) * 0.05 * (k.seed || turn ? 3 : 1)
    - (state.at && state.at[o.key] !== undefined && c.i - state.at[o.key] <= 6 ? 6 : 0) - (c.part > 1 && o.near === false && state.used[o.key] ? 1 : 0);
  const best = (list) => { let b = null; let bv = -Infinity; list.forEach((o, j) => { if (o.w <= 0) return; const v = score(o, j); if (v > bv) { bv = v; b = o; } }); return { o: b, v: bv }; };
  const A = best(opt.human);
  const B = best(opt.still);
  let human;
  if (want === 'never' || want === 'still' || !A.o) human = false;
  else if (want === 'human') human = true;
  else {
    const rest = prev && !prev.human;
    const long = ctx.sinceHuman ? ctx.sinceHuman >= 2 : false;
    human = !!rest && c.kind !== 'intro' && (c.kind !== 'interlude' && c.kind !== 'outro' ? A.v >= B.v - (long ? 3 : 1.4) : A.v > B.v + 1.5);
  }
  if ((prev && prev.human && want !== 'human') || (next && next.human && turn && want !== 'human')) human = false;
  let o = human ? A.o : B.o;
  // 使える文が1つも残らないときも、必ず絵になるものを返す
  if (!o) o = { ja: placeName(s.place, s.time).ja + 'に、光がゆっくり差していく', en: 'light slowly moves across ' + placeName(s.place, s.time).en, key: 'none', id: 'none' };
  const isEdge = c.i === 0 || c.i === c.count - 1;
  if (isEdge && !turn) {
    const own = opt.still.filter((x) => s.place.cuts.some((l) => l.ja === x.key)).concat(opt.still.filter((x) => !x.thing || x.thing.kind === 'nature'));
    if (own.length) o = own[c.i === 0 ? 0 : own.length > 1 ? 1 : 0];
    human = false;
  }
  if (k.style.odd && !human && !isEdge && c.i % 4 === 2) {
    const t = o.thing && o.thing.kind !== 'place' && o.thing.kind !== 'idea' && !/^(sky|x-sky|x-road|x-town|x-hand|x-eyes)$/.test(o.thing.id || '') ? o.thing : { ja: '椅子', en: 'the chair' };
    const bare = t.en.replace(/^the /, ''); const x = at(ODD, (salt >>> 3) + turn);
    const many = /dozens of/.test(x.en); const huge = /enormous/.test(x.en);
    o = Object.assign({}, o, { ja: x.ja.replace('{t}', t.ja), en: x.en.replace('{t}', many ? 'identical objects (' + bare + ')' : huge ? bare : t.en), key: x.ja + t.ja });
  }
  state.used[o.key] = (state.used[o.key] || 0) + 1; (state.at = state.at || {})[o.key] = c.i;
  if (o.id) state.ids[o.id] = (state.ids[o.id] || 0) + 1;

  const pick = (names, used, last) => {
    let b = names[0]; let bv = Infinity;
    names.forEach((n, j) => { const v = (used[n] || 0) * 0.6 + j * 0.5 + (n === last ? 6 : 0) + ((salt >>> (j + 5)) % 3) * (k.seed || turn ? 0.6 : 0.2); if (v < bv) { bv = v; b = n; } });
    used[b] = (used[b] || 0) + 1;
    return b;
  };
  let comps = compsFor(o, human, c, s);
  if (ctx.size) { const w = comps.filter((x) => (ctx.size === 'close' ? NEAR_SHOT[COMPS[x].shot] >= 3 : NEAR_SHOT[COMPS[x].shot] <= 1)); comps = w.length ? w : human ? (ctx.size === 'close' ? ['bust', 'profile'] : ['full', 'tiny']) : ctx.size === 'close' ? ['front', 'macro'] : ['wide', 'high', 'side']; }
  const comp = isEdge && !turn && !s.parts.some((p) => p.size) ? 'wide' : pick(comps, state.comps, prev && prev.comp);
  const cam = isEdge && !turn && !s.parts.some((p) => p.cam) ? (c.i === 0 ? 'in' : 'out') : pick(camsFor(o, human, comp, c, s, k), state.cams, prev && prev.cam);
  return finish(c, s, k, o, human, comp, cam, salt);
}

function finish(c, s, k, o, human, comp, cam, salt) {
  const who = human ? (o.who || { ja: k.hero.ja, en: k.hero.en }) : null;
  const creature = human && (o.animal || (!o.who && k.hero.creature));
  const place = placeName(s.place, s.time);
  const light = (s.parts.find((p) => p.light) || {}).light || lightFor(s.place, s.time, s.weather);
  const power = (s.parts.find((p) => p.power) || {}).power || 0;
  const mood = (s.parts.find((p) => p.mood) || {}).mood || k.mood;
  const color = (s.parts.find((p) => p.color) || {}).color || k.refColor || mood.color;
  const last = o.ja.split('、').pop();
  const ends = !human ? (THING_MOVES.test(o.ja) ? ENDS.move : ENDS.rest) : /(ていく|歩きだす|走りだす|走る|進む)$/.test(last) && comp !== 'face' && comp !== 'bust' ? ENDS.go : FACE.test(o.ja) || comp === 'face' || comp === 'bust' ? ENDS.face : ENDS.body;
  const ending = at(ends, salt >>> 7);
  const ja = who ? who.ja + 'が、' + o.ja : o.ja;
  const en = who ? cap(who.en) + ' ' + o.en : cap(o.en);
  return Object.assign({}, c, {
    human, creature, who, act: { ja: o.ja, en: o.en }, ja, en, word: o.word || '', optId: o.id || '', optKey: o.key, sing: !!o.sing,
    placeId: s.place.id, place, time: s.time, weather: s.weather, light, color, tone: power > 0 ? pair('明るい所と暗い所の差を大きく、動きの途中をとらえる|strong contrast, caught in the middle of the movement') : power < 0 ? pair('動きは小さく、まわりを広く空ける|small movement with plenty of empty space') : pair(k.style.tone), power, comp, cam, ending,
    thingId: (o.thing && o.thing.id) || o.id || '', look: (s.parts.find((p) => p.look) || {}).look || k.look, ratio: k.ratio,
    treats: s.parts.flatMap((p) => p.treats || []).filter((t, i, a) => a.indexOf(t) === i && (!t[4] || (t[4] === 'near') === (COMPS[comp].lens !== 'wide'))),
    caution: cautionOf(o.ja, human, s), hero: k.hero,
  });
}

/** 生成AIが崩しやすい所。運営者が実際に失敗したものだけを書く */
const CAUTIONS = [
  [/涙|泣|うるませ/, '涙がこぼれる所は崩れやすいです。「目がうるむ」までにすると安定します。'],
  [/マイク/, '両手でにぎると指が溶けやすいので、片手で持たせます。'],
  [/ギター|ピアノ|鍵盤|弦|スティック/, '弾いている指は崩れやすいです。手元を小さくするか、肩から上にします。'],
  [/切符|手紙|便せん|写真|画面|看板|表示|ページ|本の|日記|メッセージ|予定表/, '文字は崩れます。読めないくらいにぼかし、必要な文字は編集で入れます。'],
  [/水滴|雨粒|しずく|雨の?.*(?:窓|ガラス)|(?:窓|ガラス).*雨/, '窓の水滴はねばって見えます。雨は窓の外に降らせます。'],
  [/星/, '「星」は星型のマークになりがちです。「小さな光の点」と書くと夜空らしくなります。'],
  [/抱き|手をつな|つないだ|肩をぶつけ/, '体が重なる所は溶けやすいので、短く使います。'],
  [/観客|人たち|人ごみ|友だちと/, '大勢の顔は崩れます。後ろ姿か、影にします。'],
  [/自転車|こぐ/, '足とペダルがずれやすいので、足元は映しません。'],
];
function cautionOf(ja) { const c = CAUTIONS.find(([re]) => re.test(ja)); return c ? c[1] : ''; }

/* ════ 7. プロンプトを書く ════ */
const WEATHER = { rain: pair('雨が降っている|it is raining'), snow: pair('雪が静かに降っている|snow is falling softly') };
const showsPeople = (c) => c.human || PEOPLE.test(c.ja);
const join = (list, sep) => list.filter(Boolean).join(sep);
const starry = (s) => s.replace(/星空/g, '小さな光の点が広がる夜空').replace(/星が/g, '小さな光の点のような星が');

/** 画像AI用。そのカットの最初の1枚 */
const treat = (c, to, lang) => (c.treats || []).filter((t) => t[2] === to && t[0] !== 'bokeh').map((t) => (lang === 'en' ? cap(t[3].en) : t[3].ja));
function imagePrompt(c) {
  const comp = COMPS[c.comp]; const lens = LENS[(c.treats || []).some((t) => t[0] === 'bokeh') && comp.lens === 'normal' ? 'close' : comp.lens]; const look = LOOKS[c.look] || LOOKS.none; const t = pair(TIME_NAME[c.time]);
  const w = c.weather ? WEATHER[c.weather] : null;
  const same = c.human && !c.creature && !(c.who && c.who.ja !== c.hero.ja);
  const ja = join([
    comp.ja, starry(c.ja), '場所は' + c.place.ja + '、時刻は' + t.ja, w && w.ja, c.light.ja, lens.ja, c.look === 'mono' ? '' : '色は' + c.color.ja, c.tone.ja, ...treat(c, 'img', 'ja'), look.ja,
    same && c.comp !== 'hands' ? c.hero.ja + 'の顔・髪・服は、参照画像と同じにする' : '', !showsPeople(c) ? '人物は入れない' : '', '文字は入れない', '横縦比 ' + c.ratio,
  ], '。') + '。';
  const en = join([
    cap(comp.en), c.en, 'Set at ' + c.place.en + ', ' + t.en, w && cap(w.en), cap(c.light.en), cap(lens.en), c.look === 'mono' ? '' : 'Color: ' + c.color.en, cap(c.tone.en), ...treat(c, 'img', 'en'), look.en && cap(look.en),
    same && c.comp !== 'hands' ? 'Keep the same face, hair and outfit as in the reference image' : '', !showsPeople(c) ? 'No people in the frame' : '', 'No text', 'Aspect ratio ' + c.ratio,
  ], '. ') + '.';
  return { ja, en };
}
/** 背景だけの絵。人物や物を後から重ねるとき用なので、動く主役は書かない */
function backgroundPrompt(c, o) {
  const look = LOOKS[c.look] || LOOKS.none; const t = pair(TIME_NAME[c.time]); const w = c.weather ? WEATHER[c.weather] : null;
  const wide = /^(EWS|WS)$/.test(COMPS[c.comp].shot);
  // 渡す文のほうで比率を決めるとき（Suno）は書かない。1つの文に比率が2つ並ぶため
  const noRatio = !!(o && o.noRatio);
  const view = wide ? COMPS[c.human ? (c.comp === 'low' || c.comp === 'side' ? c.comp : 'wide') : c.comp] : { ja: '主役の後ろに見える範囲だけの画', en: 'only the part of the place seen behind the subject' };
  return {
    ja: join(['背景だけの絵', c.place.ja + '、' + t.ja, view.ja, w && w.ja, c.light.ja, c.look === 'mono' ? '' : '色は' + c.color.ja, look.ja, '人物は入れない', '文字は入れない', noRatio ? '' : '横縦比 ' + c.ratio], '。') + '。',
    en: join(['Background plate only', cap(c.place.en) + ', ' + t.en, cap(view.en), w && cap(w.en), cap(c.light.en), c.look === 'mono' ? '' : 'Color: ' + c.color.en, look.en && cap(look.en), 'No people', 'No text', noRatio ? '' : 'Aspect ratio ' + c.ratio], '. ') + '.',
  };
}
/**
 * 画像を動かすとき用。絵に描いてあることは説明し直さず、動き・カメラ・終わりの状態だけを書く。
 * 同じことをもう一度書くと、AIが絵を描き直して別人になりやすいため。
 */
function motionPrompt(c) {
  const cam = CAMS[c.cam]; const w = c.weather ? WEATHER[c.weather] : null;
  const calm = !c.human && !THING_MOVES.test(c.ja) && /^(CU|ECU)$/.test(COMPS[c.comp].shot);
  return {
    ja: join([starry(c.ja), w && w.ja, calm ? '置いてある物は動かさず、光とまわりだけを動かす' : '', ...treat(c, 'mov', 'ja'), 'カメラは' + cam.ja, '最後は、' + c.ending.ja], '。') + '。',
    en: join([c.en, w && cap(w.en), calm ? 'Objects at rest stay still; only the light and air move' : '', ...treat(c, 'mov', 'en'), cap(cam.en), 'At the end, ' + c.ending.en], '. ') + '.',
  };
}

/** 「別パターンを生成」で試す順。押すたびに、変える所をはっきり変える */
const RETAKES = [
  { label: '別の絵にする' }, { label: '近くから撮る', size: 'close' }, { label: '引いて撮る', size: 'wide' }, { label: '人物を出す', want: 'human' }, { label: '物や景色で見せる', want: 'still' }, { label: 'もう一度、別の絵' },
];
/**
 * 1カットだけ作り直す。時刻・歌詞・前後のカットは変えない。
 * board は design の結果。turn は押した回数（1から）
 */
function retake(board, i, turn) {
  const k = board.song; const cur = board.cuts[i];
  const how = at(RETAKES, turn - 1);
  const state = { used: {}, comps: {}, cams: {}, ids: {} };
  board.cuts.forEach((c) => { state.used[c.optKey] = (state.used[c.optKey] || 0) + 1; });
  state.used[cur.optKey] = 9;
  (cur.tried || []).forEach((x) => { state.used[x] = 9; });
  const sections = {};
  board.cuts.forEach((c, j) => { sections[c.block] = (sections[c.block] || []).concat(board.scenes[j].words); });
  const never = k.noPeople || board.scenes[i].parts.some((p) => p.noPeople);
  const near = (board.cuts[i - 1] && board.cuts[i - 1].human) || (board.cuts[i + 1] && board.cuts[i + 1].human);
  const want = never ? 'never' : how.want === 'human' ? (near ? 'still' : 'human') : how.want === 'still' ? 'still' : cur.human ? 'human' : near ? 'still' : 'any';
  const cut = shoot(cur, board.scenes[i], k, { prev: Object.assign({}, board.cuts[i - 1], { comp: cur.comp, cam: cur.cam }), next: board.cuts[i + 1], state, sections, want, turn, size: how.size });
  cut.tried = (cur.tried || []).concat(cur.optKey);
  cut.retake = turn;
  cut.retakeLabel = how.want === 'human' && !cut.human ? '別の物で見せる' : how.label;
  return cut;
}

/**
 * 台本。できたカットをそのまま曲の順に読める文章にする。
 * カットと別に物語を作ると、絵と話が食いちがうため、必ずカットの中身から書く。
 */
function outline(board, stamp) {
  const cuts = board.cuts; const k = board.song;
  if (!cuts.length) return '';
  const at0 = (t) => stamp(t);
  const uniq = (list) => [...new Set(list.filter(Boolean))];
  const placeCount = {};
  cuts.forEach((c) => { placeCount[c.place.ja] = (placeCount[c.place.ja] || 0) + 1; });
  const places = Object.keys(placeCount).sort((a, b) => placeCount[b] - placeCount[a]);
  const things = {};
  cuts.forEach((c) => { if (!c.human && c.word && c.thingId && !/^(v-|mood|stage|sing)/.test(c.thingId)) (things[c.thingId] = things[c.thingId] || { word: c.word, at: [] }).at.push(c.i + 1); });
  const again = Object.keys(things).map((x) => things[x]).filter((x) => x.at.length > 1).sort((a, b) => b.at.length - a.at.length).slice(0, 4);
  const people = uniq(cuts.filter((c) => c.human).map((c) => c.who.ja));
  const head = [
    '■ 場所と時刻', '主な場所は' + places[0] + '、時刻は' + pair(TIME_NAME[k.time]).ja + (places.length > 1 ? '。ほかに' + places.slice(1, 5).join('・') + 'が出てきます。' : '。'),
    '', '■ 出てくる人', people.length ? people.join('、') + '（人物のカットは' + cuts.filter((c) => c.human).length + '、物や景色のカットは' + cuts.filter((c) => !c.human).length + '）' : '人物は出しません。', '',
  ];
  const blocks = [];
  cuts.forEach((c) => { const b = blocks[blocks.length - 1]; if (b && b.block === c.block) b.cuts.push(c); else blocks.push({ block: c.block, label: c.label, cuts: [c] }); });
  const body = blocks.flatMap((b) => {
    const list = b.cuts; const from = list[0]; const to = list[list.length - 1];
    let who = '';
    const text = list.map((c) => {
      // 「主人公が、」を毎回くり返すと読みにくいので、続くときは省く
      const same = c.human && who === c.who.ja;
      if (c.human) who = c.who.ja;
      return (same ? c.act.ja : c.ja) + '。';
    }).join('');
    return ['【' + b.label + '】' + at0(from.start) + '〜' + at0(to.end) + (list.length > 1 ? '（' + list.length + 'カット）' : ''), text, ''];
  });
  const tail = [];
  if (again.length) tail.push('■ くり返し出てくる物', again.map((x) => '「' + x.word + '」（カット' + x.at.slice(0, 5).join('・') + (x.at.length > 5 ? 'ほか' : '') + '）').join('、'), '');
  if (cuts.length > 2 && cuts[0].placeId === cuts[cuts.length - 1].placeId) tail.push('■ 終わり方', '最初のカットと同じ' + cuts[0].place.ja + 'を、同じ広さで見せて終わります。');
  return head.concat(body, tail).join('\n').trim();
}

/** 要望欄で読めた言葉・読めなかった言葉を、画面に出す文にする */
function requestReport(song, cuts) {
  const tips = song.req.notes.slice();
  const music = song.req.unused.filter((u) => u.why === 'music').map((u) => '「' + u.text + '」');
  const other = song.req.unused.filter((u) => u.why === 'unknown').map((u) => '「' + u.text + '」');
  const NAMES = { last: '最後のサビ', chorus: 'サビ', middle: '間奏', verse: 'Aメロ', pre: 'Bメロ', bridge: 'ブリッジ' };
  const lost = [...new Set(song.req.parts.filter((p) => NAMES[p.scope] && !(cuts || []).some((c) => inScope(p.scope, c, song.duration))).map((p) => p.scope))];
  if (cuts && lost.length) tips.push('要望欄に「' + lost.map((x) => NAMES[x]).join('・') + '」とありますが、歌詞のどこがそれに当たるか分かりませんでした。歌詞に [サビ] のような見出しを入れると反映できます。');
  if (music.length) tips.push('要望欄の' + music.join('') + 'は曲調の言葉なので、絵には使っていません。');
  song.req.unused.filter((u) => u.why === 'free').forEach((u) => tips.push('要望欄の「' + u.text + '」のとおり、主人公が男性か女性かは決めていません。人物の参照画像で決めてください。'));
  if (other.length) tips.push('要望欄の' + other.join('') + 'は、絵にする方法が見つからず使っていません。場所・時間・天気・物・人・動きの言葉で書くと反映できます。');
  if (song.guessedPlace) tips.push('歌詞と要望欄に場所が出てこないので、「' + placeName(song.place, song.time).ja + '」を仮に置きました。要望欄に「海辺」「教室」のように書くと変わります。');
  return { used: song.req.used, tips };
}

return { design, retake, outline, readRequest, requestReport, imagePrompt, backgroundPrompt, motionPrompt, findWords, COMPS, CAMS, LENS, LOOKS, RATIOS, STYLES, RETAKES, TREATS, TIME_NAME, CAUTIONS };
});
