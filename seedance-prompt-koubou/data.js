/* ============================================================
   シーダンス2.5 プロンプト工房 ── 語彙辞書・上限値・プリセット
   ここを編集すれば語彙を増やせます。JSONではなくJSにしているのは
   file:// で直接開いても動くようにするためです。
   ============================================================ */
"use strict";

/* 画面の右下に出す版数。中身を変えたら上げること。
   「更新したのに画面が古い」を一目で切り分けるための目印。
   sw.js の CACHE_NAME と、index.html の ?v= も一緒に上げる。 */
const APP_VERSION = "v13 Seedance 2.6・2.6 Flash・2.5・2.5 Flash 対応";

/* ============================================================
   版の表（ここが「いまの事実」の正本。画面・点検・AIへの頼む文は全部ここから引く）

   数字は BytePlus ModelArk の公式チュートリアルの対応表から。
   公式で確かめられないことは null にして、画面では「未確認」と出す。
   直したら FACTS_CHECKED の日付も直すこと（90日を過ぎると画面が自分で注意を出す）。
   shared/ai-facts.js（全ツール共通の事実）と食い違わないことは tests/ で確かめている。
   ============================================================ */
const FACTS_CHECKED = "2026-12-28";
const FACT_SOURCES = {
  spec:   "https://docs.byteplus.com/docs/en/modelark/seedance-2-6.md",
  guide:  "https://docs.byteplus.com/docs/en/modelark/seedance-2-5-prompt-guide.md",
  api:    "https://docs.byteplus.com/docs/en/modelark/create-video-generation-task-api.md",
  price:  "https://docs.byteplus.com/docs/en/modelark/model-pricing.md",
  dreamina: "https://dreamina.capcut.com/seedance/seedance-2-6",
  domoai: "https://www.domoai.app/blog/seedance-2-6-whats-new",
  suno:   "https://suno.com/visuals",
  capcut: "https://www.capcut.com/",
  runway: "https://runway.com/changelog"
};

const MODELS = [
  {
    v: "2.6", l: "Seedance 2.6", tag: "いちばん新しい",
    desc: "動きの安定と、書いたとおりに作る力が上がった版。本番向き",
    minSec: 4, maxSec: 30,
    res: ["720p", "1080p", "4K"],
    lim: { images: 30, videos: 10, audios: 10, total: 50 },
    draft: "Dreamina の画面だけ（480p）。API と DomoAI にはありません",
    singing: "partial",
    singingNote: "Suno の Visuals で使うとき、口パクの設定を入れると歌に合わせられます（少しずれることがあります）"
  },
  {
    v: "2.6-flash", l: "Seedance 2.6 Flash", tag: "安く試す",
    desc: "2.6 より費用が軽い版。書き方は同じなので、下書きに向いています",
    minSec: 4, maxSec: 30,
    res: ["480p", "720p", "1080p"],
    lim: { images: 10, videos: 5, audios: 5, total: 20 },
    draft: "",
    singing: "unknown",
    singingNote: "歌に口が合うかは、まだ確かめられていません（未確認）"
  },
  {
    v: "2.5", l: "Seedance 2.5", tag: "480pの下書きあり",
    desc: "1つ前の版。CapCut や Runway ではこちらが使えます",
    minSec: 4, maxSec: 30,
    res: ["480p", "720p", "1080p", "4K"],
    lim: { images: 30, videos: 10, audios: 10, total: 50 },
    draft: "Draft（480pの下書き）で試してから本番にできます",
    singing: "no",
    singingNote: "歌に口が合わないことがよくあります。渡した曲も、そのままでは使われず作り直されます（手元の検証）"
  },
  {
    v: "2.5-flash", l: "Seedance 2.5 Flash", tag: "2.5の軽い版",
    desc: "720pまで。2.5 より費用が軽い版",
    minSec: 4, maxSec: 30,
    res: ["480p", "720p"],
    lim: { images: 10, videos: 5, audios: 5, total: 20 },
    draft: "",
    singing: "unknown",
    singingNote: "歌に口が合うかは、まだ確かめられていません（未確認）"
  }
];
const DEFAULT_MODEL = "2.6";
/* 版の項目が無かったころ（2026年8月〜）の保存データは、当時の対象だった 2.5 として開く */
const LEGACY_MODEL = "2.5";

/* 4つの版に共通の決まり */
const REF_RULES = {
  people: 8,              /* 画像で見分けられる人物の目安（公式：1〜8人） */
  clipMin: 2, clipMax: 30, clipTotal: 30,   /* 参照の動画・音声は1本2〜30秒、種類ごとに合計30秒まで */
  editMin: 4, editMax: 30, editStable: 20,  /* 編集する元動画 */
  storyboardPanels: 15
};

/* 歌に口を合わせたいときの候補（shared/ai-facts.js の確認結果と、手元の検証） */
const SINGING_ALTERNATIVES =
  "歌に口を合わせたいカットは、DomoAI の Talking Avatar（1回60秒まで）か Muse Video 2 が候補です。" +
  "Seedance で作るなら、後ろ姿・遠景・口元が見えない角度にすると、ずれが目立ちません。";

/* 実在の人の顔写真が使えないことと、代わりの方法（4つの版に共通・公式） */
const FACE_RULE = {
  short: "実在の人の顔が写った写真や動画は、参照に使えません（公式の決まり）。",
  ways: [
    "アニメ・イラストのキャラクターにする",
    "窓口が用意しているデジタルキャラクターを使う",
    "本人の許諾の手続きをした素材を使う（窓口の案内に従う）",
    "同じアカウントで、対象のAIが作った顔入りの絵や動画を使う"
  ]
};

/* ============================================================
   どこで作るか（場所によって、選べる設定が版の上限より少ないことがある）
   res / aspects が null ＝ その場所での選択肢は未確認。版の上限をそのまま出し、未確認と書く。
   models に無い版 ＝ その場所では使えない（または確かめられていない）
   ============================================================ */
const ASPECTS = ["auto", "16:9", "9:16", "1:1", "4:3", "3:4", "21:9"];
const ASPECT_LABELS = {
  "auto": "自動（素材に合わせる）", "16:9": "16:9 横長（YouTube）", "9:16": "9:16 縦長（ショート）",
  "1:1": "1:1 正方形", "4:3": "4:3 少し横長", "3:4": "3:4 少し縦長", "21:9": "21:9 映画のように横長"
};
/* 以前の選択肢にあって、いまの公式の一覧に無いもの → いちばん近い置き換え先 */
const ASPECT_REPLACE = { "4:5": "3:4", "2.39:1": "21:9" };
const RES_ORDER = ["480p", "720p", "1080p", "2K", "4K"];

const DOMOAI_ASPECTS = ["auto", "16:9", "9:16", "1:1", "4:3", "3:4"];
const PLACES = [
  {
    v: "dreamina", l: "Dreamina", source: FACT_SOURCES.dreamina, checkedAt: "2026-12-28",
    models: {
      "2.6": { res: ["720p", "1080p"], aspects: null, note: "480p の下書き（Draft）で試せると案内されています。4K は未確認です" },
      "2.6-flash": { res: ["720p", "1080p"], aspects: null },
      "2.5": { res: null, aspects: null }
    },
    strict: null
  },
  {
    v: "domoai", l: "DomoAI", source: FACT_SOURCES.domoai, checkedAt: "2026-12-28",
    models: {
      "2.6": { res: ["720p", "1080p", "4K"], aspects: DOMOAI_ASPECTS, note: "使う機能は「Omni Reference」だけです（Image to Video と Frames to Video にはありません）" },
      "2.6-flash": { res: ["720p", "1080p"], aspects: DOMOAI_ASPECTS, note: "使う機能は「Omni Reference」だけです（Image to Video と Frames to Video にはありません）" },
      "2.5": { res: ["480p", "720p", "1080p", "4K"], aspects: DOMOAI_ASPECTS, note: "ふつうは「Omni Reference」、最初と最後の絵を決めるなら「Frames to Video」です" },
      "2.5-flash": { res: ["480p", "720p"], aspects: DOMOAI_ASPECTS, note: "ふつうは「Omni Reference」、最初と最後の絵を決めるなら「Frames to Video」です" }
    },
    /* 最初と最後の絵を「そのまま」使う機能（Frames to Video）がある版。必ず2枚・比率は自動 */
    strict: ["2.5", "2.5-flash"], strictName: "Frames to Video", strictNeedsBoth: true,
    audioToggle: true
  },
  {
    v: "suno", l: "Suno Visuals", source: FACT_SOURCES.suno, checkedAt: "2026-12-28",
    models: {
      "2.6": { res: ["720p", "1080p"], aspects: null, note: "口パクの設定（lip sync）を入れられます。曲のクレジットとは別の Visual credits を使います" },
      "2.5": { res: ["480p", "720p", "1080p"], aspects: null, note: "曲のクレジットとは別の Visual credits を使います。実写風の顔は断られることがあります" }
    },
    strict: null
  },
  {
    v: "capcut", l: "CapCut", source: FACT_SOURCES.capcut, checkedAt: "2026-12-28",
    models: { "2.5": { res: null, aspects: null } },
    strict: null, note: "2.6 は「近日公開」の告知だけです"
  },
  {
    v: "runway", l: "Runway", source: FACT_SOURCES.runway, checkedAt: "2026-12-27",
    models: { "2.5": { res: null, aspects: null }, "2.5-flash": { res: null, aspects: null } },
    strict: null
  },
  {
    v: "byteplus", l: "BytePlus（開発者向けのAPI）", source: FACT_SOURCES.spec, checkedAt: "2026-12-28",
    models: { "2.6": {}, "2.6-flash": {}, "2.5": {}, "2.5-flash": {} },
    strict: ["2.6", "2.6-flash", "2.5", "2.5-flash"], strictName: "first_frame / last_frame", api: true
  }
];

/* 費用の目安。perSec＝1秒あたり。from＝「5秒で175」のように分かっている元の数字（ここから割って出す） */
const COSTS = [
  { place: "domoai", model: "2.6",       res: "720p",  unit: "クレジット", from: [5, 175],   checkedAt: "2026-12-28", source: FACT_SOURCES.domoai },
  { place: "domoai", model: "2.6-flash", res: "720p",  unit: "クレジット", from: [5, 75],    checkedAt: "2026-12-28", source: FACT_SOURCES.domoai },
  { place: "domoai", model: "2.5-flash", res: "720p",  unit: "クレジット", from: [5, 105],   checkedAt: "2026-12-28", source: FACT_SOURCES.domoai },
  { place: "domoai", model: "2.5",       res: "720p",  unit: "クレジット", from: [15, 470],  checkedAt: "2026-12-18", source: "", note: "制作者が使ったときの数字" },
  { place: "domoai", model: "2.5",       res: "1080p", unit: "クレジット", from: [15, 1155], checkedAt: "2026-12-18", source: "", note: "制作者が使ったときの数字" },
  { place: "dreamina", model: "2.6",       res: "720p", unit: "クレジット", perSec: 37, checkedAt: "2026-12-28", source: FACT_SOURCES.dreamina, note: "公開記念の値引き中は1秒29" },
  { place: "dreamina", model: "2.6-flash", res: "720p", unit: "クレジット", perSec: 14, checkedAt: "2026-12-28", source: FACT_SOURCES.dreamina, note: "公開記念の値引き中は1秒10" },
  { place: "suno", model: "2.6", res: "720p",  unit: "Visual credits", perSec: 115, checkedAt: "2026-12-28", source: FACT_SOURCES.suno },
  { place: "suno", model: "2.6", res: "1080p", unit: "Visual credits", perSec: 285, checkedAt: "2026-12-28", source: FACT_SOURCES.suno },
  { place: "suno", model: "2.5", res: "480p",  unit: "Visual credits", perSec: 50,  checkedAt: "2026-12-28", source: FACT_SOURCES.suno },
  { place: "suno", model: "2.5", res: "720p",  unit: "Visual credits", perSec: 115, checkedAt: "2026-12-28", source: FACT_SOURCES.suno },
  { place: "suno", model: "2.5", res: "1080p", unit: "Visual credits", perSec: 275, checkedAt: "2026-12-28", source: FACT_SOURCES.suno },
  { place: "byteplus", model: "2.6", res: "720p",  unit: "ドル", perSec: 0.253, checkedAt: "2026-12-28", source: FACT_SOURCES.price },
  { place: "byteplus", model: "2.6", res: "1080p", unit: "ドル", perSec: 0.622, checkedAt: "2026-12-28", source: FACT_SOURCES.price },
  { place: "byteplus", model: "2.6", res: "4K",    unit: "ドル", perSec: 1.011, checkedAt: "2026-12-28", source: FACT_SOURCES.price },
  { place: "byteplus", model: "2.6-flash", res: "480p",  unit: "ドル", perSec: 0.050, checkedAt: "2026-12-28", source: FACT_SOURCES.price },
  { place: "byteplus", model: "2.6-flash", res: "720p",  unit: "ドル", perSec: 0.102, checkedAt: "2026-12-28", source: FACT_SOURCES.price },
  { place: "byteplus", model: "2.6-flash", res: "1080p", unit: "ドル", perSec: 0.204, checkedAt: "2026-12-28", source: FACT_SOURCES.price },
  { place: "byteplus", model: "2.5", res: "480p",  unit: "ドル", perSec: 0.103, checkedAt: "2026-12-27", source: FACT_SOURCES.price },
  { place: "byteplus", model: "2.5", res: "720p",  unit: "ドル", perSec: 0.231, checkedAt: "2026-12-27", source: FACT_SOURCES.price },
  { place: "byteplus", model: "2.5", res: "1080p", unit: "ドル", perSec: 0.569, checkedAt: "2026-12-27", source: FACT_SOURCES.price },
  { place: "byteplus", model: "2.5", res: "4K",    unit: "ドル", perSec: 0.914, checkedAt: "2026-12-27", source: FACT_SOURCES.price },
  { place: "byteplus", model: "2.5-flash", res: "480p", unit: "ドル", perSec: 0.07, checkedAt: "2026-12-27", source: FACT_SOURCES.price },
  { place: "byteplus", model: "2.5-flash", res: "720p", unit: "ドル", perSec: 0.15, checkedAt: "2026-12-27", source: FACT_SOURCES.price }
];

/* ============================================================
   画風（アニメMVが中心なので、最初は「アニメ」）
   lead＝全体の説明の先頭に置く言葉。keep＝最後の「変えないもの」に置く言葉。
   公式は「〜しない」より「〜する」を勧めているが、アニメは実写に寄りやすい（手元の検証）ので、
   実写の打ち消しは先頭の1回だけ入れる。
   ============================================================ */
const STYLES = [
  { v: "anime", l: "アニメ・イラスト", hint: "手描き風の2Dアニメ",
    lead: { en: "2D hand-drawn anime style, not live-action, not 3D", ja: "手描き風の2Dアニメ（実写や3Dではない）" },
    keep: { en: "Keep the same 2D anime look, line weight and coloring in every shot", ja: "どのカットも同じ2Dアニメの絵柄・線・塗りにそろえる" },
    skin: "2Dアニメの絵柄", skinEn: "the 2D anime look" },
  { v: "real", l: "実写風", hint: "カメラで撮ったような映像",
    lead: { en: "Photorealistic live-action footage", ja: "実写のような映像" },
    keep: { en: "Keep the same photorealistic look in every shot", ja: "どのカットも同じ実写の質感にそろえる" },
    skin: "実写の質感", skinEn: "a photorealistic look" },
  { v: "3d", l: "3DCG", hint: "立体のCGアニメ",
    lead: { en: "Stylized 3D CG animation", ja: "3DCGアニメーション" },
    keep: { en: "Keep the same 3D character models and materials in every shot", ja: "どのカットも同じ3Dの造形と質感にそろえる" },
    skin: "3DCGの質感", skinEn: "a 3D CG look" },
  { v: "", l: "指定しない", hint: "参照の絵や、質感の言葉にまかせる", lead: null, keep: null, skin: "仕上げたい画風", skinEn: "the final look" }
];

/* ---------- カメラワーク（1ビートに1つだけ） ---------- */
const CAMERA_MOVES = [
  { en: "locked-off",  ja: "固定（フィックス）" },
  { en: "dolly in",    ja: "寄る（ドリーイン）" },
  { en: "dolly out",   ja: "引く（ドリーアウト）" },
  { en: "truck left",  ja: "左へ平行移動" },
  { en: "truck right", ja: "右へ平行移動" },
  { en: "pan left",    ja: "左へパン" },
  { en: "pan right",   ja: "右へパン" },
  { en: "tilt up",     ja: "上へティルト" },
  { en: "tilt down",   ja: "下へティルト" },
  { en: "crane up",    ja: "クレーンアップ" },
  { en: "crane down",  ja: "クレーンダウン" },
  { en: "arc left",    ja: "左へ回り込み" },
  { en: "arc right",   ja: "右へ回り込み" },
  { en: "tracking",    ja: "追従（トラッキング）" },
  { en: "handheld",    ja: "手持ち" },
  { en: "aerial",      ja: "空撮" },
  { en: "rack focus",  ja: "ピントを移す（ラックフォーカス）" }
];

const SHOT_SIZES = [
  { en: "extreme wide shot",  ja: "超ロング" },
  { en: "wide shot",          ja: "ロング" },
  { en: "full shot",          ja: "フルショット" },
  { en: "medium shot",        ja: "ミディアム" },
  { en: "medium close-up",    ja: "ミディアムクローズ" },
  { en: "close-up",           ja: "クローズアップ" },
  { en: "extreme close-up",   ja: "大アップ" }
];

const CAMERA_HEIGHTS = [
  { en: "eye level",      ja: "アイレベル" },
  { en: "low angle",      ja: "ローアングル" },
  { en: "high angle",     ja: "ハイアングル" },
  { en: "overhead",       ja: "真俯瞰" },
  { en: "ground level",   ja: "地面すれすれ" },
  { en: "shoulder level", ja: "肩の高さ" }
];

const PACES = [
  { en: "slow",         ja: "ゆっくり" },
  { en: "steady",       ja: "一定" },
  { en: "brisk",        ja: "速め" },
  { en: "accelerating", ja: "加速していく" },
  { en: "decelerating", ja: "減速していく" }
];

/* ---------- 画作り ---------- */
const LIGHTING = [
  { en: "golden hour",             ja: "朝夕の低い光" },
  { en: "rim light",               ja: "リムライト（輪郭光）" },
  { en: "natural light",           ja: "自然光" },
  { en: "soft window light",       ja: "柔らかい窓光" },
  { en: "overcast diffused light", ja: "曇天の拡散光" },
  { en: "hard sunlight",           ja: "強い直射日光" },
  { en: "backlit",                 ja: "逆光" },
  { en: "neon",                    ja: "ネオン" },
  { en: "practical light",         ja: "画面内の照明（電球・看板）" },
  { en: "moonlight",               ja: "月明かり" },
  { en: "candlelight",             ja: "ろうそくの灯り" },
  { en: "firelight",               ja: "焚き火の光" }
];

/* for＝その言葉が合う画風。無いものはどの画風でも使える */
const TEXTURES = [
  { en: "clean line art",         ja: "すっきりした線画",       for: ["anime"] },
  { en: "soft cel shading",       ja: "やわらかいセル塗り", for: ["anime"] },
  { en: "painterly background",   ja: "絵画のような背景",   for: ["anime"] },
  { en: "glowing highlights",     ja: "光のにじみ",         for: ["anime", "3d"] },
  { en: "anime style",            ja: "アニメ調",           for: ["anime"] },
  { en: "cinematic",              ja: "シネマティック",     for: ["real", "3d"] },
  { en: "35mm film",              ja: "35mmフィルム",       for: ["real"] },
  { en: "documentary handheld",   ja: "ドキュメンタリー手持ち", for: ["real"] },
  { en: "vintage 8mm",            ja: "8mmビンテージ",      for: ["real"] },
  { en: "high fashion editorial", ja: "ファッション誌調",   for: ["real"] },
  { en: "product studio",         ja: "商品スタジオ撮影",   for: ["real", "3d"] },
  { en: "3D CG render",           ja: "3DCG",               for: ["3d"] },
  { en: "soft global illumination", ja: "やわらかい間接光", for: ["3d"] },
  { en: "clay render",            ja: "クレイレンダー（白模型）", for: ["3d"] },
  { en: "stop motion",            ja: "ストップモーション", for: ["3d"] },
  { en: "4K high detail",         ja: "細部まで高精細" }
];

const COLORS = [
  { en: "warm tone",       ja: "暖色寄り" },
  { en: "cool palette",    ja: "寒色寄り" },
  { en: "desaturated",     ja: "低彩度" },
  { en: "high contrast",   ja: "ハイコントラスト" },
  { en: "pastel",          ja: "パステル" },
  { en: "monochrome",      ja: "モノクロ" },
  { en: "teal and orange", ja: "ティール＆オレンジ" },
  { en: "high key",        ja: "ハイキー（明るめ）" },
  { en: "low key",         ja: "ローキー（暗め）" }
];

/* ---------- 崩れを防ぐ言葉・変えないもの ----------
   公式は「〜しない」より「〜する」の書き方を勧めている（打ち消しが効くと書かれているのは字幕と音だけ）。
   そこで、選ぶときは「防ぎたいこと」、プロンプトに書くときは「こうあってほしい姿」にする。
   en は保存データの値なので変えない。 */
const AVOID_TAGS = [
  { en: "jitter",              ja: "細かい揺れ・ブレ",       pos: { en: "smooth, steady footage", ja: "なめらかで安定した映像" } },
  { en: "bent limbs",          ja: "手足の曲がり・崩れ",     pos: { en: "natural arms and legs", ja: "手足は自然な形" } },
  { en: "extra fingers",       ja: "指の増殖",               pos: { en: "five fingers on each hand", ja: "指は片手に5本" } },
  { en: "temporal flicker",    ja: "フレーム間のちらつき",   pos: { en: "stable brightness and color from frame to frame", ja: "明るさと色はコマごとに安定" } },
  { en: "identity drift",      ja: "顔が途中で変わる",       pos: { en: "the same face from start to end", ja: "最初から最後まで同じ顔" } },
  { en: "morphing faces",      ja: "顔のモーフィング",       pos: { en: "facial features keep their shape", ja: "目鼻立ちの形を保つ" } },
  { en: "chaotic composition", ja: "散らかった構図",         pos: { en: "clean, simple composition", ja: "すっきりした構図" } },
  { en: "warped text",         ja: "文字の崩れ",             pos: { en: "lettering stays crisp and unchanged", ja: "文字の形はくっきり変えない" } },
  { en: "sudden cuts",         ja: "意図しないカット割り",   pos: { en: "cuts happen only at the times written above", ja: "カットの切り替わりは上に書いた時刻だけ" } },
  { en: "watermark",           ja: "ウォーターマーク",       pos: { en: "clean frame without logos", ja: "ロゴの入らない画面" } },
  { en: "duplicated objects",  ja: "物体の増殖",             pos: { en: "the number of people and objects stays the same", ja: "人と物の数は最初のまま" } }
];

const LOCKS = [
  "顔立ち・髪型は最後まで同一に保つ",
  "衣装は途中で変えない",
  "小道具の個数を変えない",
  "背景の世界観・場所を変えない",
  "時間帯と天候を変えない",
  "カメラの動きは1ショットにつき1つだけ",
  "登場人物の人数を増やさない",
  "画面内に文字を勝手に出さない"
];

/* ---------- 用途プリセット ---------- */
const PRESETS = [
  {
    id: "ad", name: "広告（15秒）", duration: 15, aspect: "16:9",
    lighting: ["soft window light"], textures: ["product studio", "4K high detail"], colors: ["high contrast"],
    beats: [4, 7, 4]
  },
  {
    id: "sns", name: "SNSショート（10秒）", duration: 10, aspect: "9:16",
    lighting: ["natural light"], textures: ["cinematic"], colors: ["warm tone"],
    beats: [4, 6]
  },
  {
    id: "mv", name: "MV（30秒）", duration: 30, aspect: "16:9",
    lighting: ["neon", "rim light"], textures: ["cinematic", "35mm film"], colors: ["teal and orange", "low key"],
    beats: [6, 16, 8]
  },
  {
    id: "drama", name: "ショートドラマ（30秒）", duration: 30, aspect: "21:9",
    lighting: ["overcast diffused light"], textures: ["35mm film"], colors: ["desaturated"],
    beats: [5, 7, 10, 8]
  },
  {
    id: "product", name: "商品紹介（15秒）", duration: 15, aspect: "1:1",
    lighting: ["soft window light"], textures: ["product studio"], colors: ["high key"],
    beats: [3, 8, 4]
  },
  {
    id: "broll", name: "Bロール・イメージ（5秒）", duration: 5, aspect: "16:9",
    lighting: ["golden hour"], textures: ["cinematic"], colors: ["warm tone"],
    beats: [5]
  }
];

/* よく使う長さ（1秒きざみで自由に決められる。これは押すだけの近道） */
const QUICK_SECONDS = [5, 8, 10, 15, 20, 30];

/* 公式が対応と書いている11言語 */
const DIALOG_LANGS = [
  { en: "Japanese", ja: "日本語" }, { en: "English", ja: "英語" }, { en: "Chinese", ja: "中国語" },
  { en: "Korean", ja: "韓国語" }, { en: "Spanish", ja: "スペイン語" }, { en: "Portuguese", ja: "ポルトガル語" },
  { en: "Indonesian", ja: "インドネシア語" }, { en: "Malay", ja: "マレー語" }, { en: "Thai", ja: "タイ語" },
  { en: "Vietnamese", ja: "ベトナム語" }, { en: "Arabic", ja: "アラビア語" }
];
const DIALOG_MANNERS = [
  { en: "quietly", ja: "静かに" },
  { en: "calmly", ja: "落ち着いて" },
  { en: "cheerfully", ja: "明るく" },
  { en: "urgently", ja: "焦って" },
  { en: "coldly", ja: "冷たく" },
  { en: "warmly", ja: "優しく" },
  { en: "shouting", ja: "叫ぶように" },
  { en: "whispering", ja: "ささやくように" }
];

/* ============================================================
   かんたんモード用
   ============================================================ */

/* 用途を1つ選ぶだけで、尺・画面比・光・質感・色・カメラの流れが決まる */
const SIMPLE_PURPOSES = [
  {
    id: "mv", name: "MV・音楽映像", use: "MV", desc: "曲はあとで載せる前提で作る",
    duration: 15, aspect: "16:9",
    lighting: ["natural light", "rim light"], textures: ["cinematic", "35mm film"], colors: ["high contrast"],
    cameras: ["locked-off", "dolly in", "arc right"],
    startSize: "wide shot", endSize: "medium close-up", height: "eye level", pace: "slow",
    avoid: ["jitter", "identity drift", "bent limbs"],
    locks: ["顔立ち・髪型は最後まで同一に保つ"],
    fixes: ["face", "tone"]
  },
  {
    id: "cm", name: "CM・広告", desc: "商品やサービスをきれいに見せる",
    duration: 15, aspect: "16:9",
    lighting: ["soft window light"], textures: ["product studio", "4K high detail"], colors: ["high contrast"],
    cameras: ["locked-off", "dolly in", "locked-off"],
    startSize: "medium shot", endSize: "close-up", height: "eye level", pace: "steady",
    avoid: ["jitter", "warped text", "duplicated objects"],
    locks: ["小道具の個数を変えない", "画面内に文字を勝手に出さない"],
    fixes: ["product", "count"]
  },
  {
    id: "drama", name: "ショートドラマ", desc: "人物の芝居と物語を見せる",
    duration: 30, aspect: "21:9",
    lighting: ["overcast diffused light"], textures: ["35mm film"], colors: ["desaturated"],
    cameras: ["locked-off", "dolly out", "arc right", "locked-off"],
    startSize: "wide shot", endSize: "medium close-up", height: "eye level", pace: "slow",
    avoid: ["jitter", "identity drift", "bent limbs"],
    locks: ["顔立ち・髪型は最後まで同一に保つ", "衣装は途中で変えない"],
    fixes: ["face", "wardrobe", "place"]
  },
  {
    id: "product", name: "商品紹介", desc: "手に取って見せる・使ってみせる",
    duration: 15, aspect: "1:1",
    lighting: ["soft window light"], textures: ["product studio"], colors: ["high key"],
    cameras: ["locked-off", "dolly in", "arc left"],
    startSize: "medium shot", endSize: "close-up", height: "eye level", pace: "steady",
    avoid: ["jitter", "warped text", "duplicated objects", "extra fingers"],
    locks: ["小道具の個数を変えない"],
    fixes: ["product", "count"]
  },
  {
    id: "sns", name: "SNSショート", desc: "スマホ縦画面・短くテンポよく",
    duration: 10, aspect: "9:16",
    lighting: ["natural light"], textures: ["cinematic"], colors: ["warm tone"],
    cameras: ["handheld", "dolly in"],
    startSize: "medium shot", endSize: "medium close-up", height: "eye level", pace: "brisk",
    avoid: ["jitter", "identity drift"],
    locks: ["顔立ち・髪型は最後まで同一に保つ"],
    fixes: ["face"]
  },
  {
    id: "image", name: "イメージ映像", desc: "背景・Bロール・雰囲気カット",
    duration: 5, aspect: "16:9",
    lighting: ["golden hour"], textures: ["cinematic"], colors: ["warm tone"],
    cameras: ["dolly in", "locked-off", "pan right"],
    startSize: "wide shot", endSize: "medium shot", height: "eye level", pace: "slow",
    avoid: ["jitter", "temporal flicker"],
    locks: [],
    fixes: ["place", "tone"]
  }
];

/* 用途の質感は、画風が決まっていれば画風に合う言葉へ入れ替える。
   アニメに「35mm film」を足すと実写に寄ってしまうため。
   画風なし（以前の保存データ）は、これまでどおりの言葉を使う。 */
const STYLE_TEXTURES = {
  anime: { mv: ["clean line art", "glowing highlights"], image: ["painterly background", "clean line art"], _: ["clean line art", "soft cel shading"] },
  "3d":  { product: ["product studio", "soft global illumination"], cm: ["product studio", "soft global illumination"], _: ["soft global illumination"] }
};
function texturesFor(id, style, base) {
  const t = STYLE_TEXTURES[style];
  return (t ? (t[id] || t._) : base || []).slice();
}

/* 画像の役割を1つ選ぶと、「使う属性」と「使わない属性」が両方入る */
const IMAGE_ROLES = [
  { v: "face",     l: "キャラの顔",       uses: "顔立ちと髪型",             notUses: "背景・構図・衣装" },
  { v: "wardrobe", l: "衣装",             uses: "衣装の色と質感",           notUses: "人物とポーズ・背景" },
  { v: "product",  l: "商品・小道具",     uses: "商品の形状と質感",         notUses: "背景・持ち手" },
  { v: "place",    l: "場所・背景",       uses: "ロケーションの空間と光",   notUses: "人物" },
  { v: "tone",     l: "色のトーン見本",   uses: "色トーンの見本",           notUses: "人物と場所・構図" },
  { v: "compose",  l: "構図の参考",       uses: "構図とカメラ位置",         notUses: "人物の見た目・色" }
];

/* ---------- かんたんモードの質問（選ぶだけで埋まるもの） ---------- */

/* 主役の種類。書き出しの「内容」で主語をはっきりさせるために使う */
const SUBJECT_KINDS = [
  { v: "person",  l: "人物",             hint: "人が主役。実在の人の顔写真は参照に使えません" },
  { v: "product", l: "商品・モノ",       hint: "商品PR・物撮り" },
  { v: "place",   l: "風景・場所",       hint: "人が出ない情景カット" },
  { v: "chara",   l: "キャラクター",     hint: "アニメ・イラスト調の登場人物" }
];

/* 場所の候補。チップで選ぶか、自由に書いてもよい */
const PLACE_CHIPS = [
  "商店街", "街角", "室内", "カフェ", "自室", "スタジオ（白背景）",
  "自然・森", "海辺", "夜の街（ネオン）", "電車・駅", "ライブ会場", "屋上"
];

/* 展開の型。選ぶとビートのカメラの流れが決まる。
   空の cameras は「用途におまかせ」= 用途プリセットの流れを使う。 */
const FLOW_PATTERNS = [
  { v: "",        l: "用途におまかせ",   desc: "選んだ用途に合う流れを自動で当てます", cameras: [] },
  { v: "quiet",   l: "静か→動く→静か",  desc: "迷ったときの、基本の形",
    cameras: ["locked-off", "dolly in", "locked-off"] },
  { v: "closein", l: "だんだん寄る",     desc: "主役に注目を集めたいとき",
    cameras: ["dolly in"] },
  { v: "pullout", l: "ゆっくり引く",     desc: "全体像を最後に見せたいとき",
    cameras: ["dolly out"] },
  { v: "steady",  l: "ずっと固定",       desc: "被写体の動きだけを見せたいとき",
    cameras: ["locked-off"] },
  { v: "follow",  l: "手持ちで追う",     desc: "ドキュメンタリー風・臨場感",
    cameras: ["handheld", "tracking"] }
];

/* 「固定」で選べるもの。選んだぶんだけ固定の指示文になる。
   avoid は、その固定を守らせるために効く技術的な禁止語。 */
const FIX_TARGETS = [
  { v: "face",     l: "顔と髪型",       lock: "顔立ち・髪型は最後まで同一に保つ",   avoid: ["identity drift", "morphing faces"] },
  { v: "wardrobe", l: "衣装",           lock: "衣装は途中で変えない",               avoid: [] },
  { v: "product",  l: "商品の形と色",   lock: "商品の形・色・ロゴを変えない",       avoid: ["duplicated objects", "warped text"] },
  { v: "place",    l: "場所",           lock: "背景の世界観・場所を変えない",       avoid: [] },
  { v: "tone",     l: "全体の色味",     lock: "全体の色味と明るさを変えない",       avoid: [] },
  { v: "count",    l: "人数・個数",     lock: "登場人物の人数と小道具の個数を変えない", avoid: ["duplicated objects"] }
];

/* ---------- 特殊素材（ストーリーボード・3Dブロックアウト） ----------
   SKILL.md の点検項目に対応させるための構造化フィールド。
   通常の画像と違い、追加の入力欄と専用の検証（validator.js の V24/V25）を持つ。 */
const SPECIALTY_KINDS = [
  { v: "",              l: "（通常の素材）" },
  { v: "storyboard",    l: "ストーリーボード",
    uses: "コマ割りと読み順", notUses: "背景の質感・色（構図の参考のみ）" },
  { v: "blockout-rough", l: "3Dの下書き・粗い（ブロックアウト）",
    uses: "人物と物の配置・動線", notUses: "白模型の質感・色",
    carryHint: "人物配置・動線", discardDefault: "白模型の質感・色・素材" },
  { v: "blockout-fine",  l: "3Dの下書き・細かい（ブロックアウト）",
    uses: "構図とカメラ位置", notUses: "白模型の質感・色",
    carryHint: "カメラ位置・画角・構図", discardDefault: "白模型の質感・色・素材" }
];

/* ストーリーボードのコマ数は「1行＝1コマ」で数える。app.js（画面）・
   builder.js（出力）・validator.js（検証）の3箇所から呼ぶ共有関数。
   専用の数値入力を別に持たず、常にここから数え直すことでズレを防ぐ。 */
function panelCount(sbPanels) {
  return String(sbPanels || "").split("\n").map(s => s.trim()).filter(Boolean).length;
}

/* ---------- 素材の役割プリセット（入力補助のdatalist用） ---------- */
const REF_ROLE_PRESETS = {
  image: [
    "顔立ちと髪型", "衣装の色と質感", "商品の形状と質感", "ロケーションの空間と光",
    "小道具の形状", "色トーンの見本"
  ],
  video: [
    "動作のリズム", "カメラワーク", "テンポと時系列",
    "編集する元の映像そのもの", "延長する元の映像そのもの"
  ],
  audio: ["声質", "台詞", "環境音", "効果音", "音楽"]
};

const REF_NOTUSE_PRESETS = [
  "背景・構図", "見た目と場所", "衣装", "人物とポーズ",
  "色と質感", "照明", "テクスチャと色（形だけ使う）"
];

/* ---------- 最初・最後・途中の絵の決め方 ---------- */
const FRAME_MODES = [
  { v: "",          l: "使わない" },
  { v: "semantic",  l: "似せる：この絵で始めて、この絵で終わる（だいたい合う）" },
  { v: "keyframes", l: "順番どおり：並べた画像を、順にコマとして通る" },
  { v: "strict",    l: "ぴったり：最初と最後の絵をそのまま使う（専用の機能）" }
];

/* ---------- 延長の向き（値は保存データと同じ。backward＝続き） ---------- */
const EXTEND_DIRS = [
  { v: "backward", l: "この続きを作る（動画の終わりから先へ）" },
  { v: "forward", l: "この前の場面を作る（動画の始まりより前）" }
];

/* ---------- 編集のしかた（公式の「編集とわかる言葉」に合わせる） ---------- */
const EDIT_KINDS = [
  { v: "replace", l: "入れ替える", a: "いまあるもの", b: "入れ替えるもの" },
  { v: "change",  l: "変える",     a: "変えるもの",   b: "どう変えるか" },
  { v: "add",     l: "足す",       a: "どこに",       b: "足すもの" },
  { v: "remove",  l: "消す",       a: "消すもの",     b: "" },
  { v: "free",    l: "自由に書く", a: "変えたいこと", b: "" }
];
const EDIT_QUICK = [
  { l: "BGMを消す",     kind: "remove",  a: "BGM", b: "" },
  { l: "字幕を消す",    kind: "remove",  a: "画面の字幕", b: "" },
  { l: "衣装を変える",  kind: "change",  a: "人物の衣装", b: "" },
  { l: "背景を変える",  kind: "replace", a: "背景", b: "" },
  { l: "時間帯を変える", kind: "change", a: "時間帯と光", b: "" }
];

/* ============================================================
   プロンプトのことば
   公式で確かめたこと（2026-12-28）
     ・2.6 と 2.5 の仲間は、日本語・英語・中国語など11の言語で書ける（FACT_SOURCES.api と spec）
     ・どの言語がいちばんよい、とは書かれていない
     ・1つの文に言語を混ぜてよいか・悪いかも、書かれていない
     ・中国語でないせりふは、せりふの前に言語を書く。せりふの中では言語を混ぜない（後半は 2.0 のガイド）
   公式に無いことを「推奨」と書かないこと。
   ============================================================ */
const LANG_FACTS = { checkedAt: "2026-12-28", sources: [FACT_SOURCES.api, FACT_SOURCES.spec] };
const PROMPT_LANGS = [
  { v: "mix", l: "日英ミックス", now: "日英ミックス",
    why: "あなたの文は日本語、カメラや光の言葉は撮影でよく使う英語にします。混ぜたときの効き目は公式に書かれていないので、うまくいかないときは、どちらかにそろえて比べてください。" },
  { v: "ja", l: "日本語でそろえる", now: "日本語",
    why: "あなたにも読みやすい形です。素材の番号と、公式が決めた合図の英語（編集・延長など）だけは残ります。" },
  { v: "en", l: "英語でそろえる", now: "英語",
    why: "見出しと選んだ言葉を英語にします。あなたが書いた文は、このツールでは訳せないので日本語のまま残ります。せりふは、話す言葉のまま残します。" }
];

/* このツールが用意している日本語の決まり文句 → 英語。「英語でそろえる」のときだけ使う */
const JA_EN = {
  "顔立ち・髪型は最後まで同一に保つ": "Keep the same facial features and hairstyle from start to end",
  "衣装は途中で変えない": "Keep the same outfit throughout",
  "小道具の個数を変えない": "Keep the number of props the same",
  "背景の世界観・場所を変えない": "Keep the same location and background setting",
  "時間帯と天候を変えない": "Keep the same time of day and weather",
  "カメラの動きは1ショットにつき1つだけ": "Only one camera move per shot",
  "画面に映るのは、上に書いたものだけ": "Only what is described above is in the frame",
  "最初から最後まで、ひと続きの映像": "One continuous take from start to end",
  "登場人物の人数を増やさない": "Keep the number of characters the same",
  "画面内に文字を勝手に出さない": "Show only the lettering specified here",
  "商品の形・色・ロゴを変えない": "Keep the product's shape, color and logo unchanged",
  "全体の色味と明るさを変えない": "Keep the overall color and brightness consistent",
  "登場人物の人数と小道具の個数を変えない": "Keep the number of characters and props the same",
  "顔立ちと髪型": "facial features and hairstyle", "背景・構図・衣装": "background, composition or outfit", "背景・構図": "background or composition",
  "衣装の色と質感": "outfit colors and fabric", "人物とポーズ・背景": "person, pose or background", "人物とポーズ": "person or pose",
  "商品の形状と質感": "product shape and material", "背景・持ち手": "background or the hand holding it",
  "ロケーションの空間と光": "location, space and light", "人物": "people", "色トーンの見本": "color tone", "人物と場所・構図": "people, location or composition",
  "構図とカメラ位置": "composition and camera position", "人物の見た目・色": "the person's look or colors", "小道具の形状": "prop shape",
  "動作のリズム": "rhythm of the movement", "カメラワーク": "camera work", "テンポと時系列": "pacing and timing", "見た目と場所": "look or location",
  "衣装": "outfit", "色と質感": "colors or texture", "照明": "lighting", "テクスチャと色（形だけ使う）": "texture or colors (use the shape only)",
  "声質": "voice quality", "台詞": "dialogue", "環境音": "ambient sound", "効果音": "sound effects", "音楽": "music",
  "コマ割りと読み順": "panel layout and reading order", "背景の質感・色（構図の参考のみ）": "background texture or colors (composition only)",
  "人物と物の配置・動線": "positions and movement paths of people and objects", "白模型の質感・色": "the texture or color of the blank model",
  "白模型の質感・色・素材": "texture, color and material of the blank model", "人物配置・動線": "positions and movement paths", "カメラ位置・画角・構図": "camera position, framing and composition",
  "MV": "music video", "CM・広告": "commercial", "ショートドラマ": "short drama", "商品紹介": "product showcase", "SNSショート": "social media short", "イメージ映像": "mood video",
  "商店街": "shopping street", "街角": "street corner", "室内": "indoors", "カフェ": "cafe", "自室": "bedroom", "スタジオ（白背景）": "studio with a white background",
  "自然・森": "forest", "海辺": "seaside", "夜の街（ネオン）": "city at night with neon signs", "電車・駅": "train station", "ライブ会場": "live music venue", "屋上": "rooftop",
  "BGM": "background music", "画面の字幕": "on-screen subtitles", "人物の衣装": "the character's outfit", "背景": "the background", "時間帯と光": "time of day and lighting"
};
