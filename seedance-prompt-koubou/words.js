/* ============================================================
   シーダンス2.5 プロンプト工房 ── 言葉の見つけ方

   以前は「文の中にその文字が含まれるか」だけで探していたので、
   「パンを食べる」「寄り添う」「引き出し」「最高気温」のような
   ふつうの日本語を、カメラの動きや曖昧な言葉と読み違えていた。
   ここでは
     1. 先に「紛れやすいが関係ない言葉」を抜き（SAFE_WORDS）
     2. 前後の言葉まで見て探す
   の順にしている。直すときは tests/words.test.mjs に例を足してから。
   ============================================================ */
"use strict";

/* 探す前に抜いておく言葉。探したい語の一部を含むが、意味が違うもの */
const SAFE_WORDS = {
  camera: /カメラ(?:目線|マン|屋|バッグ)|カメラ(?:を|の?レンズを)(?:手に|首に|持|構え|向け|置|下げ|提げ|しまう)[^。、]*|(?:引き|抱き|取り|吸い|手繰り|たぐり|押し|打ち|呼び)寄せ|(?:駆け|立ち)寄|寄り(?:添|かか|道)|引き(?:出し|戸|金)/g,
  vague: /最高(?:気温|裁|峰|潮|速|齢|級|値|点|額|記録)|(?:きれい|綺麗)に(?:並|折|畳|たた|片付|片づ|揃|そろ|拭|ふ|磨|洗)|美しが丘|(?:すごい|凄い|スゴい)(?:勢い|速さ|スピード)|epicent(?:er|re)/gi,
  speech: /電話し|昔話|言い伝え|(?:朝|夜|春|夏|秋|冬|時|始まり|終わり|開始|夜明け)を告げ|会話(?:の|も|が|は)?(?:ない|なく|なし|無い|無く|無し)|(?:言い争|話し?|しゃべ|喋|叫|ささや|囁)[^。、]{0,3}?声[^。、]{0,12}?(?:聞こえ|響|漏れ|もれ)/g,
  emotion: /大切な|焦点|焦げ|驚くほど|喜劇/g,
  action: /顔立ち|目鼻立ち|気持ち|夕立ち|面持ち|手持ち|身の回り|旅立ち|水回り|一回り|立ち姿|立ち止ま|目立|渡し船|hand-?(?:drawn|held)|close-?up/gi,
  sing: /歌(?:詞|舞伎|碑|集|謡|姫|人|手)|(?:歌|唄)(?:わない|っていない|ってない|わず)|singer|sing(?:le|ular)/gi
};

function stripSafe(text, kind) {
  const re = SAFE_WORDS[kind];
  return re ? String(text || "").replace(re, "　") : String(text || "");
}

/* ---------- カメラの動き ----------
   move＝動きの種類。選んだカメラと同じ種類なら「2つ目の動き」には数えない。
   sure＝はっきりカメラの話だと分かる書き方。
         人の動作かもしれない書き方（「背後に回り込む」など）は sure:false にして、止めずに注意だけ出す。 */
const CAMERA_RULES = [
  { move: "in", sure: true, label: "寄る",
    re: /ドリー ?イン|ズーム ?(?:イン|アップ)|(?:カメラ|画面|視点)(?!に|の)[^。、]{0,10}?(?:寄(?:る|り|って|せ)|近づ)|\b(?:dolly|dollies|push(?:es|ing)?|zoom(?:s|ing)?)[- ]in\b/i },
  { move: "out", sure: true, label: "引く",
    re: /ドリー ?(?:アウト|バック)|ズーム ?アウト|(?:カメラ|画面|視点)(?!に|の)[^。、]{0,10}?(?:引(?:く|き|い)|離れ|遠ざか)|\b(?:dolly|dollies|zoom(?:s|ing)?)[- ]out\b|\bcamera (?:\w+ly )?pulls? (?:out|back)\b/i },
  { move: "zoom", sure: true, label: "ズーム",
    re: /ズーム(?! ?(?:イン|アップ|アウト|会議|ミーティング|レンズ|で(?:話|会)))|\bcamera zooms?\b(?! (?:in|out))/i },
  { move: "pan", sure: true, label: "パン",
    re: /(?:カメラ|画面|視点)[^。、]{0,12}?パン(?:する|し(?:て|な|、|$)|で|。|、|$)|(?:左|右|上|下|横)(?:へ|に|から|方向へ|方向に)(?:ゆっくり|素早く|すばやく|大きく)?パン(?:する|し(?:て|な|、|$)|。|$)|(?:ゆっくり|素早く|すばやく|高速で?)パン(?:する|し(?:て|な|、|$)|で|。|$)|パン(?:アップ|ダウン|ショット)|\bwhip[- ]pans?\b|\bcamera pans?\b|\bpan(?:s|ning)? (?:left|right|across)\b/i },
  { move: "tilt", sure: true, label: "ティルト",
    re: /ティルト|\bcamera tilts?\b|\btilt(?:s|ing)? (?:up|down)\b(?! (?:her|his|their))/i },
  { move: "crane", sure: true, label: "クレーン",
    re: /クレーン ?(?:アップ|ダウン|ショット|カメラ)|クレーンで(?:上|下|撮)|(?:カメラ|視点)(?!に|の)[^。、]{0,10}?(?:上昇|下降)|\bcrane (?:up|down|shot)\b/i },
  { move: "arc", sure: true, label: "回り込む",
    re: /(?:カメラ|視点)(?!に|の)[^。、]{0,12}?(?:回り込|まわり込|旋回|一周|ぐるっと|ぐるりと|(?:まわ|周)りを[^。、]{0,5}?(?:回|まわ))|\b(?:arc|orbit) shot\b|\bcamera\b[^.。\n]{0,40}?\b(?:arcs|orbits)\b|\barc (?:left|right)\b/i },
  { move: "arc", sure: false, label: "回り込む", re: /回り込(?:む|み|んで)/ },
  { move: "truck", sure: true, label: "平行移動",
    re: /(?:カメラ|視点)(?!に|の)[^。、]{0,10}?(?:平行移動|横移動|横に動)|\bcamera trucks?\b|\btrucking shot\b/i },
  { move: "track", sure: true, label: "追う",
    re: /(?:カメラ|視点)(?!に|の)[^。、]{0,12}?(?:追(?:う|い|って)|追従|ついて(?:いく|行く))|\btracking shot\b|\bcamera (?:tracks|follows)\b/i },
  { move: "track", sure: false, label: "追従", re: /追従/ },
  { move: "aerial", sure: true, label: "空撮",
    re: /空撮|ドローン(?:で|の)(?:撮|映像|視点)|\baerial (?:shot|view)\b|\bdrone shot\b/i },
  { move: "handheld", sure: false, label: "手持ち",
    re: /手持ち(?:カメラ|撮影|風|で(?:撮|追))|\bhandheld (?:camera|shot)\b/i },
  { move: "focus", sure: true, label: "ピント送り",
    re: /ラック ?フォーカス|ピント(?:送り|が[^。、]{0,12}?移)|\brack focus\b/i }
];

/* プルダウンで選んだカメラが、どの種類の動きにあたるか（固定は動きに数えない） */
const MOVE_FAMILY = {
  "dolly in": "in", "dolly out": "out", "truck left": "truck", "truck right": "truck",
  "pan left": "pan", "pan right": "pan", "tilt up": "tilt", "tilt down": "tilt",
  "crane up": "crane", "crane down": "crane", "arc left": "arc", "arc right": "arc",
  "tracking": "track", "handheld": "handheld", "aerial": "aerial", "rack focus": "focus"
};

/* 本文とプルダウンを合わせて、カメラの動きがいくつあるか。
   戻り値：{ moves:[{move,label,sure}], sure:はっきり2つ以上か } */
function cameraMoves(text, selected) {
  const t = stripSafe(text, "camera");
  const found = [];
  CAMERA_RULES.forEach(r => {
    if (!r.re.test(t)) return;
    const same = found.find(f => f.move === r.move);
    if (same) { same.sure = same.sure || r.sure; return; }
    found.push({ move: r.move, label: r.label, sure: r.sure });
  });
  const fam = MOVE_FAMILY[selected];
  if (fam && !found.some(f => f.move === fam)) {
    found.unshift({ move: fam, label: "選んだカメラ", sure: true, selected: true });
  }
  return { moves: found, sure: found.filter(m => m.sure).length >= 2 };
}

/* ---------- 歌うカット ---------- */
const SING_RE = /歌(?:う|い|っ|え|お|わ|声|唱)|唄(?:う|い|っ)|口ずさ|熱唱|ハミング|口パク|リップシンク|\bsing(?:s|ing)?\b|\blip[- ]?sync/i;
function mentionsSinging(text) {
  return SING_RE.test(stripSafe(text, "sing"));
}

/* ---------- 発話（せりふの文言が決まっていないと、AIが勝手に作る） ---------- */
const SPEECH_RE = /言(?:う|い|っ|え)|話(?:す|し)|告げ(?:る|て|た)|叫(?:ぶ|び|ん)|呟|つぶや|返事をす|呼びか|声をかけ|会話|述べ|尋ね|聞き返|セリフ|せりふ|台詞|しゃべ|喋|囁|ささや|問いか|挨拶|あいさつ|\b(?:says?|said|speaks?|speaking|shouts?|whispers?|tells|talks?|talking)\b/i;
function mentionsSpeech(text) {
  return SPEECH_RE.test(stripSafe(text, "speech"));
}

/* ---------- 曖昧な言葉 → 具体化のヒント ---------- */
const VAGUE_WORDS = [
  { l: "素敵",       re: /素敵|すてき|ステキ/,         hint: "何がどう素敵かを、光・色・表情で書く（例：頬に夕日が当たり、目を細めて笑う）" },
  { l: "かっこいい", re: /かっこい|カッコい|格好いい/, hint: "輪郭・角度・光の当たり方に置き換える（例：逆光で輪郭だけが光る）" },
  { l: "すごい",     re: /すごい|凄い|スゴい/,         hint: "大きさ・速さ・数に置き換える（例：画面いっぱいに花火が3発ひらく）" },
  { l: "きれい",     re: /綺麗|きれい|キレイ/,         hint: "見える要素に置き換える（例：水面に街の灯りが細かく反射する）" },
  { l: "美しい",     re: /美し/,                       hint: "光と色の組み合わせに置き換える（例：紫からオレンジへ変わる空）" },
  { l: "感動的",     re: /感動的/,                     hint: "気持ちではなく、目・呼吸・手の動きの変化で書く" },
  { l: "最高",       re: /最高/,                       hint: "評価の言葉は絵になりません。見える要素に置き換える" },
  { l: "おしゃれ",   re: /おしゃれ|オシャレ|お洒落/,   hint: "年代・素材・配色に置き換える（例：70年代の喫茶店、真鍮とくすんだ緑）" },
  { l: "いい感じ",   re: /いい感じ|良い感じ/,          hint: "どんな光・色・動きなら「いい感じ」かを1つ書く" },
  { l: "epic など",  re: /\b(?:epic|amazing|stunning|awesome|beautiful|gorgeous)\b/i, hint: "評価の言葉は絵になりません。光・大きさ・質感に置き換える" },
  { l: "ドラマチック", re: /\bdramatic\b|ドラマチック|ドラマティック/i, hint: "影の落ち方・カメラの低さなどで書く（例：下からの光で影が天井まで伸びる）" }
];
function vagueWords(text) {
  const t = stripSafe(text, "vague");
  return VAGUE_WORDS.filter(v => v.re.test(t));
}

/* ---------- 動作（1カットの詰め込みを見つける）。活用が違っても1つと数える ---------- */
const ACTION_RULES = [
  ["歩く", /歩(?:く|き|い)|\bwalk/i], ["走る", /走(?:る|り|っ)|駆け|\bruns?\b|\brunning\b/i],
  ["座る", /座(?:る|り|っ)|腰(?:を下ろ|かけ)|\bsits?\b/i], ["立つ", /立(?:つ|っ|ち)|\bstands? up\b/i],
  ["振り向く", /振り(?:向|返)|\bturns? (?:around|back|to)\b/i], ["持ち上げる", /持ち上げ|\blifts?\b/i],
  ["置く", /置(?:く|き|い)/], ["開ける", /開け|開(?:く|き|い)|\bopens\b/i],
  ["閉める", /閉め|閉じ|\bcloses\b/i], ["笑う", /笑(?:う|い|っ)|微笑|ほほえ|\bsmiles?\b/i],
  ["泣く", /泣(?:く|き|い)|\bcries\b|\bcrying\b/i], ["渡す", /渡(?:す|し)|\bhands (?:over|him|her|it)\b/i],
  ["受け取る", /受け取/], ["見上げる", /見上げ|仰ぐ|仰い/], ["見下ろす", /見下ろ/],
  ["手を伸ばす", /手を伸ば|\breach(?:es)?\b/i], ["かがむ", /かが(?:む|み|ん)|しゃが|\bkneels?\b/i],
  ["回る", /回(?:る|り(?!込)|っ)|\bspins?\b/i], ["倒れる", /倒れ/],
  ["投げる", /投げ|\bthrows?\b/i], ["飲む", /飲(?:む|み|ん)|\bdrinks?\b/i], ["食べる", /食べ|\beats?\b/i],
  ["うなずく", /頷|うなず|\bnods?\b/i], ["首を振る", /首を振/], ["登る", /登(?:る|り|っ)|\bclimbs?\b/i],
  ["飛ぶ・跳ぶ", /(?:飛|跳)(?:ぶ|び|ん)|ジャンプ|\bjumps?\b/i], ["踊る", /踊(?:る|り|っ)|\bdanc/i],
  ["外す・脱ぐ", /外(?:す|し)|脱(?:ぐ|ぎ|い)/], ["抱きしめる", /抱きし|抱き寄|\bhugs?\b/i]
];
function actionsIn(text) {
  const t = stripSafe(text, "action");
  return ACTION_RULES.filter(r => r[1].test(t)).map(r => r[0]);
}

/* ---------- 感情の言葉と、体の具体的な様子 ---------- */
const EMOTION_RE = /悲し|嬉し|うれし|怒|不安|驚|喜(?:ぶ|び|ん)|寂し|さびし|切な|焦(?:る|り|っ)|安心|\b(?:sad|happy|angry|anxious|surprised|joyful|lonely|nervous|relieved)\b/i;
const BODY_RE = /目(?:を|が|に|元)|瞳|眉|呼吸|息を|肩|口元|唇|くちびる|顎|まばたき|涙|指|手を|手が|拳|背中|うつむ|頬|\b(?:eyes?|brows?|breath|shoulders?|lips|jaw|blinks?|tears|fingers|hands)\b/i;
function onlyAbstractEmotion(text) {
  return EMOTION_RE.test(stripSafe(text, "emotion")) && !BODY_RE.test(String(text || ""));
}

/* ---------- アニメMVで崩れやすい所（手元で何十本も作って見つかったもの） ----------
   断定はしない。「起きやすいこと」と「試す書き方」だけを出す。 */
const MV_PITFALLS = [
  { re: /涙|泣/, msg: "涙の流れ方が不自然になることがあります。",
    hint: "「目がうるむ」「うつむいて肩が小さく震える」のように、涙を流さない書き方を試してください。" },
  { re: /両手で[^。、]{0,12}(?:マイク|コップ|カップ|グラス|スマホ)|(?:マイク|コップ|カップ|グラス)を両手/, msg: "両手で物を握る絵は、指が崩れやすい所です。",
    hint: "片手で持つ形に変えると安定しやすくなります。" },
  { re: /(?:^|[^惑衛恒])星(?:空|が|の|たち|明かり)|満天の星/, msg: "夜空の星が、☆や十字の形になることがあります。",
    hint: "「小さな点の星が、静かにまたたく」と書いてみてください。" },
  { re: /湯気|煙|霧|もや/, msg: "湯気や煙が、白い渦のようになることがあります。",
    hint: "「うすい湯気が、まっすぐゆっくり上がる」のように、量と向きを書いてみてください。" },
  { re: /(?:看板|ポスター|黒板|ノート|手紙)(?:に|には)[^。]{0,12}(?:文字|「|『|と書)/, msg: "絵の中の文字は崩れやすい所です。",
    hint: "読ませたい文字は、編集であとから重ねるのが確実です。" },
  { re: /狂気|狂った|激昂|驚愕|絶叫|憎悪|激しい怒り/, msg: "強い感情の言葉に反応して、瞳が光ってしまうことがあります（公式の注意）。",
    hint: "「目を見開く」「歯を食いしばる」など、少し穏やかな体の様子に置き換えてみてください。" }
];
function mvPitfalls(text) {
  return MV_PITFALLS.filter(p => p.re.test(String(text || "")));
}
