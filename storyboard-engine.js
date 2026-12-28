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

const pair = (s) => { const c = s.match(/^([ndrwio]):/); const b = c ? s.slice(2) : s; const at = b.indexOf('|'); return { ja: b.slice(0, at), en: b.slice(at + 1), when: c ? { n: 'night', d: 'day', r: 'rain', w: 'snow', i: 'inside', o: 'outside' }[c[1]] : undefined }; };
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
  ['beer', 'thing', /缶ビール|缶ジュース|缶チューハイ|空き缶/, '缶', 'the can', ['水滴のついた缶がひとつ、手前にぽつんと立っている|one wet can stands alone in the foreground', '空の缶が、風に押されて転がる|an empty can rolls in the wind'], ['冷えた缶を、ほおに当てる|presses a cold can against one cheek', '缶をひと口だけ飲んで、息をはく|takes one sip from a can and breathes out']],
  ['crow', 'thing', /カラス|からす(?!の行水)|烏|鴉|\bcrows?\b/i, 'カラス', 'the crow', ['カラスが一羽、翼を広げて飛び立つ|a single crow spreads its wings and takes off', '黒いカラスの影が、空をまっすぐ横切る|the black shape of a crow crosses the sky'], ['飛び去るカラスを、目で追う|watches a crow fly away']],
  ['car', 'place', /(?:タクシー|車|くるま)の(?:窓|中|後ろの席|後部座席)|後部座席/, '走る車の中', 'inside a moving car', ['n:窓の外を、街の灯りが横に流れていく|city lights stream sideways past the window', '前の座席のあいだから、続く道が見える|the road ahead shows between the front seats', 'r:窓の外で、街の灯りが雨ににじむ|city lights blur in the rain outside the window'], ['後ろの席で、窓の外を見ている|looks out of the window from the back seat', '座席にもたれて、小さく息をはく|leans back in the seat and lets out a small breath']],
  ['can', 'thing', /缶コーヒー/, '缶コーヒー', 'the canned coffee', ['缶コーヒーが2本、となり合って置かれている|two cans of coffee stand side by side', '缶の口から、湯気が細く上がる|thin steam rises from an open can'], ['缶コーヒーを片手に持ち、口をつけずにいる|holds a can of coffee in one hand without drinking']],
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
  ['dream', 'idea', /夢(?!中)/, '夢', 'the dream', ['まくら元の灯りが消えて、天井に光の模様が広がる|a bedside lamp goes out and patterns of light spread over the ceiling', '紙ひこうきが、ゆっくり空へ上がっていく|a paper plane climbs slowly into the sky'], ['目を閉じて、少しだけほほえむ|closes the eyes and smiles a little']],
  ['promise', 'idea', /約束|誓/, '約束', 'the promise', ['結び目をつけた赤い糸が、手すりで揺れる|a knotted red thread sways on a railing'], ['小指を立てて、しばらく見つめる|raises a little finger and looks at it for a while']],
  ['future', 'idea', /未来|明日|あした|これから|行く先/, '明日', 'tomorrow', ['道の先で、空が少しずつ明るくなる|the sky slowly brightens at the end of the road'], ['まぶしそうに、道の先を見る|squints toward the end of the road']],
  ['past', 'idea', /過去|あの日|あの頃|あのころ|昔|昨日|思い出|記憶/, 'あの日', 'that day', ['色あせた写真が1枚、伏せて置いてある|one faded photograph lies face down', '壁に残った古い落書きに、光が当たる|light falls on an old drawing left on a wall'], ['古い写真のうらを、指でなぞる|traces the back of an old photograph with a finger']],
  ['tears', 'idea', /涙|なみだ|泣/, '涙', 'the tears', ['手すりのつめたい金属に、光の粒がにじむ|points of light blur on a cold metal railing'], ['目をうるませたまま、顔を上げる|looks up with glistening eyes']],
  ['heart', 'idea', /心(?!臓|な[いく]|配|細|地|中|得|当た)|ハート|想い|思い(?!出)|気持ち/, '心', 'the heart', ['暗い部屋の小さな灯りが、息をするように明るくなる|a small light in a dark room brightens as if breathing', '水の輪が、静かに広がっていく|a ring spreads quietly on still water'], ['立ち止まり、ゆっくり息をすいこむ|stops and slowly breathes in']],
  ['hand', 'thing', /手のひら|てのひら|指先|(?<!中|親|屈)指(?!す|さ|輪|定|揮|摘|導|名)|手を(?!振|つな|繋|叩|たた)/, '手', 'the hand', ['手すりに置かれた手の、すぐ横に光が落ちる|light falls just beside a hand resting on a railing'], ['片手を、光のほうへゆっくりのばす|slowly reaches one hand toward the light']],
  ['eyes', 'thing', /瞳|ひとみ|まなざし|眼差し/, '瞳', 'the eyes', ['窓の光が、丸くにじんで映っている|window light glows in a soft round blur'], ['まばたきをして、遠くを見る|blinks and looks into the distance']],
  ['back', 'thing', /背中|後ろ姿|うしろ姿/, '背中', 'the figure seen from behind', ['長い影だけが、道の先へのびている|only a long shadow stretches up the road'], ['ふり返らずに、まっすぐ歩いていく|walks straight on without looking back']],
  ['sky', 'thing', /青空|空(?!っぽ|席|港|き缶|虚|想|間|気|回|白|腹|手)/, '空', 'the sky', ['広い空を、雲がゆっくり横切る|clouds cross a wide sky', '電線のあいだに、空が細く見える|a strip of sky shows between the power lines'], ['立ち止まって、空を見上げる|stops and looks up at the sky']],
  ['tomorrowdoor', 'thing', /扉|ドア|玄関/, '扉', 'the door', ['少しだけ開いた扉から、光が細くもれる|a thin line of light spills from a door left ajar'], ['扉に手をかけて、一度だけ息をすう|puts one hand on the door and takes a breath']],
  ['key', 'thing', /合鍵|鍵|カギ/, '鍵', 'the key', ['鍵がひとつ、手前に置かれて鈍く光る|a single key lies in the foreground, shining dully'], ['鍵を見つめて、ポケットにしまう|looks at a key and slips it into a pocket']],
  ['awake', 'idea', /眠れな|眠れず|寝れな|寝付け|寝つけ/, '眠れない夜', 'a sleepless night', ['寝つけない部屋の天井を、光の筋がゆっくり動く|a strip of light moves slowly over the ceiling of a sleepless room', '灯りの消えた家の中で、窓がひとつだけ明るい|one window stays lit in a dark house'], ['目を開けたまま、何度も寝返りをうつ|turns over again and again with open eyes']],
  ['noise', 'idea', /音が消え|静寂|無音|静けさ|沈黙/, '静けさ', 'the silence', ['動くものがひとつもない景色が、しばらく続く|a view with nothing moving holds for a while'], ['足を止めて、耳をすます|stops and listens']],
  ['fine', 'idea', /(?<!心が|気が|疑いが)(?:晴れ(?!着|舞台|姿)|快晴)|\bsunny\b/i, '晴れた空', 'the clear sky', ['d:雲のない空に、白い線がひとすじのびる|a single white trail stretches across a cloudless sky', '見わたすかぎり、雲ひとつない空が広がる|a cloudless sky stretches as far as the eye can see'], ['片手をかざして、晴れた空を見上げる|shades the eyes with one hand and looks up at the clear sky']],
  ['cold', 'idea', /冷め|冷たく|凍え|寒/, '冷たさ', 'the cold', ['くもったガラスのはしが、少しずつ白くなる|the edges of a fogged pane slowly turn white', '湯気が細くなって、消える|the steam thins and disappears'], ['両腕を体に寄せて、肩をすぼめる|draws both arms in against the cold']],
  ['party', 'idea', /騒ご|騒ぐ|騒い|はしゃ|パーティー?/, 'はしゃぐ', 'the party', ['色とりどりの光が、壁をぐるぐる回る|colorful lights spin around the walls', '並んだ影が、いっせいに高く跳ねる|a row of shadows leaps up all at once', '紙コップが並んだテーブルが、音に合わせて小さく揺れる|a table of paper cups shakes lightly with the beat'], ['友だちと、何度も高く跳ねる|jumps up and down with friends']],
  ['summer', 'idea', /サマータイム|サマー|夏休み/, '夏', 'summer', ['強い日ざしが、地面にくっきり影を落とす|strong sunlight throws sharp shadows on the ground', '麦わら帽子が、風に転がっていく|a straw hat rolls away in the wind'], ['日ざしに手をかざして、目を細める|raises a hand against the sun and squints'], { season: 'summer' }],
  ['speed', 'idea', /飛ばせ|ぶっ飛ば|加速|スピード|止められない|止まらない/, '速さ', 'the speed', ['道ばたの景色が、線になって流れる|the roadside blurs into lines', '砂ぼこりが、まっすぐ後ろへのびる|dust stretches straight out behind'], ['風を正面から受けて、笑う|faces straight into the wind and laughs'], { time: 'noon', soft: true }],
  ['wall', 'thing', /壁/, '壁', 'the wall', ['何もない壁に、窓の形の光が動いていく|a window-shaped light moves across a bare wall'], ['壁にもたれて、天井を見る|leans on the wall and looks up']],
  ['penguin', 'thing', /ペンギン|\bpenguins?\b/i, 'ペンギン', 'the penguin', ['ペンギンが3羽、一列に並んで歩く|three penguins waddle along in a line', 'ペンギンが一羽、首をかしげてこちらを見る|a penguin tilts its head and looks this way'], ['ペンギンの後ろを、同じ歩き方でついて行く|follows a penguin, copying its walk']],
  ['crane', 'thing', /クレーンゲーム|UFOキャッチャー/, 'クレーンゲーム', 'the claw machine', ['クレーンゲームのつめが、ゆっくり下りてくる|the claw of an arcade machine comes slowly down', 'ガラスの向こうに、ぬいぐるみが山のように積まれている|stuffed toys are piled high behind the glass'], ['クレーンゲームのガラスに、顔を近づける|leans close to the glass of a claw machine']],
  ['dino', 'thing', /恐竜|\bdinosaurs?\b/i, '恐竜', 'the dinosaur', ['恐竜の人形が、手前にぽつんと立っている|a small toy dinosaur stands alone in the foreground', '恐竜の形の大きな影が、ゆっくり横切る|the huge shadow of a dinosaur passes slowly'], ['恐竜の人形を、目の高さまで持ち上げる|lifts a toy dinosaur up to eye level']],
  ['taketombo', 'thing', /竹とんぼ|竹トンボ/, '竹とんぼ', 'the bamboo-copter', ['竹とんぼが、屋根より高くまい上がる|a bamboo-copter toy spins up higher than the rooftops', '竹とんぼが、くるくる回りながら下りてくる|a bamboo-copter toy comes spinning down'], ['両手をこすり合わせて、竹とんぼを飛ばす|spins a bamboo-copter toy between the palms and lets it fly']],
  ['tonbo', 'thing', /赤とんぼ|赤トンボ|(?<!竹)(?:とんぼ|トンボ)|\bdragonfl(?:y|ies)\b/i, '赤とんぼ', 'the red dragonfly', ['赤とんぼが一匹、細い枝の先にとまる|a red dragonfly settles on the tip of a thin twig', '赤とんぼが何匹も、低い空を横切る|red dragonflies cross low in the sky'], ['人さし指を立てて、とんぼがとまるのを待つ|holds up one finger and waits for a dragonfly to land'], { season: 'autumn', time: 'dusk' }],
  ['flag', 'thing', /旗(?!手)|フラッグ|\bflags?\b/i, '旗', 'the flag', ['大きな旗が、風を受けてはためく|a large flag streams in the wind', '旗のすそが、ほつれたままゆれる|the frayed edge of a flag flutters'], ['旗を高くかかげて、前へ進む|raises a flag high and moves forward']],
  ['desk', 'thing', /(?<!勉強)机|デスク(?!トップ)|\bdesks?\b/i, '机', 'the desk', ['空の机に、窓の形の光が落ちる|a window-shaped patch of light falls on an empty desk', '机の木目を、光がゆっくりなぞる|light slowly follows the grain of a wooden desk'], ['机に片ひじをついて、窓のほうを見る|rests one elbow on a desk and looks toward the window']],
  ['wiper', 'thing', /ワイパー|\bwipers?\b/i, 'ワイパー', 'the wipers', ['ワイパーが、同じ速さで左右に動く|the wipers of a car move from side to side at a steady pace', 'r:ワイパーが、ガラスの雨を左右にはらう|the wipers sweep the rain off the glass'], ['車の座席で、動くワイパーを目で追う|watches the wipers move from inside a car']],
  ['scar', 'thing', /傷(?!つ)|きずあと|きず跡|包帯|ばんそうこう|絆創膏|\bscars?\b/i, '傷', 'the scratch', ['古い木の傷に、ななめの光が当たる|slanting light falls on the scratches in old wood', '細かい傷のついた腕時計のガラスが、光をはね返す|the scratched glass of a wristwatch throws back the light'], ['ほおのばんそうこうに、指先でふれる|touches the small bandage on one cheek']],
  ['pillar', 'thing', /(?<![電霜火水鼻])柱(?!時計)|背丈|背くらべ/, '柱', 'the wooden post', ['古い木の柱に、背くらべの線が何本も残っている|height marks are carved into an old wooden post'], ['柱に残った線に、手のひらを重ねる|lays a palm over the marks on an old post']],
  ['goldfish', 'thing', /金魚|\bgoldfish\b/i, '金魚', 'the goldfish', ['透明な袋の中で、赤い金魚がくるりと向きを変える|a red goldfish turns around inside a clear plastic bag', '金魚の袋の水に、まわりの灯りが映る|lights shine in the water of a goldfish bag'], ['金魚の袋を、目の高さまで持ち上げる|lifts a bag with a goldfish up to eye level']],
  ['geta', 'thing', /下駄(?!箱)|鼻緒/, '下駄', 'the wooden sandals', ['赤い鼻緒の下駄が、そろえて置いてある|a pair of wooden sandals with red straps is set neatly together'], ['しゃがんで、下駄の鼻緒を直す|crouches to fix the strap of a wooden sandal']],
  ['sandal', 'thing', /サンダル|\bsandals?\b/i, 'サンダル', 'the sandals', ['サンダルが片方だけ、地面に残っている|one sandal is left behind on the ground'], ['サンダルを片手にさげて、はだしで走る|runs barefoot with the sandals in one hand']],
  ['sunburn', 'thing', /日焼け/, '日焼け', 'the sunburn', ['地面に、くっきりした濃い影が落ちる|a sharp dark shadow falls on the ground'], ['日焼けした腕に、冷たいびんを当てる|presses a cold bottle against a sunburned arm'], { season: 'summer' }],
  ['slip', 'thing', /レシート|半券|\breceipts?\b/i, '小さな紙', 'the paper slip', ['しわのついた小さな紙が、ポケットからのぞいている|a crumpled slip of paper peeks out of a pocket', '小さな紙が一枚、風に押されて動く|a small slip of paper is pushed along by the breeze'], ['しわのついた紙を、指でのばす|smooths out a crumpled slip of paper']],
  ['kaki', 'thing', /(?<![一-龯])柿/, '柿', 'the persimmons', ['枝いっぱいの柿が、重そうにゆれる|a branch heavy with persimmons sways'], ['枝へ手をのばして、柿をひとつもぐ|reaches up and picks one persimmon'], { season: 'autumn' }],
  ['suika', 'thing', /西瓜|スイカ|すいか|\bwatermelons?\b/i, 'スイカ', 'the watermelon', ['切ったスイカが、赤い面をそろえて並んでいる|slices of watermelon are lined up with the red side showing', '冷たい水につけたスイカが、ゆっくり回る|a watermelon cooling in water turns slowly'], ['スイカを両手で持って、大きくかじる|takes a big bite of watermelon with both hands'], { season: 'summer' }],
  ['stamp', 'thing', /ハンコ|はんこ|判子|印鑑|書類/, '書類', 'the paperwork', ['書類の山の上に、小さな印鑑が立っている|a small seal stands on top of a pile of papers'], ['書類の束を、机の上でそろえる|squares up a stack of papers on a desk']],
  ['chime', 'thing', /チャイム/, 'チャイム', 'the chime', ['壁の丸いスピーカーの下で、カーテンがふわりと動く|a curtain stirs below the round speaker on the wall'], ['ふと顔を上げて、かばんを手に取る|looks up and reaches for a bag']],
  ['leather', 'thing', /革靴|かかと|ヒール/, '靴', 'the shoes', ['かかとのすり減った靴が、そろえて置いてある|a pair of shoes with worn heels is set neatly together'], ['立ち止まって、靴のかかとを直す|stops to fix the heel of a shoe']],
  ['soapbubble', 'thing', /シャボン玉|しゃぼん玉/, 'シャボン玉', 'the soap bubble', ['シャボン玉がひとつ、まわりの景色を丸く映して浮かぶ|a soap bubble floats by, the whole view curved on its surface', 'シャボン玉が、音もなくはじける|a soap bubble bursts without a sound'], ['シャボン玉を吹いて、目で追う|blows a soap bubble and follows it with the eyes']],
  ['takoyaki', 'thing', /たこ焼き|タコ焼き/, 'たこ焼き', 'the takoyaki', ['たこ焼きの上で、かつおぶしがゆらゆら動く|bonito flakes dance on top of hot takoyaki balls'], ['たこ焼きをほおばって、熱さに目を丸くする|bites into a hot takoyaki ball, eyes wide']],
  ['washer', 'thing', /洗濯機/, '洗濯機', 'the washing machine', ['洗濯機の丸い窓の中で、服がぐるぐる回る|clothes spin behind the round window of a washing machine'], ['洗濯機の前にしゃがんで、回る服をながめる|crouches in front of a washing machine and watches the clothes turn']],
  ['laundry', 'thing', /洗濯物|シーツ/, '洗濯物', 'the laundry', ['ほした白いシーツが、風でいっせいにふくらむ|white sheets on a line fill with the wind all at once'], ['ほした白い布のあいだを、くぐり抜ける|ducks between white sheets on a line']],
  ['fuse', 'thing', /導火線/, '導火線', 'the fuse', ['導火線の火が、細い煙を引いて進む|the spark on a fuse runs along, trailing thin smoke'], ['火花から目を離さず、一歩下がる|takes one step back without looking away from the spark']],
  ['sweat', 'thing', /(?<![一-龯])汗/, '汗', 'the sweat', ['床に、汗のしずくがひとつ落ちる|a single drop of sweat hits the floor'], ['額の汗を、腕でぬぐう|wipes the forehead with one arm']],
  ['shirt', 'thing', /シャツ|\bshirts?\b/i, 'シャツ', 'the shirt', ['椅子の背にかけたシャツが、少しだけゆれる|a shirt over the back of a chair sways a little'], ['シャツのそでを、ひじまでまくる|rolls the shirt sleeves up to the elbows']],
  ['guitarcase', 'thing', /ギターケース/, 'ギターケース', 'the guitar case', ['開いたギターケースの内側に、光が差す|light falls into an open guitar case'], ['ギターケースを背負って、歩いていく|walks away with a guitar case on the back']],
  ['armor', 'thing', /鎧|よろい|甲冑|\barmou?r\b/i, '鎧', 'the armor', ['脱ぎ捨てられた鎧に、うすい光が当たる|pale light falls on a discarded suit of armor'], ['鎧の留め具を外して、地面に置く|unfastens the armor and sets it on the ground']],
  ['wolf', 'thing', /狼|オオカミ|\bwol(?:f|ves)\b/i, '狼', 'the wolf', ['高い岩の上に、狼の影がひとつ立っている|the dark shape of a wolf stands on a high rock', '霧の中から、狼が一頭こちらを見る|a wolf looks this way out of the mist'], ['遠くの狼に気づいて、足を止める|notices a wolf in the distance and stops']],
  ['torch', 'thing', /松明|たいまつ|\btorch(?:es)?\b/i, '松明', 'the torch', ['松明の火が、石の壁を照らしてゆれる|the flame of a torch flickers against a stone wall'], ['松明を高くかかげて、ゆっくり進む|holds a torch high and moves slowly forward']],
  ['ice', 'thing', /氷(?!河)|\bice\b(?! cream)/i, '氷', 'the ice', ['氷の表面に、細いひびが走る|a thin crack runs across the ice', '氷がひとつ、溶けながらすべっていく|a piece of ice slides as it melts'], ['しゃがんで、氷の表面をのぞきこむ|crouches and looks into the ice']],
  ['life', 'idea', /(?<![一-龯])命(?!令)|いのち/, '命', 'life', ['小さな芽が、かたい土を押し上げる|a small sprout pushes up through hard soil', '消えかけた火が、もう一度立ち上がる|a dying flame rises once more'], ['胸に片手を当てて、息をととのえる|places one hand on the chest and steadies the breath']],
  ['name', 'idea', /(?:名前|(?<![一-龯])名)(?=を|が|は|も|の)|\bnames?\b/i, '名前', 'the name', ['i:くもったガラスに、指で書いた線が残っている|lines drawn by a finger remain on fogged glass', 'o:古い木の幹に、刻んだ跡がうすく残っている|a faint old mark remains carved in a tree trunk'], ['口を開きかけて、言葉にできずに止まる|starts to call out, then stops without a word']],
  ['beat', 'idea', /鼓動|心臓|\bheartbeats?\b/i, '鼓動', 'the heartbeat', ['コップの水に、細かい輪が何度も広がる|small rings spread again and again in a glass of water'], ['胸に片手を当てて、目を閉じる|rests one hand on the chest and closes the eyes']],
  ['hours', 'idea', /時(?=を刻|を止|が止|が流|が過|の流れ)|時間(?=を|が)/, '流れる時間', 'the passing time', ['砂時計の砂が、細く落ちつづける|sand keeps falling in an hourglass', '影が、少しずつ長くなっていく|a shadow grows longer little by little'], ['立ち止まって、空の色が変わるのを見る|stops and watches the color of the sky change']],
  ['revolution', 'idea', /革命/, '革命', 'the revolution', ['たくさんの紙が、いっせいに舞い落ちる|hundreds of paper sheets come fluttering down at once'], ['だれもいない広い場所の真ん中に、ひとりで立つ|stands alone in the middle of an empty open space']],
  ['gear', 'thing', /歯車/, '歯車', 'the gears', ['大きな歯車が、かみ合ってゆっくり回る|large gears mesh and turn slowly'], ['大きな歯車の前で、足を止める|stops in front of the large turning gears']],
  ['knife', 'thing', /ナイフ/, 'ナイフ', 'the knife', ['古いナイフの刃に、空が細く映る|a thin strip of sky is reflected in an old blade'], []],
  ['cup', 'thing', /コップ/, 'コップ', 'the glass of water', ['倒れたコップから、水がゆっくり広がる|water slowly spreads from a fallen glass'], ['コップの水を、ひと口だけ飲む|takes one sip from a glass of water']],
  ['eraser', 'thing', /消しゴム/, '消しゴム', 'the eraser', ['ノートの上に、消しゴムのかすが散っている|eraser crumbs are scattered over an open notebook'], ['ノートの線を消して、かすを吹きはらう|rubs out a line in a notebook and blows the crumbs away']],
  ['board', 'thing', /黒板|チョーク/, '黒板', 'the blackboard', ['黒板に、消し残した白い線がうっすら見える|faint white lines remain on a wiped blackboard'], ['黒板の前で、チョークを片手に止まる|pauses at the blackboard with a piece of chalk in one hand']],
  ['pylon', 'thing', /鉄塔|電柱/, '鉄塔', 'the steel tower', ['鉄塔から伸びる線が、空を細く区切る|the wires of a steel tower divide the sky'], ['鉄塔を見上げて、立ち止まる|stops and looks up at a steel tower']],
  ['whiteline', 'thing', /白線/, '白い線', 'the white line', ['地面の白い線が、まっすぐ先へのびる|a white line on the ground runs straight ahead'], ['白い線の上だけを選んで、歩いていく|walks along, stepping only on the white line']],
  ['fridge', 'thing', /冷蔵庫/, '冷蔵庫', 'the refrigerator', ['少し開いた冷蔵庫から、白い光が床にもれる|white light spills across the floor from an open refrigerator'], ['冷蔵庫の前に座り、白い光を顔に受ける|sits in front of an open refrigerator, white light on the face']],
  ['hair', 'thing', /髪(?!飾)/, '髪', 'the hair', ['床に落ちたリボンのそばを、光がすべっていく|light slides past a hair ribbon on the floor'], ['髪を耳にかけて、顔を上げる|tucks the hair behind one ear and looks up']],
  ['farmountain', 'thing', /(?:遠い|遠くの|向こうの)山(?:に雪|の雪|が白)/, '遠くの雪の山', 'the snowy mountains far away', ['遠くの山なみの上のほうだけが、雪で白い|only the tops of the far mountains are white with snow'], ['遠くの雪の山を、目を細めてながめる|gazes at the far snowy mountains with narrowed eyes']],
  ['fence', 'thing', /フェンス|金網/, 'フェンス', 'the wire fence', ['フェンスのひし形の影が、足もとに並ぶ|the diamond-shaped shadow of a wire fence lies on the ground'], ['フェンスに片手をかけて、向こうを見る|holds the wire fence with one hand and looks beyond it']],
  ['numbers', 'thing', /数字|エクセル/, '数字', 'the numbers', ['画面の白い光が、眼鏡のレンズに映る|the white light of a screen shines in a pair of glasses'], ['画面の光を顔に受けて、目をこする|rubs the eyes in the glow of a screen']],
  ['tokyo', 'thing', /東京|\btokyo\b/i, '大きな街', 'the big city', ['高いビルの窓が、奥まで並んでいる|the windows of tall buildings line up into the distance'], ['高いビルのあいだで、上を見上げる|looks up between tall buildings']],
  ['wheat', 'thing', /麦(?!わら|茶|酒)|\bwheat\b/i, '麦', 'the wheat', ['金色の麦の穂が、風に押されて波うつ|golden ears of wheat ripple in the wind'], ['麦の穂に手のひらでふれながら、歩く|walks with a palm brushing the ears of wheat']],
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
/** 辞書に無い場所。id を free で始めると、名前の終わり（部屋・スタジオなど）で屋内と分かる */
const OWN_PLACES = [
  { id: 'free-band', kind: 'place', ja: '古い倉庫の練習部屋', en: 'an old warehouse used as a rehearsal room', near: [], cuts: pairs(['床いっぱいに、楽器のケーブルがのびている|instrument cables run all over the floor', 'むき出しの電球が、並んだ楽器を照らす|bare bulbs light a row of instruments', '高い窓から、光の筋がななめに落ちる|a slanting beam falls from a high window']), acts: pairs(['楽器のあいだを抜けて、マイクの前へ進む|walks between the instruments to the microphone', '足で強くリズムを取る|stamps out the beat with one foot']) },
  { id: 'free-studio', kind: 'place', ja: '広いダンススタジオ', en: 'a wide dance studio', near: [], cuts: pairs(['みがかれた床に、照明の列が長く映る|a row of lights stretches across the polished floor', '大きな鏡に、だれもいない床が映る|a large mirror reflects the empty floor', '白い壁に、体の大きな影がひとつ立つ|one large shadow stands on the white wall']), acts: pairs(['床の真ん中へ進んで、最初の形を作る|walks to the center of the floor and takes the opening pose', '鏡の中の自分と向き合う|faces the reflection in the mirror']) },
];
/** 演奏する人。主人公とは別の人なので、参照画像と同じ顔にはしない */
const PLAYERS = { g: { ja: 'ギターの人', en: 'the guitarist' }, b: { ja: 'ベースの人', en: 'the bass player' }, d: { ja: 'ドラムの人', en: 'the drummer' }, k: { ja: '鍵盤の人', en: 'the keyboard player' } };
/** 楽器と手もと。どんな場所でも撮れる */
const GEAR = pairs(['足もとのケーブルに、照明の色が反射する|colored light shines on the cables on the floor', 'アンプの小さなランプが、赤く光っている|a small red lamp glows on an amplifier', 'ドラムのシンバルが、光をはね返して揺れる|a cymbal sways and throws back the light', '小太鼓の面の上で、細かいほこりが跳ねる|dust jumps on the head of a snare drum', 'スピーカーの丸い面が、音に合わせてふるえる|the round face of a speaker trembles with the sound', '立てかけたギターの弦が、かすかにふるえる|the strings of a leaning guitar quiver', 'スタンドのマイクに、強い光が横から当たる|hard side light hits a microphone on its stand']);
const PLAYING = [
  ['g', '弦を大きくかき鳴らす|strikes a big chord on the guitar'], ['d', 'スティックを高く上げて、シンバルをたたく|lifts a stick high and crashes the cymbal'], ['b', '体を前後にゆらして、低い音を弾く|rocks back and forth, playing the bass'], ['g', 'ひざをついて、長い音を鳴らす|drops to one knee and holds a long note'],
  ['k', '鍵盤の上で、両手を大きく動かす|moves both hands widely over the keyboard'], ['d', '目を閉じたまま、速いリズムをたたく|plays a fast rhythm with closed eyes'], ['g', '背中を反らせて、高い音を鳴らす|leans back and plays a high note'], ['b', '足を開いて立ち、弦を強くはじく|stands with feet apart and plucks the strings hard'],
].map(([who, line]) => Object.assign(pair(line), { who: PLAYERS[who] }));
/** 客席とステージ。会場の中だけ */
const HALL = pairs(['客席の後ろから、手を上げた人たちの影が見える|the shadows of raised hands, seen from the back of the audience', '照明の光の筋が、煙の中を横切る|beams of stage light sweep through the haze', '客席の小さな灯りが、いっせいにゆれる|small lights sway together all over the audience', '何本もの光の筋が、客席へ向かって開く|beams of light fan out over the audience', '色とりどりの紙ふぶきが、客席の上に降りそそぐ|colored confetti pours down over the audience', '最前列の人たちの後ろ姿が、音に合わせて跳ねる|the backs of the front row bounce to the beat', 'ステージの後ろから、客席いっぱいの灯りを見わたす|the lights of a full audience, seen from behind the stage', '幕のすき間から、ステージの光がもれる|stage light leaks through a gap in the curtain', '天井の照明が、手前から奥へ順につく|ceiling lights switch on one after another toward the back']);
const SING = pairs(['カメラの少し横を見ながら歌う|sings, looking just past the camera', '目を閉じて歌い、最後に開ける|sings with closed eyes and opens them at the end', '遠くへ届けるように歌う|sings as if to someone far away', '横を向いたまま歌う|sings while turned to the side', '一歩前へ出て、声を張る|steps forward and sings at full voice']);
const ON_STAGE = pairs(['マイクスタンドを片手で傾けて歌う|tilts the microphone stand with one hand and sings', 'ステージの端まで走り、客席へ手をのばす|runs to the edge of the stage and reaches out to the audience', '片腕を高く上げて、客席をあおる|throws one arm high and calls to the audience', '客席に背を向け、ふり返って歌う|turns away from the audience, then looks back and sings', '光の中へ歩み出て、マイクを片手に取る|steps into the light and takes the microphone in one hand']);
const ROCKING = pairs(['マイクスタンドを片手で引き寄せ、声を張る|pulls the microphone stand close with one hand and sings at full voice', '頭を振って、体ごとリズムに乗る|tosses the head and moves with the whole body', 'マイクに向かって叫ぶように歌う|sings into the microphone, almost shouting', '高く跳ねて、両足で着地する|jumps high and lands on both feet']);
const DANCE = pairs(['音の頭で大きくふみこみ、くるりと回る|steps in on the beat and spins', '腕を大きく広げて、体を波のように動かす|spreads the arms and moves the body like a wave', '低くかがんでから、いっきに伸び上がる|drops low and rises in one motion', '最後の形で、ぴたりと止まる|freezes in the final pose', '何人ものダンサーの真ん中で、そろって腕を上げる|raises an arm in unison at the center of a group of dancers', '左右へ速くステップをふむ|steps quickly from side to side', '片足で軽く回り、正面で止まる|turns lightly on one foot and stops facing front', '床に片手をついて、低い姿勢ですべりこむ|slides in low with one hand on the floor']);
const DANCE_STILL = pairs(['ダンサーたちの影が、床の上でいっせいに動く|the shadows of dancers move together across the floor', '床をふむ足もとに、光が走る|light flashes around stamping feet', '横一列の人たちの後ろ姿が、そろって向きを変える|a line of dancers, seen from behind, turns at the same moment', 'みがかれた床に、天井の照明が映ってゆれる|ceiling lights shimmer on a polished floor', '白い照明が、手前から奥へ順につく|white lights switch on one after another toward the back']);
/** 奇抜なスタイルの「ありえない絵」。{t} にはその行の物、{p} には場所が入る。英語は、物が1つでも2つ以上でも合う形で書く */
const ODD = pairs([
  '{t}が、地面から少しだけ浮いて止まっている|{t} floating just above the ground, perfectly still', '同じ{t}が、奥までまっすぐ何十も並んでいる|dozens of identical objects ({b}) in a straight line into the distance',
  '{t}の影だけが、逆の向きへ動く|only the shadow of {t} moving the opposite way', 'o:建物より大きな{t}が、遠くにそびえている|a gigantic version of {t} towering in the distance',
]);
/** その場所にあるはずのない物を、真ん中に置く */
const MISFIT = pairs(['{p}の真ん中に、白いベッドがひとつ置かれている|a white bed standing in the middle of {p}', '{p}の真ん中に、古いピアノが宙に浮いている|an old piano floating in the middle of {p}', '{p}を、大きな金魚が空中を泳いで横切る|a huge goldfish swimming through the air across {p}', '{p}に、どこにもつながらない階段が立っている|a staircase leading nowhere, standing in {p}', '{p}の真ん中で、大きなシャンデリアが低くゆれる|a large chandelier swinging low in the middle of {p}', '{p}に、湯気の立つ白い浴そうがひとつある|a white steaming bathtub in {p}', '{p}に、人の背より大きな赤い風船が浮かんでいる|a red balloon taller than a person floating in {p}', '{p}の真ん中に、扉だけがぽつんと立っている|a door with no walls standing alone in the middle of {p}']);
/**
 * スタイルごとの撮り方。share は［サビ, ほかの所］で、この絵にするカットの割合。残りは歌詞の絵にする。
 * hall は、その割合のカットで使う会場。要望欄で場所が決められたときは会場へ移らず、どこでも撮れる絵だけを使う。
 */
const KITS = {
  liveshow: { hall: 'livehouse', share: [0.75, 0.34], tone: 'ステージの照明が主役を照らす|stage lights on the performer', still: HALL, anyStill: GEAR, human: ON_STAGE, anyHuman: SING.concat(PLAYING) },
  rock: { hall: 'free-band', share: [0.67, 0.25], tone: '横からの強い光で、明るい所と暗い所の差を大きく|hard side light with strong contrast between light and dark', still: [], anyStill: GEAR, human: ROCKING, anyHuman: PLAYING.concat(SING) },
  performance: { hall: 'free-studio', share: [0.7, 0.34], tone: '体の動きが見える、すっきりした背景|a clean background that shows the whole body', still: DANCE_STILL, anyStill: [], human: [], anyHuman: DANCE.concat(SING.slice(0, 2)) },
  ballad: { share: [0.5, 0.34], anyStill: pairs(['i:ピアノのふたに、窓の光が細く映る|a thin line of window light on the lid of a piano', 'i:ろうそくの火が、息をするようにゆれる|a candle flame wavers as if breathing', 'i:だれもいない椅子に、やわらかい光が落ちる|soft light falls on an empty chair', 'o:遠くまで続く景色が、うすい光に包まれる|the view stretches into the distance, wrapped in pale light', '花びらが一枚、回りながらゆっくり落ちる|a single petal turns as it slowly falls', '白い布が、空気をふくんでゆっくりゆれる|a white cloth fills with air and slowly sways', 'ガラスの上を、光がゆっくりすべる|light slides slowly over a pane of glass', 'スタンドのマイクが、やわらかい光の中に1本立っている|one microphone stands in soft light']), anyHuman: pairs(['i:ピアノの前に座り、片手で鍵盤にふれる|sits at a piano and touches the keys with one hand', 'マイクに片手をそえて、静かに歌う|sings quietly with one hand on the microphone', '遠くを見たまま、そっと歌いはじめる|begins to sing softly, still looking into the distance', '目を閉じて、ゆっくり息をはく|closes the eyes and slowly breathes out', '胸に片手を当てて、ゆっくり顔を上げる|places one hand on the chest and slowly looks up', 'o:風に髪をなびかせて、遠くを見る|looks into the distance, hair moving in the wind', '横を向いたまま、静かに歌う|sings quietly, turned to the side']) },
  emotional: { share: [0.5, 0.25], anyStill: pairs(['光の中を、細かいほこりがきらきら舞う|fine dust sparkles in the light', 'o:何枚もの紙が、風にあおられて舞い上がる|sheets of paper are swept up into the air', 'i:カーテンが大きくふくらみ、光が床まで広がる|a curtain billows and light spreads across the floor', '手から離れた赤い布が、風に乗って遠ざかる|a red cloth slips away on the wind', '割れた光が、少しずつひとつに重なる|broken patches of light slowly come together', 'n:小さな灯りが、暗い所でひとつずつともる|small lights come on one by one in the dark']), anyHuman: pairs(['o:息を切らして走り、急に立ち止まる|runs until out of breath, then stops short', 'ふり返った顔に、まっすぐ光が当たる|turns around, light falling straight on the face', 'o:強い風の中で、一歩前へふみ出す|takes one step forward into a strong wind', '涙をこらえて、まっすぐ前を見る|holds back tears and looks straight ahead', '声をかぎりに叫んで、肩で息をする|shouts at full voice, then breathes hard', 'その場にしゃがみこみ、顔をうずめる|sinks down and hides the face', '光のほうへ、手をいっぱいにのばす|reaches as far as possible toward the light']) },
  mysterious: { share: [0.5, 0.42], anyStill: pairs(['霧の中に、扉だけがぽつんと立っている|a door with no walls stands alone in the fog', 'だれもいないのに、影だけが歩いていく|a shadow walks by with no one casting it', '灯りが、奥からひとつずつ消えていく|lamps go out one by one, starting from the back', '鏡の中だけに、別の場所が映っている|a mirror shows a completely different place', '水のしずくが、宙に浮いたまま光る|drops of water hang motionless in the air, glinting', 'うすい霧が、足もとを低く流れてくる|thin fog creeps in low over the ground', '黒い羽根が一枚、上へ向かって落ちていく|a black feather falls upward', '小さな光の玉が、ゆっくり奥へ進んでいく|a small ball of light drifts slowly into the distance']), anyHuman: pairs(['霧の中から、ゆっくり現れる|slowly emerges from the fog', '顔の半分を影に入れて、こちらを見る|looks this way, half of the face in shadow', '後ろの気配に、ゆっくりふり向く|slowly turns toward something behind', '小さな灯りを片手に、奥へ進む|moves deeper in with a small lamp in one hand', '鏡の前で、映らない自分をさがす|searches a mirror that shows no reflection']) },
  concept: { share: [0.5, 0.42], anyStill: pairs(['白い台の上に、{t}がひとつだけ置かれている|{t} alone on a plain white pedestal', '四角い光の中に、{t}の影だけが落ちる|only the shadow of {t} inside a square of light', '同じ形の白い箱が、等しい間かくで並ぶ|identical white boxes stand at equal intervals', '一本の赤い線が、画面をまっすぐ横切る|a single red line runs straight across the frame', '黒い水の面に、丸い光がひとつ映る|one round light reflected on black water', '大きな白い布が、画面の半分をおおう|a large white cloth covers half of the frame', '白い玉がひとつ、ゆっくり転がって止まる|a single white ball rolls slowly to a stop']), anyHuman: pairs(['画面のまん中に立ち、動かない|stands motionless in the exact center of the frame', '大きな白い布の前を、まっすぐ横切る|walks straight across in front of a large white cloth', '四角い光の中で、ゆっくり顔を上げる|slowly looks up inside a square of light', '同じ動きを、ゆっくり三度くり返す|slowly repeats the same gesture three times', '赤い布を片手に、画面のはしに立つ|stands at the edge of the frame with a red cloth in one hand']) },
  bizarre: { share: [0.6, 0.5], anyStill: MISFIT.concat(ODD), anyHuman: pairs(['自分とまったく同じ姿の人と、すれちがう|passes someone who looks exactly the same', '魚が空中を泳ぐ中を、平気な顔で歩く|walks calmly while fish swim through the air', '手のひらに乗った小さな家を、じっと見る|stares at a tiny house resting on the palm of one hand', '宙に浮いた椅子に、ふつうに腰かけている|sits casually on a chair floating in the air', '体を横にしたまま、少しだけ宙に浮く|floats just above the ground, lying on one side', '顔の前に、大きな花を1輪かざして立つ|stands with one huge flower held in front of the face']) },
};
const STYLES = {
  rock: { place: 'free-band', mood: 'hot', sing: true, tone: '明るい所と暗い所の差を大きく|strong contrast between light and dark', cams: ['hand', 'orbit', 'in'] },
  ballad: { place: 'window', mood: 'sad', sing: true, tone: 'やわらかい光と、淡い影|soft light and pale shadows', cams: ['in', 'fixed', 'out'] },
  emotional: { place: 'road', mood: 'emo', sing: false, tone: '主役の後ろに光を置き、輪郭を明るく|light behind the subject, with a bright outline', cams: ['in', 'hand', 'up'] },
  mysterious: { place: 'alley', mood: 'dark', sing: false, tone: 'うすい霧の中、見えない所を残す|thin fog, with parts left unseen', cams: ['fixed', 'in', 'down'] },
  performance: { place: 'free-studio', mood: 'cool', sing: true, dance: true, tone: '体の動きが見える、すっきりした背景|a clean background that shows the whole body', cams: ['follow', 'orbit', 'fixed'] },
  story: { place: 'road', mood: 'nostalgic', sing: false, tone: '自然な光と、生活の跡が見える小物|natural light and lived-in details', cams: ['in', 'pan', 'out'] },
  concept: { place: 'museum', mood: 'cool', sing: false, tone: '色は2色まで、まわりを大きく空ける|two colors at most, with a lot of empty space', cams: ['fixed', 'in', 'up'] },
  liveshow: { place: 'livehouse', mood: 'hot', sing: true, tone: 'ライブの日の記録のような、作りこまない画|unposed, like footage from the day of a show', cams: ['hand', 'orbit', 'follow', 'up'] },
  bizarre: { place: 'dreamland', mood: 'dreamy', sing: false, odd: true, tone: 'ふつうの景色に、ひとつだけおかしな所がある|an ordinary scene with one thing wrong', cams: ['in', 'orbit', 'fixed'] },
};

/** 絵の感じ。画像AIと動画AIの両方に、同じ言葉で渡す */
const LOOKS = {
  anime: { name: 'アニメ調', ja: '手描きのアニメの絵。実写や3Dにしない', en: 'hand-drawn 2D anime illustration, not live action, not 3D' },
  live: { name: '実写', ja: '実写の写真。肌や布の質感は自然に', en: 'live-action photograph with natural skin and fabric' },
  paint: { name: '水彩・絵本', ja: '紙の質感が残る水彩画。輪郭はやわらかく', en: 'watercolor painting on textured paper with soft edges' },
  cg: { name: '3DCG', ja: 'やわらかい光の3Dアニメーション。実写にしない', en: '3D animated film style with soft lighting, not live action' },
  mono: { name: '白黒', ja: '白黒の写真。グレーの階調を残す', en: 'black-and-white photograph with a full range of grays' },
  none: { name: '指定しない', ja: '', en: '' },
};
/** 画面の比率。最初は、YouTube にそのまま使える 16:9（2026-12-28 カラスイさんの決定。前は 2.39:1 だけだった） */
const RATIOS = ['16:9', '2.39:1', '9:16', '1:1', '4:5'];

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
const NIGHT_CLOUD = pair('雲におおわれた夜の、ごく弱い光|very faint light under a clouded night sky');
const STAGE_LIGHT = pair('ステージの照明が、上から差す|stage lights from above');
const GRAY = pair('雲ごしの、やわらかく弱い光|soft, weak light through the clouds');
const GRAY_IN = pair('窓から、くもり空の弱い光が入る|weak light from an overcast sky through the window');
const STAGE_PLACES = { livehouse: 1, club: 1, karaoke: 1, theater: 1, circus: 1 };
/** 夜に街灯がある場所。ここに無い屋外（廃墟・砂漠・湖など）は、月明かりにする */
const LAMP_PLACES = new Set('city downtown alley crossing shotengai footbridge road busstop railcrossing parking konbini bridge village eurocity bigcity futurecity harbor park schoolyard onsen highway station platform amusement sportsday ballpark circuit garage airport stairs'.split(' '));
/** 時刻が変わっても光の出どころが決まっている場所 */
const PLACE_LIGHT = {
  'free-band': pair('むき出しの電球と、横からの強い光|bare bulbs and hard light from the side'), 'free-studio': pair('天井の白い照明が、床まで明るく照らす|white ceiling lights brighten the whole floor'),
  underwater: pair('水面から差す、ゆれる光|rippling light from the surface above'), sunkencity: pair('水面から差す、ゆれる光|rippling light from the surface above'), aquarium: pair('水そうからもれる、青い光|blue light spilling from the tanks'),
  space: pair('遠い太陽の強い光と、まっ黒な影|hard light from a distant sun and pitch-black shadows'), moonland: pair('遠い太陽の強い光と、まっ黒な影|hard light from a distant sun and pitch-black shadows'), mars: pair('うすい空気ごしの、赤っぽい光|reddish light through thin air'),
  cave: pair('出口から細く差しこむ光|a narrow shaft of light from the entrance'), tunnel: pair('等しい間かくで続く、トンネルの灯り|evenly spaced tunnel lights'), hell: pair('地面の割れ目からもれる、赤い光|red light rising from cracks in the ground'),
};
const NIGHT_LIGHT = {
  rooftop: pair('遠くの街の灯りがとどく、うす青い光|dim blue light from the distant city'), veranda: pair('遠くの街の灯りがとどく、うす青い光|dim blue light from the distant city'), engawa: pair('家の中からもれる、あたたかい灯り|warm light spilling from inside the house'), oldhome: pair('家の窓からもれる、あたたかい灯り|warm light spilling from the windows of the house'),
  castle: pair('松明の火と、弱い月明かり|torchlight and weak moonlight'), festival: pair('並んだちょうちんの、赤い灯り|red light from rows of paper lanterns'), shrine: pair('灯ろうの小さな灯りと、弱い月明かり|small stone lanterns and weak moonlight'),
};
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
const sameWords = (text) => plainLonely(text).replace(/(?:犬|猫|ネコ|イヌ|ねこ|いぬ|人)型(?=.{0,3}ロボ)/g, (x) => '　'.repeat(x.length)).replace(/ロボ(?!ット)/g, 'ロボット').replace(/\bdancing\b/gi, 'dance  ').replace(/野良(?=犬|猫)/g, '　　').replace(/城門|城下/g, '城壁').replace(/スクランブル(?!交差点|エッグ)/g, '交差点　　　');
/** 泳いだり、水の中に入ったりできる場所 */
const WATERY = /^(?:sea|beach|lake|underwater|sunkencity|island|breakwater|riverside|waterfall|tropics|bath)$/;
/** 「ネオンの海」「光の海」は、海の絵にしない */
const NOT_SEA = /(?:ネオン|光|灯り|明かり|人|人波|涙|星|雲|花|言葉|記憶|情報|群衆|雑踏|ビル|木々)の$/;
/** 「猫みたいに」「女の子のように」「like a star」のような、たとえの言い方。本物がそこにいるわけではない */
const SIMILE_AFTER = /^(?:たち|さん|ちゃん|くん)?(?:の)?(?:みたい|よう[なにでだ]|ごと[くき]|気分|っぽ[いく]|らし[いくさ]|じみた)/;
const SIMILE_BEFORE = /まるで[^、。\s　]{0,8}$|\b(?:like|as)\s+(?:an?\s+|the\s+)?$/i;
/** 「犬の鳴き声」「上司の小言」「王女の夢」。声や話だけで、本人は画面にいない */
const ONLY_HEARD = /^(?:たち|さん|ちゃん|くん)?の(?:鳴き声|声|遠吠え|小言|愚痴|噂|うわさ|話|歌|曲|匂い|におい|香り|気配|足音|いびき|電話|メール|名前|名|夢|言葉|ことば|台詞|セリフ|宅急便|絵本|物語|映画|本|写真)/;
/** 動きの主が人ではないと分かる言い方か（「月が落ちる」「狼が吠える」「数字が踊る」）。人の動きの絵にしない */
const PEOPLE_WORD = /(?:人|者|僕|私|俺|君|誰か|誰|彼|彼女|子|友|手|奴|やつ|アイツ|あいつ|こいつ|オレ|おれ|ボク|ぼく|わたし|アタシ|あたし|キミ|きみ|たち|達|さん|くん|ちゃん|員|師|生|家)$/;
function moverIsThing(cl) {
  const isThing = (n) => !PEOPLE_WORD.test(n.head) && (n.kind === 'who' ? !!(W.motifById(n.motif && n.motif.id ? n.motif.id : n.motif) || {}).creature : /^(prop|nature|other|abstract)$/.test(n.kind));
  const who = cl.args.find((a) => /^(が|は|も)$/.test(a.particle));
  if (who) return isThing(who);
  return !!(cl.head && cl.head.kind === 'nature'); // 「沈む太陽」
}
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
  let story = null;
  try { story = W.parseStory(src); } catch (e) { story = null; }
  const things = story ? story.clauses.filter(moverIsThing) : [];
  for (let i = found.length - 1; i >= 0; i--) { const f = found[i]; if (f.m.kind === 'act' && things.some((c) => f.i >= c.verbAt && f.i < Math.max(c.verbAt + 1, c.reading.end))) found.splice(i, 1); }
  // 「ネオンの海で溺れる」「夢に沈む」は、泳ぐ絵にしない
  for (let i = found.length - 1; i >= 0; i--) if (found[i].m.id === 'swim' && !/泳|潜|swim/i.test(found[i].word) && !found.some((x) => x.m.kind === 'place' && WATERY.test(x.m.id))) found.splice(i, 1);
  found.forEach((f) => {
    const after = src.slice(f.i + f.word.length); const before = src.slice(0, f.i);
    if (SIMILE_AFTER.test(after) || SIMILE_BEFORE.test(before)) f.sim = true;
    if (f.m.kind === 'who' && ONLY_HEARD.test(after)) f.heard = true;
    if (f.m.kind === 'who') f.owner = /^(?:たち|さん|ちゃん|くん)?の/.test(after);
    if (f.m.kind === 'who') f.leads = !after || /^(?:たち|さん|ちゃん|くん)?(?:は|が|も|、|　|\s|$)/.test(after);
  });
  const hitTest = (a, b) => a.i < b.i + b.word.length && b.i < a.i + a.word.length;
  // 重なったとき：場所として弱い語（ベンチ・電車など）は自前の言葉を取り、それ以外は辞書のほうが詳しいので辞書を取る
  const keep = found.filter((a) => !found.some((b) => {
    if (a === b || !hitTest(a, b) || a.extra === b.extra) return false;
    const x = a.extra ? a : b;
    const w = a.extra ? b : a;
    const extraWins = (w.m.kind === 'place' && WEAK_PLACES.test(w.word)) || (x.word.length >= w.word.length && /^(thing|place)$/.test(x.m.kind)) || w.m.kind === 'act';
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
  return { nouns, clauses: story.clauses.filter((c) => c.def && !c.reading.neg && !c.aside && !moverIsThing(c)) };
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

const NOT_A_THING = /時(?!計|刻表)|鼓動|命|魂|運命|孤独|静寂|沈黙|革命|希望|絶望|自由|季節|青春|人生|時代|奇跡|秘密|嘘|罪|罰|傷|痛み|熱|温度|匂い|香り|気配|視線|笑顔|流れ|リズム|メロディ|音楽|通信|現実|瞬間|永遠|距離|世界|国$|隙間|向こう|途中|合図|気分|力$|光|声|言葉|夢|未来|過去|心|音|時間|明日|今日|昨日|世界|名前|答え|理由|意味|気持ち|想い|思い|愛|恋|歌|曲|朝|昼|夜|夏|冬|春|秋|日|年|自分|みんな|誰|何|ため|こと|もの|隣|北|南|真実|姿|声援|礼|感謝|別れ|戦争|授業|乗り方|歩き方|笑い方|頂上|呪文|終電|始発/;
const plainCuts = (n) => [
  { ja: n.ja + 'が、画面の手前に大きく映る', en: n.en + ' large in the foreground' },
  { ja: n.ja + 'の上を、光がゆっくり動く', en: 'light slowly moves over ' + n.en },
  { ja: n.ja + 'に、細い影が落ちる', en: 'a thin shadow falls across ' + n.en },
];

/* ════ 5. 要望欄を読む ════ */
const SCOPES = [
  ['last', /(?:最後の|ラストの|ラス|大)サビ/], ['chorus', /サビ(?!し|れ|つ|つい)/], ['open', /最初|冒頭|出だし|はじめは|始めは|イントロ|前奏|序盤/],
  ['rest', /(?<!最)(?:その)?(?:あと|後)(?=は|、)|以降(?=は)|残り(?=は)|(?:ほか|他)(?=は)|それ以外(?=は)/],
  ['middle', /間奏/], ['verse', /[AＡ]メロ/], ['pre', /[BＢ]メロ/], ['bridge', /[CＣ]メロ|ブリッジ/], ['end', /(?<![ァ-ヶー])ラスト(?!の?サビ)|最後(?!の?サビ|まで)|アウトロ|後奏|エンディング|終わり|結末/],
];
const NO_WAY = /^(?:の?(?:映像|絵|シーン|場面|カット))?(?:は|も|を|が|とか|など)*\s*(?:いらない|要らない|不要|なし|無し|NG|ＮＧ|出さない|入れない|映さない|使わない|避け|やめ|禁止|じゃな|ではな|よりも?|以外|抜き|嫌|いや)/;
/** 「全部」「ずっと」「だけ」。それだけでは絵にならないが、全部のカットに使ってほしいという印なので、読めない言葉として返さない */
const ALWAYS = /^(?:全部|ぜんぶ|全て|すべて|全編|全体|全カット|全シーン|ずっと|常に|とにかく|なるべく)(?:の?(?:カット|シーン|場面|映像|絵))?(?:を|が|は|で|に|は全部)?$/;
/** 「夜から朝へ」。曲の前半と後ろ半分で時刻を変える頼み方 */
const TIME_FLOW = /(夜明け|朝|昼|夕方|夕暮れ|夜)から(夜明け|朝|昼|夕方|夕暮れ|夜)(?:へ|に|まで)(?:と?(?:変わ|移|うつ|なっ|なる|進)[ぁ-ん]*)?/;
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
  const whole = /ずっと/.test(safe.text) ? null : safe.text.match(/(?:最初|はじめ|始め|始まり|頭)から(?:最後|終わり|おわり)まで/);
  const flow = safe.text.match(TIME_FLOW);
  if (flow) {
    const a = findWords(flow[1])[0]; const b = findWords(flow[2])[0];
    if (a && b) { parts.push({ scope: 'half1', text: flow[0], words: [a], avoid: [] }, { scope: 'half2', text: flow[0], words: [b], avoid: [] }); used.push(flow[0]); }
  }
  const body0 = (flow ? safe.text.replace(flow[0], '') : safe.text).replace(/(?:最初|はじめ|始め|始まり|頭)から(?:最後|終わり|おわり)まで/g, 'ずっと').replace(/[「『]([^」』]{1,30})[」』]\s*(?:みたいな?|のような|っぽい?|風の?)/g, (m, name) => { notes.push('作品名「' + name + '」は、絵の文には入れていません（その作品に似せた絵になるのを避けるためです）。どんな場所・光・色が好きかを書くと反映できます。'); return ''; });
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
        if (!bit || /^[ぁ-ん]{1,2}$/.test(bit) || ALWAYS.test(bit)) return;
        // 「最後のサビで爆発、海辺で」の海辺は、サビだけの話とは決められない。場所と時刻は曲ぜんたいに効かせる
        const free = scope !== 'all' && said && /^[^はがを]{1,12}(?:で|に|の中)$/.test(bit) && findWords(bit).some((w) => w.m.kind === 'place' || w.m.kind === 'time');
        readBit(bit, free ? 'all' : scope, parts, used, unused);
        said = true;
      });
    });
  });
  // 「サビは花火、ほかは教室」の「ほか」は、名前の出た所いがいのカット
  const named = [...new Set(parts.map((p) => p.scope).filter((x) => x !== 'all' && x !== 'rest'))];
  parts.forEach((p) => { if (p.scope === 'rest') p.scope = named.length ? 'rest:' + named.join(',') : 'all'; });
  // 画面には、書いてもらった言葉のまま出す
  if (whole) { const back = (t) => t.replace('ずっと', whole[0]); parts.forEach((p) => { p.text = back(p.text); }); used.forEach((t, i) => { used[i] = back(t); }); }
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
  // 「海のシーンも入れて」は、全部を海にする頼み方ではない
  if (/(?:も|を)(?:少し|ちょっと|一度|どこかに)?(?:入れ|足し|混ぜ|まぜ|はさ|出し)|たまに|ときどき|時々|一部|どこかに|ワンシーン/.test(bit) && !/ずっと|全部|すべて|だけ/.test(all)) part.soft = true;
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
/**
 * 要望欄で、曲ぜんたいに頼まれた場所・時刻・天気。歌詞に別の場所や時刻が出てきても、こちらを使う。
 * 頼んだ人は「この映像にしたい」と言っていて、歌詞の場所は手がかりにすぎないため。
 */
function fixedBy(whole) {
  const words = whole.flatMap((p) => p.words);
  const places = words.filter((w) => w.m.kind === 'place').map((w) => w.m).filter((m, i, a) => a.findIndex((x) => x.id === m.id) === i);
  return { places, time: words.map(timeOfWord).find(Boolean) || null, weather: words.map(weatherOfWord).find(Boolean) || null };
}
const timeOfWord = (w) => (w.m.kind === 'time' && HOURS[w.m.id]) || SKY_TIME[w.m.id] || null;
const weatherOfWord = (w) => w.m.weather || (w.m.id === 'blizzard' ? 'snow' : /晴れ|快晴/.test(w.word) ? 'clear' : null);
/** その要望が、このカットに効くか */
function inScope(scope, c, total) {
  if (scope === 'all') return true;
  if (scope.startsWith('rest')) return !scope.slice(5).split(',').some((x) => x && inScope(x, c, total));
  if (scope === 'last') return c.lastChorus || (c.kind === 'chorus' && c.onlyChorus);
  if (scope === 'chorus') return c.kind === 'chorus';
  if (scope === 'open') return c.kind === 'intro' || c.start < Math.min(20, total * 0.12);
  if (scope === 'end') return c.kind === 'outro' || c.i === c.count - 1;
  if (scope === 'middle') return c.kind === 'interlude';
  if (scope === 'half1') return c.start < total / 2 - 0.01;
  if (scope === 'half2') return c.start >= total / 2 - 0.01;
  return c.kind === scope;
}

/* ════ 6. カットを決める ════ */
const placeOf = (id) => OWN_PLACES.concat(EXTRAS).find((p) => p.id === id && p.kind === 'place') || W.motifById(id);
/** 「夜の高速道路」を、昼の場面では「高速道路」と呼ぶ */
function placeName(p, time) {
  if (time === 'night') return { ja: p.ja, en: p.en };
  return { ja: p.ja.replace(/^夜の/, ''), en: p.en.replace(/ at night\b/, '').replace(/\bnight /, '') };
}
/** 辞書の決まりに渡す形。車の中のように名前では屋内と分からない場所は、部屋として扱う */
const asPlace = (place) => ({ ja: place.id === 'x-car' ? '部屋' : place.ja, motifs: [place.id === 'x-car' ? Object.assign({}, place, { id: 'free-car' }) : place] });
const inside = (place) => W.isIndoor(asPlace(place));
function lightFor(place, time, weather) {
  if (STAGE_PLACES[place.id]) return STAGE_LIGHT;
  if (PLACE_LIGHT[place.id]) return PLACE_LIGHT[place.id];
  const roof = inside(place);
  if (weather && time !== 'night') return roof ? GRAY_IN : GRAY;
  if (time === 'night' && !roof) {
    if (NIGHT_LIGHT[place.id]) return NIGHT_LIGHT[place.id];
    if (!LAMP_PLACES.has(place.id)) return weather ? NIGHT_CLOUD : MOON;
  }
  return pair(LIGHT[time][roof ? 1 : 0]);
}

/** 主人公になれる人。ほかの登場人物（母・先生など）は、その行のカットにだけ出す */
const CAN_LEAD = /^(girl|boy|schoolgirl|student|woman|man|youngman|traveler|worker|detective|thief|witch|princess|robot|cat|dog)$/;
/**
 * 歌詞から主人公を選ぶ。1回出ただけの猫や上司を、全部のカットの主人公にしない。
 * 題名に出る・サビで「猫が」のように主語になる・別々の区間に2回以上出る、のどれかのときだけ選ぶ。
 */
function heroOfLyrics(cuts, lineInfo, title) {
  const real = (w) => w.m.kind === 'who' && CAN_LEAD.test(w.m.id) && !w.sim && !w.heard && !w.owner;
  const named = findWords(String(title || '')).find((w) => w.m.kind === 'who' && CAN_LEAD.test(w.m.id) && !w.sim);
  const seen = {};
  cuts.forEach((c) => c.lines.forEach((l) => lineInfo(l).words.filter(real).forEach((w) => {
    const s = (seen[w.m.id] = seen[w.m.id] || { w, blocks: new Set(), lines: new Set(), chorus: false });
    s.blocks.add(c.block); s.lines.add(l);
    if (c.kind === 'chorus' && w.leads) s.chorus = true;
  })));
  if (named) return named;
  const list = Object.keys(seen).map((id) => seen[id]).filter((s) => s.chorus || (s.blocks.size >= 2 && s.lines.size >= 2));
  return list.length ? list.sort((a, b) => b.chorus - a.chorus || b.lines.size - a.lines.size)[0].w : null;
}
/** 主語にする英語は、動詞（spreads など）に合わせて1羽・1匹の形にそろえる */
const EN_WHO = { birds: 'the bird', firefly: 'the firefly', animals: 'the forest animal' };
const EN_WORD = [[/黒猫/, 'the black cat'], [/白猫/, 'the white cat'], [/子猫/, 'the kitten'], [/野良猫/, 'the stray cat'], [/白鳥/, 'the swan'], [/つばめ|ツバメ|燕/, 'the swallow'], [/カラス|烏|鴉|crow/i, 'the crow'], [/ハト|鳩/, 'the pigeon'], [/すずめ|スズメ/, 'the sparrow'], [/フクロウ/, 'the owl'], [/小鳥/, 'the little bird']];
const enWho = (m, word) => { const hit = EN_WORD.find(([re]) => re.test(word || '')); return hit ? hit[1] : EN_WHO[m.id] || m.en; };

/** 曲ぜんたいで決めておくこと */
function readSong(cuts, o) {
  const req = readRequest(o.request);
  const style = STYLES[o.style] || STYLES.story;
  const seenLine = {};
  const lineInfo = (text) => { if (!seenLine[text]) { seenLine[text] = Object.assign({ words: findWords(text) }, nounPhrases(text)); } return seenLine[text]; };
  const uniq = [...new Set(cuts.flatMap((c) => c.lines))];
  const all = uniq.flatMap((l) => lineInfo(l).words).filter((w) => !(w.sim && w.m.kind !== 'thing' && w.m.kind !== 'prop'));
  const whole = req.parts.filter((p) => p.scope === 'all');
  const fix = fixedBy(whole.filter((p) => !p.soft));
  const reqPlace = fix.places.length ? { m: fix.places[0] } : null;
  const count = {};
  all.filter((w) => w.m.kind === 'place' && w.m.id !== 'window').forEach((w, i) => { count[w.m.id] = (count[w.m.id] || 0) + 1 + (i ? 0 : 0.5); });
  const lyricPlace = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || (all.some((w) => w.m.id === 'window') ? 'window' : null);
  let place = reqPlace ? reqPlace.m : lyricPlace ? placeOf(lyricPlace) : null;
  const guessedPlace = !place;
  // 場所が書かれていない歌詞では、出てくる物に合う場所を仮に置く
  if (!place) {
    const ids = all.map((w) => w.m.id);
    const near = ids.includes('x-accel') || ids.includes('x-road') || ids.includes('drive') ? 'highway' : ids.includes('x-train') ? 'platform' : ids.includes('x-bench') ? 'park' : ids.includes('x-vending') ? 'road' : ids.includes('x-town') ? 'city' : null;
    place = placeOf(near || style.place);
  }
  const times = {};
  // 時刻は1行に1票。「蛍を追いかけた夜」の1行だけで、曲ぜんたいを夜にしないため
  uniq.forEach((l) => { const vote = {}; lineInfo(l).words.filter((w) => !w.sim).forEach((w) => { const t = timeOfWord(w) || (!w.m.soft && w.m.kind === 'thing' ? w.m.time : null); if (t) vote[t] = Math.max(vote[t] || 0, w.m.kind === 'time' ? 2 : 1); }); Object.keys(vote).forEach((t) => { times[t] = (times[t] || 0) + vote[t]; }); });
  if (place && HOURS[place.time] && times[HOURS[place.time]]) times[HOURS[place.time]] += 0.5;
  const seasons = {};
  all.concat(whole.flatMap((p) => p.words)).forEach((w) => { const s = SEASON[w.m.id] || w.m.season; if (s) seasons[s] = (seasons[s] || 0) + 1; });
  const season = Object.keys(seasons).sort((a, b) => seasons[b] - seasons[a])[0] || null;
  const reqTime = fix.time;
  const mood = whole.map((p) => p.mood).find(Boolean) || moodOf(uniq.join('\n')) || (season === 'summer' ? W.MOODS.find((m) => m.id === 'happy') : null) || W.MOODS.find((m) => m.id === style.mood) || W.MOODS[0];
  const time = reqTime || Object.keys(times).sort((a, b) => times[b] - times[a])[0] || (season === 'summer' ? 'noon' : place.time && HOURS[place.time] ? place.time : /sad|lonely|nostalgic|emo|regret/.test(mood.id) ? 'dusk' : /dark|cool|sexy/.test(mood.id) ? 'night' : 'noon');
  const people = whole.flatMap((p) => p.words).concat(all).filter((w) => w.m.kind === 'who' && !w.sim && !w.heard);
  const lead = people.find((w) => !w.m.partner && !/^(you|couple|family|crowd|friend|birds|gull|butterfly|firefly|cicada|fishes|ghost|animals)$/.test(w.m.id) && whole.some((p) => !p.soft && p.words.includes(w)))
    || heroOfLyrics(cuts, lineInfo, o.title);
  const hero = lead ? { ja: lead.word.length > 1 ? lead.word : lead.m.ja, en: enWho(lead.m, lead.word), creature: !!lead.m.creature, id: lead.m.id } : { ja: '主人公', en: 'the main character', creature: false, id: '' };
  const partner = people.find((w) => w.m.partner || /^(you|couple|friend)$/.test(w.m.id));
  const avoid = req.parts.flatMap((p) => p.avoid.map((a) => ({ scope: p.scope, id: a.m.id, word: a.m.ja, raw: a.word })));
  const look = whole.map((p) => p.look).find(Boolean) || o.look || 'anime';
  return { req, fix, style, styleKey: STYLES[o.style] ? o.style : 'story', kit: KITS[o.style] || null, lineInfo, place, guessedPlace, time, season, mood, hero, partner, avoid, look, ratio: RATIOS.includes(o.ratio) ? o.ratio : RATIOS[0], refColor: o.refColor || null, seed: (o.seed || 0) >>> 0, all, duration: cuts.length ? cuts[cuts.length - 1].end : 0, noPeople: whole.some((p) => p.noPeople) };
}

/** 全体の n 番目までに、share の割合だけ印を付ける。区間の1つ目には必ず付く */
const marked = (n, share) => Math.floor(n * share + 1 - 1e-9) > Math.floor((n - 1) * share + 1 - 1e-9) || n === 0;
/**
 * カットごとの場所・時刻・天気を決める。強い順に、
 *  1. 範囲つきの要望（「サビは海」） 2. 曲ぜんたいの要望（「夜の海で」） 3. スタイルの会場 4. 歌詞 5. 曲の中心の場所
 * 歌詞の場所は、次の場所が出るまで受けつぐ（「ホーム」と歌った次の行もホームにいる）。
 */
function readScenes(cuts, k) {
  let block = -1; let turn = -1; let place = null; let time = null; let weather = null; let n = 0;
  const first = cuts.length ? cuts[0].i : 0;
  const scenes = cuts.map((c) => {
    const words = c.lines.flatMap((l) => k.lineInfo(l).words);
    const real = words.filter((w) => !w.sim);
    const parts = k.req.parts.filter((p) => inScope(p.scope, c, k.duration));
    if (c.block !== block) { block = c.block; turn += 1; n = 0; place = null; time = null; weather = null; } else n += 1;
    const own = real.filter((w) => w.m.kind === 'place');
    // 1行に場所が2つあるときは、曲の中心の場所を優先する（「ホームのベンチ」で公園に飛ばないように）
    const p = own.find((w) => w.m.id === k.place.id) || own[0];
    // 「窓の外は知らない街」は、窓ごしに見るその行だけ。次の行まで窓辺に居つづけない
    const peek = p && p.m.id === 'window' && /窓(?:の外|越し|ごし)|window/i.test(c.lines.join(''));
    if (p && !peek) place = p.m;
    const t = real.map(timeOfWord).find(Boolean);
    if (t) time = t;
    const we = real.map(weatherOfWord).find(Boolean);
    if (we) weather = we;
    const near = parts.filter((x) => x.scope !== 'all'); const local = near.concat(parts.filter((x) => x.scope === 'all'));
    const nw = near.flatMap((x) => x.words);
    const np = nw.find((w) => w.m.kind === 'place');
    const banned = k.avoid.filter((a) => inScope(a.scope, c, k.duration));
    // 「海も入れて」は、場所が歌われていない所と、区間の3つに1つで使う
    const sp = !np && !k.fix.places.length ? parts.filter((x) => x.soft).flatMap((x) => x.words).find((w) => w.m.kind === 'place') : null;
    let here = np ? np.m : k.fix.places.length ? (place && k.fix.places.find((x) => x.id === place.id)) || at(k.fix.places, turn) : sp && turn % 3 === 1 ? sp.m : peek ? p.m : place || k.place;
    let wx = nw.map(weatherOfWord).find(Boolean) || k.fix.weather || weather || null;
    if (wx && !nw.some(weatherOfWord) && !k.fix.weather && (SKY_PLACES[here.id] || (wx === 'snow' && /^(desert|oasis|tropics|island|beach)$/.test(here.id)))) wx = null;
    if (wx === 'clear' || (wx && banned.some((b) => b.id === wx || (wx === 'rain' && /雨/.test(b.raw)) || (wx === 'snow' && /雪/.test(b.raw))))) wx = null;
    let when = nw.map(timeOfWord).find(Boolean) || k.fix.time || time || k.time;
    const kit = k.kit; const edge = c.i === first || c.i === cuts.length - 1;
    const share = kit ? (c.kind === 'interlude' ? Math.max(kit.share[0], 0.75) : kit.share[c.kind === 'chorus' || c.kind === 'post' ? 0 : 1]) : 0;
    const styled = !!kit && (marked(n, share) || (!!kit.hall && edge));
    // 会場へ移るのは、要望欄で場所が決められていないときだけ
    const hall = styled && !!kit.hall && (STAGE_PLACES[here.id] || here.id === kit.hall || (!np && !k.fix.places.length));
    if (hall && !STAGE_PLACES[here.id]) here = STAGE_PLACES[k.place.id] ? k.place : placeOf(kit.hall);
    if (hall && here.id === 'livehouse' && !k.fix.time && !nw.some(timeOfWord)) when = 'night';
    return { words, parts: local, place: here, time: when, weather: SKY_PLACES[here.id] || hall ? null : wx, banned, styled, hall: !!hall };
  });
  // 冒頭と最後は、同じ場所を同じ広さで見せる。最後の場所を要望で決めたときは、そちらに従う
  const a = scenes[0]; const z = scenes[scenes.length - 1];
  if (scenes.length > 1 && a.place.id !== z.place.id && !z.parts.some((p) => p.scope !== 'all' && p.words.some((w) => w.m.kind === 'place'))) {
    const askedFirst = a.parts.some((p) => p.scope !== 'all' && p.words.some((w) => w.m.kind === 'place'));
    if (!askedFirst) { z.place = a.place; z.hall = a.hall; z.styled = a.styled; if (a.hall) z.time = a.time; if (SKY_PLACES[z.place.id]) z.weather = null; }
  }
  return scenes;
}

/** 道のある場所と、地平線まで見わたせる場所。駅のホームに曲がり角や地平線を出さないため */
const STREETS = new Set('city downtown alley crossing shotengai footbridge road busstop railcrossing parking konbini bridge riverside village eurocity bigcity futurecity harbor park schoolyard onsen ricefield highway shrine ruins oldhome'.split(' '));
const GROUNDS = new Set('forest deepforest meadow flowerfield mountain garden bamboo graveyard mansion castle northland battlefield sportsday'.split(' '));
const OPENS = new Set('sea beach breakwater lighthouse island lake mountain meadow flowerfield ricefield desert snowfield highway road rooftop riverside ship northland tropics bridge harbor battlefield abovecloud oasis'.split(' '));
const SEASIDE = new Set('sea beach breakwater lighthouse island harbor ship tropics underwater sunkencity'.split(' '));
const RIVERS = new Set('riverside bridge waterfall lake onsen village'.split(' '));
/** 晴れた昼にしか見えないもの */
const DAY_ONLY = /青い空|青空|日なた|日だまり|日光|日ざし|木もれ日|木漏れ日|飛行機雲|入道雲|午後|昼の光|雲の影|虹|ひまわり/;
const SUNNY = /太陽|まぶし(?:い|そう)/;
const SEA_LINE = /波打ち際|白い波|波の|来た波|沖の|水平線|砂をなで|貝がら|潮|波が|海(?!の家|の向こうの|外)|防波堤|船/;
const NOT_WAVE = /草の波|光の波|人の波|人波|波のように|波うつ|雲の海|電波/;
const IN_WATER = /水の中|水中|泳|ひとかき|もぐ|潜/;
const NOT_IN_WATER = /絵の具|グラス|びん|袋|コップ|水そう|空中|つけた/;
/** 人のいないカットに、だれかの姿が入ってしまう文 */
const CROWD = /人たち|客席|観客|後ろ姿|友だち|だれか(?!の)|親子|子ども|手と手|足もとに、光が走る|置かれた手|人影|ダンサー/;
const okFor = (k, s) => (line) => {
  const own = s.place.cuts.includes(line) || s.place.acts.includes(line);
  const roof = inside(s.place);
  if (line.when === 'inside' && !roof) return false;
  // 屋根の下では、空や道の絵は窓ごしの場所だけ
  if (roof && !own && !/窓/.test(line.ja) && !/^(window|trainride|x-car|nightbus|bus)$/.test(s.place.id) && /夜空|空いっぱい|空を|空へ|空から|星が|月が|月の|山の|雲が|雲を|屋根/.test(line.ja)) return false;
  if (roof && !own && !line.kit && /塀|足跡|道路|地面|砂(?!時計)|角を|石段|乗りこむ/.test(line.ja)) return false;
  if (!roof && !own && !line.kit && /吊るした|鏡の前|壁の時計/.test(line.ja)) return false;
  if (!own && /駅の|ホームに|改札|線路|つり革/.test(line.ja) && !/^(station|platform|trainride|railcrossing)$/.test(s.place.id)) return false;
  if (line.when === 'outside' && roof) return false;
  if ((DAY_ONLY.test(line.ja) && !/^(noon|morning)$/.test(s.time)) || (SUNNY.test(line.ja) && s.time === 'night')) return false;
  if (s.weather && (DAY_ONLY.test(line.ja) || SUNNY.test(line.ja))) return false;
  if (!own && SEA_LINE.test(line.ja) && !NOT_WAVE.test(line.ja) && !SEASIDE.has(s.place.id) && !(/波が|船/.test(line.ja) && WATERY.test(s.place.id))) return false;
  if (!own && IN_WATER.test(line.ja) && !NOT_IN_WATER.test(line.ja) && !WATERY.test(s.place.id)) return false;
  if (!own && /川の|川面|川へ|橋の下|岸に/.test(line.ja) && !RIVERS.has(s.place.id)) return false;
  if ((k.noPeople || s.parts.some((p) => p.noPeople)) && CROWD.test(line.ja)) return false;
  if (!own && /曲がり角|角を|道の|道が|道路|電線|街灯|塀|信号/.test(line.ja) && !STREETS.has(s.place.id)) return false;
  if (!own && /落ち葉|草の先|道を|木の葉|木漏れ日/.test(line.ja) && !STREETS.has(s.place.id) && !GROUNDS.has(s.place.id)) return false;
  if (!own && /地平|水平線/.test(line.ja) && !OPENS.has(s.place.id)) return false;
  if (!own && /高い塔/.test(line.ja) && !/^(church|castle|eurocity|city|downtown|village|bigcity|ruins|mansion)$/.test(s.place.id)) return false;
  if (W.offHours(line.ja, s.time)) return false;
  if (/朝日|朝もや|朝の/.test(line.ja) && !/^(dawn|morning)$/.test(s.time)) return false;
  if (/夕日|夕焼け|夕暮れ/.test(line.ja) && s.time !== 'dusk') return false;
  if (s.time !== 'night' && /夜(?!明け)|花火|星|月明か|ネオン/.test(line.ja)) return false;
  if (/手すり|曲がり角|道の|道が|電線|地平|水平線|並木|街灯|落ち葉|砂|草の先/.test(line.ja) && roof) return false;
  // 音や匂いだけの文は、絵にならない
  if (/足音|物音|聞こえ|匂い|香り/.test(line.ja)) return false;
  if (ROOFED.test(line.ja) && !roof) return false;
  if (line.when === 'night' && s.time !== 'night') return false;
  if (line.when === 'day' && s.time !== 'noon' && s.time !== 'morning') return false;
  if (line.when === 'rain' && s.weather !== 'rain') return false;
  if (line.when === 'snow' && s.weather !== 'snow') return false;
  if (s.weather !== 'rain' && /雨|傘|水たまり/.test(line.ja)) return false;
  if (k.season === 'summer' && /雪|こたつ|マフラー|白い息|湯気|暖炉/.test(line.ja)) return false;
  if (k.season === 'winter' && /セミ|日焼け|かき氷|入道雲|風鈴/.test(line.ja)) return false;
  if (s.banned.some((b) => line.ja.includes(b.raw) || (b.word && line.ja.includes(b.word)))) return false;
  // スタイルの絵は、屋内・屋外の印を付けてあるので、置き場所の決まりは当てない
  if (line.kit) return true;
  return W.suits({ ja: line.ja, en: line.en }, asPlace(s.place)) || s.place.cuts.includes(line) || s.place.acts.includes(line);
};

/** 画面に出す人の呼び名。「カラス」と歌っていたら、鳥ではなくカラスと書く */
function whoOf(motif, word) {
  if (motif.id === 'you') return { ja: '相手の人', en: 'the other person' };
  return { ja: motif.creature && /[ぁ-んァ-ヶ一-龯]/.test(word || '') ? word : motif.ja, en: enWho(motif, word) };
}
/** 「鳥が、枝から飛び立つ」を「カラスが、枝から飛び立つ」に直す。英語も同じ名前にできるときだけ */
function rename(line, motif, name) {
  if (name.ja === motif.ja || !line.ja.includes(motif.ja) || !EN_WORD.some(([, en]) => en === name.en)) return line;
  const old = EN_WHO[motif.id] || motif.en; const noun = old.replace(/^the /, ''); const now = name.en.replace(/^the /, '');
  const re = new RegExp('\\b(a|an|the|one)\\s+' + noun + '\\b');
  return re.test(line.en) ? { ja: line.ja.replace(motif.ja, name.ja), en: line.en.replace(re, (_, x) => (/^an?$/.test(x) ? (/^[aeiou]/.test(now) ? 'an ' : 'a ') : x + ' ') + now), when: line.when } : line;
}
/** 動物にもできる動きか。手や道具を使う動き、服や髪の話は外す */
const PAWS_NO = /最後の形|片足|歩幅|浅く|改札|手(?!前)|指|腕|ひじ|肩|こぶし|本|ページ|自転車|トランク|ギター|楽器|髪|服|シャツ|そで|えり|ポケット|びん|カップ|グラス|コーヒー|鍵|写真|手紙|便せん|電話|スマホ|携帯|画面|傘|靴|はだし|歌|声|ほほえ|笑|しゃが|涙|ボタン|つぶや|口|背負|かばん|荷物|布|帽子|切符|椅子|イヤホン|サングラス|ひざ|ほお|まくら|席|運転|扉|ドア|踊|ダンス|リズム|まゆ|うなず|読|開け|腰かけ|かかえ|拾|投げ|つか|にぎ|押す|持つ/;
const PAWS_OK = /歩|走|かけ|見上げ|見[るてつ]|ながめ|のぞ|立ち止ま|止まる|横切|眠|のびを|座|丸くな|ふり返|ふり向|通り|目を|顔を上げ|進む|しっぽ|耳|鳴|羽|飛|泳|跳|とび|首をかしげ|吠|現れ|浮/;
const creatureCan = (ja) => PAWS_OK.test(ja) && !PAWS_NO.test(ja);
const LAND = /^(cat|dog|fox|rabbit|bear)$/;
/** そのスタイルらしい絵を候補に足す。印の付いたカット（s.styled）では、歌詞の絵より先に選ばれる */
function styleLines(kit, s, still, human, add, c) {
  const w = s.styled ? 8 : 0.4;
  const thing = s.words.map((f) => f.m).find((m) => /^(thing|prop)$/.test(m.kind) && !/^x-(sky|road|town|hand|eyes|back|summer|sunburn|seat|wall|chime)$/.test(m.id)) || { ja: '椅子', en: 'the chair' };
  const spot = placeName(s.place, s.time);
  const fill = (l) => (/\{/.test(l.ja) ? { ja: l.ja.replace('{t}', thing.ja).replace('{p}', spot.ja), en: l.en.replace('{t}', thing.en).replace('{b}', thing.en.replace(/^the /, '')).replace('{p}', spot.en), when: l.when } : l);
  const put = (list, lines, o) => lines.forEach((l, j) => add(list, Object.assign({}, fill(l), { kit: true }), w, Object.assign({ id: 'kit' + o + j, kit: true, who: l.who || null }, /踊|回る|ふみこ|伸び上が|ステップ|跳ね/.test(l.ja) ? { big: true } : {}, /歌|声を張/.test(l.ja) ? { sing: true } : {})));
  if (s.hall) { put(still, kit.still || [], 'h'); put(human, kit.human || [], 'p'); }
  // 要望で野外などに決まっているときも、演奏と歌は見せられる
  put(still, kit.anyStill, 's'); put(human, kit.anyHuman, 'a');
}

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
    // 動物に、手を使う動きや本・自転車を当てない
    if (list === human && (o.who ? o.animal : k.hero.creature) && !creatureCan(line.ja)) return;
    list.push(Object.assign({ ja: line.ja, en: line.en, key: line.ja, w }, o, o.kit ? { key: line.ja } : null));
  };
  // 「少女は祈りを捧げる」の祈る人は、主人公ではなく少女
  const lead = s.words.find((f) => f.m.kind === 'who' && f.leads && !f.sim && !f.heard && f.m.id !== k.hero.id);
  const actor = lead ? whoOf(lead.m, lead.word) : null; const actorBeast = !!(lead && lead.m.creature);
  const from = (motif, word, w, near) => {
    // 場所の言葉は、いまいる場所のカットだけを使う。ほかの場所の絵が急に混ざらないようにする
    if (motif.kind === 'place' && motif.id !== s.place.id) return;
    const o = { word, id: motif.id, thing: motif, near };
    const name = motif.kind === 'who' ? whoOf(motif, word) : null;
    motif.cuts.forEach((l) => add(still, name && motif.creature ? rename(l, motif, name) : dress(l, motif, near ? [] : nouns), w, Object.assign({}, o, { key: l.ja })));
    const who = motif.kind === 'who' ? (motif.id !== k.hero.id ? name : null) : motif.kind === 'act' && !near ? actor : null;
    if (!(who && /^(crowd|family|animals)$/.test(motif.id))) motif.acts.forEach((l) => add(human, dress(l, motif, near ? [] : nouns), w + (motif.kind === 'act' ? 0.4 : 0) + (motif.big ? (c.kind === 'chorus' ? 0.6 : -0.5) : 0), Object.assign({}, o, { key: l.ja, who, animal: !!((motif.creature || (motif.kind === 'act' && actorBeast)) && who) })));
  };
  // 会場のカットは、歌詞の物よりも演奏と客席を先に見せる
  const off = s.hall ? 3 : 0;
  // 声や話だけの人（「犬の鳴き声」）と、たとえの人（「猫みたい」）は、画面に出さない
  const shown = (f) => !(f.m.kind === 'who' && (f.sim || f.heard)) && !(f.sim && f.m.kind === 'act');
  // 場所はどのカットにも写るので、「縁側で猫があくび」の行では、縁側の床より猫を先に見せる
  const seen = s.words.filter(shown).some((f) => /^(who|thing|prop|nature)$/.test(f.m.kind));
  s.words.filter(shown).forEach((f) => from(f.m, f.word, (f.m.kind === 'place' && seen ? 4.6 : f.m.kind === 'idea' ? 5.4 : f.m.kind === 'time' ? 4.2 : f.sim ? 4.4 : 6) - off, false));
  if (actorBeast && s.words.some((f) => f.m.id === 'sleep')) add(still, { ja: actor.ja + 'が、丸くなって眠っている', en: actor.en + ' sleeps, curled up' }, 7 - off, { id: lead.m.id, word: lead.word, thing: lead.m });
  // どこにでもいられる動きも用意して、置き場所の決まりで絵が残らないときも、歌った動物は必ず見せる
  s.words.filter((f) => shown(f) && f.m.creature && LAND.test(f.m.id)).forEach((f) => {
    const n = whoOf(f.m, f.word); const o = { id: f.m.id, word: f.word, thing: f.m };
    const yawn = /あくび|yawn/i.test(c.lines.join(' '));
    if (yawn) add(still, { ja: n.ja + 'が、大きくあくびをする', en: n.en + ' gives a big yawn' }, 7 - off, o);
    add(still, { ja: n.ja + 'が、耳を動かして、こちらを見る', en: n.en + ' twitches its ears and looks this way' }, 5.7 - off, o);
  });
  if (k.kit) styleLines(k.kit, s, still, human, add, c);
  // 辞書にカットが無い物は、歌詞の言い方のまま大きく映す
  nouns.filter((n) => n.known && !NOT_A_THING.test(n.head) && !W.motifById(n.id || '-') && !s.words.some((f) => n.head.includes(f.word) || f.word.includes(n.head)))
    .forEach((n) => plainCuts(n).forEach((l) => add(still, l, 5 - off, { word: n.head, id: 'n-' + n.head, thing: { ja: n.ja, en: n.en, kind: 'thing' } })));
  infos.flatMap((x) => x.clauses).forEach((cl) => {
    const d = cl.def;
    const subject = cl.args.find((a) => /^(が|は|も)$/.test(a.particle) && a.kind === 'who' && a.motif);
    const motif = subject && (W.motifById(subject.motif.id || subject.motif));
    const o = { word: cl.raw || cl.plain, id: 'v-' + d.id, verb: true, who: motif && motif.id !== k.hero.id ? whoOf(motif, subject.head) : null, animal: !!(motif && motif.creature) };
    d.before.concat(d.alts, d.after).forEach((l) => {
      const line = { ja: l.ja.replace(/\{B\}/g, '相手').replace(/\{A\}/g, '相手'), en: l.en.replace(/\{B\}/g, 'the other person').replace(/\{A\}/g, 'the other person') };
      if (/[{}]/.test(line.ja + line.en)) return;
      if (l.role === 'A') add(human, line, /相手/.test(line.ja) && !k.partner ? 0 : 5.6 - off, Object.assign({}, o, { key: l.ja }));
      else if (l.role === '-') add(still, line, k.partner || !/ふたつの/.test(line.ja) ? 5 - off : 0, Object.assign({}, o, { key: l.ja }));
    });
  });
  // 要望欄に書かれた物や人
  s.parts.forEach((p) => p.words.forEach((f) => { if (f.m.kind !== 'time') from(f.m, f.word, p.scope === 'all' ? 3.4 + (c.i % 5 === 2 ? 3 : 0) : 7, true); }));
  if (s.parts.some((p) => p.sing) || (k.style.sing && c.lines.length)) SING.forEach((l) => add(human, l, s.parts.some((p) => p.sing) ? 5 : c.kind === 'chorus' ? 4.6 : 3, { id: 'sing', sing: true }));
  // 同じ区切りのほかの行の言葉。1行の言葉が少ないカットや、行の途中で切ったカットに使う
  section.filter(shown).forEach((f) => { if (!s.words.includes(f)) from(f.m, f.word, 2.8, true); });
  from(s.place, '', 2.6, true);
  k.all.filter(shown).forEach((f) => { if (f.m.kind !== 'time' && !s.words.includes(f)) from(f.m, f.word, 1.7, true); });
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
    placeId: s.place.id, place, time: s.time, weather: s.weather, light, color, tone: power > 0 ? pair('明るい所と暗い所の差を大きく、動きの途中をとらえる|strong contrast, caught in the middle of the movement') : power < 0 ? pair('動きは小さく、まわりを広く空ける|small movement with plenty of empty space') : pair(s.hall ? k.kit.tone : k.style.tone), power, comp, cam, ending,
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
/** 手や体の注意は、人のいるカットだけに出す（だれもいないマイクに「片手で持たせます」と言わない） */
const BODY_CAUTION = /指が|指は|ペダル|体が重なる/;
function cautionOf(ja, human) { const c = CAUTIONS.find(([re, text]) => re.test(ja) && (human || !BODY_CAUTION.test(text) || /弾|たた|手元|手もと/.test(ja))); return c ? c[1] : ''; }

/* ════ 7. プロンプトを書く ════ */
const WEATHER = { rain: pair('雨が降っている|it is raining'), snow: pair('雪が静かに降っている|snow is falling softly') };
const WEATHER_IN = { rain: pair('窓の外で雨が降っている|rain is falling outside the window'), snow: pair('窓の外で雪が静かに降っている|snow is falling softly outside the window') };
const weatherLine = (c) => (c.weather ? (inside(placeOf(c.placeId) || { id: 'free', ja: c.place.ja }) ? WEATHER_IN : WEATHER)[c.weather] : null);
const showsPeople = (c) => c.human || PEOPLE.test(c.ja);
const join = (list, sep) => list.filter(Boolean).join(sep);
const starry = (s) => (/光の点|小さな点/.test(s) ? s : s.replace(/星空/g, '小さな光の点が広がる夜空').replace(/星が/g, '小さな光の点のような星が'));

/** 画像AI用。そのカットの最初の1枚 */
const treat = (c, to, lang) => (c.treats || []).filter((t) => t[2] === to && t[0] !== 'bokeh').map((t) => (lang === 'en' ? cap(t[3].en) : t[3].ja));
function imagePrompt(c) {
  const comp = COMPS[c.comp]; const lens = LENS[(c.treats || []).some((t) => t[0] === 'bokeh') && comp.lens === 'normal' ? 'close' : comp.lens]; const look = LOOKS[c.look] || LOOKS.none; const t = pair(TIME_NAME[c.time]);
  const w = weatherLine(c);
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
  const look = LOOKS[c.look] || LOOKS.none; const t = pair(TIME_NAME[c.time]); const w = weatherLine(c);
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
  const cam = CAMS[c.cam]; const w = weatherLine(c);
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

/** 要望の1つ分が、実際に何カットに入ったか。画面で「使いました」と言うのは、入ったことを数えてからにする */
function countPart(p, song, cuts) {
  const env = []; const pick = [];
  p.words.forEach((w) => {
    const t = timeOfWord(w); const wx = weatherOfWord(w);
    if (w.m.kind === 'place') env.push(['place', (c) => c.placeId === w.m.id]);
    else if (w.m.kind === 'time' && t) env.push(['time', (c) => c.time === t]);
    else if (wx) env.push(['weather', (c) => (wx === 'clear' ? !c.weather : c.weather === wx) || c.ja.includes(w.word)]);
    else if (w.m.kind !== 'time') pick.push([w, (c) => c.thingId === w.m.id || c.ja.includes(w.word) || c.ja.includes(w.m.ja) || (w.m.kind === 'who' && c.human && song.hero.id === w.m.id && c.who.ja === song.hero.ja)]);
  });
  const mine = cuts.filter((c) => inScope(p.scope, c, song.duration));
  // 場所は、どれか1つに当たればよい（「海と山で」）
  const kinds = [...new Set(env.map((e) => e[0]))];
  const fits = kinds.length ? mine.filter((c) => kinds.every((x) => env.some((e) => e[0] === x && e[1](c)))) : [];
  const drawn = pick.map(([w, f]) => ({ w, n: mine.filter(f).length }));
  const things = pick.length ? mine.filter((c) => pick.some(([, f]) => f(c))) : [];
  // 色・カメラ・雰囲気など、絵の中身ではない頼みは、範囲のカット全部の文に入る
  const other = !!(p.avoid.length || p.noPeople || p.look || p.cam || p.size || p.treats || p.light || p.comp || p.sing || p.power || p.mood || p.color);
  return { n: kinds.length ? fits.length : things.length || (other ? mine.length : 0), of: mine.length, missing: drawn.filter((d) => !d.n && !other).map((d) => d.w.word) };
}
/**
 * 要望欄で使えた言葉（入ったカットの数つき）と、使えなかった言葉。
 * 返すもの：{ used:[{ text, n, of }], tips:[画面に出す文] }
 */
function requestReport(song, cuts) {
  const list = cuts || [];
  const tips = song.req.notes.slice();
  const music = song.req.unused.filter((u) => u.why === 'music').map((u) => '「' + u.text + '」');
  const other = song.req.unused.filter((u) => u.why === 'unknown').map((u) => '「' + u.text + '」');
  const NAMES = { last: '最後のサビ', chorus: 'サビ', middle: '間奏', verse: 'Aメロ', pre: 'Bメロ', bridge: 'ブリッジ' };
  const lost = [...new Set(song.req.parts.filter((p) => NAMES[p.scope] && !list.some((c) => inScope(p.scope, c, song.duration))).map((p) => p.scope))];
  if (list.length && lost.length) tips.push('要望欄に「' + lost.map((x) => NAMES[x]).join('・') + '」とありますが、歌詞のどこがそれに当たるか分かりませんでした。歌詞に [サビ] のような見出しを入れると反映できます。');
  const byText = {};
  song.req.parts.filter((p) => !lost.includes(p.scope)).forEach((p) => { const x = countPart(p, song, list); const b = (byText[p.text] = byText[p.text] || { text: p.text, n: 0, of: 0, missing: [] }); b.n += x.n; b.of += x.of; b.missing.push(...x.missing); });
  const all = Object.keys(byText).map((t) => byText[t]);
  const used = all.filter((x) => x.n > 0).map((x) => ({ text: x.text, n: x.n, of: x.of }));
  const none = all.filter((x) => !x.n).map((x) => '「' + x.text + '」');
  const missing = [...new Set(all.filter((x) => x.n > 0).flatMap((x) => x.missing))];
  if (list.length && none.length) tips.push('要望欄の' + none.join('') + 'は、いまの場所や時刻に合う絵がなく、どのカットにも入っていません。カットごとの「直す」で書きかえるか、「サビは花火」のように使う所を書いてください。');
  if (list.length && missing.length) tips.push('要望欄の' + missing.map((x) => '「' + x + '」').join('') + 'は、どのカットの絵にも出ていません。使うカットを決めて、絵の文に書き足してください。');
  if (music.length) tips.push('要望欄の' + music.join('') + 'は曲調の言葉なので、絵には使っていません。');
  song.req.unused.filter((u) => u.why === 'free').forEach((u) => tips.push('要望欄の「' + u.text + '」のとおり、主人公が男性か女性かは決めていません。人物の参照画像で決めてください。'));
  if (other.length) tips.push('要望欄の' + other.join('') + 'は、絵にする方法が見つからず使っていません。場所・時間・天気・物・人・動きの言葉で書くと反映できます。');
  if (song.guessedPlace) tips.push('歌詞と要望欄に場所が出てこないので、「' + placeName(song.place, song.time).ja + '」を仮に置きました。要望欄に「海辺」「教室」のように書くと変わります。');
  return { used, tips };
}

return { design, retake, outline, readRequest, requestReport, imagePrompt, backgroundPrompt, motionPrompt, findWords, COMPS, CAMS, LENS, LOOKS, RATIOS, STYLES, RETAKES, TREATS, TIME_NAME, CAUTIONS };
});
