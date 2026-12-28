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

/* ============================================================
   台本を読む：だれが話すか・断りの行
   ============================================================ */

/* 人（や、人のように話すもの）の呼び名の終わり */
const PERSON_END = /(?:人|子|女|男|者|員|師|士|(?:歌|選|運転|助|相|騎|投|若)手|客|さん|くん|君|ちゃん|母|父|兄|弟|姉|妹|娘|息子|両親|夫|妻|先生|教授|少年|生徒|友だち|友達|彼|僕|私|俺|キャラ|主役|主人公|(?:店|家|飼い|船|坊|亭|地)主|[^模仕同一多]様|王|姫|使い|魔女|妖精|天使|悪魔|鬼|竜|侍|兵|敵|(?:隊|社|部|課|店|校|班|船|艦|村|町|団|会|駅|司令)長|探偵|刑事|警官|猫|犬|ねこ|いぬ|うさぎ|くま|ロボット|アンドロイド|エルフ|ドラゴン|ヒーロー|ヒロイン|アイドル|メイド|ボーカル|リーダー|ライダー|ドライバー|ダンサー|シンガー|アナウンサー|キャスター|レポーター|リポーター|パイロット|キャプテン|マスター|スタッフ|ファン|ギタリスト|ベーシスト|ドラマー|ピアニスト)$/;

/* かぎかっこの前にあっても、話す人ではないもの（看板・題名・手紙・画面の文字・店の名前など） */
const NOT_TALKER = /(?:看板|標識|表札|札|旗|のれん|暖簾|垂れ幕|横断幕|掲示板?|張り紙|貼り紙|紙|ポスター|チラシ|ラベル|ロゴ|文字|文|字|字幕|テロップ|キャプション|見出し|コピー|題|題名|タイトル|名|名前|歌|曲|歌詞|詞|サビ|本|絵本|小説|漫画|マンガ|雑誌|新聞|記事|表紙|ページ|手紙|メモ|日記|ノート|メール|メッセージ|通知|画面|モニター|スマホ|LINE|ライン|映画|ドラマ|アニメ|番組|ゲーム|作品|舞台|展|祭り?|会|店|屋|堂|館|駅|寺|神社|カフェ|バー|喫茶|食堂|ホテル|号|列車|ネオン|電光|合言葉|合図|テーマ|ジャンル|キーワード|単語|言葉|セリフ|せりふ|台詞|効果音|擬音|音|SE|BGM|CM|TV|秒|分|時|回|枚|個|つ|年|月日|日|カット|シーン|場面)$/i;
/* 音を出す物。「鐘「ゴーン」」は音、「月「こんばんは」」は話す月 */
const SOUND_THING = /(?:雷|風|雨|波|鐘|ベル|チャイム|時計|電話|ドア|扉|窓|車|バイク|電車|汽車|船|エンジン|花火|太鼓|鈴|笛|サイレン|警報|アラーム|ブザー|拍手)$/;
/* 声だけが聞こえるもの。口を開く絵にしない */
const VOICE_THING = /(?:声|アナウンス|放送|ラジオ|テレビ|スピーカー|無線)$/;
/* 話し方・つなぎの言葉。前に出てきた人が話す */
const TALK_ADVERB = /^(?:突然|一言|ひとこと|最後|次|同時|一斉|今|今度|結局|再び|一瞬|思わず|やがて|そして|それから|すると|しかし|けれど|だから|でも|ただ|もう|また|まだ|すぐ|ふと|ゆっくり|やっぱり|ぽつり|ぼそり|にっこり|こっそり|はっきり|きっぱり|小声|大声|笑顔|真顔|涙声|無言|独り言|一人|1人)$/;
/* 「居間で母」「夜の部屋で少年」の、場所のほうを外す */
function stripPlace(name) {
  const n = String(name || "").trim();
  const m = n.match(/^(?:.*[一-龠々ァ-ヶーA-Za-z]|.*(?:そこ|ここ|となり|そば|うち|うしろ|むこう))(?:で|から)(?!き|す|し|も)(.+)$/);
  if (m) return m[1].trim();
  const at = n.match(/^.*[一-龠々ァ-ヶー]に([一-龠々ァ-ヶー]{1,8}(?:さん|くん|ちゃん|の子)?)$/);
  return at ? at[1] : n;
}

/* かぎかっこのすぐ前の言葉から、話す人を読む。
   戻り値：{ kind, name, lead }
     who   … 話す人が分かった（lead は、その前に書いてあった場所など）
     voice … 声だけ
     thing … 看板や題名。せりふではない
     ""    … 名詞ではない（「〜が」「大声で」など）。ほかの手がかりで決める */
function talkerOf(before, quote) {
  const none = { kind: "", name: "", lead: "" };
  /* 「母（怒って）「…」」の（ ）は、呼び名から外す */
  const raw = String(before || "").trim().replace(/[（(][^（）()]{0,16}[)）]$/, "").trim();
  const seg = raw.match(/[^、。！？!?「」『』]*$/)[0].trim();
  if (!seg) return none;
  const name = stripPlace(seg), lead = raw.slice(0, raw.length - name.length);
  if (/^(?:ナレーション|ナレーター|語り手?|人物[A-ZＡ-Ｚ0-9０-９]?)$/.test(name)) return { kind: "who", name: name, lead: lead };
  if (name.length > 16) return none;
  if (VOICE_THING.test(name)) return { kind: "voice", name: name, lead: lead };
  if (PERSON_END.test(name) && !TALK_ADVERB.test(name) && !/[一-龠々ァ-ヶー](?:が|は)|(?:さん|くん|ちゃん)(?:が|は)/.test(name)) return { kind: "who", name: name, lead: lead };
  if (NOT_TALKER.test(name)) return { kind: "thing", name: name, lead: lead };
  if (SOUND_THING.test(name) && /^[ァ-ヶーッ！!…〜～・\s]+$/.test(quote || "")) return { kind: "thing", name: name, lead: lead };
  if (TALK_ADVERB.test(name) || name.length > 10) return none;
  /* 知らない名前（ユイ・太郎・はると・A）。助詞・送りがな・副詞で終わるものは名前ではない */
  if (!/^[一-龠々ァ-ヶーA-Za-zＡ-Ｚａ-ｚ0-9０-９ぁ-ん・＝\s]+$/.test(name) || /^[0-9０-９]+$/.test(name)) return none;
  if (/[がはをにでへも、]$|(?:っと|った|ながら|って|んで|して|きて|く)$/.test(name)) return none;
  if (/[一-龠々][ぁ-ん]{1,3}$/.test(name) && !/(?:さま|たち|ども|の子|ら)$/.test(name)) return none;
  if (/[一-龠々ァ-ヶー](?:が|は|を|に|へ)/.test(name)) return none;
  return { kind: "who", name: name, lead: lead };
}

/* 言わなかった言葉。「「行かないで」と言えなかった」「「好き」と言おうとしてやめる」 */
const UNSAID_AFTER = /^と(?:は|も|さえ|だけは)?、?[^。、「」]{0,8}?(?:(?:言わ|話さ|叫ば|答え|返さ|伝え|告げ|つぶやか|呟か|ささやか|呼ば|言え|話せ|叫べ|返せ|つぶやけ|呟け|呼べ)(?:られ)?(?:な|ず|ぬ|ません)|(?:言お|話そ|叫ぼ|答えよ|返そ|伝えよ|告げよ|つぶやこ|呟こ|ささやこ|呼ぼ)うと|(?:言い|話し|叫び|答え|返し|伝え|告げ|つぶやき|呟き|呼び)(?:た[いくげそか]|そびれ|そうにな|損ね|かけ)|声にな(?:らな|らず)|(?:口|声)に(?:でき|出せ|出さ|しな|せず))/;
const NOT_UNSAID = /^と[^。、「」]{0,12}(?:ずに(?:は)?いられ|なければ|ないと|なきゃ)/;
function unsaid(quote, after) {
  if (!UNSAID_AFTER.test(after) || NOT_UNSAID.test(after)) return false;
  /* 「「あの…」と言いかけて黙る」は、そこまでは声に出している */
  return !(/^と[^。、「」]{0,8}かけ/.test(after) && /[…ーー〜～、・]$|\.\.$/.test(quote));
}
/* 言わなかった言葉を、見える動きに直す。かぎかっこの後ろの文を受けとって返す */
function unsaidAction(after) {
  const want = after.match(/^と(?:は|も)?、?([^。、「」]{0,8}?)(?:言い|話し|叫び|答え|返し|伝え|告げ|つぶやき|呟き|呼び)た([いくげそか][^、。]*)(.*)$/);
  if (want) return want[1] + "何か伝えた" + (/^げ/.test(want[2]) ? want[2].replace(/^げ/, "そう") : want[2]) + want[3];
  const rest = after.replace(/^[^、。]*/, "").replace(/^[、。\s]+/, "");
  return rest ? "口を開きかけて言葉を飲みこみ、" + rest : "口を開きかけて、言葉を飲みこむ";
}

/* ---------- 断りの言葉（出来事ではなく、撮り方の指定） ----------
   カットに数えると、「人は出さない」という場面を作ろうとしてしまう。 */
const END_NOTE = "(?:で|に)?(?:ください|下さい|お願いします|ほしい|欲しい|ように(?:する|して)?|こと|です)?";
const NEG_DO = "(?:しない|せず|させない|なし|無し|禁止|NG|不要|いらない)";
const STILL_NOTES = [
  new RegExp("^(?:カメラ|視点|画面|画角|アングル|カメラワーク)(?:は|を|も|が)?(?:一切|全く|まったく|ぜんぜん|全然|ずっと|最後まで|最初から最後まで|できるだけ|なるべく|絶対に?)?(?:動か(?:さない|さず|ない|さ(?=で))|揺ら(?:さない|さず)|変え(?:ない|ず)|寄(?:らない|らず|せない)|引か(?:ない|ず)|振ら(?:ない|ず)|追わ(?:ない|ず)|回さ(?:ない|ず)|(?:完全に?)?固定(?:のまま|した?まま|する|して)?|止め(?:る|て|たまま)|なし|無し)(?:で|に)?" + END_NOTE + "$"),
  /^(?:完全に?)?(?:固定|定点|フィックス|静止)(?:した)?(?:カメラ|撮影|ショット|視点|画面|アングル)?(?:のまま|で(?:撮る|撮影する?|見せる|映す)?)?$/,
  new RegExp("^(?:ズーム(?:イン|アウト|アップ)?|パン|ティルト|ドリー(?:イン|アウト)?|カメラワーク|カメラの動き|回り込み)(?:は|も)?" + NEG_DO + "(?:で|に)?" + END_NOTE + "$")
];
const LAST_ONLY = /^(?:最後|ラスト)(?:は|だけは?|のカットは?|のカットだけは?|で)、?/;
const NEG_SHOW = "(?:出さ|入れ|映さ|写さ|映ら|写ら|登場し|登場させ|付け|つけ|表示し|載せ|のせ|描か|見え)(?:ない|ず)|(?:は|も|が)?(?:いない|いらない|要らない|不要|なし|無し|禁止|NG|ＮＧ|ゼロ)";
const NO_SHOW = new RegExp("^(?:画面に|映像に|この動画に|動画に)?([^がはをもにで、。「」『』]{1,14}?)(?:は|も|を)?(?:一切|全く|まったく|絶対に?|画面に|なるべく|できるだけ)?(?:" + NEG_SHOW + ")(?:で|に)?" + END_NOTE + "$");
/* 「涙は出さない」「声は出さない」は、断りではなく演技。「誰もいない」は場所の説明 */
const NOT_NOTE = /(?:涙|声|顔|表情|手|足|口|舌|力|本気|元気|感情|気持ち|答え|返事|言葉|音|息|興味|関心|勇気|時間|お金|財布|仕方|迷い|ためらい|間違い|何|誰|だれ|彼|彼女|僕|私|俺|さん|くん|ちゃん)$/;
const ONE_TAKE = /^(?:カット(?:は|を)?(?:割らない|割らず|切らない|切らず|分けない|分けず)|カット割り(?:は)?(?:なし|しない)|ワンカット|ワンショット|1カット|１カット|長回し|一発撮り)(?:に|で(?:撮る|見せる|つなぐ)?)?(?:ください|お願いします)?$/;
/* 1つの句を読む。断りでなければ "" */
function noteKind(clause) {
  const c = String(clause || "").trim().replace(/^[※＊*\s（(]+|[\s）)。.！!]+$/g, "").replace(/^(?:全体(?:で|を通して|的に)?|全カット|全部のカットで|ずっと|最初から最後まで|なお|ただし|ただ)、?/, "");
  if (!c) return { kind: "" };
  const cam = c.replace(LAST_ONLY, "");
  if (STILL_NOTES.some(re => re.test(cam))) return { kind: cam === c ? "still" : "stillLast" };
  if (ONE_TAKE.test(c)) return { kind: "oneTake" };
  const m = c.match(NO_SHOW);
  if (!m) return { kind: "" };
  const x = m[1];
  if (/字幕|テロップ|キャプション|文字|テキスト|歌詞/.test(x)) return { kind: "subs" };
  if (/^(?:BGM|ＢＧＭ|音楽|曲|ミュージック)$/i.test(x)) return { kind: "bgm" };
  if (/^(?:ナレーション|語り|せりふ|セリフ|台詞|会話|しゃべり)$/.test(x)) return { kind: "talk" };
  if (/^(?:人|ひと|人物|人間|人影|通行人|登場人物|キャラ|キャラクター)$/.test(x)) return { kind: /通行/.test(x) ? "other" : "nobody" };
  if (/(?:手ブレ|手ぶれ|ブレ|揺れ)$/.test(x)) return { kind: "steady" };
  if (NOT_NOTE.test(x)) return { kind: "" };
  return { kind: "other" };
}
/* 1行から、断りの句を外す。戻り値：{ text, notes:[{kind,text}] } */
function takeNotes(line) {
  const notes = [];
  const whole = noteKind(line);
  if (whole.kind) return { text: "", notes: [{ kind: whole.kind, text: line.trim().replace(/^[※＊*（(\s]+|[）)\s]+$/g, "") }] };
  let text = line.replace(/[（(]([^（）()「」]{2,24})[)）]/g, (all, t) => {
    const ks = t.split(/[、・]/).map(c => ({ kind: noteKind(c).kind, text: c.trim() }));
    if (!ks.every(k => k.kind)) return all;
    notes.push(...ks);
    return "";
  });
  const parts = [];
  let buf = "", depth = 0;
  for (const ch of text) {
    if (/[「『（(]/.test(ch)) depth++;
    if (/[」』）)]/.test(ch)) depth = Math.max(0, depth - 1);
    if (ch === "、" && !depth) { parts.push(buf); buf = ""; } else buf += ch;
  }
  parts.push(buf);
  const keep = parts.filter(p => {
    const k = noteKind(p).kind;
    if (k) notes.push({ kind: k, text: p.trim(), part: true });
    return !k;
  });
  if (keep.length < parts.length) text = keep.join("、");
  /* 「固定カメラで少女を撮る」のように、句の切れ目が無い書き方 */
  const head = text.match(/^((?:固定|定点)カメラ(?:で|から)|カメラ(?:を)?固定(?:したまま|で))(?=[^、。\s])/);
  if (head) { notes.push({ kind: "still", text: head[1], part: true }); text = text.slice(head[1].length); }
  return { text: text.trim(), notes: notes };
}
