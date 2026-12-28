/* ============================================================
   「どんな曲にしたい？」を読むための表 その2：音の頼み方（画面にはさわらない）
   ============================================================
   wish-words.js は「言葉 → 選択肢」の表。こちらは、何の音に対して言ったのかで意味が変わる言葉を置く。

     QUALITY … 「歪ませて」「重たい」「刻む」「ズンズン」。前か後ろの楽器（ギター・ドラム・声など）に付けて読む。
               「重たいドラム」は重い音、「重たい曲」は暗い曲。だから、相手が見つからなければ、ふつうの言葉として読み直す
     TONE    … 声の高さと太さ（低め・高め・太い・細い）
     CHANGE  … 「だんだん狂っていく」のような、変わっていく流れ
     BURST   … 「どーん」「ドカン」「ぶわっと」。サビなどの場所の話のときと、曲全体の話のときで、入れる先が変わる
     negation … 「〜したくない」「〜は苦手」「〜しすぎないで」

   ■ 言葉を足すとき
     同じ種類の行に足す。足したら tests/sound.test.mjs の表に1行足す。
     英語は、除外の言葉とぶつからないかを、テストが全ジャンルで見張っている。 */
(function (root) {
  "use strict";

  const G = "おじいさん|おじいちゃん|おばあさん|おばあちゃん|おじさん|おっさん|おばさん|お兄さん|お姉さん|女の人|女の子|少女|女性|女子|女|男の人|男の子|少年|男性|男子|男";
  const VO = "ボーカル|ヴォーカル|ボイス|ヴォイス|シンガー|歌手|歌い手|歌声|声";

  /* ---------- 音を出すもの。[種類, 言い方, 幅のある言葉か] ----------
     幅のある言葉（ギター・ドラム）は、質感の英語に置きかえる。ピアノやストリングスは、楽器はそのまま残して質感を足す。
     own … 三味線・サックスのように決まった楽器。英語の名前は wish-words.js から引いて、QUALITY の any を前に付ける */
  const NOUNS = [
    ["hats", "ハイハット|ハット", 1],
    ["own", "アコースティックギター|クラシックギター|アコギ|サックス|トランペット|ラッパ|バイオリン|ヴァイオリン|チェロ|フルート|篠笛|笛|ハープ|津軽三味線|三味線|お琴|琴|三線|尺八|二胡|シタール|タブラ|口笛|ハーモニカ|アコーディオン|オルゴール|マリンバ|木琴|鉄琴|グロッケン|ウクレレ|バンジョー|マンドリン|カリンバ|チェンバロ|クラリネット|オーボエ|ホルン|トロンボーン|ティンパニ|パーカッション|手拍子|和太鼓|太鼓|ウッドベース|エレピ|オルガン", 1],
    ["guitar", "エレキギター|エレキ", 0], ["guitar", "ギターリフ|ギター|リフ", 1],
    ["bass", "シンセベース|スラップベース|サブベース", 0], ["bass", "ベースライン|ベース|低音", 1],
    ["drums", "ドラムマシン", 0], ["drums", "ドラムス|ドラム|ビート|キック|バスドラム|バスドラ|スネア|リズム隊|打ち込み", 1],
    ["synth", "シンセサイザー|シンセパッド|シンセリード|シンセ|電子音", 1],
    ["piano", "グランドピアノ|ピアノ|鍵盤", 0], ["strings", "ストリングス|弦楽器|弦", 0],
    ["brass", "ブラス|ホーン|管楽器", 0], ["voice", VO, 0],
    ["all", "サウンド|音色|音(?![楽源符量痴声頭程階域数])", 1]
  ];

  /* ---------- 音の質感 ----------
     re … 動詞は「歪ませ」のように、打ち消し（ないで・たくない）の手前まで
     to … 相手ごとの英語。"inst:〜" は楽器、"quality:〜" は声質の選択肢の id。none は、相手が書かれていないときの英語（無ければ、ふつうの言葉として読み直す）
     no … 断られたとき、除外欄に書く形。無いもの（「柔らかくない」など）は、除外には入れない
     e  … 勢い（-2 〜 2）　ja … 画面と歌詞の指示に出す言い方 */
  const QUALITY = [
    { ja: "切り刻む", no: "chopped", any: "chopped", re: "切り刻(?:んだ|んで|む|み|ま|め)|チョップ(?:した)?", to: { voice: "chopped vocal samples", guitar: "chopped guitar samples", drums: "chopped breakbeat drums", all: "chopped-up samples" } },
    { ja: "歪ませる", no: "distorted", any: "distorted", e: .4, re: "(?:歪|ひず|ゆが)(?:ませ|みを(?:かけ|効かせ|きかせ|加え)|んだ|んでい|んで|む|ま(?=な|ず)|め|み(?=系|の|が|まく|気味|(?:す|過)ぎ|$))|(?:ディストーション|オーバードライブ|ファズ)(?:(?:を|が|で)?(?:深く|強く|強めに|軽く)?(?:かけ|効かせ|きかせ|効い|きい|かかっ))?|ギャンギャン|ギャリギャリ|ギュンギュン|ギュイーン|ジャリジャリ|音割れ(?:した|気味の)?",
      to: { guitar: "inst:distg", bass: "distorted fuzz bass", drums: "crunchy distorted drums", hats: "crunchy distorted hi-hats", synth: "gritty distorted synth", piano: "distorted electric piano", strings: "distorted strings", brass: "distorted brass", voice: "distorted vocals", all: "gritty distorted sound", none: "inst:distg" } },
    { ja: "きれいな音", any: "clean clear", re: "クリーン|きれい|綺麗|キレイ|澄んだ|澄んで|澄み切った", to: { guitar: "inst:cleang", bass: "clean smooth bass", synth: "clean bright synth", piano: "clean clear piano", strings: "clear elegant strings", brass: "clean bright brass", drums: "clean crisp drums", voice: "quality:clear", all: "clean clear sound" } },
    { ja: "うならせる", no: "growling", any: "howling", e: .4, re: "うなら(?:せ)?|うな(?:る|って|り)|唸(?:らせ|る|って|り)|吠え(?:る|て|させ)?|ブリブリ|ブイブイ|ブンブン", to: { guitar: "howling lead guitar", bass: "growling bass", drums: "roaring drums", synth: "growling synth bass", brass: "growling brass", voice: "growling gritty vocals", strings: "intense growling strings", all: "growling low end", none: "growling bass" } },
    { ja: "ズンズン響く", no: "pounding", any: "pounding", e: .4, re: "ズンズン|ズシズシ|ズシン|ドゥンドゥン|ズドドド|ドコドコ|ドカドカ|ドクドク|(?:ドンドン|どんどん)(?=と?(?:鳴|響|叩|打))", to: { drums: "pounding drums", bass: "thumping deep bass", all: "thumping low end", none: "thumping deep bass" } },
    { ja: "重い音", no: "heavy", any: "heavy", e: .3, re: "重(?:たい|たく|たさ|い|く|め|た?(?=(?:す|過)ぎ)|量感のある|厚な|厚に)|ヘヴィ|ヘビー|ずっしり|どっしり", to: { drums: "heavy hard-hitting drums", hats: "heavy hi-hats", guitar: "heavy distorted guitar riffs", bass: "heavy deep bass", synth: "heavy synth", piano: "heavy low piano chords", strings: "weighty low strings", brass: "heavy brass", all: "heavy weighty sound" } },
    { ja: "強く激しい音", no: "aggressive", any: "powerful intense", e: .5, re: "激し(?:い|く|め|さ|(?=(?:す|過)ぎ))|強(?:い|く|め|烈な|(?=(?:す|過)ぎ))|派手(?=[なにめ])|荒々し(?:い|く)|荒(?:い|く|っぽい|っぽく|め)|ガツン|ガツガツ|ガンガン|バキバキ|バチバチ|ゴリゴリ|叩きつけ|暴れ|攻めた", to: { drums: "powerful hard-hitting drums", hats: "aggressive hi-hats", guitar: "inst:distg", bass: "aggressive gritty bass", synth: "aggressive synth", piano: "powerful pounding piano", strings: "intense dramatic strings", brass: "bold powerful brass", all: "bold powerful sound" } },
    { ja: "控えめな音", any: "soft understated", e: -.4, re: "目立た(?:な(?:い|く)|せな(?:い|く)|ず)|控え(?:め|て)|ひかえめ|抑え(?:め|て|た|気味)|おさえめ|小さ(?:め|く)|そっと|さりげな", to: { voice: "soft hushed vocals", drums: "soft restrained drums", hats: "soft light hi-hats", guitar: "soft understated guitar", bass: "soft subtle bass", synth: "soft subtle synth", piano: "soft delicate piano", strings: "soft subtle strings", brass: "soft muted brass", all: "soft understated sound" } },
    { ja: "やわらかい音", any: "soft gentle", e: -.3, re: "薄(?:く|め|い)|軽(?:い|く|め|やか)|かる(?:く|い)|やわらか|柔らか|繊細", to: { drums: "soft light drums", hats: "soft light hi-hats", guitar: "soft gentle guitar", bass: "soft round bass", synth: "soft airy synth", piano: "soft delicate piano", strings: "soft gentle strings", brass: "soft mellow brass", all: "soft gentle sound" } },
    { ja: "壊れたような音", no: "broken", any: "broken detuned", re: "壊れ(?:た|て(?=い?な)|かけの|そうな|(?=(?:す|過)ぎ))|こわれた|調子の?(?:外れた|はずれた)|調律の(?:狂|くる)った", to: { piano: "broken detuned piano", guitar: "broken detuned guitar", synth: "broken glitchy synth", drums: "broken glitchy drums", bass: "broken distorted bass", strings: "broken detuned strings", voice: "broken glitchy vocals", all: "broken glitchy sound" } },
    { ja: "こもらせる", no: "muffled", any: "muffled", re: "(?:こも|篭|籠)(?:らせ|ら(?=な|ず)|った|って|り(?=気味|(?:す|過)ぎ)|る)|くぐもっ(?:た|て)|ぼやけ(?:た|て)|ぼやかし", to: { voice: "muffled lo-fi vocals", drums: "muffled drums", hats: "muffled hi-hats", guitar: "muffled guitar", bass: "muffled warm bass", synth: "muffled filtered synth", piano: "muffled felt piano", strings: "muffled strings", brass: "muted brass", all: "muffled lo-fi sound", none: "muffled lo-fi sound" } },
    { ja: "響かせる", no: "reverb-heavy", any: "echoing resonant", re: "響(?:かせ|き渡|か|く|い|き)|反響|(?:リバーブ|エコー|残響)(?:を|が|は)?(?:たっぷり|深く|深め|強く|強めに?|多め)?(?:に)?(?:かけ|効かせ|きかせ|効い|きい|かかっ)", to: { voice: "reverb-soaked vocals", drums: "big reverberant drums", hats: "ringing hi-hats", guitar: "reverb-drenched guitar", bass: "deep resonant bass", synth: "wide echoing synth", piano: "resonant piano", strings: "soaring resonant strings", brass: "resonant brass", all: "spacious reverberant sound" } },
    { ja: "刻む", no: "staccato", any: "rhythmic staccato", re: "(?:細かく|こまかく|小刻みに|ザクザク|チキチキ)?(?:と)?刻(?:んだ|んで|む|み|ま|め)|小刻みな|ザクザク|チャカチャカ|チキチキ|シャカシャカ", notAfter: /[心胸]に$/, to: { guitar: "tight palm-muted rhythm guitar", hats: "fast rolling hi-hats", drums: "tight driving drum groove", bass: "steady pulsing bass", synth: "pulsing rhythmic synth", piano: "rhythmic staccato piano", strings: "staccato strings", brass: "staccato brass stabs", voice: "rhythmic staccato vocals", all: "tight rhythmic pulse", none: "tight rhythmic pulse" } },
    { ja: "かき鳴らす", no: "strummed", any: "energetically strummed", e: .3, re: "(?:かき|掻き)鳴ら|ジャカジャカ|ジャーン(?!と)|弾きまく|弾き倒", to: { guitar: "energetically strummed guitar", piano: "wildly played piano", strings: "furiously bowed strings", all: "energetically strummed guitar", none: "energetically strummed guitar" } },
    { ja: "速弾き", no: "shredding", any: "fast virtuosic", e: .5, re: "速弾き|早弾き", to: { guitar: "fast shredding guitar", piano: "fast virtuosic piano", bass: "fast bass runs", strings: "fast virtuosic strings", none: "fast shredding guitar" } },
    { ja: "泣くような音", no: "weeping", any: "crying expressive", re: "泣(?:かせ|き(?=(?:す|過)ぎ)|いてい?る|きの|くよう|いて)|むせび泣", to: { guitar: "weeping expressive guitar", brass: "crying expressive brass", strings: "weeping expressive strings", piano: "tearful expressive piano" } },
    { ja: "キラキラした音", no: "sparkling", any: "sparkling", re: "キラキラ|きらきら|キラッ|キラリ|きらっ|シャラシャラ|シャラ(?:ー)?ン|きらびやか|煌びやか", to: { synth: "sparkling synth", guitar: "shimmering guitar", piano: "sparkling high piano", strings: "shimmering strings", hats: "shimmering hi-hats", brass: "bright sparkling brass", all: "sparkling bright sound" } },
    { ja: "一粒ずつ鳴らす", any: "delicate sparse", e: -.4, re: "ぽろぽろ|ぽろん(?:ぽろん)?|ポロポロ|ポロン(?:ポロン)?|ぽつぽつ|ぽつんと|ぽつり|ポツポツ", to: { piano: "delicate sparse piano notes", guitar: "delicate plucked guitar", synth: "delicate plucked synth", strings: "delicate pizzicato strings", all: "delicate plucked notes", none: "delicate plucked notes" } },
    { ja: "厚く重ねる", no: "layered", any: "layered", re: "重ね(?:て|る|た|ま)?|重な(?:っ(?=て)|る|り|ら(?=な|ず))|分厚(?:い|く)|厚(?:く|い|め|みのある)|ふわ(?:っと|ーっと|りと)(?:重ね(?:て|る|た))?|広が(?:る|って|り|らせ|ら(?=な|ず))", to: { strings: "layered soaring strings", synth: "wide layered synth", voice: "layered vocal harmonies", guitar: "wide layered guitars", piano: "layered piano", brass: "layered brass", drums: "layered drums", bass: "wide layered bass", all: "wide layered sound" } },
    { ja: "引き締まった音", any: "dry close-up", re: "生っぽ(?:い|く)|乾いた|ドライ|タイト|引き締ま(?:った|って)?|引きしまった|パキッと|カラッと|からっと|歯切れの?(?:いい|良い|よい|良く|よく)", to: { drums: "tight dry drums", hats: "crisp dry hi-hats", guitar: "dry crisp guitar", bass: "tight punchy bass", synth: "tight dry synth", piano: "dry intimate piano", voice: "dry upfront vocals", strings: "dry close strings", brass: "tight brass hits", all: "tight dry sound" } },
    { ja: "太い音", no: "thick", any: "thick rich", e: .2, re: "太(?:い|く|め|(?=(?:す|過)ぎ))|ぶっと(?:い|く)|図太(?:い|く)|極太", to: { bass: "thick fat bass", drums: "fat thick drums", guitar: "thick guitar tone", synth: "fat analog synth", strings: "thick rich strings", brass: "thick rich brass", piano: "thick rich piano", all: "thick full sound" } },
    { ja: "低く深い音", any: "deep low", re: "低(?:い|く|め)|深(?:い|く|め)", to: { bass: "deep low bass", drums: "deep low drums", guitar: "low-tuned guitar", synth: "deep low synth", piano: "low-register piano", strings: "deep low strings", brass: "deep low brass" } },
    { ja: "うねらせる", no: "wavering", any: "wavering", re: "うね(?:らせ|る|って|り|うね)|うにょうにょ|ウニョウニョ|揺らし|揺ら(?:せ|ぐ|ぎ)|ゆらゆら", to: { bass: "undulating groovy bass", synth: "wavering synth pads", guitar: "wavering tremolo guitar", voice: "wavering vocals", piano: "wavering detuned piano", strings: "swelling strings", all: "wavering unstable sound" } },
    { ja: "大きく前に出す", no: "loud", any: "prominent", re: "大き(?:め|く|な)|前に(?:出|来)(?:て|し|る|した)?|目立(?:たせ|つ|って|ち(?=(?:す|過)ぎ))|主役(?=に|で)", to: { drums: "loud upfront drums", guitar: "upfront lead guitar", bass: "prominent bass", synth: "prominent synth", piano: "prominent piano", strings: "prominent strings", brass: "prominent brass", hats: "prominent hi-hats", voice: "upfront vocals" } }
  ];

  /* ---------- 声の高さと太さ。1つの声に、高さと太さを1つずつ ---------- */
  const TONE = [
    { v: "low", re: "ドスの(?:きいた|効いた)|低音の?|ロートーン(?:の)?|低(?:めの|め|い|くて|く|(?=(?:す|過)ぎ))" },
    { v: "high", re: "ハイトーン(?:な|の)?|高音の?|キーの?高(?:い|め)|甲高い|高(?:めの|め|い|くて|く|(?=(?:す|過)ぎ))" },
    { v: "thick", re: "野太(?:い|く)|図太(?:い|く)|ぶっとい|太(?:めの|め|い|くて|く|(?=(?:す|過)ぎ))|芯のある" },
    { v: "thin", re: "か細(?:い|く)|細(?:めの|め|い|くて|く|(?=(?:す|過)ぎ))(?!か)" }
  ];
  /** 性別が書かれていないときに足す英語 */
  const TONE_FREE = { low: "deep low-register vocals", high: "high-pitched vocals", thick: "full-bodied vocals", thin: "delicate thin vocals" };
  const KID = "(?:小さな|小さい|幼い)?(?:子ども|子供|こども|キッズ|園児|小学生|幼児|ちびっこ)";

  /* ---------- だんだん変わる ---------- */
  const GRADUAL = "だんだん(?:と)?|段々(?:と)?|徐々に|次第に|しだいに|少しずつ|じょじょに|どんどん|じわじわ(?:と)?|みるみる|刻々と";
  /* re：何になるか。rise は「じわじわ盛り上がる」の選択肢で書けるもの。e は後半の勢いなので、曲全体の速さには使わない */
  const CHANGE = [
    { en: "increasingly chaotic and unhinged", ja: "だんだん狂っていく", re: "狂|壊れ|こわれ|崩れ|崩壊|乱れ|おかしく|不安定|カオス|混沌|暴走|暴れ" },
    { en: "gradually speeding up", ja: "だんだん速くなる", re: "(?:テンポが|テンポも|速度が)?(?:速|早)く|加速|速度を上げ|テンポアップ|テンポが上が" },
    { en: "gradually slowing down", ja: "だんだん遅くなる", re: "(?:テンポが|テンポも)?(?:遅|おそ)く|ゆっくり|減速|テンポダウン" },
    { en: "layers building up one by one", ja: "音が増えていく", rise: true, re: "(?:音|楽器|ストリングス|コーラス|声|ギター|ドラム)(?:の数)?(?:が|も)(?:増え|重な|加わ|厚く|入って)|増え(?:て)?|重なっ|厚くな|にぎやか|賑やか|豪華" },
    { en: "gradually stripping down and fading", ja: "だんだん音が減る", re: "(?:音|楽器)(?:の数)?(?:が|も)(?:減|少な|消え|遠)|減っ|少なく|消え|遠ざか|小さく|フェードアウト" },
    { en: "gradually calming down", ja: "だんだん静かになる", re: "静ま|静か|しずか|落ち着|おとなし|穏やか" },
    { en: "gradually growing darker", ja: "だんだん暗くなる", re: "暗|闇|重く|重苦し|沈|不穏|不気味|怖|怪し" },
    { en: "gradually growing brighter", ja: "だんだん明るくなる", re: "明る|光|晴れ|希望|前向き|開け" },
    { en: "gradually growing more melancholic", ja: "だんだん切なくなる", re: "切な|悲し|寂し|泣け" },
    { en: "gradually growing warmer", ja: "だんだんあたたかくなる", re: "あたたか|温か|暖か|優し|やさし" },
    { en: "gradually dissolving into a dreamy haze", ja: "だんだん溶けていく", re: "溶け|とけ|ぼやけ|幻想的|夢" },
    { en: "gradually intensifying", ja: "だんだん盛り上がる", rise: true, re: "激し|はげし|盛り上|盛りあが|もりあが|熱く|壮大|大きく|高ま|高揚|力強|強く|迫力" }
  ];

  /* ---------- 勢いを表す音まね ---------- */
  const BURST = [
    { en: "opens up wide and soaring", ja: "ぶわっと広がる", re: "ぶわ(?:っ|ーっ|ー)|ブワ(?:ッ|ーッ|ー)|ふわ(?:っ|ーっ)(?=と(?:広|開))|ぱー?っ(?=と)|パー?ッ(?=と)|パー(?=と)|ぐわ(?:っ|ーっ)|グワ(?:ッ|ーッ)|開(?:ける|けて|けた)(?=感|よう|サビ|$|[、。])|視界が開け" },
    { en: "powerful, full force", ja: "どーんと来る", re: "ど(?:ー+ん|っかーん|かーん|っかん|かん)|ド(?:ー+ン|ッカーン|カーン|ッカン|カン|ドーン)|ズ(?:ドーン|ドン|ガーン|ガン)|ば(?:ー+ん|ん(?=と(?!ど)))|バ(?:ー+ン|ババーン|ン(?=と(?!ド)))|ドン(?=と)|どん(?=と(?!ん))|ガーン|ガツン(?=と)|ジャーン(?=と)" },
    { en: "explosive, full force", ja: "一気に盛り上げる", re: "(?:一気に)?爆発(?:的)?|弾け|はじけ|炸裂|一気に(?:盛り上|上が|来|くる|解放|開|激し|駆け|押し寄せ)|全開|解き放" }
  ];

  /* ---------- 打ち消し ----------
     つなぎ（いのは・な感じには・くなって…）のあとに、断る言葉が来る。
     「ピアノがないと寂しい」「嫌いじゃない」は、ほしいという話なので外す。 */
  const JOIN = "(?:しく|しい|るく|るい|い|く|に|な|さ|っぽく|っぽい|系|め|て)?(?:の|もの|やつ|よう|ん)?(?:な|の|い)?(?:感じ|雰囲気|曲調|曲|音|声|サウンド|要素)?(?:に|で)?(?:は|が|も|を|って|とか|なら)?[、\\s]*(?:あまり|あんまり|そんなに|絶対に?|全然|もう|できれば|なるべく|全部|一切|いっさい|特に)*";
  const WANTED = "(?!と(?!い[うっ]|言|思))"; // 「ないと寂しい」「ないとつまらない」。「ないという」は、断る話
  /* 「ない」の活用。「なくちゃ」「なくては」は、ほしいという話なので外す */
  const NAI = "(?:な(?:い" + WANTED + "(?:で)?|く(?!ちゃ|ては|さな|なら|も?な[いく])(?:て)?)|ません|ず(?=$|[、。\\sにとで])(?:に)?)";
  /* 「歪んで｜いない」「歪ませ｜ていない」「かけ｜られてない」。動詞の語尾から「ない」まで。言葉の表は、どこで切れているか分からないので、全部の切れ方を受ける */
  const TE = "(?:ら(?=れ))?(?:させ|され|れ|せ)?(?:っ|ん|し|い)?(?:て|で)?(?:は|も)?い?";
  /* 音を「入れる・鳴らす」という動詞。「ピアノが鳴っていない」は、ピアノを断る話 */
  const DO = "(?:しすぎ|し|なっ|なら|入れ|いれ|入ら|入っ|はいら|はいっ|使わ|使っ|つかわ|つかっ|させ|出さ|出し|出|かけ|掛け|かから|かかっ|付け|つけ|付い|つい|つか|鳴らさ|鳴らし|鳴ら|鳴っ|来|こ|いか|効か|効い|効かせ|きか|きかせ|きい|聞こえ|きこえ|弾か|弾い|歌わ|歌わせ|歌っ|乗せ|のせ|加え|足さ|混ぜ|まぜ|流さ|流れ|求め|望ん|感じ|感じさせ|がら)";
  const NOT = "(?:" + TE + NAI + "|" + DO + TE + NAI + "|" +
    "(?:では|じゃ|で|とか|とかでは)(?:な(?:い|く|し)|ありません)|好き(?:では|じゃ|で)(?:な(?:い|く)|ありません)|好みではな|ありません|(?:いり|要り|入れ|使い|し|求めてい)ません" +
    "|(?:し|なり|入れ|使い|聴き|聞き|させ|出し|かけ|付け|つけ)?たく(?:は)?(?:な(?:い|く)|ありません)" +
    "|(?:し|なっ|入れ|入っ|使っ|させ|出|出し|鳴っ|かけ)?て(?:は)?(?:ほし|欲し)く(?:は)?(?:な(?:い|く)|ありません)|(?:欲し|ほし)くな(?:い|く)" +
    "|いら(?:ない|ん|ず)|要ら(?:ない|ん|ず)|不要|なし|無し|ナシ|抜き(?!出)|抜いて|省い(?:て|た)|外し(?:て|た)|禁止|ng" +
    "|やめ(?:て|た|よう|たい|とい)|止めて|勘弁|避け(?:て|たい|た)|(?:苦手|嫌い|きらい|嫌(?!い)|いや(?=$|[だでなです、。])|イヤ|ダメ|だめ)(?!(?:では|じゃ|で)な)" +
    ")";
  const TOO = "(?:し|なり|させ|かけ|入れ|いれ|使い|付け|つけ|出し|鳴らし|効かせ|られ|され|せ|れ)?(?:す|過)ぎ(?:な(?:い(?:で)?|く)|ず|たく(?:は)?な(?:い|く)|て(?:ほし|欲し)くな(?:い|く)|る(?:のは|と)(?:嫌|いや|イヤ|苦手|避け|ちょっと|だめ|ダメ)|ません)";
  const MILD = /(?:あんまり|あまり|そんなに|そこまで|それほど|たいして)(?:に|は|も)?$/;
  const NEG_NO = new RegExp("^" + JOIN + "\\s*" + NOT), NEG_TOO = new RegExp("^" + JOIN + TOO), NEG_THAN = /^(?:な曲|の曲|い曲|い)?より(?!の)/;
  const NEG_BEGIN = new RegExp("^(?:に|く|から|で)(?:は)?(?:始ま|はじま|終わ|おわ)(?:ら|って|り|らせ)" + "(?:は)?(?:い)?" + NAI); // 「静かに始まらない曲」
  /** 言葉のすぐ後ろを読む。kind："" ／ "soft"（ほどほどに） ／ "no"（いらない）　len：打ち消しの長さ　want：「ではない」より強い、断る言い方か */
  function negation(text, start, end) {
    const tail = text.slice(end, end + 30); let m = NEG_TOO.exec(tail) || NEG_THAN.exec(tail);
    if (m) return { kind: "soft", len: m[0].length, want: false };
    m = NEG_NO.exec(tail) || NEG_BEGIN.exec(tail); if (!m) return { kind: "", len: 0, want: false };
    // 「ベースが聞こえないのは嫌」「ピアノ抜きにはしないで」。断りの、さらに断りは、ほしいという話
    const rest = tail.slice(m[0].length);
    if (/(?:ない|なし|無し|ナシ|抜き)$/.test(m[0]) && /^(?:(?:の|曲|の曲|もの|やつ|音)?(?:は|が|じゃ|だと)(?:嫌|いや|イヤ|苦手|だめ|ダメ|困|物足|寂|さび)|に(?:は)?し(?:ない|たくな|ません))/.test(rest)) return { kind: "", len: 0, want: false };
    const may = /なくて?$/.test(m[0]) && /^(?:も)?(?:いい|良い|よい|大丈夫|かまわ|構わ|ok)/.exec(rest); // 「なくてもいい」は、消してほしい話ではない
    if (may) return { kind: "soft", len: m[0].length + may[0].length, want: false, may: true };
    // 「あんまり激しくしないで」は、少しならよいという話
    const mild = MILD.test(text.slice(Math.max(0, start - 8), start)) || /(?:あまり|あんまり|そんなに)/.test(m[0]);
    return { kind: mild && !/(?:いら|要ら|嫌|苦手|やめ|禁止)/.test(m[0]) ? "soft" : "no", len: m[0].length, want: /たく|ほし|欲し|嫌|いや|イヤ|苦手|やめ|止めて|避け|勘弁|だめ|ダメ|ないで|きらい/.test(m[0]) };
  }

  /* 「どーん｜と来ないで」「狂｜っていかない」「止ま｜らない」。流れや勢いの言葉は動詞が続くので、あいだの動詞ごと読む。
     「速くなって止まらない」「盛り上がるしかない」は、断る話ではない */
  const NEG_VERB = new RegExp("^(?![ぁ-ん]{0,8}(?:しかな|かもしれな|たまらな|ちがいな|わけ|なきゃ|なくちゃ|なければ|なくては))(?:[っッー]*と|に|く|は|を|が|も)?(?:盛り上|[来入上下出開広鳴止増減])?[ぁ-ん]{0,6}?(?:行か|来|欲し[くい]?)?" + NAI);
  function negationVerb(text, start, end) {
    const no = negation(text, start, end); if (no.kind) return no;
    const m = NEG_VERB.exec(text.slice(end, end + 24)); return m ? { kind: "no", len: m[0].length, want: /ないで|ほし|欲し/.test(m[0]) } : no;
  }

  const api = { G, VO, NOUNS, QUALITY, TONE, TONE_FREE, KID, GRADUAL, CHANGE, BURST, negation, negationVerb, MILD };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.KOUBOU_WISH_SOUND = api;
})(typeof window !== "undefined" ? window : globalThis);
