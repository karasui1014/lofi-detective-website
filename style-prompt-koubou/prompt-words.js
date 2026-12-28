/* ============================================================
   言葉の表（画面にはさわらない）
   ============================================================
   data.js は「選択肢の一覧」で、studio の外の道具（作曲スキル）も同じファイルを読んでいる。
   形を変えると向こうが動かなくなるため、v6.1 向けに足した言葉は、すべてこちらに置く。

     ・文章版で使う言い回し（data.js のタグは、単語の並びなので、そのままでは文にならない）
     ・おまかせで足す言葉の、日本語の意味
     ・歌詞の角かっこに書く、制作の指示

   ⚠️ 辞典（style-dictionary.js / instrument-techniques.js）の英語は、ここには写さない。
      あちらは元データで、言い換えてはいけないため。 */
(function (root) {
  "use strict";

  /* ---------- ジャンル：文章版 ----------
     noun : 「A … song」の … にあたる、その曲を指す言い方
     blend: 2つ目に選んだとき「blended with …」に続く言い方 */
  const GENRE = {
    jpop:       { noun: "J-pop song",                       blend: "J-pop" },
    citypop:    { noun: "Japanese city pop song",           blend: "Japanese city pop" },
    lofi:       { noun: "lo-fi hip hop track",              blend: "lo-fi hip hop" },
    ballad:     { noun: "emotional ballad",                 blend: "emotional balladry" },
    jrock:      { noun: "J-rock song",                      blend: "J-rock" },
    anison:     { noun: "anime opening theme",              blend: "the drive of an anime opening theme" },
    anied:      { noun: "anime ending theme",               blend: "the warmth of an anime ending theme" },
    idol:       { noun: "Japanese idol pop song",           blend: "Japanese idol pop" },
    vocaloid:   { noun: "Vocaloid-style electropop song",   blend: "Vocaloid-style electropop" },
    edm:        { noun: "EDM festival anthem",              blend: "festival EDM" },
    house:      { noun: "deep house track",                 blend: "deep house" },
    techno:     { noun: "melodic techno track",             blend: "melodic techno" },
    synthwave:  { noun: "synthwave track",                  blend: "synthwave" },
    hiphop:     { noun: "hip hop track",                    blend: "hip hop" },
    trap:       { noun: "trap track",                       blend: "trap" },
    rnb:        { noun: "smooth R&B song",                  blend: "smooth R&B" },
    funk:       { noun: "funk and soul song",               blend: "funk and soul" },
    jazz:       { noun: "jazz song",                        blend: "jazz" },
    bossa:      { noun: "bossa nova song",                  blend: "bossa nova" },
    acoustic:   { noun: "acoustic folk song",               blend: "acoustic folk" },
    orchestral: { noun: "cinematic orchestral piece",       blend: "cinematic orchestral music" },
    wafu:       { noun: "epic Japanese orchestral piece",   blend: "epic Japanese orchestral music" },
    enka:       { noun: "traditional Japanese enka ballad", blend: "traditional Japanese enka" },
    metal:      { noun: "heavy metal song",                 blend: "heavy metal" },
    punk:       { noun: "punk rock song",                   blend: "punk rock" },
    reggae:     { noun: "reggae song",                      blend: "reggae" },
    gospel:     { noun: "gospel song",                      blend: "gospel" },
    ambient:    { noun: "ambient piece",                    blend: "ambient music" },
    chiptune:   { noun: "chiptune track",                   blend: "chiptune" },
    kayoukyoku: { noun: "retro Showa-era kayoukyoku pop song", blend: "retro Showa-era kayoukyoku" },
    drumnbass:  { noun: "drum and bass track",              blend: "drum and bass" },
    /* ここから下は MORE_GENRES の分 */
    pop:        { noun: "pop song",                         blend: "modern pop" },
    rock:       { noun: "rock song",                        blend: "rock" },
    kpop:       { noun: "K-pop song",                       blend: "K-pop" },
    disco:      { noun: "disco song",                       blend: "disco" },
    dubstep:    { noun: "dubstep track",                    blend: "dubstep" },
    blues:      { noun: "blues song",                       blend: "blues" },
    country:    { noun: "country song",                     blend: "country" },
    latin:      { noun: "latin pop song",                   blend: "latin pop" },
    world:      { noun: "world music piece",                blend: "world music" },
    celtic:     { noun: "Celtic folk song",                 blend: "Celtic folk" },
    classical:  { noun: "classical piece",                  blend: "classical music" },
    shoegaze:   { noun: "shoegaze song",                    blend: "shoegaze" },
    prog:       { noun: "progressive rock song",            blend: "progressive rock" },
    kids:       { noun: "children's song",                  blend: "children's music" },
    lullaby:    { noun: "lullaby",                          blend: "a lullaby feel" }
  };

  /* ---------- data.js に足す選択肢 ----------
     data.js は作曲スキルも読むので変えず、画面で使うときに extendDB で合わせる。
     ジャンル名と楽器名は、英語で広く使われている呼び名だけ。inst と prod は、日本語の意味がある言葉（AUTO_JA・AUTO_PROD）から選ぶ */
  const MORE_GENRES = [
    // data.js のアニソンは「opening theme」なので、エンディングを頼まれたときに使う分
    { id: "anied",     label: "アニメのエンディング", tag: "anime ending theme", bpm: [72, 132, 96], inst: ["soft piano", "clean electric guitar", "soft strings"], prod: "polished radio-ready mix", excl: "EDM drop, heavy distortion", moods: ["nostalgic", "hopeful", "bittersweet"] },
    { id: "pop",       label: "洋楽ポップ",       tag: "pop",               bpm: [95, 130, 116],  inst: ["warm synth chords", "groovy bassline", "punchy drums"], prod: "polished radio-ready mix", excl: "lo-fi, heavy distortion", moods: ["uplifting", "romantic", "euphoric"] },
    { id: "rock",      label: "洋楽ロック",       tag: "rock",              bpm: [100, 160, 128], inst: ["distorted guitar riffs", "tight drums", "melodic bass"], prod: "high-energy band sound", excl: "EDM, hip hop beat", moods: ["energetic", "aggressive", "triumphant"] },
    { id: "kpop",      label: "K-POP",            tag: "K-pop",             bpm: [100, 140, 124], inst: ["bright synth", "deep sub bass", "punchy drums"], prod: "polished high-energy mix", excl: "lo-fi, muddy mix", moods: ["energetic", "playful", "euphoric"] },
    { id: "disco",     label: "ディスコ",         tag: "disco",             bpm: [110, 128, 120], inst: ["clean funk guitar", "groovy bassline", "four-on-the-floor drums"], prod: "tight groovy band sound", excl: "lo-fi, heavy distortion", moods: ["euphoric", "playful", "energetic"] },
    { id: "dubstep",   label: "ダブステップ",     tag: "dubstep",           bpm: [136, 146, 140], inst: ["glitchy synth", "deep sub bass", "electronic drums"], prod: "massive festival drop", excl: "acoustic, jazz", moods: ["aggressive", "dark", "energetic"] },
    { id: "blues",     label: "ブルース",         tag: "blues",             bpm: [60, 120, 84],   inst: ["clean electric guitar", "hammond organ", "brush kit drums"], prod: "intimate room sound", excl: "EDM, autotune", moods: ["melancholic", "sensual", "nostalgic"] },
    { id: "country",   label: "カントリー",       tag: "country",           bpm: [80, 130, 104],  inst: ["fingerstyle acoustic guitar", "upright bass", "light percussion"], prod: "organic natural recording", excl: "synth, autotune", moods: ["hopeful", "nostalgic", "playful"] },
    { id: "latin",     label: "ラテン",           tag: "latin pop",         bpm: [90, 128, 104],  inst: ["nylon guitar", "brass section", "light percussion"], prod: "tight groovy band sound", excl: "EDM drop, heavy distortion", moods: ["playful", "sensual", "euphoric"] },
    { id: "world",     label: "民族音楽",         tag: "world music",       bpm: [70, 130, 100],  inst: ["light percussion", "nylon guitar", "soft strings"], prod: "organic natural recording", excl: "EDM, autotune", moods: ["mysterious", "peaceful", "epic"] },
    { id: "celtic",    label: "ケルト",           tag: "Celtic folk",       bpm: [80, 130, 108],  inst: ["fingerstyle acoustic guitar", "soft strings", "light percussion"], prod: "organic natural recording", excl: "synth, autotune", moods: ["mysterious", "peaceful", "epic"] },
    { id: "classical", label: "クラシック",       tag: "classical",         bpm: [56, 130, 80],   inst: ["grand piano", "soft strings"], prod: "intimate room sound", excl: "pop drums, synth, autotune", moods: ["peaceful", "romantic", "epic"] },
    { id: "shoegaze",  label: "シューゲイザー",   tag: "shoegaze",          bpm: [80, 130, 104],  inst: ["distorted guitar riffs", "atmospheric pads", "melodic bass"], prod: "wall of sound", excl: "trap, polished pop", moods: ["dreamy", "nostalgic", "melancholic"] },
    { id: "prog",      label: "プログレ",         tag: "progressive rock",  bpm: [90, 160, 132],  inst: ["driving electric guitar", "hammond organ", "melodic bass"], prod: "wide cinematic mix", excl: "EDM, trap", moods: ["mysterious", "epic", "energetic"] },
    { id: "kids",      label: "童謡・こどもの歌", tag: "children's song",   bpm: [90, 130, 112],  inst: ["grand piano", "light percussion"], prod: "organic natural recording", excl: "EDM, heavy distortion, trap", moods: ["playful", "cozy", "hopeful"] },
    { id: "lullaby",   label: "子守唄",           tag: "lullaby",           bpm: [54, 80, 64],    inst: ["soft piano", "soft strings"], prod: "intimate room sound", excl: "EDM, heavy drums, distortion", moods: ["peaceful", "cozy", "dreamy"] }
  ];
  const MORE_INST = {
    "鍵盤": [{ id: "pipeorg", label: "パイプオルガン", tag: "pipe organ" }, { id: "musicbox", label: "オルゴール", tag: "music box" }],
    "ギター・ベース": [{ id: "nylong", label: "ナイロン弦ギター", tag: "nylon guitar" }, { id: "eguitar", label: "エレキギター", tag: "electric guitar" }, { id: "ukulele", label: "ウクレレ", tag: "ukulele" }, { id: "bassg", label: "ベース", tag: "bass guitar" }],
    "ドラム・リズム": [{ id: "livedr", label: "生ドラム", tag: "live drums" }, { id: "perc", label: "パーカッション", tag: "hand percussion" }],
    "管弦・オーケストラ": [{ id: "harp", label: "ハープ", tag: "harp" }, { id: "timpani", label: "ティンパニ", tag: "timpani" }],
    "質感・その他": [{ id: "harmonica", label: "ハーモニカ", tag: "harmonica" }, { id: "accordion", label: "アコーディオン", tag: "accordion" }, { id: "bells", label: "鈴（冬の曲に）", tag: "sleigh bells" }, { id: "rain", label: "雨の音", tag: "rain ambience" }, { id: "wave", label: "波の音", tag: "ocean wave ambience" }]
  };
  /* 46種を1列に並べると探せないので、近いものどうしでまとめて見せる */
  const GENRE_GROUPS = [
    ["ポップ・歌もの", ["jpop", "citypop", "ballad", "anison", "anied", "idol", "vocaloid", "kpop", "pop"]],
    ["ロック・バンド", ["jrock", "rock", "metal", "punk", "shoegaze", "prog"]],
    ["ヒップホップ・R&B", ["lofi", "hiphop", "trap", "rnb", "funk", "gospel"]],
    ["ダンス・電子の音", ["edm", "house", "disco", "techno", "synthwave", "drumnbass", "dubstep", "chiptune"]],
    ["ジャズ・アコースティック・世界の音楽", ["jazz", "bossa", "blues", "acoustic", "country", "latin", "reggae", "celtic", "world"]],
    ["映画・和・静かな曲", ["orchestral", "classical", "ambient", "wafu", "enka", "kayoukyoku", "kids", "lullaby"]]
  ];
  /* 大きなジャンルの中で、速さがはっきり違うもの。「ユーロビート」を EDM の 128 のままにしないため。値は、広く知られている目安 */
  const OWN_TEMPO = { eurobeat: 155, hardstyle: 150, gabber: 180, hyperpop: 150, "future bass": 150, trance: 138, drill: 142, amapiano: 112, "new jack swing": 108, "boogie-woogie": 160, rockabilly: 170, "melodic hardcore": 190, "death metal": 190 };
  /** data.js の一覧に、上の分を足した写しを返す（元の DB は変えない） */
  const extendDB = DB => Object.assign({}, DB, {
    genres: DB.genres.concat(MORE_GENRES),
    instrumentGroups: DB.instrumentGroups.map(g => ({ group: g.group, items: g.items.concat(MORE_INST[g.group] || []) }))
  });

  /* ---------- 声：文章版 ---------- */
  const SINGER = {
    female: "female voice", male: "male voice", girl: "youthful, high-pitched female voice",
    boy: "youthful, androgynous male voice", choir: "layered choir"
  };
  const QUALITY = {
    clear: "clear, expressive", breathy: "breathy, intimate", powerful: "powerful, soaring", sweet: "sweet, cute",
    husky: "raspy, husky", soulful: "soulful, emotional", gentle: "gentle, warm"
  };
  /* 声の高さと太さ。data.js の声質（ハスキーなど）とは別に選べる。clash は、同時に選べない相手 */
  const TONES = [
    { id: "low",   label: "低め", tag: "deep",          clash: "high" },
    { id: "high",  label: "高め", tag: "high-pitched",  clash: "low" },
    { id: "thick", label: "太め", tag: "full-bodied",   clash: "thin" },
    { id: "thin",  label: "細め", tag: "delicate thin", clash: "thick" }
  ];
  /* 「声の形容」ではなく「歌い方」。前に付けると "rhythmic rap flow female vocals" と英語にならないので、後ろに付ける */
  const QUALITY_AFTER = {
    rap:     { tag: "with rhythmic rap flow",      sentence: "with a rhythmic rap flow" },
    vibrato: { tag: "with deep kobushi vibrato",   sentence: "with a deep kobushi vibrato" }
  };

  const TEMPO = { veryslow: "a slow", slow: "a laid-back", mid: "", upbeat: "an upbeat", fast: "a fast, driving", veryfast: "a blazing-fast" };

  const METER = {
    "34":  "3/4 waltz time",
    "68":  "6/8 time with a flowing compound rhythm",
    "54":  "5/4 time with an off-kilter groove",
    "78":  "7/8 time with a complex syncopated rhythm",
    "128": "12/8 time with a bluesy shuffle rhythm"
  };
  const GROOVE = {
    straight: "a tight, straight groove", swing: "a medium swing feel", shuffle: "a laid-back shuffle",
    halftime: "a half-time groove", syncopated: "a syncopated rhythm"
  };

  /* ---------- 仕上がり：文章版（冠詞つき） ---------- */
  const PROD = {
    polished: "polished, radio-ready production", lofiTex: "a dusty lo-fi texture", analog: "warm analog production",
    reverb: "a reverb-heavy, atmospheric mix", punchy: "a punchy, modern mix", cinematic: "a wide cinematic mix",
    intimate: "an intimate room sound", gated80s: "80s production with gated reverb",
    minimal: "a minimal, sparse arrangement", wall: "wall-of-sound production"
  };
  const ERA = {
    "70s": "a 70s vintage feel", "80s": "an 80s retro feel", "90s": "a 90s feel", "00s": "a 2000s feel",
    modern: "a modern 2020s feel", future: "a futuristic feel"
  };
  const DYN = {
    explosive: "Quiet verses build to an explosive chorus.",
    build: "The emotion builds gradually from start to finish.",
    steady: "The groove stays steady and hypnotic throughout.",
    drop: "Tension builds into a massive drop."
  };

  /* ---------- おまかせで足す言葉（data.js の genres[].inst / prod）の日本語と、仕上がりの文章版 ---------- */
  const AUTO_JA = {
    "bright synth": "明るいシンセ", "clean electric guitar": "クリーンギター", "punchy drums": "パンチのあるドラム",
    "electric piano": "エレピ", "slap bass": "スラップベース", "clean funk guitar": "カッティングギター",
    "warm Rhodes piano": "あたたかいエレピ", "vinyl crackle": "レコードノイズ", "soft boom bap drums": "やわらかいヒップホップのドラム",
    "grand piano": "グランドピアノ", "lush strings": "豊かなストリングス", "soft drums": "静かなドラム",
    "driving electric guitar": "疾走するエレキギター", "tight drums": "引きしまったドラム", "melodic bass": "よく動くベース",
    "fast electric guitar": "速いエレキギター", "bright synth lead": "明るいシンセのメロディ", "double-time drums": "倍の速さで刻むドラム",
    "sparkling synth": "キラキラしたシンセ", "four-on-the-floor drums": "四つ打ちのドラム", "bright brass hits": "明るいブラスの合いの手",
    "glitchy synth": "ザクザク刻むシンセ", "fast arpeggios": "速い分散和音", "electronic drums": "電子ドラム",
    "supersaw synth": "分厚く明るいシンセ", "big room drums": "大きな会場向けのドラム", "deep sub bass": "重低音ベース",
    "four-on-the-floor kick": "四つ打ちのキック", "warm synth chords": "あたたかいシンセの和音", "groovy bassline": "ノリのいいベース",
    "hypnotic synth sequence": "くり返すシンセ", "driving kick": "前へ進むキック", "dark pads": "暗い持続音のシンセ",
    "analog synth pads": "アナログシンセの持続音", "gated reverb drums": "80年代風に響くドラム", "Moog bass": "太いシンセベース",
    "heavy 808 bass": "重い808ベース", "minimal melody": "音数の少ないメロディ",
    "rolling hi-hats": "細かく刻むハイハット", "booming 808": "響く808ベース", "dark synth": "暗いシンセ",
    "silky electric piano": "なめらかなエレピ", "finger-snap beat": "指パッチンのビート", "warm bass": "あたたかいベース",
    "wah-wah guitar": "ワウギター", "brass section": "ブラスセクション",
    "piano trio": "ピアノトリオ", "upright bass": "ウッドベース", "brush kit drums": "ブラシのドラム",
    "nylon guitar": "ナイロン弦のギター", "soft percussion": "やわらかい打楽器", "smooth bass": "なめらかなベース",
    "fingerstyle acoustic guitar": "指弾きのアコギ", "soft strings": "静かなストリングス", "light percussion": "軽い打楽器",
    "sweeping strings": "うねるストリングス", "french horns": "ホルン", "timpani rolls": "ティンパニの連打",
    "taiko drums": "和太鼓", "shakuhachi flute": "尺八", "koto": "琴",
    "kobushi vibrato melody": "こぶしの効いたメロディ", "strings": "ストリングス", "shamisen": "三味線",
    "distorted guitar riffs": "歪んだギターのくり返し", "double bass drums": "両足で連打するバスドラム", "aggressive bass": "攻めたベース",
    "power chords": "パワーコードのギター", "fast drums": "速いドラム", "raw bass": "荒いベース",
    "offbeat guitar skank": "裏拍で刻むギター", "deep bass": "深いベース", "laid-back drums": "ゆったりしたドラム",
    "hammond organ": "ハモンドオルガン", "choir claps": "聖歌隊の手拍子", "soulful piano": "ソウルフルなピアノ",
    "evolving pads": "ゆっくり変わる持続音", "soft piano": "静かなピアノ", "field recordings": "自然や街の録音",
    "8-bit square wave leads": "8bitのメロディ", "chip arpeggios": "ゲーム音の分散和音", "retro game drums": "昔のゲーム風ドラム",
    "retro brass section": "レトロなブラス", "groovy bass": "ノリのいいベース",
    "fast breakbeats": "速いブレイクビーツ", "deep rolling bass": "うねる低音ベース", "atmospheric pads": "空気感のある持続音"
  };
  const AUTO_PROD = {
    "polished radio-ready mix":          { ja: "ラジオで流れるようなツヤのある音",   s: "a polished, radio-ready mix" },
    "80s analog warmth":                 { ja: "80年代のアナログの温かみ",           s: "80s analog warmth" },
    "dusty lo-fi texture":               { ja: "ざらついたLo-fiの質感",              s: "a dusty lo-fi texture" },
    "intimate spacious mix":             { ja: "声が近く、広がりのある音",           s: "an intimate, spacious mix" },
    "high-energy band sound":            { ja: "勢いのあるバンドの音",               s: "a high-energy band sound" },
    "polished high-energy mix":          { ja: "勢いとツヤのある音",                 s: "a polished, high-energy mix" },
    "kawaii bright production":          { ja: "明るくてかわいい音",                 s: "bright, kawaii production" },
    "tight digital production":          { ja: "引きしまったデジタルの音",           s: "tight digital production" },
    "massive festival drop":             { ja: "フェスのような大きなドロップ",       s: "a massive festival drop" },
    "club-ready groove":                 { ja: "クラブで鳴らせるノリ",               s: "a club-ready groove" },
    "underground club mix":              { ja: "地下のクラブのような音",             s: "an underground club mix" },
    "retro-futuristic 80s production":   { ja: "80年代が夢見た未来の音",             s: "retro-futuristic 80s production" },
    "loop-based groove":                 { ja: "くり返しで作るノリ",                 s: "a loop-based groove" },
    "modern trap production":            { ja: "今のトラップの音",                   s: "modern trap production" },
    "silky modern mix":                  { ja: "なめらかで今っぽい音",               s: "a silky, modern mix" },
    "tight groovy band sound":           { ja: "引きしまったバンドのノリ",           s: "a tight, groovy band sound" },
    "intimate room sound":               { ja: "すぐ近くで演奏しているような音",     s: "an intimate room sound" },
    "warm cafe atmosphere":              { ja: "あたたかいカフェの空気",             s: "a warm cafe atmosphere" },
    "organic natural recording":         { ja: "生の演奏をそのまま録ったような音",   s: "an organic, natural recording" },
    "wide cinematic mix":                { ja: "映画のように広い音",                 s: "a wide cinematic mix" },
    "cinematic hybrid production":       { ja: "和と映画音楽を合わせた音",           s: "cinematic hybrid production" },
    "classic showa-era production":      { ja: "昭和の録音のような音",               s: "classic Showa-era production" },
    "wall of sound":                     { ja: "音の壁のような厚み",                 s: "a wall of sound" },
    "raw garage energy":                 { ja: "ガレージの荒い勢い",                 s: "raw garage energy" },
    "sunny island groove":               { ja: "日ざしの明るい島のノリ",             s: "a sunny island groove" },
    "uplifting live church sound":       { ja: "教会で歌う生の響き",                 s: "an uplifting live church sound" },
    "spacious ethereal texture":         { ja: "広く、透きとおった質感",             s: "a spacious, ethereal texture" },
    "retro game console sound":          { ja: "昔のゲーム機の音",                   s: "a retro game console sound" },
    "vintage 70s Japanese production":   { ja: "70年代の日本の録音のような音",       s: "vintage 70s Japanese production" },
    "high-energy electronic mix":        { ja: "勢いのある電子音楽の音",             s: "a high-energy electronic mix" }
  };

  /* ---------- 相談モードが足す言葉（data.js の consult[].opts[].apply.extra） ---------- */
  const CONSULT = {
    "vocal-forward mix, clear diction":     { ja: "声が前に出て、言葉がはっきり聞こえる",   s: "The vocals sit up front with clear diction.", vocal: true },
    "strong memorable melody, catchy hooks":{ ja: "覚えやすいメロディ",                     s: "It has a strong, memorable melody and catchy hooks." },
    "groove-focused, tight rhythm section": { ja: "ノリを中心にした、引きしまったリズム",   s: "It is groove-focused, with a tight rhythm section." }
  };

  /* ---------- セクションの演出を、スタイル欄にもひとこと書く ---------- */
  const FX_SUMMARY = [
    { ids: ["meter78", "meter54", "meter34", "meter68"], tag: "mid-song time signature changes", ja: "途中で拍子が変わる", s: "The time signature changes mid-song." },
    { ids: ["keyup", "keydown", "keyrel"], tag: "dramatic mid-song key change", ja: "途中で転調する", s: "There is a dramatic key change mid-song." },
    { ids: ["halftime", "doubletime"], tag: "tempo feel shifts between sections", ja: "途中でノリの速さが変わる", s: "The tempo feel shifts between sections." }
  ];

  /* ============================================================
     歌詞の角かっこに書く、制作の指示（v6.1 の公式の呼び名は production cues）
     ============================================================
     公式が言っているのは「角かっこの指示への従い方が良くなった」まで。書き方の決まりや、
     効く言葉の一覧は公開されていない。画面には必ず「参考（v6.1 では未確認）」と出すこと。
       voice: "soft" のように、声の説明（male vocal など）の前に付けられる言葉
       only : "vocal" は歌がある所だけで意味を持つ */
  const FX_CUE = {
    meter78: "switch to 7/8 time", meter54: "switch to 5/4 time", meter34: "switch to 3/4 waltz time",
    meter68: "switch to a flowing 6/8 feel", meter44back: "back to 4/4 time",
    keyup: "key change up", keydown: "key change down", keyrel: "change to the relative key",
    halftime: "half-time feel", doubletime: "double-time feel",
    build: "tension builds", breakdown: "quiet breakdown", drop: "massive drop",
    solo: "instrumental solo", acapella: "a cappella, vocals only", nodrums: "no drums"
  };
  const CUES = [
    { id: "soft",     label: "静かに歌う",         voice: "soft",      only: "vocal" },
    { id: "whisper",  label: "ささやく",           voice: "whispered", only: "vocal" },
    { id: "belt",     label: "力強く歌い上げる",   voice: "powerful",  only: "vocal" },
    { id: "falsetto", label: "裏声で歌う",         voice: "falsetto",  only: "vocal" },
    { id: "spoken",   label: "語りにする",         text: "spoken word", only: "vocal" },
    { id: "rap",      label: "ラップにする",       text: "rap verse",  only: "vocal" },
    { id: "harmony",  label: "ハモりを重ねる",     text: "stacked harmonies", only: "vocal" },
    { id: "crowd",    label: "みんなで歌う",       text: "crowd sing-along", only: "vocal" },
    { id: "pianoonly",label: "ピアノだけの伴奏",   text: "sparse piano accompaniment" },
    { id: "band",     label: "バンド全員が入る",   text: "full band comes in" },
    { id: "bigdrums", label: "ドラムを大きく",     text: "bigger drums" },
    { id: "warm",     label: "あたたかく",         text: "warm and tender" },
    { id: "ritard",   label: "だんだん遅く",       text: "slow down gradually" },
    { id: "fade",     label: "だんだん消える",     text: "fade out" }
  ];
  /* 1つの区切りの中で、同時に頼むと打ち消し合う組 */
  const CUE_CLASH = [
    ["nodrums", "drop"], ["nodrums", "bigdrums"], ["nodrums", "band"], ["nodrums", "doubletime"],
    ["acapella", "drop"], ["acapella", "solo"], ["acapella", "band"], ["acapella", "bigdrums"], ["acapella", "pianoonly"], ["acapella", "doubletime"],
    ["breakdown", "drop"], ["breakdown", "bigdrums"], ["breakdown", "band"], ["breakdown", "build"],
    ["pianoonly", "band"], ["pianoonly", "bigdrums"], ["pianoonly", "drop"],
    ["halftime", "doubletime"], ["doubletime", "ritard"],
    ["keyup", "keydown"], ["keyup", "keyrel"], ["keydown", "keyrel"],
    ["meter78", "meter54"], ["meter78", "meter34"], ["meter78", "meter68"], ["meter78", "meter44back"],
    ["meter54", "meter34"], ["meter54", "meter68"], ["meter54", "meter44back"],
    ["meter34", "meter68"], ["meter34", "meter44back"], ["meter68", "meter44back"],
    ["soft", "belt"], ["whisper", "belt"], ["whisper", "falsetto"], ["soft", "crowd"], ["whisper", "crowd"],
    ["spoken", "rap"], ["spoken", "harmony"], ["spoken", "falsetto"], ["spoken", "belt"], ["rap", "falsetto"],
    ["warm", "drop"]
  ];
  const WHO = [
    { id: "",       label: "指定なし" },
    { id: "female", label: "女性が歌う", text: "female vocal",  line: "Female vocal" },
    { id: "male",   label: "男性が歌う", text: "male vocal",    line: "Male vocal" },
    { id: "both",   label: "ふたりで",   text: "male and female vocals together", line: "Both vocals" }
  ];

  /* 歌詞の区切りの種類。tag は Suno の歌詞欄で広く使われている名前 */
  const KINDS = [
    { id: "intro",      label: "イントロ",       tag: "Intro" },
    { id: "verse",      label: "Aメロ",          tag: "Verse" },
    { id: "prechorus",  label: "Bメロ",          tag: "Pre-Chorus" },
    { id: "chorus",     label: "サビ",           tag: "Chorus" },
    { id: "lastchorus", label: "最後のサビ",     tag: "Final Chorus" },
    { id: "postchorus", label: "サビのあと",     tag: "Post-Chorus" },
    { id: "bridge",     label: "Cメロ",          tag: "Bridge" },
    { id: "interlude",  label: "間奏",           tag: "Interlude" },
    { id: "outro",      label: "アウトロ",       tag: "Outro" },
    { id: "cont",       label: "前の続き（見出しなし）", tag: "" }
  ];
  /* 演出を選ぶ行。data.js の sections は外の道具も読むので増やさず、「最後のサビだけ」はここで足す */
  const LAST_CHORUS_ROW = { id: "lastchorus", label: "最後のサビだけ", tag: "Final Chorus" };

  /* このツールだけで使う Suno の説明。版・上限は shared/ai-facts.js から読む */
  const SUNO_NOTES = {
    checkedAt: "2026-12-28",
    v6faq: "https://help.suno.com/en/articles/13924481",
    exclude: "https://help.suno.com/en/articles/3161921",
    /* 共通のファイルが読めなかったときの控え（オフラインの初回など）。ふだんは使わない */
    fallbackLimits: { style: 1000, lyrics: 5000, exclude: 1000 }
  };

  const api = {
    GENRE, MORE_GENRES, MORE_INST, GENRE_GROUPS, OWN_TEMPO, extendDB, SINGER, TONES, QUALITY, QUALITY_AFTER, TEMPO, METER, GROOVE, PROD, ERA, DYN, AUTO_JA, AUTO_PROD, CONSULT, FX_SUMMARY,
    FX_CUE, CUES, CUE_CLASH, WHO, KINDS, LAST_CHORUS_ROW, SUNO_NOTES
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.KOUBOU_WORDS = api;
})(typeof window !== "undefined" ? window : globalThis);
