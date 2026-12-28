/* ============================================================
   「どんな曲にしたい？」を読むための、言葉の表（画面にはさわらない）
   ============================================================
   1行が [効き目, 言い方/言い方/…]。効き目は「種類:値」を空白でつなぐ。
   種類の後ろに ? が付くものは「仮」。書いていないことを推し量る分なので、
   同じ種類を利用者がはっきり書いていれば、使わない。

     genre / mood / singer / quality / tempo / inst / prod / era / dyn / meter / groove … 選択肢の id
     free … 選択肢に無いので、英語のまま足す言葉（空白は _ で書く）　extra … 相談モードと同じ言葉
     gen  … 「ギター」のように幅のある楽器。ジャンルと静かさに合わせて選ぶ
     q    … 声の話をしている所でだけ、声質として読む（「かわいい声」と「かわいい曲」は別のこと）
     e    … 勢い（-2 静か 〜 2 激しい）。速さと楽器の見当に使う　add … 足せるもの（すすめるだけ）
     loc  … 「サビで」「最後は」など、曲の一部の話のときの英語　fx … そのときの演出
     info … 読めたが、スタイルには入れないもの。理由を画面に出す　- … 意味を持たない言葉　! … 似ているが別の意味の言葉（読めなかった、と伝える）

   ■ 言い方の決まり
     カタカナの語は、カタカナの並びが全部読めたときだけ使う（スラップの中の「ラップ」を拾わない）。
     漢字1文字の語は、となりが漢字なら使わない（海外の「海」、空気の「空」を拾わない）。
     形容詞は「切な」のように、送りがなの手前まで。 */
(function (root) {
  "use strict";

  const LEX = [
    /* ---------- ジャンル ---------- */
    ["genre:jpop", "J-POP/JPOP/Jポップ/J pop/邦楽/ポップス/ポップソング/ポップ/japanese pop"],
    ["genre:pop", "洋楽ポップ/海外のポップス/海外のポップ/pop song/pop"],
    ["western:1", "洋楽/海外の曲/海外っぽ/海外の/海外アーティスト/western"],
    ["genre:jrock", "J-ROCK/JROCK/邦ロック/邦楽ロック/ロック/バンドサウンド/ギターロック/ロックバンド/ビジュアル系/ヴィジュアル系/v系/エモロック"],
    ["genre?:jrock", "バンド曲/バンド"],
    ["genre:rock", "洋楽ロック/海外のロック/ハードロック/クラシックロック/ロックンロール/オルタナティブロック/オルタナティヴロック/オルタナロック/オルタナ/インディーロック/グランジ/ガレージロック/hard rock/indie rock/alternative rock/rock song/rock"],
    ["genre:jrock genre:jpop", "ポップロック/pop rock"],
    ["genre:ballad genre:jrock", "ロックバラード"],
    ["genre:ballad", "バラード/バラッド/パワーバラード/ballad"],
    ["genre:ballad inst:piano", "ピアノバラード/piano ballad"],
    ["genre:citypop", "シティポップ/シティーポップ/シティ・ポップ/city pop/citypop"],
    ["genre:lofi", "ローファイヒップホップ/ローファイ・ヒップホップ/ローファイ/lo-fiヒップホップ/lo-fi hip hop/lofi hip hop/lo-fi/lofi/lo fi/チルホップ/chillhop"],
    ["genre:anied", "アニメのエンディングテーマ/アニメのエンディング/アニメエンディング/アニメのed/アニメed/アニソンのエンディング/アニソンのed/anime ending theme/anime ending"],
    ["genre:anison", "アニソン/アニメソング/アニメの主題歌/アニメ主題歌/アニメのオープニング/アニメオープニング/アニメのop/アニメop/アニメ/anime song/anime opening/anime"],
    ["genre:idol", "アイドルソング/アイドルポップ/アイドル/地下アイドル/idol pop"],
    ["genre:vocaloid", "ボカロ/ボーカロイド/初音ミク/vocaloid"],
    ["genre:kpop", "k-pop/kpop/kポップ/k pop/韓国アイドル/韓国っぽ/韓国風"],
    ["genre:edm", "edm/ダンスミュージック/クラブミュージック/ビッグルーム/電子音楽/エレクトロニカ/エレクトロ"],
    ["genre:edm free:future_bass", "フューチャーベース/future bass"],
    ["genre:edm free:trance", "トランス/trance"],
    ["genre:edm free:eurobeat", "ユーロビート/eurobeat"],
    ["genre:jpop free:electropop", "エレクトロポップ/テクノポップ/シンセポップ/electropop/synth pop"],
    ["genre:jpop groove?:straight e:1", "ダンスポップ/dance pop"],
    ["genre:jazz free:electro_swing", "エレクトロスウィング/エレクトロスイング"],
    ["genre:house", "ハウスミュージック/ディープハウス/ハウス/deep house/house music"],
    ["genre:techno", "ミニマルテクノ/テクノ/techno"],
    ["genre:dubstep", "ダブステップ/dubstep"],
    ["genre:synthwave", "シンセウェイヴ/シンセウェーブ/シンセウェイブ/レトロウェーブ/ヴェイパーウェイヴ/synthwave/retrowave"],
    ["genre:drumnbass", "ドラムンベース/ドラムン/drum and bass/drum & bass/dnb"],
    ["genre:hiphop", "ヒップホップ/ヒップ・ホップ/hip-hop/hip hop/hiphop/ブーンバップ"],
    ["genre:hiphop quality:rap", "ラップソング/ラップ曲"],
    ["genre:trap", "トラップ/trap"],
    ["genre:trap free:drill", "ドリル/drill"],
    ["genre:trap free:phonk", "フォンク/phonk"],
    ["genre:rnb", "r&b/rnb/r and b/アールアンドビー/リズムアンドブルース"],
    ["genre:rnb free:neo-soul", "ネオソウル/ネオ・ソウル/neo soul/neo-soul"],
    ["genre:funk", "ファンク/ファンキー/ソウルミュージック/ソウル/ブラックミュージック/モータウン/funk/funky/soul"],
    ["genre:disco", "ディスコ/ニューディスコ/disco"],
    ["genre:jazz", "ジャズ/ジャジー/ジャズっぽ/jazz/jazzy"],
    ["genre:jazz free:jazz_fusion", "フュージョン/jazz fusion"],
    ["genre:jazz inst:brass", "ビッグバンド/big band"],
    ["genre:bossa", "ボサノバ/ボサノヴァ/ボッサ/ボサ/bossa nova/bossa"],
    ["genre:blues", "ブルース/ブルージー/blues"],
    ["genre:acoustic", "フォークソング/フォーク/アコースティック/folk/acoustic"],
    ["genre:country", "カントリーソング/カントリー/ブルーグラス/country"],
    ["genre:celtic", "ケルト音楽/ケルト/アイリッシュパブ/アイリッシュ/celtic"],
    ["genre?:celtic", "民族音楽/民族調/北欧"],
    ["genre:reggae", "レゲエ/reggae"],
    ["genre:reggae free:ska", "スカ/スカコア"],
    ["genre:latin", "ラテン/ラテンポップ/latin"],
    ["genre:latin free:salsa", "サルサ/salsa"], ["genre:latin free:samba", "サンバ/samba"],
    ["genre:latin free:tango", "タンゴ/tango"], ["genre:latin free:flamenco", "フラメンコ/flamenco"],
    ["genre:latin free:reggaeton", "レゲトン/reggaeton"],
    ["genre:gospel", "ゴスペル/gospel"],
    ["genre:orchestral", "オーケストラル/オーケストラ/劇伴/映画音楽/サウンドトラック/サントラ/シンフォニック/交響曲/orchestral/orchestra/cinematic"],
    ["genre:classical", "クラシック音楽/クラシック/クラシカル/室内楽/ピアノ曲/classical"],
    ["genre:classical free:baroque", "バロック音楽/バロック/baroque"],
    ["genre:wafu", "和風エピック/和風/和テイスト/和の雰囲気/和の/民謡/時代劇/和ロック/お祭り/祭囃子"],
    ["genre:wafu free:gagaku", "雅楽"],
    ["genre:enka", "演歌/enka"],
    ["genre:kayoukyoku", "昭和歌謡/昭和の歌謡曲/ムード歌謡/歌謡曲/歌謡/昭和ポップス/昭和っぽ/昭和風/昭和な/昭和の"],
    ["genre:metal", "ヘヴィメタル/ヘビーメタル/ヘビメタ/スラッシュメタル/メタル/ラウドロック/heavy metal/metal"],
    ["genre:metal free:death_metal", "デスメタル/death metal"], ["genre:metal free:metalcore", "メタルコア/metalcore"],
    ["genre:punk", "パンクロック/青春パンク/パンク/ハードコア/punk rock/punk"],
    ["genre:punk free:melodic_hardcore", "メロコア"], ["genre:punk free:pop_punk", "ポップパンク/pop punk"],
    ["genre:shoegaze", "シューゲイザー/シューゲイズ/shoegaze"], ["genre:shoegaze free:dream_pop", "ドリームポップ/dream pop"],
    ["genre:prog", "プログレッシブロック/プログレ/progressive rock"], ["genre:prog free:math_rock", "マスロック/math rock"],
    ["genre:ambient", "アンビエント/環境音楽/ヒーリングミュージック/ヒーリング/瞑想音楽/ambient"],
    ["genre:chiptune", "チップチューン/8ビット/8bit/8-bit/ファミコン/ピコピコ/レトロゲーム/chiptune"],
    ["genre?:chiptune genre?:orchestral", "ゲーム音楽/ゲームミュージック/ゲーム"],
    ["genre:kids e:.4", "童謡/こどもの歌/子どもの歌/子供の歌/こども向け/子ども向け/子供向け/キッズソング/キッズ/幼稚園/保育園/手遊び歌/children's song/kids song"],
    ["genre:lullaby e:-1.5", "子守唄/子守歌/ララバイ/lullaby"],
    ["genre?:classical mood?:haunting free:requiem", "レクイエム/鎮魂歌"],
    ["free:march e:.8", "行進曲/マーチ"],

    /* ---------- ムード ---------- */
    ["mood:nostalgic", "懐かし/なつかし/ノスタルジー/ノスタルジック/郷愁/セピア/nostalgic"],
    ["mood:nostalgic e:-.6", "しみじみ"],
    ["mood:nostalgic prod?:analog", "レトロ/retro/vintage/ヴィンテージ/ビンテージ"],
    ["mood?:nostalgic", "思い出/あの頃/あのころ"],
    ["mood:melancholic", "切な/せつな/セツナ/哀愁/物悲し/悲し/かなし/哀し/泣ける/泣け/泣きたくな/泣きの/泣き/涙/さみし/さびし/サビしい/サビし/寂し/淋し/孤独/ひとりぼっち/メランコリック/しんみり/喪失感/喪失/sad/melancholic/melancholy", "loc:melancholic"],
    ["mood:uplifting", "前向き/まえむき/明る/あかる/元気/励ま/はげま/ポジティブ/背中を押して/背中を押す/背中を押し/爽やか/さわやか/サワヤカ/晴れやか/陽気/ハッピー/uplifting/happy/bright/cheerful", "loc:bright_and_uplifting"],
    ["mood?:energetic e:.6", "盛り上がる/盛り上がれ/盛り上がり/盛り上げ/盛りあがる"],
    ["mood?:uplifting mood?:hopeful e:.6 genre?:jpop genre?:jrock", "応援/応援歌/応援ソング"],
    ["mood:energetic e:.5", "エネルギッシュ/激し/はげし/ノリノリ/ノリのいい/ノリのよい/ノリの良い/ノリがいい/ノリが良い/ノリが良く/熱い/アツい/勢いのある/勢い/躍動感/躍動/ハイテンション/ガンガン/アゲアゲ/アガる/テンションの上がる/テンションが上がる/盛り上がる曲/energetic", "loc:high_energy"],
    ["mood:energetic tempo?:fast e:.5", "疾走感/疾走/スピード感/駆け抜け", "loc:fast_and_driving"],
    ["mood?:energetic e:.3 genre?:jrock genre?:edm genre?:hiphop", "かっこい/かっこよ/カッコい/カッコよ/格好い/格好よ/クール/cool"],
    ["mood:energetic q:powerful e:-1", "パワフル/力強/迫力/powerful", "loc:powerful"],
    ["mood:energetic extra:groove-focused,_tight_rhythm_section e:.8", "踊れる/踊りたくな/踊り出したくな/ダンサブル/体が動/体を揺ら/danceable"],
    ["mood:dreamy", "夢見心地/夢見る/夢のよう/夢みたい/ドリーミー/幻想的/幻想/浮遊感/浮遊/ふわふわ/ファンタジック/アンニュイ/dreamy/ethereal", "loc:dreamy"],
    ["mood:chill", "チル/リラックス/落ち着/落ちつ/おちつ/まったり/くつろ/のんびり/脱力/しっとり/メロウ/chill/relaxing/relaxed/calm/mellow", "loc:laid-back"],
    ["mood:chill e:-.3", "けだる/気だる/物憂げ", "loc:laid-back"],
    ["mood:chill tempo?:slow", "ゆったり", "loc:laid-back"],
    ["mood?:chill inst?:epiano", "おしゃれ/オシャレ/お洒落/大人っぽ/大人の雰囲気/大人な/都会的/洗練"],
    ["mood:dark", "ダーク/暗い/暗く/暗め/暗さ/暗すぎ/暗過ぎ/暗/闇/重苦し/重い/重く/重たい/シリアス/絶望/病んだ/病み/dark", "loc:dark"],
    ["mood:epic", "壮大/スケールの大き/荘厳/重厚/ドラマチック/ドラマティック/神々し/epic", "loc:epic_and_soaring"],
    ["mood:romantic", "ロマンチック/ロマンティック/ときめ/キュンと/キュン/ラブソング/愛の歌/恋の歌/恋の曲/恋愛ソング/romantic/love song", "loc:romantic"],
    ["mood?:romantic e:-.1", "恋愛/恋心/恋人/恋/愛/愛情/両思い/両想い/告白/プロポーズ/好きな人/彼女/彼氏"],
    ["mood?:romantic mood?:playful genre?:jpop", "少女漫画/少女マンガ/ラブコメ"],
    ["mood?:bittersweet mood?:romantic", "片思い/片想い/初恋"],
    ["mood:romantic e:-.4", "うっとり", "loc:romantic"],
    ["mood?:romantic e:.6 free:passionate", "情熱的/情熱"],
    ["mood:romantic q:sweet", "甘い/甘く/甘め/スイート", "loc:sweet_and_tender"],
    ["mood:mysterious", "ミステリアス/神秘的/神秘/不思議/謎めい/謎の/ミステリー/mysterious", "loc:mysterious"],
    ["mood:hopeful", "希望/感謝/旅立ち/一歩踏み出/新しい一歩/祈り/hopeful", "loc:hopeful"],
    ["mood:hopeful dyn?:build", "感動的/感動/胸を打/鳥肌", "loc:emotional_and_uplifting"],
    ["mood:triumphant e:.4", "高揚感/高揚/勝利/勇気/ヒーロー/凱旋/達成感/アンセム/triumphant/anthem", "loc:triumphant"],
    ["mood:bittersweet", "ほろ苦/甘酸っぱ/エモい/エモく/エモさ/エモ/エモーショナル/儚/はかない/はかなく/はかなげ/胸がぎゅ/胸が締めつけ/胸が締め付け/bittersweet/emotional", "loc:emotional"],
    ["mood?:bittersweet mood?:hopeful e:.3 genre?:jrock genre?:jpop", "青春/甘い思い出"],
    ["mood:playful", "遊び心/楽し/たのし/コミカル/わくわく/ワクワク/おもしろ/面白/笑え/ゆるふわ/ゆるい/にぎやか/賑やか/愉快/おちゃめ/ユーモラス/playful/fun", "loc:playful"],
    ["mood:playful q:sweet", "可愛/かわい/カワイイ/カワイ/キュート/cute", "loc:cute_and_playful"],
    ["mood:playful inst?:glock", "キラキラ/きらきら/キラッと", "loc:sparkling"],
    ["mood:sensual", "セクシー/色っぽ/官能的/妖艶/艶っぽ/艶のある/艶やか/sensual/sexy", "loc:sensual"],
    ["mood:aggressive e:.5", "攻撃的/アグレッシブ/怒り/怒りの/荒々し/反抗的/反抗/凶暴/狂気/暴れ/ゴリゴリ/aggressive/angry", "loc:aggressive"],
    ["mood:aggressive e:.8", "うるさ/やかまし/騒がし/さわがし/騒々し", "loc:aggressive"],
    ["mood?:energetic dyn:explosive e:.6", "爆発的/爆発"],
    ["free:sudden_quiet_break", "一瞬静かに/一瞬だけ静かに/一瞬静まり/急に静かに"],
    ["mood:dark e:-.5", "どんより"],
    ["genre?:shoegaze free:post-rock", "ポストロック/post-rock"],
    ["prod?:cinematic dyn?:build", "予告編/トレーラー"],
    ["free:heavy_solid_groove", "どっしり/ずっしり"],
    ["free:cool_crisp_texture", "ひんやり"],
    ["mood?:nostalgic q:husky", "渋い/渋く/渋め"],
    ["mood:peaceful", "穏やか/おだやか/静か/しずか/静けさ/静寂/癒し/癒や/癒さ/いやされ/安らぎ/安らか/やすらぎ/心地よ/心地良/清らか/peaceful/soothing/quiet", "loc:quiet_and_sparse"],
    ["mood:peaceful q:gentle", "優し/やさし/やわらか/柔らか/gentle", "loc:soft_and_gentle"],
    ["mood?:dreamy q:clear", "透明感/透き通/透きとお/澄んだ/澄み切/澄みきっ/クリア/clear"],
    ["mood:euphoric e:.3", "多幸感/爽快感/爽快/開放感/解放感/お祭り騒ぎ/最高潮/euphoric", "loc:euphoric"],
    ["mood:cozy", "あたたか/温か/暖か/あったか/ほっこり/ぬくもり/ほのぼの/ハートフル/心温ま/心が温ま/cozy/warm", "loc:warm_and_tender"],
    ["mood:haunting", "幽玄/妖し/怪し/不気味/怖い/怖く/怖さ/こわい/恐怖/ゾッと/ぞっと/ゴシック/haunting/scary/creepy/spooky", "loc:haunting"],
    ["mood:haunting mood:dark genre?:orchestral genre?:ambient", "ホラー/お化け/幽霊/horror"],

    /* ---------- 声（性別は wish-core が文の形から読む） ---------- */
    ["singer:duet", "男女デュエット/デュエット/掛け合い/かけあい/男女ツインボーカル/ツインボーカル/duet"],
    ["singer:choir", "コーラス隊/聖歌隊/クワイア/混声合唱/合唱団/合唱/choir", "loc:choir_joins_in"],
    ["singer:inst", "インストゥルメンタル/インストルメンタル/インスト/instrumental/no vocals/no vocal", "loc:instrumental,_no_vocals"], // 「歌はいりません」などは、言い方が多いので wish-core が文の形から読む
    ["quality:husky", "ハスキー/しゃがれ/かすれた声/かすれ/husky/raspy"],
    ["quality:breathy", "ウィスパーボイス/ウィスパー/ウイスパー/ささやくよう/ささやく/ささやき/囁く/囁き/囁くよう/吐息/息まじり/息混じり/breathy/whisper/whispered", "loc:whispered_vocals"],
    ["quality:rap", "ラップパート/ラップ/ラッパー/rap", "loc:rap_verse"],
    ["quality:vibrato", "こぶし/コブシ/ビブラート/vibrato"],
    ["quality:soulful", "ソウルフル/soulful"],
    ["free:shouted_vocals e:.6", "シャウト/叫ぶ/叫び/絶叫/shout", "loc:shouted_vocals"],
    ["free:falsetto_vocals", "ファルセット/裏声/falsetto", "loc:falsetto_vocals"],
    ["free:high-pitched_vocals", "ハイトーンボイス/ハイトーンボーカル/ハイトーン/高い声/高音ボーカル"],
    ["free:deep_low-register_vocals", "低い声/低音ボイス/低音ボーカル/太い声/渋い声/イケボ"],
    ["free:children's_choir", "子どもの合唱/子供の合唱/こどもの合唱/児童合唱/子どもの声/子供の声"],
    ["free:stacked_vocal_harmonies", "ハモり/ハモリ/ハーモニー/コーラスワーク/コーラス/harmonies", "loc:stacked_harmonies"],
    ["free:spoken_word", "語り/セリフ/台詞/ポエトリーリーディング/spoken word", "loc:spoken_word"],
    ["free:crowd_sing-along", "シンガロング/みんなで歌う/みんなで歌え/みんなで歌/大合唱/観客が歌", "loc:crowd_sing-along"],
    ["free:autotuned_vocals", "オートチューン/autotune"],
    ["free:vocoder", "ボコーダー/ロボットボイス/ロボットみたいな声/ロボットっぽい声/機械っぽい声/機械みたいな声/機械的な声/機械の声/vocoder"],

    /* ---------- 速さ ---------- */
    ["tempo:veryslow e:-.8", "とてもゆっくり/すごくゆっくり/かなりゆっくり/very slow"],
    ["tempo:slow e:-.5", "ゆっくりしたテンポ/ゆったりしたテンポ/ゆっくり/スローテンポ/スロー/テンポ遅め/テンポは遅め/遅すぎ/遅め/遅い/遅く/slow", "loc:slower_feel"],
    ["tempo:mid", "ミドルテンポ/ミディアムテンポ/ミッドテンポ/ミディアム/ミドル/mid-tempo/mid tempo"],
    ["tempo:upbeat e:.5", "アップテンポ/テンポのいい/テンポの良い/テンポが良い/テンポがいい/テンポよく/テンポよい/テンポ速め/テンポは速め/テンポ早め/速め/早め/軽快/uptempo/up-tempo/upbeat", "loc:upbeat"],
    ["tempo:fast e:.7", "ハイテンポ/ハイスピード/高速/速すぎ/早すぎ/速いテンポ/テンポの速い/テンポが速い/テンポの早い/テンポが早い/早いテンポ/速い/速く/fast", "loc:faster_feel"],
    ["tempo:veryfast e:1", "爆速/超高速/超速い/ものすごく速い"],

    /* ---------- 楽器 ---------- */
    ["inst:piano", "グランドピアノ/ピアノ/piano"], ["inst:epiano", "エレピ/エレクトリックピアノ/ローズピアノ/ローズ/rhodes/electric piano"],
    ["inst:pipeorg", "パイプオルガン/pipe organ"], ["inst:organ", "ハモンドオルガン/オルガン/organ"],
    ["inst:musicbox", "オルゴール/music box"],
    ["inst:synthpad", "シンセパッド/パッド/synth pad/synth pads"], ["inst:synthlead", "シンセリード/電子音"], ["inst:arp", "アルペジオ/アルペジエーター/アルペジエータ/arpeggio"],
    ["gen:synth", "シンセサイザー/シンセ/synth"],
    ["inst:aguitar", "アコースティックギター/アコギ/生ギター/フォークギター/acoustic guitar"],
    ["inst:nylong", "ナイロン弦のギター/ナイロン弦/ナイロンギター/ガットギター/クラシックギター/nylon guitar"],
    ["inst:cleang", "クリーンギター/clean guitar"],
    ["inst:distg", "歪みギター/歪んだギター/歪ませたギター/ギターの歪み/ディストーションギター/ディストーション/轟音ギター/激しいギター/重いギター/ヘヴィギター/ヘヴィなギター/distorted guitar"],
    ["inst:funkg", "カッティングギター/ギターカッティング/ギターのカッティング/カッティング/ワウギター"],
    ["inst:eguitar", "エレキギター/エレキ/electric guitar"], ["gen:guitar", "ギター/guitar"], ["inst:ukulele", "ウクレレ/ukulele"],
    ["inst:slapb", "スラップベース/スラップ/チョッパーベース/slap bass"], ["inst:subb", "重低音ベース/重低音/低音が効い/低音の効い/低音がきい/低音がズンズン/低音が強/低音が響/サブベース/sub bass"],
    ["inst:upright", "ウッドベース/コントラバス/アップライトベース/upright bass"], ["inst:b808", "808ベース/808/ヤオヤ"],
    ["inst:synthlead inst:subb", "シンセベース"], ["gen:bass", "ベースライン/ベース/bass"],
    ["inst:tr808", "ドラムマシン/リズムマシン/drum machine"], ["inst:fourfloor", "四つ打ち/四つ打/4つ打ち/four-on-the-floor/four on the floor"],
    ["inst:breakbeat", "ブレイクビーツ/ブレイクビート/breakbeat/breakbeats"], ["inst:taiko", "和太鼓/太鼓/taiko"],
    ["inst:handclap", "ハンドクラップ/クラップ/手拍子/handclaps/claps"], ["inst:livedr", "生ドラム/ドラムセット/live drums"],
    ["inst:brushd", "ブラシドラム/ブラシのドラム/brush drums"], ["inst:timpani", "ティンパニ/ティンパニー/timpani"],
    ["inst:perc", "パーカッション/打楽器/percussion"], ["gen:drums", "ドラムス/ドラム/drums/drum"],
    ["inst:strings", "弦楽四重奏/弦楽器/弦楽/ストリングス/弦/strings"], ["inst:violin", "バイオリン/ヴァイオリン/violin"], ["inst:cello", "チェロ/cello"],
    ["inst:brass", "ブラスセクション/ホーンセクション/ブラス/ホーン/管楽器/金管/金管楽器/brass/horns"],
    ["inst:sax", "アルトサックス/テナーサックス/サックス/サキソフォン/サクソフォン/sax/saxophone"], ["inst:trumpet", "トランペット/ラッパ/trumpet"],
    ["inst:flute", "フルート/横笛/笛/flute"], ["inst:harp", "ハープ/harp"],
    ["inst:koto", "お琴/琴/箏/koto"], ["inst:shamisen", "津軽三味線/三味線/shamisen"], ["inst:shakuhachi", "尺八/shakuhachi"],
    ["inst:shamisen inst:koto inst:taiko", "和楽器"],
    ["inst:vinyl", "レコードノイズ/レコードの音/レコードの針/針の音/レコード/vinyl"],
    ["inst:glock", "グロッケン/鉄琴/ベルの音/glockenspiel"], ["inst:marimba", "マリンバ/木琴/marimba"], ["inst:steel", "スチールドラム/スティールパン/スチールパン"],
    ["inst:whistle", "口笛/whistling"], ["inst:harmonica", "ハーモニカ/ブルースハープ/harmonica"], ["inst:accordion", "アコーディオン/accordion"],
    ["inst:bells", "スレイベル/鈴の音/鈴/sleigh bells"], ["inst:rain", "雨の音/雨音/rain sounds"], ["inst:wave", "波の音/波音/潮騒"],
    ["free:shinobue_bamboo_flute", "篠笛"], ["free:church_bells", "教会の鐘の音/教会の鐘/チャペルの鐘/ウェディングベル/ウエディングベル"], ["free:Japanese_temple_bell", "お寺の鐘の音/お寺の鐘/寺の鐘/除夜の鐘の音/除夜の鐘/梵鐘"], ["free:bells", "鐘の音/鐘"], ["free:banjo", "バンジョー"], ["free:sitar", "シタール"], ["free:bagpipes", "バグパイプ"],
    ["free:erhu", "二胡/胡弓"], ["free:kalimba", "カリンバ"], ["free:handpan", "ハンドパン"], ["free:harpsichord", "チェンバロ/ハープシコード"], ["free:clarinet", "クラリネット"],
    ["free:oboe", "オーボエ"], ["free:french_horn", "ホルン"], ["free:trombone", "トロンボーン"], ["free:congas", "コンガ"], ["free:cajon", "カホン"], ["free:Okinawan_sanshin", "三線/沖縄"],
    ["free:Chinese_pentatonic_melody", "中華風/中国風/中華"], ["free:Middle_Eastern_scales", "アラビアン/アラブ/中東"],

    /* ---------- 音の仕上がり・年代・展開・拍子 ---------- */
    ["prod:lofiTex", "ざらざら/ザラザラ/ざらつ/ザラつ/古いラジオ"], ["prod:analog", "アナログ/テープの質感/analog"], ["prod:reverb", "残響/リバーブ/エコー/reverb"],
    ["prod:wall", "音の壁/轟音"], ["prod:intimate", "生々し/間近/耳元/近い距離/すぐそば"], ["prod:intimate genre?:acoustic", "弾き語り"],
    ["prod:minimal", "シンプル/ミニマル/音数の少な/音数少なめ/音数は少なめ/音数を減ら/minimal"], ["prod:polished", "ツヤのある/高音質"],
    ["prod:cinematic", "映画のよう/映画みたい/シネマティック/シネマチック"], ["prod:gated80s", "ゲートリバーブ"], ["prod:punchy", "パンチのある/パンチ"],
    ["free:60s_style", "60年代/60s"], ["era:70s", "70年代/七十年代/70s/70's"], ["era:80s", "80年代/八十年代/80s/80's"], ["era:90s", "90年代/九十年代/90s/90's/平成"],
    ["era:00s", "2000年代/00年代/ゼロ年代/y2k"], ["free:2010s_style", "2010年代"], ["era:modern", "令和/今っぽ/いまっぽ/今風/今どき/現代的/現代風/モダン/最近の/最新の/最先端/modern"],
    ["era:future", "近未来的/近未来/未来的/未来感/サイバーパンク/サイバー/futuristic"], ["era?:70s genre?:kayoukyoku", "昭和"],
    ["dyn:build", "だんだん盛り上/徐々に盛り上/じわじわ盛り上/少しずつ盛り上/次第に盛り上/じわじわ/だんだん激し/徐々に激し/だんだん壮大"],
    ["free:gradually_calming_down", "だんだん静か/徐々に静か/次第に静か/少しずつ静か/だんだん落ち着/徐々に落ち着"],
    ["dyn:build", "だんだん/徐々に/次第に/少しずつ/じょじょに"],
    ["dyn:drop", "ドロップ/drop"], ["dyn:steady", "淡々と/淡々/一定の/ずっと同じ/単調"],
    ["dyn:explosive", "静かに始まってサビで爆発/サビで爆発"],
    ["free:gradually_speeding_up", "だんだん速く/徐々に速く/どんどん速く/だんだん早く/次第に速く"], ["free:gradually_slowing_down", "だんだん遅く/徐々に遅く/だんだんゆっくり"],
    ["meter:34", "ワルツ/三拍子/3拍子/waltz/3/4拍子/3/4"], ["meter:68", "6/8拍子/6/8/八分の六/ハチロク"], ["meter:54", "5拍子/五拍子/5/4拍子/5/4"],
    ["meter:78", "7拍子/七拍子/7/8拍子/7/8"], ["meter?:78", "変拍子"], ["meter:128", "12/8拍子/12/8"],
    ["groove:swing", "スウィング/スイング/跳ねた/跳ねる/ハネた/swing"], ["groove:shuffle", "シャッフル/shuffle"], ["groove:halftime", "ハーフタイム/half-time"], ["groove:syncopated", "シンコペーション"],
    ["extra:groove-focused,_tight_rhythm_section", "グルーヴィー/グルーヴィ/グルーヴ感/グルーヴ/グルーブ/ノリ重視/groovy"],
    ["extra:strong_memorable_melody,_catchy_hooks", "キャッチー/覚えやす/耳に残/口ずさ/メロディアス/印象的なサビ/印象に残るサビ/catchy", "loc:catchy_hook"],
    ["extra:vocal-forward_mix,_clear_diction", "歌詞を聴かせ/歌詞が聞き取/歌詞が聴き取/歌詞がはっきり/言葉がはっきり/歌詞を大事/歌詞を届け/歌を聴かせ"],
    ["free:minor_key", "短調/マイナーキー/マイナーコード/マイナー調/minor key"], ["free:major_key", "長調/メジャーキー/メジャーコード/major key"],

    /* ---------- 場面（仮の見当だけ） ---------- */
    ["e:-1 mood?:chill genre?:lofi genre?:rnb genre?:ballad add:rain", "雨の日/雨の夜/雨/大雨/小雨/梅雨/雨上がり/rainy/rain"],
    ["e:-.8 mood?:dreamy genre?:ballad genre?:jpop add:bells", "初雪/粉雪/雪の日/雪の夜/雪/雪景色/snow"],
    ["e:-.6 mood?:nostalgic genre?:citypop genre?:rnb genre?:ballad", "夜/今夜/夜空/月夜/夜風/夜道/夜の街/night"],
    ["e:-.9 mood?:chill genre?:lofi genre?:rnb genre?:jazz", "深夜/真夜中/夜中/夜更け/midnight"],
    ["e:-.2 mood?:hopeful genre?:acoustic genre?:jpop", "夜明け前/夜明け/朝焼け/sunrise"],
    ["e:.3 mood?:uplifting genre?:jpop genre?:acoustic", "朝/朝日/早朝/morning"],
    ["e:-.4 mood?:nostalgic genre?:jpop genre?:citypop genre?:acoustic", "夕暮れ/夕焼け/夕方/夕日/夕陽/黄昏/たそがれ/放課後/帰り道/sunset"],
    ["e:.8 mood?:euphoric mood?:playful genre?:jpop genre?:reggae", "夏/真夏/夏休み/夏の日/花火/summer"],
    ["mood?:bittersweet mood?:nostalgic e:-.3 genre?:jpop genre?:citypop", "夏の終わり/夏の思い出"],
    ["e:-.4 mood?:cozy genre?:ballad genre?:jpop", "冬/真冬/冬の夜/winter"],
    ["e:-.1 mood?:bittersweet mood?:hopeful genre?:jpop genre?:ballad", "春/桜/卒業式/卒業ソング/卒業/門出/入学式/spring"],
    ["e:-.4 mood?:nostalgic genre?:acoustic genre?:jazz", "秋/紅葉/autumn"],
    ["mood?:chill e:.1 genre?:reggae genre?:bossa genre?:citypop add:wave", "海/海辺/海岸/海沿い/波/ビーチ/砂浜/南国/リゾート/トロピカル/beach"],
    ["mood?:chill e:.1 inst?:ukulele genre?:acoustic", "ハワイ/ハワイアン"],
    ["mood?:dreamy e:-.4 genre?:ambient genre?:synthwave", "宇宙/銀河/星空/星/流れ星/天の川/月/月明かり/満月/space"],
    ["mood?:peaceful e:-.6 genre?:acoustic genre?:ambient", "森/森の中/自然/草原/田舎/山/山奥/木漏れ日"],
    ["mood?:uplifting e:.3 genre?:jpop genre?:jrock", "青空/空/晴れた日/太陽/日差し"],
    ["mood?:nostalgic e:0 genre?:citypop genre?:synthwave", "都会/街/ネオン/摩天楼/夜景/高速道路/首都高/city"],
    ["mood?:nostalgic e:.4 genre?:citypop genre?:synthwave", "ドライブ/drive"],
    ["mood?:cozy e:-.8 genre?:bossa genre?:jazz genre?:acoustic", "カフェ/喫茶店/コーヒー/珈琲/cafe"],
    ["mood?:chill e:-1 singer?:inst dyn?:steady genre?:lofi genre?:ambient", "作業用bgm/作業用/作業/勉強用/勉強中/勉強/読書/study"],
    ["singer?:inst dyn?:steady", "bgm"],
    ["mood?:peaceful e:-2 genre?:ambient genre?:lullaby", "眠れる/眠れない夜/眠れない/眠り/眠くな/眠る前/睡眠用/睡眠/寝る前/寝落ち/安眠/おやすみ/sleep"],
    ["mood?:romantic mood?:hopeful e:-.4 dyn?:build genre?:ballad genre?:jpop", "結婚式/ウェディング/ウエディング/披露宴/結婚/wedding"],
    ["mood?:playful mood?:cozy e:.5 genre?:jpop genre?:kids", "誕生日/バースデー/birthday"],
    ["mood?:energetic mood?:playful e:1.5 genre?:jpop genre?:jrock", "運動会/体育祭"],
    ["mood?:triumphant mood?:energetic e:1.4 genre?:jrock genre?:anison", "スポーツ/試合/甲子園/サッカー/野球/部活/優勝/sports"],
    ["mood?:energetic mood?:euphoric e:1.2 genre?:jrock genre?:edm", "フェス/ライブで/ライブ映え/ライブ/festival"],
    ["mood?:euphoric e:1.3 genre?:house genre?:edm genre?:disco", "クラブ/ダンスフロア/ミラーボール/ダンス/club/dance"],
    ["mood?:euphoric mood?:playful e:1.2 genre?:disco genre?:edm", "パーティー/パーティ/party"],
    ["mood?:playful e:1.2 genre?:wafu inst?:taiko", "夏祭り/祭り/縁日/盆踊り"],
    ["mood?:cozy mood?:hopeful e:0 genre?:jpop genre?:ballad add:bells", "クリスマスソング/クリスマス/聖夜/サンタ/christmas"],
    ["mood?:haunting mood?:playful e:.4 genre?:orchestral genre?:jazz", "ハロウィン/halloween"],
    ["mood?:hopeful e:.3 genre?:wafu inst?:koto", "お正月/正月/元旦/大晦日/年越し"],
    ["mood?:epic mood?:aggressive e:1.6 genre?:orchestral genre?:metal", "戦闘シーン/戦闘/バトル/決戦/ボス戦/ラスボス戦/ラスボス/戦い/battle"],
    ["mood?:epic e:.4 genre?:orchestral genre?:celtic", "冒険/ファンタジー/rpg/勇者/魔法/ドラゴン/fantasy"],
    ["prod?:cinematic dyn?:build genre?:orchestral genre?:ballad", "映画/ドラマの主題歌/ドラマ/主題歌/物語/movie"],
    ["e:1 dyn?:explosive genre?:anison genre?:jrock", "オープニング/op/opening"],
    ["e:-.3 mood?:nostalgic genre?:ballad genre?:jpop", "エンディングテーマ/エンディング/ed/ending theme"],
    ["mood:melancholic mood?:hopeful e:-.3 genre?:ballad genre?:rnb", "失恋/別れの/別れ/さよなら/サヨナラ/会えない/heartbreak"],
    ["mood?:hopeful mood?:uplifting e:.3 genre?:jpop genre?:jrock", "友情/友達/友だち/仲間/親友"],
    ["mood?:cozy mood?:hopeful e:-.4 genre?:ballad genre?:acoustic", "家族/お母さん/お父さん/おばあちゃん/おじいちゃん/祖母/祖父/母/父/母の日/赤ちゃん/ペット/愛犬/愛猫"],
    ["mood?:nostalgic e:-.4 genre?:ballad genre?:acoustic", "故郷/ふるさと/古里/実家/子どもの頃/子供の頃"],
    ["mood?:hopeful e:.2 genre?:acoustic genre?:jpop", "旅/旅行/ひとり旅/一人旅/旅路/キャンプ/散歩"],
    ["mood?:playful mood?:energetic e:1 genre?:jpop genre?:jrock", "文化祭/学園祭/学祭"],
    ["mood?:cozy mood?:hopeful genre?:kids", "子ども/子供/こども/我が子/わが子"],
    ["mood?:nostalgic e:0 genre?:jpop", "学校/学園/教室/制服/校庭"],
    ["mood?:uplifting e:.2 genre?:jpop genre?:citypop", "通勤/通学/電車/駅/始発/終電"],
    ["mood?:sensual e:-1 genre?:jazz genre?:rnb", "ジャズバー/バー/お酒/ウイスキー/ワイン"],
    ["mood?:peaceful e:-1.8 genre?:ambient", "瞑想/ヨガ/マッサージ/サウナ/温泉/meditation"],
    ["mood?:energetic e:1.6 genre?:edm genre?:hiphop", "筋トレ/ランニング/ジム/トレーニング/ダイエット/ジョギング/workout"],
    ["mood?:mysterious e:.2 genre?:jazz genre?:funk", "探偵/怪盗/スパイ/推理"],

    /* ---------- 読めるが、スタイルには入れないもの ---------- */
    ["info:lang", "日本語の歌詞/日本語の歌/日本語で歌/日本語/英語の歌詞/英語の歌/英語で歌/英語詞/英詞/英語/韓国語/中国語"],
    ["info:len", "短い曲/短め/長い曲/長め/ショート動画/ショート"],

    /* ---------- 別の意味の言葉（読まない） ---------- */
    ["!", "ドラム缶/夜行バス/夜行列車/バス停/タイヤがパンク/パンクした/パンクする/ベースキャンプ/ベースボール/データベース/ポップコーン/メタルフレーム/ソウルメイト/ハウスダスト/ロックダウン/ジャズダンス/ブルーライト/ピアノ教室/ギター教室/声優/空港/空手/海外旅行/月曜日/日曜日/月曜/日曜/土曜/金曜"],
    ["-", "ノリ/空気感/空気/空間/空っぽ/海外/和訳/和やか/歌詞/歌手/歌い手/作詞/作曲/曲調/ボス/オーディション/メロディー/メロディ/リズム/サウンド/ミュージック/ソング/ナンバー/チューン/ビート/テンポ/ボーカル/ヴォーカル/ボイス/シンガー/バージョン/ジャンル/スタイル/イメージ/テイスト/タイプ/テーマ/メイン/ベスト/サビ/イントロ/アウトロ/ブリッジ/ラスト/パート/フレーズ/コード/コード進行/アレンジ/ミックス/ムード/シーン/ジングル/オリジナル/スタート/フェードアウト/フェードイン/ソロ/アカペラ/オリジナルソング/ミュージックビデオ/ホームページ/チャンネル/動画/youtube/tiktok/suno/mv/sns/cm/song/music/track/with/and/the/for/that/like/style/vocals/vocal/voice/singer/female/male/feel/feeling/mood/very/but/bpm/you/make/want/about/sounds/sound/tempo/beat/verse/chorus/melody"]
  ];

  /* そのまま書くと「仮」になる言葉でも、これが付くとジャンルの修飾（主役は後ろ）になる */
  const MODIFIER = /^(?:っぽ[いくさ]|風味?|調|系|チック|テイスト|要素|寄り|みたいな|のような|な(?!い)|の(?!後|前))/;

  /* 曲の中の場所。secs は歌詞の区切りの id */
  const PLACES = [
    { re: /(?:最後|ラスト|さいご)の(?:大)?サビ|ラスサビ|ラストサビ|大サビ/g, secs: ["lastchorus"], label: "最後のサビ" },
    { re: /落ちサビ/g, secs: ["bridge"], label: "落ちサビ" },
    { re: /サビ前|サビの前|Bメロ|ビーメロ/gi, secs: ["prechorus"], label: "Bメロ" },
    { re: /サビ(?=[はでだがからにもの、,\s]|前半|後半)/g, secs: ["chorus"], label: "サビ" },
    { re: /Aメロ|エーメロ/gi, secs: ["verse"], label: "Aメロ" },
    { re: /[CD]メロ|間奏|ブリッジ|(?:途中|中盤)(?=[でからにはも、,])/gi, secs: ["bridge"], label: "間奏・途中" },
    { re: /イントロ|前奏|(?:出だし|冒頭|歌い出し)(?=[はでがからにも、,])/g, secs: ["intro"], label: "イントロ" },
    { re: /(?:最初|はじめ|始め|序盤|前半|始まり|入り)(?=(?:だけ|から|のうち|の方|のほう)?[はでにが、,])|(?:最初|前半)(?=だけ)/g, secs: ["intro", "verse"], label: "最初のほう" },
    { re: /アウトロ|後奏|エンディング(?=[はでにが])/g, secs: ["outro"], label: "アウトロ" },
    { re: /(?:最後|ラスト|さいご|終わり|締め|終盤)(?=(?:だけ|の方|のほう)?[はでにが、,])|(?:最後|ラスト)(?=だけ|転調|に転調)|後半(?=[はでにから])/g, secs: ["last"], label: "最後のほう" },
    { re: /[12一二]番(?=[はでにだのが])/g, secs: [], label: "1番・2番" }
  ];
  /* 曲の一部の話のときだけ読む言葉。fx は data.js の sectionFX の id */
  const LOCAL = [
    { re: /爆発|弾け|はじけ|ドカン|どかん|一気に(?:盛り上|上が|来)|全開/g, loc: "explosive, full band", boom: true, label: "一気に盛り上げる" },
    { re: /半音(?:上げ|上が)|キー(?:が|を)?上|転調/g, fx: "keyup", label: "転調する" },
    { re: /盛り上が?[らりるげがっ]?|高まっ?/g, loc: "big and soaring", rise: true, label: "盛り上げる" },
    { re: /アカペラ/g, fx: "acapella", label: "アカペラにする" },
    { re: /(?:だんだん|徐々に|次第に|少しずつ)?(?:フェードアウト|消えていく|消えるよう)/g, loc: "fade out", label: "だんだん消える" },
    { re: /静まり|ブレイク/g, fx: "breakdown", label: "静かにする" },
    { re: /一人で歌|1人で歌/g, loc: "solo vocal", label: "ひとりで歌う" },
    { re: /速く|早く/g, fx: "doubletime", label: "ノリを速くする" },
    { re: /遅く|ゆっくり/g, fx: "halftime", label: "ノリをゆっくりにする" },
    { re: /終わ[るりっ]|締め/g, loc: "", ending: true, label: "" }
  ];

  /* 「ピアノなし」と書かれたとき、除外欄に入れる短い名前（grand piano だけを外しても、ほかのピアノが残るため） */
  const PLAIN = {
    piano: "piano", epiano: "electric piano", organ: "organ", synthpad: "synth pads", synthlead: "synth", arp: "arpeggios", aguitar: "acoustic guitar", nylong: "nylon guitar", cleang: "electric guitar",
    distg: "distorted guitar", funkg: "wah-wah guitar", slapb: "slap bass", subb: "sub bass", upright: "upright bass", b808: "808 bass", punchyd: "drums", brushd: "brush drums", tr808: "drum machine",
    fourfloor: "four-on-the-floor kick", breakbeat: "breakbeats", taiko: "taiko drums", handclap: "handclaps", strings: "strings", violin: "violin", cello: "cello", brass: "brass", sax: "saxophone",
    trumpet: "trumpet", flute: "flute", koto: "koto", shamisen: "shamisen", shakuhachi: "shakuhachi", vinyl: "vinyl crackle", glock: "glockenspiel", marimba: "marimba", steel: "steel drums", whistle: "whistling",
    harmonica: "harmonica", accordion: "accordion", livedr: "drums", eguitar: "electric guitar", bassg: "bass"
  };
  const PLAIN_GEN = { guitar: "guitar", drums: "drums", bass: "bass", synth: "synth" };
  const GEN_LABEL = { guitar: "ギター", drums: "ドラム", bass: "ベース", synth: "シンセ" };

  /* ムードの勢い（-2 静か 〜 2 激しい）。速さと楽器の見当に使う */
  const ENERGY = {
    peaceful: -1.6, chill: -1.4, cozy: -.9, melancholic: -1, dreamy: -.9, romantic: -.4, nostalgic: -.3, haunting: -.6, sensual: -.6, mysterious: 0, bittersweet: -.3,
    hopeful: .2, uplifting: .7, playful: .8, epic: .4, triumphant: 1.2, dark: 0, energetic: 1.6, aggressive: 1.7, euphoric: 1.5
  };

  /* 静かな曲にしたいときの楽器。ここに無いジャンルは、いつもの「おまかせ補完」に任せる */
  const CALM_INST = {
    jpop: ["piano", "cleang", "strings"], pop: ["piano", "synthpad", "aguitar"], jrock: ["cleang", "piano", "livedr"], rock: ["cleang", "organ", "livedr"], anison: ["piano", "strings", "synthpad"],
    anied: ["piano", "cleang", "strings"], idol: ["piano", "glock", "synthpad"], vocaloid: ["piano", "synthpad", "arp"], kpop: ["epiano", "synthpad", "subb"], edm: ["synthpad", "piano", "subb"], hiphop: ["epiano", "upright", "tr808"], trap: ["piano", "b808", "synthpad"],
    citypop: ["epiano", "cleang", "synthpad"], metal: ["cleang", "strings"], punk: ["cleang", "livedr"], orchestral: ["piano", "strings", "harp"], wafu: ["koto", "shakuhachi", "strings"], disco: ["epiano", "strings", "slapb"], shoegaze: ["cleang", "synthpad"], prog: ["piano", "cleang", "synthpad"]
  };
  const HIGH_INST = { jpop: ["brass", "cleang", "punchyd"], ballad: ["piano", "strings", "livedr"], acoustic: ["aguitar", "handclap", "livedr"], citypop: ["slapb", "funkg", "brass"], jazz: ["piano", "upright", "brass"] };
  /* 楽器を1つ2つだけ書いてもらったとき、そのジャンルに無いと形にならないもの */
  const STAPLE = {
    jrock: ["distg", "punchyd"], rock: ["distg", "punchyd"], metal: ["distg", "punchyd"], punk: ["distg", "punchyd"], anison: ["distg", "punchyd"], shoegaze: ["distg"], prog: ["distg", "livedr"],
    edm: ["synthlead", "fourfloor"], house: ["fourfloor"], techno: ["fourfloor"], disco: ["fourfloor", "slapb"], hiphop: ["tr808"], trap: ["b808"], funk: ["slapb"], jpop: ["livedr"], pop: ["livedr"], idol: ["fourfloor"]
  };
  /* 雨の音のような「飾り」だけを書いてもらったとき、土台にする楽器 */
  const TEXTURE = ["rain", "wave", "bells", "vinyl", "handclap", "whistle", "perc"];
  const BASE = { ballad: ["piano", "strings"], lofi: ["epiano", "vinyl"], acoustic: ["aguitar"], bossa: ["nylong", "upright"], jazz: ["piano", "upright", "brushd"], ambient: ["synthpad", "piano"], rnb: ["epiano", "bassg"], kids: ["piano"], lullaby: ["musicbox"], synthwave: ["synthpad", "arp"], classical: ["piano", "strings"], country: ["aguitar"], celtic: ["aguitar", "flute"], idol: ["synthlead", "fourfloor"], reggae: ["organ", "bassg"], latin: ["nylong", "brass"], anied: ["piano", "cleang"], chiptune: ["chipwave"] };
  /* 幅のある楽器。[静か, ふつう, 激しい]。ジャンルごとの例外は by */
  const GEN = {
    guitar: { def: ["aguitar", "cleang", "distg"], by: { jrock: ["cleang", "distg", "distg"], rock: ["cleang", "distg", "distg"], metal: ["distg", "distg", "distg"], punk: ["distg", "distg", "distg"], anison: ["cleang", "distg", "distg"], citypop: ["cleang", "cleang", "funkg"], funk: ["cleang", "funkg", "funkg"], disco: ["cleang", "funkg", "funkg"], jazz: ["cleang", "cleang", "cleang"],
      // 「ギター」とだけ書かれたとき、生のギターが持ち味のジャンルでは、エレキにしない
      acoustic: ["aguitar", "aguitar", "aguitar"], country: ["aguitar", "aguitar", "aguitar"], celtic: ["aguitar", "aguitar", "aguitar"], lullaby: ["aguitar", "aguitar", "aguitar"], kids: ["aguitar", "aguitar", "aguitar"], bossa: ["nylong", "nylong", "nylong"], latin: ["nylong", "nylong", "nylong"], classical: ["nylong", "nylong", "nylong"],
      shoegaze: ["cleang", "distg", "distg"], rnb: ["cleang", "cleang", "cleang"] } },
    drums: { def: ["brushd", "livedr", "punchyd"], by: { hiphop: ["tr808", "tr808", "tr808"], trap: ["tr808", "tr808", "tr808"], edm: ["fourfloor", "fourfloor", "fourfloor"], house: ["fourfloor", "fourfloor", "fourfloor"], techno: ["fourfloor", "fourfloor", "fourfloor"], wafu: ["taiko", "taiko", "taiko"] } },
    bass: { def: ["bassg", "bassg", "bassg"], by: { jazz: ["upright", "upright", "upright"], bossa: ["upright", "upright", "upright"], funk: ["slapb", "slapb", "slapb"], citypop: ["slapb", "slapb", "slapb"], hiphop: ["b808", "b808", "b808"], trap: ["b808", "b808", "b808"], edm: ["subb", "subb", "subb"] } },
    synth: { def: ["synthpad", "synthlead", "synthlead"], by: { ambient: ["synthpad", "synthpad", "synthpad"], lofi: ["synthpad", "synthpad", "synthpad"] } }
  };
  /* ポップとロックは、日本の曲として読む。海外の曲に近づけたいときの替え先 */
  const WEST = { jpop: "pop", jrock: "rock" };

  const INFO = {
    lang: "歌う言葉は、歌詞の言葉で決まります。スタイルには入れていません",
    len: "曲の長さは、このツールでは指定していません",
    intro: "イントロを短くしたいときは、歌詞のいちばん上を、サビや Aメロの角かっこ（[Chorus] など）から始めてください",
    who: "だれに向けた曲かは、歌詞に書くと伝わります。スタイルには入れていません",
    free: "声は決めずに、Suno に任せます"
  };

  const EXAMPLES = [
    "雨の夜に聴く、切ないけど前向きな女性ボーカルのポップ",
    "三味線と尺八が入った、疾走感のある和風ロック",
    "カフェで流れる、おしゃれなボサノバ。歌なし",
    "最初は静かで、最後のサビで爆発する男性ボーカルのバラード"
  ];

  const api = { LEX, MODIFIER, PLACES, LOCAL, PLAIN, PLAIN_GEN, GEN_LABEL, ENERGY, CALM_INST, HIGH_INST, STAPLE, TEXTURE, BASE, GEN, WEST, INFO, EXAMPLES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.KOUBOU_WISH_WORDS = api;
})(typeof window !== "undefined" ? window : globalThis);
