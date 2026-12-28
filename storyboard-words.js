/*
 * 絵コンテツールの「言葉の辞書」。場所・小道具・人物・自然・動きの言葉と、それぞれに合うカットの文（日本語と英語）。
 *
 * これは Studio の「MVアイデア」（studio-next の src/features/tools/mv-idea/lib）から書き出した写し。
 * なぜ写しか：このツールは1ファイルで動き、ビルドの仕組みを持たないため。
 * 直すときは、ここではなく MVアイデア側の辞書を直して書き出し直す（手順は tests/README-storyboard.md）。
 * 絵コンテだけの言葉は storyboard-engine.js の EXTRA_WORDS に足す。
 */
(function(global, factory) {
	typeof exports === "object" && typeof module !== "undefined" ? factory(exports) : typeof define === "function" && define.amd ? define(["exports"], factory) : (global = typeof globalThis !== "undefined" ? globalThis : global || self, factory(global.SB_WORDS = {}));
})(this, function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	//#region src/features/tools/mv-idea/lib/motifData/kit.ts
	const CONDITIONS = {
		n: "night",
		d: "day",
		r: "rain",
		w: "snow"
	};
	/** 「n:日本語|English」を読む。先頭の n: d: r: w: は、夜・昼・雨・雪の場面だけで使う印 */
	function parseLine(source) {
		const cond = source.match(/^([ndrw]):/);
		const body = cond ? source.slice(2) : source;
		const at = body.indexOf("|");
		const line = {
			ja: body.slice(0, at),
			en: body.slice(at + 1)
		};
		if (cond) line.when = CONDITIONS[cond[1]];
		return line;
	}
	function motif(kind, id, ja, en, keys, cuts, acts = [], o = {}) {
		return {
			id,
			kind,
			ja,
			en,
			keys: keys.split(" ").map((k) => k.replace(/_/g, " ")),
			cuts: cuts.map(parseLine),
			acts: acts.map(parseLine),
			near: o.near ? o.near.split(" ") : [],
			time: o.time,
			weather: o.weather,
			material: o.mat,
			look: o.look ? parseLine(o.look) : void 0,
			creature: o.creature,
			partner: o.partner,
			plural: o.plural,
			big: o.big
		};
	}
	//#endregion
	//#region src/features/tools/mv-idea/lib/motifData/acts.ts
	const act = (id, ja, en, keys, acts, o, cuts = []) => motif("act", id, ja, en, keys, cuts, acts, o);
	/**
	* 動作の辞書。説明や歌詞の動詞から「この曲の動き」を拾う。
	* 活用で形が変わるので、keys には語幹を入れる（「走る・走り・走って」→「走」）。
	*/
	const ACTS = [
		act("run", "走る", "running", "走り抜け 走り出 走り続け 走る 走って 走れ 走った 駆け抜け 駆け出 駆ける 全力疾走 疾走する 駅伝 マラソン リレー ランニング run running", ["前だけを見て、全力で走る|runs at full speed, eyes ahead", "走りだす一歩を、強くふみこむ|digs in hard for the first running step"], { big: true }),
		act("散歩 walk", "歩く", "walking", "歩き出 歩き続け 歩いて 歩いた 歩く 歩こう さまよ 彷徨 walk", ["一定の歩幅で、前へ歩いていく|walks forward at a steady pace"]),
		act("dance", "踊る", "dancing", "リズムに乗 ビートに乗 踊り明か 踊る 踊って 踊れ 踊ろう 踊り ダンス ステップ 舞う 舞い 舞って 舞え dance", ["音の頭で、大きく一歩ふみこんで回る|steps in on the beat and turns wide", "肩でリズムを取り、指を鳴らす|keeps the rhythm in the shoulders and snaps the fingers"], { big: true }),
		act("shout", "叫ぶ", "shouting", "叫ぶ 叫び 叫んで 叫ん 叫べ 吠える 吠え 絶叫 シャウト 怒鳴 scream shout", ["空に向かって、胸の底から叫ぶ|shouts at the sky from the bottom of the chest"], { big: true }),
		act("sing", "歌う", "singing", "歌う 歌って 歌い 歌え 歌おう 口ずさ 熱唱 合唱 sing", ["顔を上げて、まっすぐ前に歌う|lifts the face and sings straight ahead", "小さく口ずさみながら、歩く|walks humming quietly"]),
		act("jump", "跳ぶ", "jumping", "飛び跳ね 跳ねる 跳ねて ジャンプ 飛び越え 跳ぶ 飛び込 飛び出 ダイブ jump dive", ["助走をつけて、大きく跳ぶ|takes a run-up and leaps", "ふみ切って、光の中へ飛びこむ|pushes off and dives into the light"], { big: true }),
		act("fly", "飛ぶ", "flying", "飛び立 羽ばた はばた 舞い上が 飛んで 飛べ 飛ぶ 翔け 翔ぶ 浮遊 fly", ["足を地面からはなし、ふわりと浮く|lifts off the ground and floats", "両腕を広げて、風の中へ体をあずける|opens both arms and leans into the wind"], { big: true }),
		act("swim", "泳ぐ", "swimming", "泳ぐ 泳い 溺れ 潜る 潜って 沈んで 沈む swim drown", ["水の中で、大きくひとかきする|takes one long stroke underwater"]),
		act("fall", "落ちる", "falling", "堕ちる 堕ちて 落ちて 落ちる 墜ち 崩れ 転が 転ん つまず fall", ["ひざをつき、それでも顔を上げる|drops to one knee, then lifts the face"]),
		act("wait", "待つ", "waiting", "待ち続け 待ちわび 待って 待つ 待ち 帰りを待 wait waiting", ["時計を見ずに、じっと待つ|waits without looking at the clock", "立ったまま、道の先を見つづける|stands and keeps watching the far end of the road"], { time: "dusk" }),
		act("lookback", "ふり返る", "looking back", "振り返 ふり返 振り向 ふり向 後ろを見 look_back", ["名前を呼ばれたように、ふり返る|turns around as if someone had called"]),
		act("goodbye", "別れる", "saying goodbye", "さよなら さようなら 別れ バイバイ 手を振 手をふ 見送 失恋 サヨナラ 離ればなれ 離れ離れ goodbye farewell", ["片手を上げかけて、そのまま下ろす|starts to raise a hand, then lowers it", "相手とは反対の向きに、歩きだす|walks off in the opposite direction"]),
		act("hold", "手をのばす", "reaching out", "手を伸ば 手をのば 手をつな 手を繋 手を取 繋いだ つないだ 抱きしめ 抱き締め 抱いて 触れ 届かな 届け reach hold", ["届かない距離まで、片手をのばす|reaches out one hand, just short of touching"]),
		act("laugh", "笑う", "laughing", "笑い合 笑って 笑う 笑顔 笑い 微笑 ほほえ smile laugh", ["ふき出すように、笑ってしまう|bursts into a laugh", "口もとだけで、小さく笑う|smiles with just the corners of the mouth"]),
		act("cry", "泣く", "crying", "泣いて 泣いた 泣く 泣き 涙 なみだ 号泣 嗚咽 cry tears", ["顔を上に向けて、こらえる|tilts the face up and holds it in", "そでで、一度だけ目もとをこする|rubs the eyes once with a sleeve"]),
		act("sleep", "眠る", "sleeping", "眠る 眠って 眠り 眠れない 寝て おやすみ うたた寝 居眠り 夢を見 夢見 sleep dream", ["机にうでをのせて、うとうとする|dozes off on folded arms at the desk", "目を閉じて、寝返りをうつ|turns over with closed eyes"], { time: "night" }),
		act("wake", "目をさます", "waking up", "目を覚 目覚め 目をさま 起き上が 起きて 目を開け wake", ["ゆっくり目を開けて、体を起こす|slowly opens the eyes and sits up"]),
		act("read", "読む", "reading", "読みながら 読んで 読み返 読む 読書 read reading", ["ページに目を落としたまま、動かない|stays still, eyes on the page"]),
		act("write", "書く", "writing", "書いて 書き続 書く 書き残 綴る 綴って 描く 描いて write draw", ["一行書いて、手を止める|writes one line and stops"]),
		act("cook", "作る", "cooking", "焼いて 焼く 焼き上 料理する 作って つくって 作る 煮込 こねて 焼きたて bake cook", ["オーブンの前で、焼き上がりを待つ|waits in front of the oven"]),
		act("give", "配る", "giving", "配って 配る 届ける 届けに 分け合 わけっこ 手渡 渡す 渡して 贈る 贈って give share", ["一人ずつに、手渡していく|hands one out to each in turn", "差し出して、相手の顔を見る|holds it out and looks at the other’s face"]),
		act("eat", "食べる", "eating", "食べて 食べる 飲んで 飲む 飲み干 飲み ほおば いただきます eat drink", ["ひと口味わって、目を細める|takes one taste and narrows the eyes"]),
		act("drive", "走らせる", "driving", "走らせ 運転し 運転す 飛ばして アクセル ドライブし drive", ["アクセルをふみこみ、前のめりになる|hits the gas and leans forward"], { big: true }),
		act("climb", "登る", "climbing", "登る 登って 駆け上が 上り詰 よじ登 のぼる 乗り越え climb", ["最後の段に、足をかける|sets a foot on the last step"], { big: true }),
		act("search", "探す", "searching", "探して 探し続 探す 見つけ 捜し 見失 さがして さがす search find", [
			"引き出しをひとつずつ開けて、中をのぞく|opens the drawers one by one and looks inside",
			"角をひとつ曲がるたびに、足を止めて先をのぞく|stops at each corner and peers around it",
			"しゃがんで、足もとの地面をゆっくり見まわす|crouches down and slowly looks over the ground",
			"はっと目を見開き、足もとの一点を見つめる|eyes widen, staring at one spot on the ground"
		]),
		act("remember", "思い出す", "remembering", "思い出し 思い出す 思い出 想い出 忘れない 忘れられ 忘れな 覚えて 記憶 回想 懐かし remember memory memories", ["開いた手のひらを見たまま、しばらく動かない|looks at an open palm and stays still for a while", "同じ場所に立ち、昔と同じほうを見る|stands in the same spot, facing the same way as before"]),
		act("escape", "抜け出す", "escaping", "逃げ出 抜け出 飛び出し 逃げて 逃げる 逃避行 脱走 家出 振り切 escape", ["扉を開けて、外へかけ出す|throws the door open and runs outside"], { big: true }),
		act("fight", "立ち向かう", "fighting", "戦う 戦って 闘う 闘って 立ち向か 挑む 挑ん 抗う 抗え 反撃 立ち上が fight", ["こぶしを握り、一歩前へ出る|clenches a fist and steps forward"], { big: true }),
		act("pray", "祈る", "praying", "祈る 祈って 祈り 願う 願って 願い 誓う pray wish", ["目を閉じて、静かに息をはく|closes the eyes and breathes out quietly"]),
		act("light", "ともす", "lighting a light", "ともす ともして ともし 灯す 灯して 灯し 火をつけ 明かりをつけ 照らす 照らし 照らして", ["灯りをひとつ、ともす|lights a single lamp", "灯ったばかりの光に、そっと顔を近づける|leans gently toward the light that has just come on"], { time: "night" }),
		act("break", "こわす", "breaking", "壊す 壊して 壊れ 砕け 砕いて ぶち壊 ぶっ壊 破って 破り 裂け 引き裂 裏切 break", ["にぎった手紙を、足もとにたたきつける|throws a crumpled letter to the ground"], { big: true }),
		act("burn", "燃やす", "burning", "燃やし 燃やす 燃える 燃えて 燃え上が 焦がれ 焼き尽 burn", ["燃える火に、何かを一枚投げこむ|throws a sheet of paper into the fire"], {
			big: true,
			mat: "fire"
		}),
		act("meet", "出会う", "meeting", "出会っ 出会い 出会う 出逢 巡り会 めぐり逢 再会 待ち合わせ meet", ["人の流れの中で、目が合って止まる|stops in the crowd as their eyes meet"]),
		act("home", "帰る", "going home", "帰ろう 帰って 帰る ただいま 帰郷 おかえり 帰れない home", ["玄関の前で、少しだけ立ち止まる|pauses for a moment before the front door"]),
		act("depart", "旅立つ", "departing", "旅立 出発 旅に出 上京 巣立 飛び出す 走り去 leave depart", ["一度もふり返らず、光のほうへ進む|moves toward the light without looking back"]),
		act("lookup", "見上げる", "looking up", "見上げ 仰ぐ 仰い 上を向 顔を上げ look_up", ["ゆっくり顔を上げて、上を見る|slowly lifts the face and looks up"]),
		act("win", "勝つ", "winning", "勝って 勝つ 勝利 頂点 てっぺん 一番になる ゴールする チャンピオン win victory", ["両腕を高くつき上げる|throws both arms high"], { big: true }),
		act("hide", "隠れる", "hiding", "隠れて 隠れる 隠して 隠す 秘密 内緒 嘘 うそ ウソ hide secret", ["物かげから、そっと様子をうかがう|watches quietly from the shadows"]),
		act("growold", "大人になる", "growing up", "大人になっ 大人になる 大人になり 成長 年老い 老いて 十年 何年も grow_up", ["小さいころの物を、大きくなった手で持つ|holds a childhood thing in a grown-up hand"]),
		act("work", "働く", "working", "働く 働いて 働き 残業し 頑張 がんば 頑張れ work", ["そでをまくり、もう一度手を動かす|rolls up the sleeves and gets back to work"])
	];
	//#endregion
	//#region src/features/tools/mv-idea/lib/motifData/more.ts
	/**
	* 曲の説明によく出るのに、はじめの辞書から抜けていた言葉。
	* 「夜行バスで上京する青年」から何も拾えず、別の曲と同じ企画になったため足した。
	*/
	const MORE = [
		motif("who", "youngman", "青年", "the young man", "青年 若者 若い男 young_man", ["玄関に、はき古したスニーカーが並んでいる|worn sneakers sit side by side at the entrance"], ["かばんのひもを、肩にかけ直す|shifts the bag strap back onto the shoulder", "フードをとって、顔を上げる|pulls the hood back and lifts the face"], { look: "紺のパーカー、短い黒髪|a navy hoodie, short black hair" }),
		motif("who", "wife", "妻", "the wife", "妻 奥さん 女房 wife", ["食器棚に、そろいの湯のみが並んでいる|a matching pair of teacups sits in the cupboard"], ["片方のそでをまくって、窓を開ける|rolls up one sleeve and opens the window"], { partner: true }),
		motif("who", "husband", "夫", "the husband", "夫 旦那 husband", ["玄関に、大きなくつが一足だけある|one pair of large shoes stands at the entrance"], ["新聞を置いて、顔を上げる|puts the newspaper down and looks up"], { partner: true }),
		motif("who", "sibling", "きょうだい", "the sibling", "兄貴 兄 弟 姉 妹 ふたご brother sister", ["柱に、背くらべの線が何本も残っている|many height marks remain on a wooden pillar"], ["少し前を歩き、一度ふり返る|walks a little ahead and turns back once"], { partner: true }),
		motif("who", "florist", "花屋", "the florist", "花屋 フローリスト florist", ["店先のバケツに、花が色ごとに並んでいる|flowers stand in buckets by color in front of the shop"], ["花の茎を、はさみで一本だけ切る|cuts a single stem with scissors"], { look: "深緑のエプロン|a dark green apron" }),
		motif("who", "bartender", "バーテンダー", "the bartender", "バーテンダー バーのマスター bartender", ["磨かれたカウンターに、灯りが細長く映る|a light stretches long in the polished counter"], ["グラスを一つ、布でゆっくり磨く|slowly polishes one glass with a cloth"], { look: "白いシャツに黒いベスト|a white shirt and black vest" }),
		motif("who", "farmer", "農家の人", "the farmer", "農家 お百姓 百姓 farmer", ["麦わら帽子が、畑の杭にかけてある|a straw hat hangs on a post in the field"], ["腰をのばして、空の様子を見る|straightens up and reads the sky"], { time: "morning" }),
		motif("who", "carpenter", "大工", "the carpenter", "大工 carpenter craftsman", ["かんなくずが、床にくるりと落ちる|a curl of wood shaving drops to the floor"], ["木の表面を、手のひらでなでる|runs a palm over the surface of the wood"]),
		motif("who", "police", "警官", "the police officer", "警官 警察官 お巡りさん police", ["回る赤い光が、壁を順に照らす|a turning red light sweeps the walls"], ["帽子のつばに指をかけて、前を見る|touches the brim of the cap and looks ahead"], { look: "紺の制服|a navy uniform" }),
		motif("who", "fireman", "消防士", "the firefighter", "消防士 レスキュー隊 firefighter", ["壁に、防火服がずらりとかかっている|fire coats hang in a row on the wall"], ["けむりの中から、まっすぐ歩いてくる|walks straight out of the smoke"], {
			big: true,
			look: "銀色の防火服|a silver fire suit"
		}),
		motif("who", "photographer", "写真家", "the photographer", "写真家 カメラマン フォトグラファー photographer", ["壁に、写真が何枚もとめてある|many photos are pinned to the wall"], ["カメラを下ろして、自分の目で見る|lowers the camera and looks with bare eyes"]),
		motif("who", "pianist", "ピアニスト", "the pianist", "ピアニスト ピアノ弾き pianist", ["ふたの開いたピアノに、灯りがひとつ映る|a single light is mirrored in the open piano"], ["弾き終えて、鍵盤から手をはなす|finishes playing and lifts the hands from the keys"], { look: "黒い衣装|black concert clothes" }),
		motif("who", "king", "王様", "the king", "王様 国王 帝王 king", ["だれもいない玉座に、光がひとすじ落ちる|a line of light falls on an empty throne"], ["玉座から、ゆっくり立ち上がる|slowly rises from the throne"], { look: "長い赤いマント|a long red cape" }),
		motif("who", "nightworker", "夜の街で働く人", "the night worker", "ホスト キャバ嬢 ホステス 夜の仕事 水商売", ["グラスの氷が、小さく動いて光る|the ice in a glass shifts and glints"], ["化粧を直し、鏡の前で表情を作る|fixes the makeup and sets a face in front of the mirror"], { time: "night" }),
		motif("who", "loner", "部屋にこもる人", "the recluse", "引きこもり ひきこもり 家から出られない ひとりぼっち", ["閉じたカーテンのすき間から、光が一本入る|one line of light enters through closed curtains"], ["カーテンのはしを、少しだけ持ち上げる|lifts the edge of the curtain just a little"]),
		motif("place", "nightbus", "夜行バスの中", "inside the night bus", "夜行バス 深夜バス 高速バス 長距離バス night_bus", ["バスの窓に、道路の灯りが等間かくに流れる|road lights pass at even intervals in the bus window", "暗い車内で、足もとの小さな灯りだけがつづく|only small floor lights run along the dark bus"], ["窓に頭をあずけて、外の灯りを見る|rests the head on the window and watches the lights outside", "席に深く座り、膝のかばんをかかえる|sinks into the seat, holding the bag on the lap"], {
			time: "night",
			near: "busstop highway"
		}),
		motif("place", "bus", "バスの中", "inside the bus", "路線バス 市バス 通学バス バス bus", ["バスのつり革が、そろってゆれる|the bus straps sway together", "バスの窓を、街の景色が流れていく|the town slides past the bus window"], ["いちばん後ろの席で、外を見ている|sits in the back row, looking outside"], { near: "busstop road" }),
		motif("place", "bamboo", "竹林", "the bamboo grove", "竹林 竹やぶ bamboo", ["竹の先がゆれ、光の筋が何本も落ちる|bamboo tips sway and shafts of light fall"], ["竹のあいだの細い道を、歩いていく|walks along the narrow path through the bamboo"], { near: "wind shrine" }),
		motif("place", "rink", "スケートリンク", "the skating rink", "スケートリンク アイスリンク スケート skating", ["氷の上に、すべったあとの線が残る|blade lines remain on the ice"], ["氷の上を、大きな弧をえがいてすべる|glides across the ice in a wide arc"], {
			mat: "glass",
			near: "snow"
		}),
		motif("place", "slope", "スキー場", "the ski slope", "スキー場 スキー スノーボード スノボ ski", ["誰も乗っていないリフトが、ゆっくり上っていく|an empty ski lift climbs slowly"], ["ゴーグルを上げて、斜面の下を見る|lifts the goggles and looks down the slope"], { near: "snow mountain" }),
		motif("place", "dorm", "小さなアパート", "the small apartment", "寮 団地 四畳半 一軒家 下宿 apartment", ["同じ形の窓が並び、灯りの色だけがちがう|rows of identical windows, each lit in a different color"], ["外の階段を、一段ずつ上る|climbs the outside stairs one by one"], { near: "room stairs" }),
		motif("place", "bath", "お風呂", "the bathroom", "お風呂 風呂場 浴室 バスタブ 湯船 bathtub", ["お湯の表面で、天井の灯りがゆれる|the ceiling light sways on the bath water"], ["湯気の中で、ゆっくり天井を見上げる|slowly looks up at the ceiling through the steam"], {
			mat: "water",
			near: "room"
		}),
		motif("place", "market", "スーパーの売り場", "the supermarket aisle", "スーパーマーケット スーパー デパート 百貨店 supermarket", ["だれもいない通路で、棚の灯りがまっすぐ続く|shelf lights run straight down an empty aisle"], ["かごを片手に、棚の前で立ち止まる|stops in front of a shelf with a basket in one hand"], { near: "shotengai apple" }),
		motif("place", "basement", "地下室", "the basement", "地下室 地下倉庫 basement", ["階段の上から、光が四角く差しこむ|a square of light falls from the top of the stairs"], ["灯りのひもを引いて、部屋を見わたす|pulls the light cord and looks around"], { near: "stairs door" }),
		motif("place", "jail", "牢の中", "the prison cell", "刑務所 監獄 獄中 prison jail", ["高い窓の格子の影が、床に落ちる|the shadow of a high barred window falls on the floor"], ["格子に片手をかけて、光のほうを見る|rests one hand on the bars and looks toward the light"], { near: "chain" }),
		motif("place", "hell", "地獄", "the underworld", "地獄 冥界 魔界 hell underworld", ["赤い光が、岩の割れ目から立ちのぼる|red light rises from cracks in the rock"], ["炎の前を、顔色を変えずに歩く|walks past the flames with an unmoved face"], {
			time: "night",
			mat: "fire",
			near: "fire ruins"
		}),
		motif("place", "tropics", "南の島", "the southern island", "沖縄 ハワイ 南国 リゾート okinawa hawaii tropical", ["赤い瓦の屋根の向こうに、明るい海が広がる|a bright sea spreads beyond red tiled roofs"], ["大きな葉の影を通って、海のほうへ歩く|walks toward the sea through the shade of big leaves"], {
			time: "noon",
			mat: "water",
			near: "sea beach sunflower"
		}),
		motif("place", "northland", "北の大地", "the wide northern land", "北海道 北の大地 hokkaido", ["一本の木だけが、広い平野に立っている|a single tree stands on a wide plain"], ["コートのえりを立てて、平野の道を行く|walks the plain road with the coat collar up"], { near: "snow road" }),
		motif("place", "eurocity", "石畳の街", "the cobblestone town", "パリ ロンドン ローマ ヴェネツィア ベネチア ベネツィア ヨーロッパ 石畳 paris london venice europe", ["ぬれた石畳に、街灯の色が映る|streetlamp colors reflect on wet cobblestones"], ["石畳の角を、コートのすそをゆらして曲がる|turns the cobblestone corner, coat hem swinging"], { near: "streetlamp cafe bridge" }),
		motif("place", "bigcity", "高層ビルの街", "the city of skyscrapers", "ニューヨーク マンハッタン 摩天楼 大阪 new_york skyscraper", ["ビルのあいだの細い空を、雲が流れる|clouds pass through the thin sky between towers"], ["ビルの谷間で立ち止まり、上を見る|stops between the towers and looks up"], { near: "crossing car neon" }),
		motif("place", "schoolfest", "文化祭の校舎", "the school festival", "文化祭 学園祭 学祭 school_festival", ["廊下の紙の飾りが、いっせいにゆれる|paper decorations sway along the hallway"], ["飾りつけた廊下を、笑いながら走ってくる|comes running and laughing down the decorated hallway"], {
			time: "noon",
			near: "classroom balloon"
		}),
		motif("place", "sportsday", "運動会の校庭", "the school grounds on sports day", "運動会 体育祭 sports_day", ["小さな旗の列が、青い空の下でいっせいにはためく|rows of small flags flutter under the blue sky", "白い線の引かれた校庭に、砂ぼこりがふわりと上がる|dust puffs up over the white lines drawn on the school grounds"], ["白い線の前で、つま先をそろえる|lines the toes up at the white line"], {
			time: "noon",
			near: "schoolyard"
		}),
		motif("place", "ballpark", "野球場", "the ballpark", "野球場 球場 マウンド バッターボックス ベンチ裏 九回裏 ballpark", [
			"照明の光が、だれもいないマウンドにまっすぐ落ちる|the floodlights fall straight onto the empty mound",
			"白いベースのまわりの土が、風で細かく流れる|fine dirt drifts in the wind around the white base",
			"スコアボードの明かりが、夕空に浮かんでいる|the glow of the scoreboard floats against the evening sky"
		], ["ぼうしのつばに、軽く手をそえる|touches the brim of the cap", "スパイクの先で、足もとの土をならす|levels the dirt with the tip of the spikes"], {
			time: "dusk",
			near: "schoolyard"
		}),
		motif("place", "oasis", "オアシス", "the oasis", "オアシス oasis", ["水面に映ったヤシの木が、ゆっくりゆれる|palm trees reflected on the water sway slowly"], ["水辺にしゃがみ、水を片手ですくう|crouches by the water and scoops some up in one hand"], { near: "desert" }),
		motif("place", "schooltrip", "修学旅行の宿", "the school trip inn", "修学旅行 遠足 合宿 林間学校 school_trip", ["畳の部屋に、かばんが円くならんでいる|bags are lined up in a circle on the tatami"], ["ふすまのすき間から、そっと顔を出す|peeks quietly through the sliding door"], { near: "suitcase" }),
		motif("prop", "collar", "首輪", "the pet collar", "首輪 リード 散歩ひも pet_collar", ["小さな首輪が、フックにかかったまま光る|a small collar hangs on its hook, catching the light", "首輪の鈴が、手のひらの上で一度だけゆれる|the bell on a collar sways once in an open palm"], ["首輪を手のひらにのせて、じっと見る|rests the collar on one palm and looks at it"], { mat: "metal" }),
		motif("prop", "lipstick", "口紅", "the lipstick", "口紅 リップ ルージュ マニキュア 化粧 メイク lipstick", ["鏡台に、口紅が一本ふたを開けて立ててある|an open lipstick stands on the dressing table"], ["口紅をひと引きして、鏡を見る|draws the lipstick once and looks in the mirror"], { near: "mirror" }),
		motif("prop", "calendar", "カレンダー", "the calendar", "カレンダー 暦 calendar", ["壁のカレンダーの紙が、風で一枚だけ持ち上がる|one page of the wall calendar lifts in the wind"], ["カレンダーを、一枚だけめくる|turns one page of the calendar"], {
			mat: "paper",
			near: "clock"
		}),
		motif("prop", "uniform", "制服の上着", "the uniform jacket", "制服 スーツ 白衣 エプロン 作業着 第二ボタン ネクタイ suit apron", ["椅子の背に、上着がかけてある|a jacket hangs over the back of a chair"], ["えりを直して、鏡の前に立つ|straightens the collar and stands before the mirror"]),
		motif("prop", "ribbon", "リボン", "the ribbon", "リボン ribbon", ["リボンの端が、風でふわりとほどける|the end of a ribbon loosens softly in the wind", "結んだリボンの上を、光がすべる|light slides over a tied ribbon"], ["リボンの結び目に、指先でそっとふれる|touches the knot of the ribbon with a fingertip"], { mat: "thread" }),
		motif("prop", "gloves", "手袋", "the glove", "手袋 手ぶくろ glove gloves", ["手袋が片方だけ、置き忘れてある|a single glove has been left behind"], ["手袋をした片手を、光にかざす|holds one gloved hand up to the light"], { mat: "thread" }),
		motif("prop", "kimono", "着物", "the kimono", "着物 浴衣 振袖 白無垢 kimono yukata", ["吊るした着物のそでが、風で少しだけふくらむ|the sleeve of a hanging kimono fills slightly with wind"], ["そでを軽くおさえて、ふり向く|holds a sleeve lightly and turns around"], { mat: "thread" }),
		motif("place", "garage", "ガレージ", "the garage", "ガレージ 車庫 garage", ["半分だけ開いたシャッターの下から、光が入る|light comes in under a half-open shutter", "コンクリートの床に、シャッターのすき間の光がのびる|light from the gap in the shutter stretches across the concrete floor"], ["シャッターを、片手で持ち上げる|lifts the shutter with one hand", "コンクリートの床を、ゆっくり横切る|slowly crosses the concrete floor"], {
			mat: "metal",
			near: "alley parking"
		}),
		motif("place", "infirmary", "保健室", "the school infirmary", "保健室 school_infirmary", ["白いカーテンのすき間から、昼の光が入る|daylight comes through a gap in the white curtain", "白いベッドの上に、窓の形の光が落ちている|a window-shaped patch of light lies on the white bed"], ["白い天井を、しばらく見ている|looks at the white ceiling for a while", "カーテンに手をかけて、少しだけ開ける|puts a hand on the curtain and opens it a little"], {
			time: "noon",
			mat: "light",
			near: "classroom curtain"
		}),
		motif("who", "snail", "かたつむり", "the snail", "かたつむり カタツムリ でんでんむし でんでん虫 snail", ["葉っぱの上に、細く光る道が残っている|a thin shining trail is left on a leaf"], ["つのをゆっくりのばして、まわりを見る|slowly stretches its feelers and looks around", "葉っぱの上を、少しずつ進む|moves little by little across a leaf"], { creature: true }),
		motif("who", "elephant", "ぞう", "the elephant", "ぞうさん ゾウさん ゾウ elephant", ["大きな足あとが、水たまりになって並んでいる|large footprints lie in a row, filled with water"], ["長い鼻を、高く持ち上げる|raises its long trunk high", "大きな耳を、ゆっくり動かす|slowly moves its large ears"], { creature: true }),
		motif("who", "monkey", "さる", "the monkey", "おさるさん おさる サル 猿 monkey", ["木の枝が、だれかの重さでまだゆれている|a branch still sways from someone’s weight"], ["枝から枝へ、軽く飛びうつる|leaps lightly from branch to branch"], { creature: true }),
		motif("who", "frog", "かえる", "the frog", "かえるさん かえるくん カエル 蛙 frog", ["葉っぱの上に、水の粒がまるく残っている|round beads of water remain on a leaf"], ["ぴょんとはねて、葉っぱの上に下りる|hops and lands on a leaf"], { creature: true }),
		motif("act", "travel", "旅する", "traveling", "旅する 旅して 旅をする 旅をして 旅 travel", [], ["行き先のほうを見て、また進みだす|looks toward the destination and sets off again", "足もとの道を、一歩ずつ進んでいく|moves along the road one step at a time"]),
		motif("prop", "icecream", "アイス", "the ice cream", "アイスクリーム ソフトクリーム アイス ice_cream", ["アイスが、手もとでゆっくりとけていく|ice cream slowly melts in a hand"], ["アイスをひと口食べて、目を細める|takes a bite of ice cream and narrows the eyes"], { time: "noon" }),
		motif("prop", "coin", "コイン", "the coin", "コイン 小銭 お金 札束 硬貨 coin money", ["コインが一枚、テーブルの上で回って止まる|a coin spins on the table and comes to rest"], ["コインを指ではじいて、受け止める|flips a coin and catches it"], { mat: "metal" }),
		motif("prop", "gun", "引き金", "the old pistol", "拳銃 ピストル 銃口 引き金 銃 pistol", ["机の上に、古い拳銃と薬きょうが置いてある|an old pistol and a casing lie on the desk"], ["銃を下ろして、相手をまっすぐ見る|lowers the pistol and looks straight ahead"], { mat: "metal" }),
		motif("prop", "kotatsu", "こたつ", "the heated table", "こたつ 囲炉裏 火鉢 kotatsu", ["こたつの上に、みかんがひとつ残っている|one mandarin is left on the heated table"], ["こたつに入ったまま、窓の外を見る|looks out the window from under the heated table"], {
			mat: "fire",
			near: "room snow"
		}),
		motif("prop", "stove", "ストーブ", "the old stove", "ストーブ 薪ストーブ だるまストーブ stove heater", ["ストーブの火が、小さな窓の中で赤くゆれる|the stove fire glows red behind its small window", "ストーブの上のやかんから、湯気が細く立つ|a thin line of steam rises from the kettle on the stove"], ["ストーブに片手をかざして、目を細める|holds one hand out to the stove and narrows the eyes"], {
			mat: "fire",
			near: "room kitchen"
		}),
		motif("who", "athlete", "選手", "the athlete", "選手 ランナー アスリート athlete runner", ["白いタオルが、ベンチにかけたまま残っている|a white towel is left hanging on a bench"], ["くつひもを結び直して、顔を上げる|reties the shoelaces and looks up", "次の一歩へ、体をぐっと前にたおす|leans hard into the next stride"], { look: "青いランニングシャツと短パン|a blue running shirt and shorts" }),
		motif("prop", "schoolbag", "ランドセル", "the school bag", "ランドセル 通学かばん 学生かばん 通学鞄 school_bag", ["机の横に、使いこまれたかばんがかかっている|a worn school bag hangs beside a desk"], ["かばんの肩ひもをにぎって、歩きだす|grips the bag strap and walks off"], { near: "classroom road" }),
		motif("place", "circuit", "サーキット", "the race track", "サーキット レース場 競技場 トラックコース circuit racetrack", ["長い直線のコースに、熱気がゆらゆら立つ|heat shimmers above the long straight of the track", "白いスタートラインが、画面の手前から奥へのびる|the white starting line stretches away from the foreground"], ["コースのまん中に立って、まっすぐ前を見すえる|stands in the middle of the track and stares straight ahead", "最後のカーブを抜けて、ゴールへ向かう|comes out of the last corner and heads for the finish"], {
			time: "noon",
			mat: "metal",
			near: "highway"
		}),
		motif("who", "clerk", "店員", "the shop clerk", "店員 店長 アルバイト clerk", ["レジの横に、たたんだ制服が置いてある|a folded uniform lies beside the register"], ["棚の品物を、ひとつずつ前に出してそろえる|pulls the goods on the shelf forward one by one", "手を止めて、入口のほうを見る|stops working and looks toward the entrance"], { look: "店の制服、名札なしのエプロン|a shop uniform with a plain apron" }),
		motif("who", "astronaut", "宇宙飛行士", "the astronaut", "宇宙飛行士 宇宙服 astronaut", ["ヘルメットがひとつ、台の上に置かれている|a single helmet rests on a stand"], ["ヘルメットの向こうで、ゆっくりまばたきをする|blinks slowly behind the helmet visor", "手袋をした片手を、遠くの光へのばす|reaches one gloved hand toward a distant light"], { look: "白い宇宙服|a white space suit" }),
		motif("act", "ride", "乗りこむ", "getting on board", "乗り込 乗りこ 飛び乗 乗って 乗る ride", [], ["一歩ふみ出して、ゆっくり乗りこむ|takes one step forward and slowly gets on board", "ゆれに身をまかせて、外をながめる|sways with the ride and looks outside"]),
		motif("time", "valentine", "バレンタイン", "Valentine’s Day", "バレンタイン ホワイトデー valentine", ["リボンのかかった小さな箱が、机の中に入っている|a small ribboned box waits inside a desk"]),
		motif("act", "bury", "埋める", "burying", "埋めて 埋めた 埋める うめて うめる 葬る 土に還 bury", [], ["土にそっと手を置いて、目を閉じる|rests one hand on the soil and closes the eyes", "土をかけ終えて、しばらくしゃがんでいる|finishes covering the soil and stays crouched for a while"]),
		motif("act", "confess", "告白する", "confessing", "告白 打ち明け 好きって言 好きだと言 好きと伝え confess", [], ["言いかけて一度のみこみ、もう一度顔を上げる|almost says it, swallows it, then lifts the face again"]),
		motif("act", "promise", "約束する", "making a promise", "約束 指切り promise", [], ["小指を立てて、少しだけ笑う|holds up a little finger and smiles faintly"]),
		motif("act", "practice", "練習する", "practicing", "練習 特訓 勉強 徹夜 努力して practice study", [], ["ひたいの汗をぬぐって、もう一度はじめる|wipes the sweat from the brow and starts again"]),
		motif("act", "clean", "片づける", "tidying up", "掃除 片づけ 片付け 大掃除 荷造り 引っ越 引越 clean", [], ["最後の箱を閉じて、空になった部屋を見る|closes the last box and looks at the empty room"]),
		motif("act", "fishing", "釣りをする", "fishing", "魚釣り 釣り 釣る fishing", [], ["さおの先を見つめたまま、動かない|keeps watching the tip of the rod without moving"]),
		motif("act", "thank", "お礼を言う", "saying thank you", "感謝 ありがとう お礼 謝って 謝る ごめんね thank_you sorry", [], ["深く頭を下げて、ゆっくり顔を上げる|bows deeply, then slowly lifts the face"])
	];
	//#endregion
	//#region src/features/tools/mv-idea/lib/motifData/nature.ts
	const nature = (id, ja, en, keys, cuts, o, acts = []) => motif("nature", id, ja, en, keys, cuts, acts, o);
	const time = (id, ja, en, keys, cuts, o, acts = []) => motif("time", id, ja, en, keys, cuts, acts, o);
	/** 天気・空・季節と、時間帯・行事 */
	const NATURE = [
		nature("rain", "雨", "the rain", "雨音 大雨 小雨 梅雨 夕立 通り雨 雨宿り 土砂降り どしゃ降り 雨粒 長雨 雨 rain", ["r:道の水たまりに、雨の輪がいくつも広がる|rain rings open one after another in a puddle", "r:街灯の光の中を、雨の線が落ちる|lines of rain fall through the lamplight"], {
			weather: "rain",
			mat: "water"
		}, ["r:雨の中で、傘をささずに立つ|stands in the rain without an umbrella"]),
		nature("afterrain", "雨上がり", "after the rain", "雨上がり 雨あがり 雨のあと", ["ぬれた道が、雲の切れ間の光を映す|the wet road mirrors light from a break in the clouds", "葉の先から、しずくがひとつ落ちる|one drop falls from the tip of a leaf"], { mat: "water" }, ["傘を閉じて、明るくなった空を見る|closes the umbrella and looks at the brightening sky"]),
		nature("storm", "嵐", "the storm", "雷鳴 稲妻 雷 台風 暴風雨 サンダー 嵐 storm thunder lightning", ["黒い雲の中で、稲光がふくらんで消える|lightning swells and fades inside black clouds", "木々が、強い風で一方へしなる|trees bend hard in the strong wind"], {
			mat: "sky",
			big: true
		}, ["向かい風の中を、体をかたむけて進む|leans into the headwind and pushes on"]),
		nature("snow", "雪", "the snow", "粉雪 初雪 雪化粧 雪景色 雪だるま 雪道 雪あかり 雪明かり なごり雪 雪解け 淡雪 雪 snow", ["w:雪が、音もなくまっすぐ落ちてくる|snow falls straight down without a sound", "w:手すりの上に、雪がうすくつもっている|a thin layer of snow lies on the railing"], {
			weather: "snow",
			mat: "grain"
		}, ["w:手のひらを上に向けて、雪を受ける|holds up an open palm to catch the snow"]),
		nature("blizzard", "吹雪", "the blizzard", "吹雪 猛吹雪 氷 凍てつく 凍える つらら 氷点下 blizzard ice", ["w:横なぐりの雪で、向こうの灯りがにじむ|a far light blurs in the driving snow"], {
			weather: "snow",
			mat: "grain",
			big: true
		}, ["w:えりをおさえて、雪の中を進む|holds the collar and walks into the snow"]),
		nature("wind", "風", "the wind", "そよ風 向かい風 追い風 北風 木枯らし 風の中 風に吹かれ つむじ風 風 wind", ["草の先が、風の通り道だけたおれる|grass tips bend only where the wind passes", "だれもいない道を、落ち葉が一列に走る|leaves race in a line down an empty road"], { mat: "plant" }, ["風に向かって、目を閉じる|closes the eyes into the wind"]),
		nature("fog", "霧", "the fog", "朝もや 朝霧 霧の中 もや 霞 かすみ 霧 fog mist", ["霧の中から、木の形がゆっくり現れる|the shape of a tree slowly appears from the fog"], { mat: "smoke" }, ["霧の中へ、ゆっくり消えていく|slowly disappears into the fog"]),
		nature("rainbow", "虹", "the rainbow", "虹色 七色 レインボー 虹 rainbow", ["雲の切れ間に、うすい虹がかかる|a faint rainbow hangs in a gap of the clouds"], {
			time: "noon",
			mat: "light"
		}, ["虹のほうを指さして、かけ出す|points at the rainbow and starts running"]),
		nature("cloud", "雲", "the clouds", "入道雲 青空 雲間 曇り空 夏空 空模様 雨雲 雲 cloud sky", ["大きな雲が、ゆっくり形を変える|a great cloud slowly changes shape", "d:青い空を、雲の影が通りすぎる|cloud shadows pass under a blue sky"], { mat: "sky" }, ["寝ころんで、雲を目で追う|lies back and follows the clouds with the eyes"]),
		nature("sun", "太陽", "the sun", "太陽 日差し 陽射し 日だまり 陽だまり ひだまり 陽炎 木漏れ日 逆光 光の中 sun sunshine", ["d:強い日差しが、白い壁にはね返る|hard sunlight bounces off a white wall", "木の葉のあいだで、光がちらちら動く|light flickers between the leaves"], {
			time: "noon",
			mat: "light"
		}, ["手をひさしにして、太陽のほうを見る|shades the eyes and looks toward the sun"]),
		nature("moon", "月", "the moon", "満月 三日月 月明かり 月夜 月光 半月 朧月 お月さま お月様 月 moon moonlight", ["n:雲が流れて、丸い月が顔を出す|clouds move off and the round moon appears", "n:月の光が、床に青く差す|moonlight falls blue across the floor"], {
			time: "night",
			mat: "light"
		}, ["n:月明かりの中で、足を止める|stops in the moonlight"]),
		nature("stars", "星空", "the starry sky", "星空 夜空 天の川 星屑 星くず 満天の星 星座 一番星 オーロラ 星 star stars", ["n:小さな点の星が、空いっぱいに静かに光る|tiny dot-like stars shine quietly across the whole sky", "n:山の影の上で、星がゆっくり動く|the stars wheel slowly above the dark mountains"], {
			time: "night",
			mat: "light"
		}, ["n:空を見上げて、息を止める|looks up at the sky and holds the breath"]),
		nature("shootingstar", "流れ星", "the shooting star", "流れ星 流星 ほうき星 彗星 流星群 shooting_star", ["n:一本の光が、夜空を短く横切る|one short streak of light crosses the night sky"], {
			time: "night",
			mat: "light"
		}, ["n:目を閉じて、何かを願う|closes the eyes and makes a wish"]),
		nature("fireworks", "花火", "the fireworks", "打ち上げ花火 線香花火 花火 fireworks", ["n:花火の光が、建物の壁を一瞬だけ染める|firework light colors the walls for a moment", "n:線香花火の火が、小さくはじける|a sparkler crackles in tiny sparks"], {
			time: "night",
			mat: "fire",
			big: true
		}, ["n:光に照らされて、上を見ている|looks up, lit by the bursts of light"]),
		nature("sakura", "桜", "the cherry blossoms", "桜並木 桜吹雪 花吹雪 夜桜 葉桜 さくら サクラ 桜 sakura cherry_blossom", ["桜の花びらが、道の上を風で転がる|cherry petals roll along the road in the wind", "枝の花が、空を背にゆれる|blossoms sway against the sky"], { mat: "plant" }, ["花びらの降る道を、ゆっくり歩く|walks slowly down a road of falling petals"]),
		nature("autumnleaves", "紅葉", "the autumn leaves", "紅葉 もみじ モミジ 秋桜 コスモス すすき ススキ 金木犀 彼岸花", ["赤い葉が、水の上をゆっくり流れる|red leaves drift slowly on the water", "すすきの穂が、夕日の中で白く光る|silver grass glows white in the low sun"], { mat: "plant" }, ["落ち葉の道を、足で分けて歩く|walks a leafy path, kicking through the leaves"]),
		nature("hydrangea", "あじさい", "the hydrangeas", "紫陽花 あじさい アジサイ 朝顔 百合 ゆり スミレ 椿 藤 梅の花 hydrangea", ["青い花のかたまりに、しずくが光る|drops shine on clusters of blue flowers"], { mat: "plant" }, ["花の前にかがんで、顔を近づける|bends down close to the flowers"]),
		nature("shadow", "影", "the shadow", "影絵 影法師 人影 シルエット 影 shadow silhouette", ["壁の影だけが、先に動きだす|only the shadow on the wall begins to move first", "夕日の道に、長い影がのびる|a long shadow stretches down the road"], { mat: "light" }, ["自分の影と、向かい合って立つ|stands facing the shadow on the wall"]),
		time("dawn", "夜明け", "dawn", "夜明け前 夜明け 明け方 朝焼け 日の出 朝日 始発前 暁 dawn sunrise", ["地平線が、細くオレンジ色に明けてくる|a thin orange line opens at the horizon", "街の灯が、朝の青の中でひとつずつ消える|city lights go out one by one in the blue of dawn"], {
			time: "dawn",
			mat: "light"
		}, ["朝日を正面から受けて、立つ|stands facing the rising sun"]),
		time("morning", "朝", "morning", "日曜の朝 月曜の朝 おはよう 朝 morning", ["朝の光が、床の上をゆっくりのびてくる|morning light slowly reaches across the floor"], {
			time: "morning",
			mat: "light"
		}, ["カーテンの光の中で、伸びをする|stretches in the light of the curtains"]),
		time("noon", "昼", "midday", "真昼 昼下がり 昼間 午後 正午 お昼 白昼 noon afternoon", ["d:強い光で、影が足もとに小さくまとまる|the shadows shrink underfoot in the strong light"], {
			time: "noon",
			mat: "light"
		}),
		time("dusk", "夕暮れ", "dusk", "夕焼け空 夕焼け 夕暮れ 夕日 夕陽 黄昏 たそがれ 夕方 放課後 日暮れ 逢魔が時 マジックアワー dusk sunset evening", [
			"夕日が、窓ガラスをいっせいに染める|the sunset colors every window at once",
			"空の色が、オレンジから紫へゆっくり変わる|the sky slowly turns from orange to purple",
			"長くのびた影が、少しずつうすくなる|long shadows slowly fade away"
		], {
			time: "dusk",
			mat: "light"
		}, ["夕日を横顔に受けて、歩く|walks with the sunset on the profile"]),
		time("night", "夜", "night", "今夜 夜更け 長い夜 夜 night tonight", [
			"n:遠くの窓の灯りが、ひとつ消える|a light in a far window goes out",
			"n:暗い空の下に、街の線だけが光る|only the outline of the town shines under the dark sky",
			"n:暗い空を、うすい雲がゆっくり横切る|thin clouds slowly cross the dark sky",
			"n:風がふくたびに、影の形がゆれる|the shapes of shadows sway with each breath of wind"
		], {
			time: "night",
			mat: "light"
		}, ["n:暗い道を、灯りのほうへ歩く|walks the dark road toward the light"]),
		time("midnight", "真夜中", "the middle of the night", "真夜中 深夜 夜中 午前二時 午前2時 午前零時 午前三時 午前3時 丑三つ時 二時 眠れない夜 夜ふかし 夜更かし midnight", [
			"n:時計の針が、深夜で止まったように見える|the clock seems to have stopped deep in the night",
			"n:向かいの建物の、窓がひとつだけ明るい|a single window is lit in the building across the way",
			"n:だれも通らない所に、うすい影がひとつのびる|one faint shadow stretches where no one passes"
		], {
			time: "night",
			mat: "light"
		}, ["n:暗い部屋で、天井を見ている|lies in the dark, looking at the ceiling"]),
		time("spring", "春", "spring", "早春 春風 春 spring", ["やわらかい日差しの中で、若い葉がゆれる|young leaves sway in soft sunlight"], { mat: "plant" }),
		time("summer", "夏", "summer", "真夏 初夏 夏休み 八月 ひと夏 夏 summer", ["d:道の先が、暑さでゆらゆらゆれる|the end of the road shimmers in the heat"], { mat: "sky" }),
		time("autumn", "秋", "autumn", "晩秋 秋晴れ 秋風 秋 autumn", ["すんだ空に、うろこ雲が広がる|thin scattered clouds spread over a clear sky"], { mat: "plant" }),
		time("winter", "冬", "winter", "真冬 冬空 冬 winter", ["葉の落ちた枝が、白い空に線を引く|bare branches draw lines on a white sky"], { mat: "grain" }),
		time("christmas", "クリスマス", "Christmas", "クリスマス 聖夜 サンタ イブ ツリー トナカイ christmas", ["n:ツリーの小さな灯りが、順にまたたく|the small lights of the tree twinkle in turn"], {
			time: "night",
			mat: "light"
		}, ["ツリーの一番上に、かざりをのせる|sets the last ornament on top of the tree"]),
		time("newyear", "年越し", "New Year’s Eve", "年越し 大晦日 初詣 お正月 正月 カウントダウン 年末 new_year", ["n:鐘の下で、白い息と灯りがまざる|white breath and lights mix beneath the bell"], {
			time: "night",
			mat: "light"
		}),
		time("firstsunrise", "初日の出", "the first sunrise of the year", "初日の出 first_sunrise", ["地平のふちが、少しずつ金色になる|the rim of the horizon slowly turns gold"], {
			time: "dawn",
			mat: "light"
		}),
		time("halloween", "ハロウィン", "Halloween", "ハロウィン ハロウィーン かぼちゃ カボチャ halloween", ["n:かぼちゃのランプが、並んで笑う|pumpkin lanterns grin in a row"], {
			time: "night",
			mat: "fire"
		}),
		time("graduation", "卒業の日", "graduation day", "卒業式 卒業 門出 入学 入学式 卒業証書 graduation", ["黒板のすみに、花の絵が残っている|a drawing of flowers remains in the corner of the blackboard"], {
			time: "morning",
			mat: "paper"
		}, ["丸い筒を片手に、校門をふり返る|looks back at the school gate with a diploma tube in one hand"]),
		time("birthday", "誕生日", "the birthday", "誕生日 バースデー 記念日 birthday anniversary", ["ケーキのろうそくに、順に火がつく|birthday candles are lit one after another"], {
			time: "night",
			mat: "fire"
		}, ["願いごとをして、火を吹き消す|makes a wish and blows out the candles"]),
		time("wedding", "結婚式の日", "the wedding day", "結婚式 結婚 プロポーズ ウェディング 誓い wedding", ["白い花びらが、階段に散っている|white petals are scattered on the steps"], {
			time: "morning",
			mat: "light"
		})
	];
	//#endregion
	//#region src/features/tools/mv-idea/lib/motifData/places.ts
	const place = (id, ja, en, keys, cuts, acts, o) => motif("place", id, ja, en, keys, cuts, acts, o);
	/**
	* 場所の辞書。
	* カットは、AI動画で崩れやすいもの（涙・窓を伝う水滴・読ませる文字・両手で持つ物）を避けて書く。
	*/
	const PLACES = [
		place("lighthouse", "灯台", "the lighthouse", "灯台 lighthouse", [
			"n:灯台の光が、暗い海をゆっくりひと回りする|the lighthouse beam sweeps once across the dark sea",
			"灯台のレンズが、部屋いっぱいに光の筋を投げる|the great lens throws bands of light around the lamp room",
			"さびた手すりの向こうで、海が静かにうねる|the sea rolls slowly beyond a rusted handrail"
		], ["らせん階段を一段ずつ上っていく|climbs the spiral stairs one step at a time", "灯室の扉に片手をかけて、ゆっくり押し開ける|puts one hand on the lamp room door and slowly pushes it open"], {
			time: "night",
			mat: "light",
			near: "breakwater gull waves"
		}),
		place("beach", "波打ち際", "the shoreline", "波打ち際 砂浜 海辺 海岸 浜辺 渚 ビーチ beach", ["波が引いて、ぬれた砂に空が映る|the wave draws back and the wet sand mirrors the sky", "足跡がひとつ、波に消えていく|a single footprint is washed smooth by a wave"], ["はだしで波打ち際を歩いていく|walks barefoot along the edge of the water", "砂の上にしゃがんで、貝がらをひとつ拾う|crouches on the sand and picks up one seashell"], {
			mat: "water",
			near: "waves shell gull"
		}),
		place("sea", "海", "the sea", "海 海原 大海原 水平線 sea ocean", ["水平線の上で、雲がゆっくり流れる|clouds drift slowly above the horizon", "沖の波が、同じ間かくで光る|the offshore waves glint at a steady rhythm"], ["海に向かって立ち、風を受ける|stands facing the sea, taking the wind", "防波堤のはしに腰かけて、足をゆらす|sits at the end of the breakwater, legs swinging"], {
			mat: "water",
			near: "waves gull breakwater"
		}),
		place("harbor", "港町", "the harbor town", "港町 港 漁港 波止場 埠頭 harbor", [
			"つながれた小さな船が、波に合わせて上下する|small moored boats rise and fall with the swell",
			"n:港の明かりが、黒い水面に細長くのびる|the harbor lights stretch into thin lines on the black water",
			"坂の上から見た屋根の向こうに、海が見える|the sea shows beyond the rooftops, seen from the top of the hill"
		], ["坂道を下りながら、海のほうを見る|walks down the slope, looking toward the sea", "岸壁に立って、出ていく船を見送る|stands on the quay and watches a boat leave"], {
			mat: "water",
			near: "gull waves smallboat"
		}),
		place("breakwater", "防波堤", "the breakwater", "防波堤 堤防 桟橋 テトラポッド pier", ["まっすぐな防波堤が、海の中へのびている|the breakwater runs straight out into the sea", "波が堤防に当たって、白くくだける|a wave breaks white against the breakwater"], ["防波堤の先まで、まっすぐ歩いていく|walks straight out to the end of the breakwater", "立ち止まって、足もとの海をのぞく|stops and looks down at the water below"], {
			mat: "water",
			near: "waves gull"
		}),
		place("island", "小さな島", "the small island", "離島 小島 無人島 南の島 島 island", ["海の真ん中に、小さな島がぽつんと浮かんで見える|a small island sits alone in the middle of the sea", "細い一本道が、島の丘を上っていく|a narrow path climbs the hill of the island"], ["丘の上から、島をぐるりと見わたす|looks out over the whole island from the hilltop", "船着き場に降りて、島の空気を吸いこむ|steps onto the landing and breathes in the island air"], {
			time: "noon",
			mat: "water",
			near: "waves gull"
		}),
		place("underwater", "水の中", "under the water", "海の底 海底 深海 水中 水の中 水底 海中 underwater", ["水面から差す光の柱が、ゆっくりゆれる|shafts of light from the surface sway slowly", "小さな泡が、列になって上へのぼる|small bubbles rise in a line toward the surface"], ["髪だけをゆっくり広げて、水の中に浮かぶ|floats still while only the hair spreads slowly in the water", "水面の光へ向かって、片手をのばす|reaches one hand up toward the light at the surface"], {
			mat: "water",
			near: "fishes jellyfish"
		}),
		place("riverside", "川の土手", "the riverbank", "川沿い 河川敷 河原 土手 川辺 川べり 川 小川 river", ["川の水が、夕方の色をのせて流れる|the river carries the colors of the sky downstream", "土手の草が、風で一方向になびく|the grass on the bank bends one way in the wind"], ["土手の道を、川の流れと同じ向きに歩く|walks along the bank in the same direction as the current", "草の上に寝ころんで、空を見る|lies back on the grass and looks at the sky"], {
			time: "dusk",
			mat: "water",
			near: "wind bicycle"
		}),
		place("bridge", "橋の上", "the bridge", "橋の上 鉄橋 吊り橋 大橋 橋 bridge", ["橋の下を、水がゆっくり流れていく|the water moves slowly under the bridge", "橋の柱が、同じ間かくで奥へ続く|the pillars of the bridge repeat into the distance"], ["橋の真ん中で立ち止まる|stops in the middle of the bridge", "欄干に片手を置いて、遠くを見る|rests one hand on the railing and looks into the distance"], {
			mat: "metal",
			near: "wind"
		}),
		place("lake", "湖", "the lake", "湖 湖畔 湖面 池 沼 lake", ["鏡のような湖に、山がさかさまに映る|the mountains are mirrored upside down in the still lake", "水面に、波紋がひとつだけ広がる|a single ripple opens on the surface"], ["岸に立って、水に映る自分を見る|stands on the shore and looks at the reflection in the water", "小さな舟のへりに、片手をのせる|rests one hand on the edge of a small boat"], {
			mat: "water",
			near: "fog moon"
		}),
		place("waterfall", "滝", "the waterfall", "滝 渓流 waterfall", ["滝の水が、白い霧になって落ちる|the waterfall drops and turns into white mist", "水しぶきの中に、うすい虹がかかる|a faint rainbow hangs in the spray"], ["滝の前に立って、顔を上げる|stands before the waterfall and lifts the face", "石を伝って、川の向こうへわたる|crosses the stream from stone to stone"], {
			time: "noon",
			mat: "water",
			near: "deepforest"
		}),
		place("mountain", "山の上", "the mountain ridge", "山頂 山奥 山道 山の上 峠 高原 丘の上 丘 山 mountain", ["雲の海の上に、山の頂だけが出ている|only the peaks stand above a sea of clouds", "尾根の道が、空へ向かって続いている|the ridge path leads up toward the sky"], ["最後の一歩を上って、開けた景色の前に立つ|takes the last step up and stands before the open view", "息を整えながら、来た道をふり返る|catches a breath and looks back at the path behind"], {
			mat: "sky",
			near: "cloud wind"
		}),
		place("forest", "森", "the forest", "森の中 森の奥 森 林 木立 forest woods", ["木もれ日が、地面の上でゆっくり動く|patches of sunlight move slowly across the forest floor", "朝の霧が、木と木のあいだを流れる|mist drifts between the trees"], ["落ち葉をふんで、森の奥へ進む|steps over fallen leaves, deeper into the forest", "大きな木の幹に、片手を当てる|lays one hand on the trunk of a great tree"], {
			mat: "plant",
			near: "wind birds"
		}),
		place("deepforest", "深い森", "the deep forest", "樹海 ジャングル 深い森 密林 魔法の森 jungle", ["こけむした根のあいだから、細い光が差す|thin light falls between moss-covered roots", "光の粒が、暗い森の中にただよう|specks of light float in the dark forest"], ["枝をよけながら、光のほうへ進む|pushes past the branches toward the light", "小さな気配に気づいて、足を止める|notices something small and stops walking"], {
			mat: "plant",
			near: "fog"
		}),
		place("meadow", "草原", "the meadow", "草原 草むら 野原 原っぱ 牧場 meadow", ["草の波が、風に押されて奥まで走る|a wave runs through the grass, pushed by the wind", "一本だけ立つ木に、雲の影がかかる|the shadow of a cloud passes over a lone tree"], ["草をかき分けて、まっすぐ走る|runs straight through the tall grass", "腕を広げて、風を受ける|opens the arms and takes the wind"], {
			time: "noon",
			mat: "plant",
			near: "wind cloud dandelion"
		}),
		place("flowerfield", "花畑", "the flower field", "花畑 ひまわり畑 菜の花 ラベンダー畑 お花畑", ["見わたすかぎりの花が、同じ向きにゆれる|flowers as far as the eye can see sway the same way", "花びらが一枚、風に乗ってはなれる|one petal lets go and rides the wind"], ["花のあいだの細い道を歩く|walks the narrow path between the flowers", "一輪に顔を近づけて、目を閉じる|leans toward one flower and closes the eyes"], {
			time: "noon",
			mat: "plant",
			near: "wind butterfly"
		}),
		place("ricefield", "田んぼ道", "the road through the rice fields", "田んぼ 田園 畑 あぜ道 棚田 麦畑", ["田んぼの水に、大きな空が映る|the flooded rice fields mirror a huge sky", "電柱の並ぶ一本道が、まっすぐのびる|a single road lined with poles runs straight ahead"], ["あぜ道を、両手を広げてわたる|walks the narrow ridge with arms out for balance", "自転車を止めて、夕日を見る|stops the bicycle and watches the sun"], {
			time: "dusk",
			mat: "plant",
			near: "wind cicada"
		}),
		place("desert", "砂漠", "the desert", "砂漠 荒野 砂丘 サバンナ desert", ["砂丘の線を、風が少しずつけずる|the wind slowly shaves the line of a dune", "乾いた大地に、長い影がのびる|a long shadow stretches over the dry land"], ["砂丘の上を、ひとりで歩いていく|walks alone along the crest of a dune", "立ち止まって、布で口もとをおおう|stops and covers the mouth with a scarf"], {
			mat: "grain",
			near: "wind sun"
		}),
		place("snowfield", "雪原", "the snowfield", "雪原 銀世界 雪国 雪山 氷の世界 北国 ゲレンデ", ["雪の上に、足跡が一列だけ続いている|a single line of footprints crosses the snow", "白い息のような雪けむりが、地面を流れる|powder snow slides along the ground like breath"], ["深い雪をふみしめて進む|pushes forward through deep snow", "立ち止まって、白い息をはく|stops and lets out a white breath"], {
			weather: "snow",
			mat: "grain",
			near: "snow wind"
		}),
		place("cave", "洞くつ", "the cave", "洞窟 洞くつ 鍾乳洞 地下洞 cave", ["洞くつの天井から、水がひとしずく落ちる|a single drop falls from the ceiling of the cave", "暗い岩の奥に、出口の光が小さく見える|the exit is a small light far inside the dark rock"], ["灯りをかかげて、暗い奥をのぞく|raises a light and looks into the dark", "出口の光へ向かって歩く|walks toward the light of the exit"], {
			mat: "light",
			near: "lantern"
		}),
		place("abovecloud", "雲の上", "above the clouds", "雲の上 天空 空の上 大空 天国 空中都市", ["雲の海が、足の下をゆっくり流れる|a sea of clouds moves slowly below", "雲のすき間から、街が小さく見える|the city shows tiny through a gap in the clouds"], ["雲のふちに立って、下をのぞく|stands at the edge of a cloud and looks down", "風に服をはためかせて、まっすぐ前を見る|looks straight ahead, clothes snapping in the wind"], {
			mat: "sky",
			near: "cloud birds"
		}),
		place("space", "宇宙", "outer space", "宇宙空間 宇宙 銀河 惑星 星の海 無重力 space galaxy", ["青い星が、暗やみの中でゆっくり回る|a blue planet turns slowly in the dark", "小さな点の星のあいだを、光がひとつ横切る|one light crosses between tiny dot-like stars"], ["無重力の中を、ゆっくりただよう|drifts slowly in zero gravity", "丸い窓の向こうの星に、顔を寄せる|leans toward the planet beyond a round window"], {
			time: "night",
			mat: "light",
			near: "stars rocket"
		}),
		place("moonland", "月面", "the surface of the moon", "月面 月の裏側 月の上", ["灰色の地平線から、青い地球がのぼる|the blue earth rises over a gray horizon", "月の砂に、くつの跡がくっきり残る|a boot print stays sharp in the lunar dust"], ["低い重力で、大きくはねて進む|bounds forward in long low-gravity steps", "地球を見上げて、手を上げる|looks up at the earth and raises a hand"], {
			time: "night",
			mat: "grain",
			near: "stars"
		}),
		place("mars", "火星", "the surface of Mars", "火星 mars", ["赤い砂の地平線に、小さな太陽がしずむ|a small sun sets over a horizon of red sand", "赤い砂けむりが、岩のあいだを走る|red dust races between the rocks"], ["赤い砂の丘を、えらそうに歩いてくる|struts over a hill of red sand", "赤い空に向かって、片手を高く上げる|raises one hand high to the red sky"], {
			mat: "grain",
			near: "stars rocket"
		}),
		place("dreamland", "夢の中の世界", "a dream world", "夢の中 夢の世界 異世界 おとぎの国 不思議の国 ワンダーランド 別世界 パラレルワールド", ["空に、階段だけがさかさまにのびている|a staircase hangs upside down in the sky", "床の下に、もうひとつの空が広がる|another sky opens beneath the floor"], ["水面のような床の上を、そっと歩く|walks softly across a floor like still water", "宙に浮いたドアを、片手で押す|pushes a floating door with one hand"], {
			mat: "sky",
			near: "cloud door"
		}),
		place("virtual", "電脳の街", "a digital city", "電脳空間 電脳 仮想空間 サイバー空間 メタバース デジタルの世界 インターネット", ["光の線が走って、街の形ができていく|lines of light race out and draw the shape of a city", "四角い光の粒が、ばらばらにほどける|square particles of light come apart"], ["光の床に足をのせ、波のように色を広げる|steps on a floor of light and sends color spreading like a wave", "目の前の光の壁に、指先でふれる|touches a wall of light with a fingertip"], {
			time: "night",
			mat: "grid",
			near: "neon"
		}),
		place("futurecity", "未来都市", "the futuristic city", "未来都市 未来の街 近未来 サイバーパンク cyberpunk", ["高いビルのあいだを、光の列が流れていく|streams of light flow between towering buildings", "空中の道路が、何層にも重なっている|elevated roads overlap in many layers"], ["光る街を見下ろして、息を整える|looks down over the glowing city and steadies the breath", "人の流れに逆らって、まっすぐ歩く|walks straight against the flow of the crowd"], {
			time: "night",
			mat: "metal",
			near: "neon"
		}),
		place("sunkencity", "水にしずんだ街", "the flooded city", "水没都市 水没した街 水没した 水没 海に沈んだ街 沈んだ街", ["ビルの半分が水につかり、窓が空を映す|half-sunken towers mirror the sky in their windows", "水の下に、信号機がまだ立っている|a traffic light still stands under the water"], ["水の浅い大通りを、しぶきを上げて進む|moves down a flooded avenue, throwing up spray", "屋上のふちから、水の街を見わたす|looks over the flooded city from the edge of a roof"], {
			mat: "water",
			near: "waves neon"
		}),
		place("ruins", "廃墟", "the ruins", "廃墟 廃校 廃工場 遺跡 焼け跡 瓦礫 荒廃した街 終末 ruins", ["くずれた天井から、光が一本だけ差す|a single beam of light falls through the broken ceiling", "がれきのすき間から、草が一本のびている|a blade of grass grows out of the rubble"], ["がれきをまたいで、奥へ進む|steps over the rubble, going further in", "壁の跡に、指先でそっとふれる|gently touches a mark on the wall with the fingertips"], {
			mat: "grain",
			near: "wind"
		}),
		place("maze", "迷路", "the maze", "迷路 迷宮 ラビリンス 出口のない maze labyrinth", ["同じ形の曲がり角が、いくつも続く|identical corners repeat again and again", "真上から見ると、道が渦のように巻いている|from directly above, the paths curl like a spiral"], ["曲がり角で止まり、左右を見る|stops at a corner and looks left and right", "壁に片手をふれたまま、早足で進む|hurries along with one hand on the wall"], {
			mat: "grid",
			near: "door"
		}),
		place("city", "夜の街", "the city", "街並み 街角 都会 都市 大都会 街中 東京 ビル街 高層ビル 街 city", ["ビルの窓が、ひとつずつ灯っていく|windows light up one after another in the buildings", "信号が青に変わり、人の影が動きだす|the light turns green and shadows begin to move"], ["人ごみの中を、ひとりだけゆっくり歩く|walks slowly, alone in the moving crowd", "ショーウィンドウに映る自分に気づいて、足を止める|notices the reflection in a shop window and stops"], {
			time: "night",
			mat: "grid",
			near: "neon crossing"
		}),
		place("downtown", "ネオン街", "the neon district", "ネオン街 繁華街 歓楽街 歌舞伎町 渋谷 新宿 夜の街 ナイトクラブ街", ["ぬれた路面に、ネオンの色がにじむ|neon colors blur on the wet pavement", "ネオン管が、じじ、と一度だけまたたく|a neon tube flickers once"], ["ネオンの下を、まっすぐカメラへ向かって歩く|walks straight toward the camera under the neon", "ネオンの光を横顔に受けて、立ち止まる|stops with neon light across the profile"], {
			time: "night",
			mat: "metal",
			near: "neon"
		}),
		place("alley", "路地", "the back alley", "路地裏 裏通り 路地 横丁 alley", ["細い路地の先に、明かりがひとつだけ見える|one light shows at the end of the narrow alley", "室外機の上で、猫が丸くなっている|a cat is curled up on an air conditioner unit"], ["路地の角を曲がって、光の中へ出る|turns the corner of the alley and steps into the light", "壁にもたれて、空のすき間を見上げる|leans on the wall and looks up at the strip of sky"], {
			time: "night",
			mat: "light",
			near: "streetlamp cat"
		}),
		place("crossing", "交差点", "the crossing", "スクランブル交差点 交差点 横断歩道 信号待ち 信号 crossing", ["横断歩道の白い線の上を、いくつもの影が通る|shadows pass over the white stripes of the crossing", "信号の赤が、だれもいない道を照らす|the red signal lights an empty road"], ["人の波の真ん中で、ひとりだけ立ち止まる|stands still in the middle of a wave of people", "信号が変わる前に、一歩ふみ出す|takes one step before the light changes"], {
			mat: "grid",
			near: "neon"
		}),
		place("shotengai", "商店街", "the shopping arcade", "商店街 市場 アーケード 下町", ["シャッターの下りた商店街に、朝の光が入る|morning light enters the shuttered shopping arcade", "のれんが、風で小さくゆれる|a shop curtain sways slightly in the wind"], ["店先の人に、軽く頭を下げて通る|passes by with a small nod to a shopkeeper", "紙袋をかかえて、にぎやかな通りを抜ける|carries a paper bag through the busy street"], {
			mat: "paper",
			near: "bicycle cat"
		}),
		place("rooftop", "屋上", "the rooftop", "屋上 ビルの上 rooftop", ["屋上のフェンスの向こうに、街の光が広がる|city lights spread beyond the rooftop fence", "屋上の給水塔の影が、床に長くのびる|the shadow of a water tower stretches across the roof"], ["重い扉を押して、屋上の風の中へ出る|pushes the heavy door and steps into the rooftop wind", "フェンスに背をあずけて、空を見上げる|leans back on the fence and looks up at the sky"], {
			mat: "sky",
			near: "wind cloud"
		}),
		place("footbridge", "歩道橋", "the footbridge", "歩道橋 陸橋", ["n:歩道橋の下を、車のライトが流れていく|headlights stream under the footbridge", "歩道橋の階段に、電線の影が落ちる|shadows of power lines fall on the footbridge stairs"], ["歩道橋の真ん中で、車の流れを見下ろす|looks down at the traffic from the middle of the footbridge", "階段を一段とばしで上る|climbs the stairs two at a time"], {
			mat: "light",
			near: "streetlamp"
		}),
		place("tunnel", "トンネル", "the tunnel", "トンネル 地下道 高架下 tunnel", ["オレンジ色の明かりが、同じ間かくで後ろへ流れる|orange lamps slide backward at a steady rhythm", "トンネルの出口が、白い点から大きくなる|the tunnel exit grows from a white dot"], ["足音をひびかせて、トンネルを抜けていく|walks through the tunnel, footsteps echoing", "出口の光の前で、ふり返る|turns back in front of the light of the exit"], {
			mat: "light",
			near: "streetlamp"
		}),
		place("highway", "夜の高速道路", "the highway at night", "首都高 高速道路 ハイウェイ 湾岸線 バイパス highway", ["道路の白い線が、一定のリズムで流れる|white road lines pass at a steady beat", "n:橋の上のオレンジの灯が、奥へ続いている|orange lights on the bridge run into the distance"], ["片手でハンドルを持ち、前だけを見る|keeps one hand on the wheel, eyes fixed ahead", "窓を少し開けて、夜の風を入れる|opens the window a little and lets the night air in"], {
			time: "night",
			mat: "light",
			near: "car streetlamp"
		}),
		place("road", "一本道", "the long straight road", "一本道 国道 田舎道 帰り道 通学路 夜道 道の先 坂の上 坂道 並木道 散歩道 道端 road street", ["まっすぐな道が、地平線まで続いている|a straight road runs to the horizon", "電線の影が、道の上に何本も落ちる|the shadows of power lines cross the road"], ["一本道を、ふり返らずに歩いていく|walks down the road without looking back", "道の真ん中で足を止め、空を見る|stops in the middle of the road and looks at the sky"], {
			mat: "sky",
			near: "wind streetlamp"
		}),
		place("busstop", "バス停", "the bus stop", "バス停 停留所 バスターミナル", ["だれもいないバス停のベンチに、光が落ちる|light falls on the empty bench of the bus stop", "バスが走り去り、道に静けさがもどる|the bus pulls away and the road falls quiet"], ["ベンチに座って、道の先を見る|sits on the bench and looks down the road", "来たバスに乗らず、見送る|lets the bus go by and watches it leave"], {
			mat: "light",
			near: "streetlamp road"
		}),
		place("station", "駅", "the station", "駅前 駅舎 無人駅 改札 終着駅 始発駅 駅 station", ["時計の針が進み、ホームには風だけが通る|the clock hand moves and only wind crosses the platform", "遠くの線路の先に、小さな灯りが見える|a small light appears far down the tracks"], ["改札の前で立ち止まり、ふり返る|stops at the ticket gate and turns around", "待合室のベンチに、浅く腰かける|sits on the edge of a waiting room bench"], {
			mat: "metal",
			near: "rails clock"
		}),
		place("platform", "駅のホーム", "the station platform", "駅のホーム プラットホーム ホームの端 ホームで ホームに 終電 始発 platform", ["電車がすべりこみ、窓の光がホームを流れる|a train slides in and its window lights run along the platform", "電車が去ったあと、ホームに光だけが残る|the train is gone and only light remains on the platform"], ["白い線の内側に立って、線路の先を見る|stands behind the white line and looks down the tracks", "動きだした電車の横を、数歩だけ歩く|walks a few steps beside the departing train"], {
			mat: "metal",
			near: "rails clock"
		}),
		place("trainride", "電車の中", "inside the train", "電車の中 車窓 夜汽車 夜行列車 新幹線 電車 汽車 列車 地下鉄 train", ["車窓を、街の光が横に流れていく|city lights slide sideways past the train window", "つり革が、同じ角度でそろってゆれる|the hanging straps swing together at the same angle"], ["窓にもたれて、流れる景色を見る|leans by the window and watches the view go by", "すいた座席に、ひとりで座っている|sits alone in the empty carriage"], {
			mat: "light",
			near: "rails"
		}),
		place("railcrossing", "踏切", "the railroad crossing", "踏切 遮断機 線路", ["踏切の赤い光が、交互に点滅する|the red lights of the crossing blink in turn", "電車が横切り、向こう側がコマのように見える|a train crosses and the far side flickers between the cars"], ["遮断機の前で、向こう側を見つめる|stands before the barrier, eyes on the other side", "遮断機が上がっても、しばらく動かない|stays still for a moment even after the barrier lifts"], {
			time: "dusk",
			mat: "metal",
			near: "rails"
		}),
		place("airport", "空港", "the airport", "空港 滑走路 ターミナル 搭乗口 airport", ["大きな窓の向こうで、飛行機が動きだす|an airplane begins to move beyond the big window", "滑走路の灯が、まっすぐ並んで光る|the runway lights shine in a straight line"], ["スーツケースの持ち手に片手をかけ、窓の外を見る|rests one hand on the suitcase and looks out the window", "搭乗口の前で、一度だけふり返る|turns back once in front of the gate"], {
			mat: "metal",
			near: "airplane"
		}),
		place("parking", "駐車場", "the parking lot", "駐車場 立体駐車場 パーキング ガソリンスタンド サービスエリア", ["だれもいない駐車場に、白い灯が落ちる|white lamps shine on an empty parking lot", "白い線だけの地面を、紙くずが転がる|a scrap of paper rolls over the painted lines"], ["車のドアにもたれて、夜空を見る|leans on the car door and looks at the sky", "広い駐車場を、ななめに横切る|cuts diagonally across the wide lot"], {
			time: "night",
			mat: "light",
			near: "car streetlamp"
		}),
		place("konbini", "コンビニの前", "the front of the convenience store", "コンビニ 自販機 自動販売機", ["n:コンビニの白い光が、ぬれた駐車場にこぼれる|white light from the store spills onto the wet parking lot", "n:自動販売機の光が、暗い道をぼんやり照らす|a vending machine softly lights the dark street"], ["店の前にしゃがんで、温かい缶を片手で持つ|crouches outside the store with a warm can in one hand", "明るい店から、夜の中へ出てくる|steps out of the bright store into the night"], {
			time: "night",
			mat: "light",
			near: "streetlamp"
		}),
		place("cafe", "喫茶店", "the old coffee shop", "喫茶店 純喫茶 カフェ 珈琲店 喫茶 cafe", ["窓ぎわの席に、午後の光がななめに入る|afternoon light falls across the window seat", "カウンターの奥で、湯気が細くのぼる|thin steam rises behind the counter"], ["窓ぎわの席で、ほおづえをついて外を見る|rests a cheek on one hand and looks out from the window seat", "ドアのベルを鳴らして、店に入ってくる|comes in through the door, ringing its bell"], {
			mat: "light",
			near: "coffee record"
		}),
		place("restaurant", "食堂", "the small diner", "レストラン 食堂 ファミレス ダイナー 定食屋 ラーメン屋 屋台 diner", ["鉄なべから、湯気がふわっと上がる|steam puffs up from an iron pan", "テーブルのランプが、白い皿を照らす|a table lamp lights a white plate"], ["ひと口食べて、思わず目を見開く|takes one bite and the eyes open wide", "空いた向かいの席を、ちらっと見る|glances at the empty seat across the table"], {
			mat: "smoke",
			near: "noodle"
		}),
		place("bar", "バー", "the bar", "バー 酒場 居酒屋 スナック スナックバー ジャズバー 場末 bar", ["グラスの中の氷が、からんとひとつ動く|a piece of ice shifts in the glass", "並んだびんの向こうで、明かりがにじむ|light blurs behind a row of bottles"], ["カウンターで、グラスを片手でゆっくり回す|slowly turns a glass with one hand at the counter", "椅子から立って、上着を肩にかける|gets up from the stool and throws a jacket over one shoulder"], {
			time: "night",
			mat: "glass",
			near: "wine record"
		}),
		place("livehouse", "ライブハウス", "the live music club", "ライブハウス ライブ会場 ステージ 舞台の上 武道館 ドーム コンサート 野外フェス フェス ステージ上 stage", ["スポットライトが一本、だれもいないマイクを照らす|one spotlight falls on a microphone with no one there", "客席の光が、波のようにゆれる|lights in the audience sway like a wave"], ["逆光のステージの真ん中へ歩み出る|walks out to the center of the backlit stage", "片腕を高く上げて、客席をあおる|throws one arm high and calls to the crowd"], {
			time: "night",
			mat: "light",
			near: "mic drums"
		}),
		place("club", "クラブ", "the dance club", "ダンスフロア ディスコ クラブ ミラーボール レイブ フロア dancefloor disco", ["ミラーボールの光の粒が、壁を流れる|dots of light from a mirror ball run across the walls", "低い音に合わせて、床の光がはねる|the floor lights jump with the bass"], ["光の中で、肩からリズムに乗る|moves to the beat from the shoulders in the light", "人のあいだを抜けて、フロアの真ん中へ出る|slips through the crowd to the middle of the floor"], {
			time: "night",
			mat: "light",
			near: "neon"
		}),
		place("karaoke", "カラオケ", "the karaoke room", "カラオケ カラオケボックス karaoke", ["カラオケの部屋の壁を、色つきの光がぐるぐる回る|colored lights spin around the karaoke room walls", "テーブルの上で、タンバリンがひとつ光る|a tambourine glints on the table"], ["ソファに片足をのせて、熱唱する|sings with full force, one foot up on the sofa", "歌い終わって、大げさにおじぎをする|finishes the song with an exaggerated bow"], {
			mat: "light",
			near: "mic"
		}),
		place("theater", "映画館", "the movie theater", "映画館 劇場 映写室 シアター 客席 theater", ["映写機の光の中を、ほこりがゆっくりただよう|dust floats slowly in the projector beam", "だれもいない客席に、スクリーンの光がゆれる|screen light flickers over the empty seats"], ["客席の真ん中で、ひとりスクリーンを見る|sits alone in the middle seats, watching the screen", "スクリーンの前に立ち、影になる|stands before the screen and becomes a shadow"], {
			time: "night",
			mat: "light",
			near: "dust"
		}),
		place("circus", "サーカスのテント", "the circus tent", "サーカス 見世物小屋 circus", ["赤と白のテントが、夜の中で内側から光る|a red and white tent glows from inside in the night", "空中ブランコだけが、だれも乗せずにゆれる|an empty trapeze swings with no one on it"], ["丸い光の真ん中で、深くおじぎをする|bows deeply in the center of a round spotlight", "暗い幕のすき間から、客席をのぞく|peeks at the seats through a gap in the dark curtain"], {
			time: "night",
			mat: "light",
			near: "balloon"
		}),
		place("amusement", "遊園地", "the amusement park", "遊園地 観覧車 メリーゴーランド ジェットコースター テーマパーク 移動遊園地", ["観覧車が、光をのせてゆっくり回る|the Ferris wheel turns slowly, carrying its lights", "メリーゴーランドの馬が、だれも乗せずに回る|carousel horses go round with no riders"], ["光の前で立ち止まり、見上げる|stops in front of the lights and looks up", "メリーゴーランドの柱に片手をかけて、風を受ける|holds a carousel pole with one hand and takes the wind"], {
			time: "dusk",
			mat: "light",
			near: "balloon"
		}),
		place("aquarium", "水族館", "the aquarium", "水族館 アクアリウム aquarium", ["大きな水槽の青い光が、床でゆれる|blue light from the great tank ripples on the floor", "魚の群れが、いっせいに向きを変える|a school of fish turns all at once"], ["青い水槽の前で、シルエットになって立つ|stands as a silhouette before the blue tank", "ガラスに片手を当て、泳ぐ魚を目で追う|puts one hand to the glass and follows a fish with the eyes"], {
			mat: "water",
			near: "fishes jellyfish"
		}),
		place("museum", "美術館", "the art museum", "美術館 博物館 展覧会 画廊 アトリエ museum", ["白い壁に、額の形だけの影が残っている|only the shadow of a frame remains on the white wall", "長い廊下の床に、天窓の光が並ぶ|skylights line up along the floor of a long hall"], ["大きな絵の前で、足を止める|stops in front of a large painting", "白い部屋を、ゆっくり横切る|slowly crosses the white room"], {
			mat: "light",
			near: "mirror"
		}),
		place("onsen", "温泉街", "the hot spring town", "温泉 温泉街 銭湯 露天風呂", ["石だたみの道を、白い湯気が流れる|white steam drifts over the stone street", "湯気の向こうに、宿の灯りがにじむ|the lights of an inn blur behind the steam"], ["浴衣で、石だたみの坂を下りていく|walks down the stone slope in a yukata", "橋の上で、湯気の立つ川をながめる|looks at the steaming river from a small bridge"], {
			time: "dusk",
			mat: "smoke",
			near: "lantern"
		}),
		place("hotel", "ホテルの部屋", "the hotel room", "ホテル モーテル ロビー hotel", ["カーテンのすき間から、街の光が細く入る|a thin line of city light enters between the curtains", "長い廊下に、同じドアが並んでいる|identical doors line the long corridor"], ["ベッドのはしに座って、上着をぬぐ|sits on the edge of the bed and takes off the jacket", "高い窓から、街の灯を見下ろす|looks down at the city lights from the high window"], {
			time: "night",
			mat: "light",
			near: "curtain"
		}),
		place("classroom", "教室", "the classroom", "教室 学校 校舎 学園 母校 放課後の教室 黒板 廊下 school classroom", ["だれもいない教室で、カーテンがふくらむ|a curtain fills with wind in the empty classroom", "並んだ机の上を、光がゆっくり動く|light moves slowly across the rows of desks"], ["窓ぎわの席で、外を見ている|sits by the window, looking outside", "机のあいだを、指先でなぞりながら歩く|walks between the desks, trailing the fingertips"], {
			time: "dusk",
			mat: "light",
			near: "curtain clock"
		}),
		place("schoolyard", "校庭", "the school grounds", "校庭 グラウンド 体育館 部室 プール 校門", ["夕日の校庭に、ゴールの影が長くのびる|the shadow of the goal stretches over the school grounds", "だれもいない水道の蛇口が、光っている|the row of taps shines with no one around"], ["白い線の上を、思いきり走る|sprints along the white line", "ひざに片手をついて、息を整える|rests one hand on a knee and catches the breath"], {
			time: "dusk",
			mat: "grain",
			near: "wind"
		}),
		place("musicroom", "音楽室", "the music room", "音楽室 練習室 スタジオ レコーディング リハーサル studio", ["音楽室のピアノに、窓の光が落ちる|window light falls on the piano in the music room", "並んだ譜面台が、静かに影を落とす|a row of music stands casts quiet shadows"], ["いすを引いて、ピアノの前に座る|pulls out the chair and sits at the piano", "片耳だけヘッドホンを当てて、うなずく|holds one headphone to an ear and nods"], {
			mat: "sound",
			near: "piano"
		}),
		place("library", "図書館", "the library", "図書館 図書室 古本屋 本屋 書店 書斎 library", ["高い本棚のあいだに、光の筋が落ちる|a band of light falls between tall bookshelves", "本が一冊だけ、棚から少し出ている|one book sticks out slightly from the shelf"], ["棚の本の背を、指先でたどる|runs a fingertip along the spines on the shelf", "床に座って、本を片手で開く|sits on the floor and opens a book with one hand"], {
			mat: "paper",
			near: "book lamp"
		}),
		place("office", "オフィス", "the office", "オフィス 会社 残業 会議室 職場 office", ["暗いオフィスで、机がひとつだけ明るい|one desk is lit in the dark office", "窓の外が、少しずつ夜になっていく|outside the window, day slowly turns to night"], ["ネクタイをゆるめて、立ち上がる|loosens the tie and stands up", "エレベーターの中で、上を見て息をはく|looks up and exhales in the elevator"], {
			mat: "grid",
			near: "computer clock"
		}),
		place("factory", "工場", "the factory", "工場 倉庫 鉄工所 工場夜景 コンビナート factory", ["n:工場の灯が、水辺にびっしり映る|the factory lights crowd the water with reflections", "大きな歯車が、ゆっくりかみ合う|great gears slowly mesh together"], ["火花の光を背に、歩いてくる|walks forward with sparks glowing behind", "重い鉄の扉を、肩で押し開ける|pushes a heavy iron door open with one shoulder"], {
			mat: "metal",
			near: "smoke"
		}),
		place("lab", "研究所", "the laboratory", "研究所 研究室 実験室 ラボ laboratory", ["ガラスの管の中を、光る液が上っていく|a glowing liquid climbs through a glass tube", "計器のランプが、順番に灯る|the instrument lamps light up in order"], ["ゴーグルを片手で上げて、のぞきこむ|lifts the goggles with one hand and peers in", "レバーに手をかけて、一気に下ろす|grabs the lever and pulls it all the way down"], {
			mat: "glass",
			near: "computer"
		}),
		place("hospital", "病室", "the hospital room", "病室 病院 病棟 hospital", ["白いカーテンが、窓の風で静かにゆれる|a white curtain moves quietly in the window breeze", "窓辺の花びんに、朝の光が当たる|morning light touches a vase by the window"], ["ベッドの横のいすに、そっと腰を下ろす|gently sits down on the chair by the bed", "窓を少し開けて、外の空気を入れる|opens the window a little to let the air in"], {
			time: "morning",
			mat: "light",
			near: "curtain flower"
		}),
		place("church", "教会", "the church", "教会 礼拝堂 チャペル 大聖堂 church cathedral", ["ステンドグラスの色が、床にゆっくりのびる|colors from the stained glass slowly stretch over the floor", "並んだろうそくの火が、同時に小さくゆれる|a row of candle flames trembles together"], ["長い通路を、光のほうへ歩いていく|walks up the long aisle toward the light", "長いすに座って、目を閉じる|sits in a pew and closes the eyes"], {
			mat: "light",
			near: "candle"
		}),
		place("shrine", "神社", "the shrine", "神社 鳥居 お寺 境内 寺 参道 京都 祠 shrine", ["赤い鳥居が、奥へ何本も続いている|red torii gates repeat into the distance", "石段の灯ろうに、ひとつずつ火が入る|lanterns along the stone steps are lit one by one"], ["石段を、一段ずつ上っていく|climbs the stone steps one by one", "鳥居の前で、静かに頭を下げる|bows quietly before the torii gate"], {
			mat: "light",
			near: "lantern windchime"
		}),
		place("graveyard", "墓地", "the graveyard", "墓地 お墓 墓前 墓標 墓 霊園 grave", ["丘の墓地に、花が一束だけ置かれている|a single bouquet lies in the hillside graveyard", "線香の細いけむりが、まっすぐのぼる|a thin line of incense smoke rises straight up"], ["花を置いて、しばらくその場に立つ|lays down flowers and stands there for a while", "石にそっと片手を置く|gently rests one hand on the stone"], {
			mat: "smoke",
			near: "flower wind"
		}),
		place("mansion", "古い洋館", "the old mansion", "洋館 屋敷 お化け屋敷 館 mansion", ["長い廊下の奥で、ドアがひとりでに少し開く|a door opens slightly by itself at the end of the hall", "ほこりをかぶったシャンデリアが、かすかにゆれる|a dusty chandelier sways faintly"], ["ろうそくを片手に、階段を下りてくる|comes down the stairs with a candle in one hand", "大きな肖像画の前で、ふり返る|turns around in front of a large portrait"], {
			time: "night",
			mat: "smoke",
			near: "candle mirror"
		}),
		place("castle", "城", "the castle", "お城 古城 王宮 宮殿 城壁 城 castle", ["霧の上に、城の塔だけが見える|only the castle towers show above the fog", "高い窓から、広間に光が差す|light falls into the great hall from high windows"], ["長いすそを引いて、階段を上る|climbs the grand stairs, robe trailing behind", "塔のバルコニーから、国を見わたす|looks over the land from the tower balcony"], {
			mat: "metal",
			near: "fog"
		}),
		place("room", "部屋", "the bedroom", "部屋の隅 ワンルーム 自分の部屋 六畳一間 寝室 部屋 アパート ベッドの中 ベッド room", ["机のランプだけが、部屋の一角を照らす|only a desk lamp lights one corner of the room", "床に落ちた窓の形の光が、ゆっくり動く|a window-shaped patch of light moves slowly on the floor"], ["ベッドにもたれて、床に座っている|sits on the floor leaning against the bed", "カーテンを片手で開けて、外を見る|opens the curtain with one hand and looks outside"], {
			mat: "light",
			near: "lamp curtain"
		}),
		place("kitchen", "台所", "the kitchen", "台所 キッチン 食卓 kitchen", ["なべのふたが、ことこと小さくゆれる|the pot lid rattles softly", "台所の窓から、朝の光が流しに入る|morning light enters the kitchen window onto the sink"], ["エプロンのひもを結んで、火をつける|ties the apron and lights the stove", "味見をして、小さくうなずく|tastes the food and nods slightly"], {
			time: "morning",
			mat: "smoke",
			near: "bread"
		}),
		place("veranda", "ベランダ", "the balcony", "ベランダ バルコニー balcony", ["ベランダの洗たく物が、風でふくらむ|laundry on the balcony fills with wind", "手すりの向こうで、街の灯がまたたく|city lights shimmer beyond the railing"], ["ベランダに出て、伸びをする|steps out onto the balcony and stretches", "手すりにひじをのせて、遠くを見る|leans an elbow on the railing and looks far away"], {
			mat: "sky",
			near: "wind moon"
		}),
		place("engawa", "縁側", "the wooden veranda of an old Japanese house", "縁側 ぬれ縁 軒先", ["縁側の床に、庭の木の影がゆれる|shadows of garden trees sway on the wooden veranda", "縁側のすみで、湯気がひとすじのぼる|a thread of steam rises at the corner of the wooden veranda"], ["縁側に腰かけて、庭をながめる|sits on the wooden veranda and gazes at the garden", "縁側に座ったまま、目を細める|sits on the wooden veranda and narrows the eyes"], {
			mat: "light",
			near: "wind garden"
		}),
		place("window", "窓辺", "by the window", "窓辺 窓際 窓の外 窓 window", ["r:くもりのない窓の外を、雨が落ちていく|rain falls outside a clean, clear window", "窓辺のカーテンが、息をするようにふくらむ|the curtain by the window swells like a breath"], ["窓ぎわにひざをかかえて座る|sits by the window with knees drawn up", "窓を開けて、外の光に目を細める|opens the window and narrows the eyes at the light"], {
			mat: "light",
			near: "curtain"
		}),
		place("attic", "屋根裏部屋", "the attic", "屋根裏 屋根裏部屋 秘密基地 隠れ家 物置 蔵", ["天窓の光の中を、ほこりがゆっくり舞う|dust drifts slowly in the light from the skylight", "古い箱のふたが、少しだけ開いている|the lid of an old box is slightly open"], ["古い箱を開けて、中をのぞく|opens an old box and looks inside", "天窓から、そっと顔を出す|carefully looks out through the skylight"], {
			mat: "grain",
			near: "photo lamp"
		}),
		place("oldhome", "実家", "the old family home", "実家 故郷 ふるさと 生家 田舎 帰省 地元 hometown", ["玄関に、小さなくつがそろえて置いてある|a small pair of shoes is lined up at the entrance", "柱に、背比べの傷が残っている|height marks are still cut into the pillar"], ["引き戸を開けて、しばらく玄関に立つ|slides the door open and stands in the entrance a while", "畳に寝ころんで、天井を見る|lies on the tatami and looks at the ceiling"], {
			time: "dusk",
			mat: "light",
			near: "windchime cicada"
		}),
		place("stairs", "階段", "the staircase", "階段 らせん階段 非常階段 踊り場 stairs", ["らせん階段が、真上から渦に見える|the spiral staircase looks like a whirl from above", "踊り場の窓から、光が段の上に落ちる|light from the landing window falls on the steps"], ["階段をかけ上がる|runs up the stairs", "階段の途中に座って、下を見る|sits halfway up the stairs and looks down"], {
			mat: "grid",
			near: "window"
		}),
		place("elevator", "エレベーター", "the elevator", "エレベーター エスカレーター elevator", ["エレベーターの扉が、ゆっくり閉まる|the elevator doors slowly close", "階を示す灯が、ひとつずつ上がっていく|the floor lights climb one by one"], ["扉が開いて、光の中へ出ていく|walks out into the light as the doors open", "鏡のような壁に、背中をあずける|leans back on the mirrored wall"], {
			mat: "metal",
			near: "mirror"
		}),
		place("laundromat", "コインランドリー", "the laundromat", "コインランドリー 洗濯機 laundromat", ["洗たく機の丸い窓の中で、色が回る|colors turn inside the round washer window", "n:夜の道に、店の白い光だけが浮かんで見える|only the white light of the shop stands out in the night street"], ["いすに座って、回る洗たく機をながめる|sits on a chair and watches the washer turn", "温かい服に、顔をうずめる|presses the face into warm clothes"], {
			time: "night",
			mat: "light",
			near: "streetlamp"
		}),
		place("park", "公園", "the park", "公園 遊び場 ブランコ すべり台 砂場 広場 ベンチ park", ["だれも乗っていないブランコが、小さくゆれる|an empty swing sways slightly", "噴水の水が、光の粒になって落ちる|the fountain falls as grains of light"], ["ブランコに座って、つま先で地面をける|sits on a swing and pushes off with the toes", "ベンチのとなりを、少し空けて座る|sits on the bench leaving a space beside"], {
			mat: "plant",
			near: "wind birds"
		}),
		place("garden", "庭", "the garden", "庭園 中庭 バラ園 温室 箱庭 庭 garden", ["庭の葉の上で、小さな光がはねる|small lights bounce on the garden leaves", "温室のガラスが、白くくもって光る|the greenhouse glass glows white"], ["じょうろを片手に、花に水をやる|waters the flowers with a can in one hand", "木のトンネルを、くぐっていく|walks through an arch of leaves"], {
			time: "morning",
			mat: "plant",
			near: "butterfly flower"
		}),
		place("bakery", "パン屋", "the bakery", "パン屋 パンやさん ケーキ屋 お菓子屋 お菓子の家 bakery", ["オーブンの窓の中で、パンがふくらんでいく|bread rises behind the oven window", "焼きたてのパンから、湯気がふわりと立つ|steam lifts from freshly baked bread"], ["粉のついた手で、ひたいをぬぐう|wipes the forehead with a floury hand", "焼きたてのパンを、棚に並べる|sets fresh bread on the shelf"], {
			time: "morning",
			mat: "smoke",
			near: "bread"
		}),
		place("village", "小さな村", "the small village", "小さな村 村 集落 町はずれ 町 小さな町 village town", ["家々のえんとつから、けむりが細くのぼる|thin smoke rises from the chimneys", "朝の光が、屋根をひとつずつ照らす|morning light touches the roofs one by one"], ["村の道を、あいさつしながら通る|walks through the village, greeting people", "丘の上から、村を見下ろす|looks down at the village from the hill"], {
			mat: "smoke",
			near: "birds wind"
		}),
		place("battlefield", "戦いのあとの荒れ地", "the battlefield", "戦場 決戦 闘技場 コロシアム リング 戦い battlefield", ["風の中で、やぶれた旗がはためく|a torn flag snaps in the wind", "土けむりの向こうから、光が差す|light breaks through the dust"], ["土けむりの中から、まっすぐ歩いてくる|walks straight out of the dust", "片ひざをついた姿から、立ち上がる|rises from one knee"], {
			mat: "grain",
			near: "wind"
		}),
		place("festival", "夏祭り", "the summer festival", "夏祭り お祭り 祭り 縁日 盆踊り 花火大会 festival", ["n:ちょうちんの列が、夜の道を赤く照らす|a row of paper lanterns glows red over the night street", "屋台の湯気の向こうを、人の影が通る|shadows pass behind the steam of the food stalls"], ["浴衣で、人のあいだを抜けていく|slips through the crowd in a yukata", "立ち止まって、空の音に顔を上げる|stops and looks up at a sound in the sky"], {
			time: "night",
			mat: "light",
			near: "lantern fireworks"
		}),
		place("ship", "船の上", "on the deck of a ship", "船の上 甲板 海賊船 客船 フェリー 船出 航海 帆船 船旅 船 ship", ["船の後ろに、白い波の道がのびる|a white wake stretches behind the ship", "帆が風を受けて、いっぱいにふくらむ|the sail fills with wind"], ["船の先に立って、行く先を見る|stands at the bow and looks ahead", "手すりに片手を置いて、離れていく港を見る|rests one hand on the rail and watches the harbor recede"], {
			mat: "water",
			near: "waves gull"
		}),
		place("spaceship", "宇宙船の中", "inside the spaceship", "宇宙船 宇宙ステーション コックピット 操縦席 spaceship", ["丸い窓の外を、小さな点の星が流れる|tiny dot-like stars drift past the round window", "計器の光が、暗い船内にともる|instrument lights glow in the dark cabin"], ["操縦席で、スイッチを順に入れていく|flips the switches in order from the pilot seat", "窓の外の星を、じっと見つめる|gazes at the planet outside the window"], {
			time: "night",
			mat: "metal",
			near: "stars"
		}),
		place("agency", "探偵事務所", "the detective office", "探偵事務所 事務所", ["ブラインドの影が、机の上にしま模様を作る|blinds cast stripes of shadow over the desk", "机の上の地図に、ランプの光が丸く落ちる|a lamp throws a round light on the map on the desk"], ["帽子をかけて、いすに深く座る|hangs up the hat and sinks into the chair", "ブラインドを指で開け、外を見る|parts the blinds with a finger and looks out"], {
			time: "night",
			mat: "light",
			near: "lamp"
		})
	];
	//#endregion
	//#region src/features/tools/mv-idea/lib/motifData/props.ts
	const prop = (id, ja, en, keys, cuts, acts, o) => motif("prop", id, ja, en, keys, cuts, acts, o);
	/**
	* 小道具・もの・生きものの気配の辞書。
	* 物は「動かさず、周りだけ動かす」とAI動画で浮きにくいので、置いてある形を基本にする。
	*/
	const PROPS = [
		prop("guitar", "ギター", "the guitar", "ギター エレキギター アコースティックギター アコギ ベース 弾き語り guitar", ["壁に立てかけたギターの弦が、光を受けて細く光る|the strings of a guitar leaning on the wall catch the light", "床に置いたアンプの赤いランプが、静かに灯る|the red lamp of an amplifier glows on the floor"], ["ギターを肩にかけて、最初の一音を鳴らす|slings on the guitar and strikes the first note", "ギターケースを背負って、歩きだす|walks off with a guitar case on the back"], {
			mat: "sound",
			near: "mic"
		}),
		prop("piano", "ピアノ", "the piano", "ピアノ 鍵盤 グランドピアノ オルガン キーボード piano", ["ふたの開いたピアノに、窓の光が落ちる|window light falls on an open piano", "黒いピアノの面に、部屋の光が映りこむ|the room light is mirrored in the black piano"], ["ピアノの前に座り、片手で一音だけ鳴らす|sits at the piano and plays a single note with one hand", "鍵盤のふたを、そっと閉じる|softly closes the lid over the keys"], { mat: "sound" }),
		prop("drums", "ドラム", "the drum kit", "ドラム ドラムセット 太鼓 和太鼓 drum", ["シンバルが、光をはね返してゆれる|a cymbal swings and throws back the light", "太鼓の面で、細かい粒がはねる|fine grains jump on the drum skin"], ["スティックを構えて、一度だけ息を吸う|raises the sticks and takes one breath", "全身で、強く打ちおろす|strikes down hard with the whole body"], {
			mat: "sound",
			big: true
		}),
		prop("strings", "バイオリン", "the violin", "バイオリン ヴァイオリン チェロ ハープ 三味線 琴 ストリングス violin", ["開いたケースの中で、バイオリンが静かに光る|a violin shines quietly in its open case", "弓の白い毛に、光がうすく通る|light passes thinly through the white hair of the bow"], ["目を閉じて、弓をゆっくり引く|closes the eyes and draws the bow slowly", "楽器を下ろして、余韻を聞く|lowers the instrument and listens to the last sound"], { mat: "sound" }),
		prop("horn", "トランペット", "the trumpet", "トランペット サックス フルート 笛 ハーモニカ 口笛 ラッパ trumpet sax", ["金色の管に、街の光がまるく映る|city lights curve across the golden brass", "椅子の上のトランペットが、ひとつだけ光る|a trumpet shines alone on a chair"], ["楽器を構えて、空へ向けて吹く|raises the horn and plays toward the sky", "口笛を吹きながら、角を曲がる|turns the corner whistling"], { mat: "sound" }),
		prop("mic", "マイク", "the microphone", "マイク マイクスタンド microphone mic", ["スタンドのマイクに、白い光が当たる|white light hits the microphone on its stand", "マイクの網目が、逆光でふちだけ光る|only the rim of the microphone grille glows in backlight"], ["片手でマイクを持ち、顔を上げる|lifts the face with the microphone in one hand", "マイクスタンドを片手で引き寄せる|pulls the microphone stand close with one hand"], { mat: "sound" }),
		prop("headphone", "ヘッドホン", "the headphones", "ヘッドホン ヘッドフォン イヤホン イヤフォン headphones", ["机の上のヘッドホンに、画面の光がゆれる|screen light flickers on headphones lying on the desk", "外したイヤホンが、机の上で小さく光る|earphones glint on the desk"], ["ヘッドホンを着けて、目を閉じる|puts on the headphones and closes the eyes", "片方のイヤホンを外して、顔を上げる|takes out one earphone and looks up"], { mat: "sound" }),
		prop("record", "レコード", "the record player", "レコード ジュークボックス 蓄音機 ターンテーブル vinyl record", ["レコードが回り、針の影がゆれる|the record turns and the shadow of the needle sways", "回る黒い盤に、光の筋が一本走る|a line of light runs around the spinning black disc"], ["レコードに、そっと針を落とす|gently lowers the needle onto the record", "ジャケットを棚から引き出して、ながめる|pulls a sleeve from the shelf and looks at it"], { mat: "sound" }),
		prop("cassette", "カセットテープ", "the cassette tape", "カセットテープ カセット ウォークマン ラジカセ cassette", ["カセットの小さな穴が、くるくる回る|the small reels of a cassette spin", "古いラジカセの針が、音に合わせてふれる|the meter needle of an old boombox swings"], ["カセットを入れて、再生ボタンを押す|puts in the cassette and presses play"], { mat: "sound" }),
		prop("radio", "ラジオ", "the radio", "ラジオ 無線 深夜放送 radio", ["ラジオの小さな窓が、オレンジ色に光る|the small dial of a radio glows orange", "窓辺のラジオの影が、壁にのびる|the shadow of a radio by the window stretches on the wall"], ["ラジオのつまみを、少しずつ回す|turns the radio dial little by little"], {
			time: "night",
			mat: "sound"
		}),
		prop("snowglobe", "スノードーム", "the snow globe", "スノードーム スノーグローブ snow_globe", ["スノードームの中で、白い粒がゆっくり舞う|white flakes drift slowly inside the snow globe", "スノードームのガラスに、まわりの光がまるく映る|the light around it curves across the glass of the snow globe"], ["スノードームを、そっとかたむける|gently tips the snow globe"], { mat: "glass" }),
		prop("flashlight", "懐中電灯", "the flashlight", "懐中電灯 ヘッドライト flashlight", ["懐中電灯の光の輪が、暗がりをゆっくり動く|a circle of light from the flashlight moves slowly through the dark"], ["懐中電灯で、足もとを照らす|lights the ground ahead with the flashlight"], { mat: "light" }),
		prop("musicbox", "オルゴール", "the music box", "オルゴール 子守唄 子守歌 music box", ["オルゴールの筒が、ゆっくり回る|the cylinder of a music box turns slowly", "開いたオルゴールの中で、小さな人形が回る|a tiny figure spins in an open music box"], ["オルゴールのねじを、三回まわす|winds the music box three times"], { mat: "sound" }),
		prop("bell", "鐘", "the bell", "鐘の音 鐘 ベル 鈴 bell", ["高い塔の鐘が、大きくゆれる|a bell swings high in the tower", "ひものついた小さな鈴が、風で鳴る|a small bell on a string rings in the wind"], ["ひもを引いて、鐘を鳴らす|pulls the rope and rings the bell"], { mat: "sound" }),
		prop("letter", "手紙", "the letter", "手紙 便せん 便箋 封筒 ラブレター 遺書 ポスト letter", ["机の上に、封をしたままの手紙が置かれている|a sealed letter lies on the desk", "手紙の角が、風で少しだけ持ち上がる|the corner of a letter lifts slightly in the wind"], ["手紙を胸のポケットにしまう|slips the letter into a chest pocket", "赤いポストの前で、手紙を片手に立つ|stands before a red mailbox with a letter in one hand"], { mat: "paper" }),
		prop("photo", "古い写真", "the old photograph", "写真 アルバム 思い出の写真 フィルム ポラロイド photo picture", ["古い写真が一枚、机の上で光を受けている|one old photograph lies in the light on the desk", "壁に残った写真の跡だけが、白い|only the mark where a photo once hung is white on the wall"], ["写真を片手に、同じ場所に立ってみる|holds up a photograph in one hand and stands in the same spot", "引き出しから、写真を一枚取り出す|takes one photograph out of a drawer"], { mat: "paper" }),
		prop("camera", "カメラ", "the camera", "カメラ 一眼レフ フィルムカメラ シャッター ビデオカメラ camera", ["カメラのレンズに、空が小さく映る|the sky is mirrored small in the camera lens", "棚の上の古いカメラに、ほこりがつもっている|dust lies on an old camera on the shelf"], ["カメラをのぞいて、一枚だけ撮る|looks through the camera and takes just one picture"], { mat: "glass" }),
		prop("phone", "スマホ", "the phone", "スマホ スマートフォン 携帯電話 ケータイ 携帯 着信 メッセージ 既読 電話 公衆電話 phone", ["伏せたスマホのふちから、光がもれる|light leaks from the edge of a phone lying face down", "暗い部屋で、スマホの光だけがふっと灯る|a phone lights up alone in the dark room"], ["スマホを見て、ポケットにもどす|looks at the phone and puts it back in the pocket", "スマホを耳に当てたまま、何も言わない|holds the phone to the ear and says nothing"], {
			time: "night",
			mat: "light"
		}),
		prop("book", "本", "the book", "本棚 古本 文庫本 絵本 小説 本 物語の本 辞書 図鑑 book", ["開いた本のページが、風で一枚めくれる|the wind turns one page of an open book", "積まれた本の上に、ランプの光が落ちる|lamplight falls on a stack of books"], ["ページをめくる手を、ふと止める|stops halfway through turning a page", "本を閉じて、窓の外を見る|closes the book and looks out the window"], {
			mat: "paper",
			near: "lamp"
		}),
		prop("notebook", "ノート", "the notebook", "ノート 鉛筆 日記 手帳 スケッチブック 五線譜 楽譜 メモ diary notebook", ["開いたノートの上に、ペンが転がっている|a pen lies across an open notebook", "ノートのページが、ぱらぱらとめくれていく|the notebook pages flutter past"], ["ノートに一行だけ書いて、ペンを置く|writes a single line and puts down the pen", "ページを破って、手の中で折る|tears out a page and folds it"], { mat: "paper" }),
		prop("paint", "絵の具", "the paints", "絵の具 絵筆 キャンバス クレヨン 色えんぴつ 色鉛筆 パレット 絵描き paint", ["水の中で、絵の具の色がほどけていく|a drop of paint unravels in water", "白いキャンバスに、一色目がのる|the first color lands on a white canvas"], ["大きな筆で、線を一本引く|draws a single line with a large brush"], { mat: "water" }),
		prop("ticket", "切符", "the ticket", "切符 きっぷ チケット 片道切符 ticket", ["小さな切符が、テーブルの上で光を受ける|a small ticket lies in the light on the table", "落ちた切符を、風が少しずつ運ぶ|the wind nudges a dropped ticket along"], ["切符を片手で光にすかして見る|holds the ticket up to the light with one hand"], { mat: "paper" }),
		prop("map", "地図", "the map", "地図 宝の地図 羅針盤 コンパス 方位磁針 map compass", ["広げた地図の上を、光がゆっくり動く|light moves slowly over an open map", "方位磁針の針が、ふるえて止まる|the compass needle trembles and settles"], ["地図から顔を上げて、道の先を見る|looks up from the map to the road ahead"], { mat: "paper" }),
		prop("newspaper", "新聞", "the newspaper", "新聞 雑誌 号外 ポスター ちらし チラシ newspaper", ["古い新聞が、風に乗って道を転がる|an old newspaper tumbles down the road in the wind", "壁に重なったポスターの角が、はためく|the corners of layered posters flap on the wall"], ["新聞をたたんで、わきにはさむ|folds the newspaper and tucks it under an arm"], { mat: "paper" }),
		prop("paperplane", "紙飛行機", "the paper airplane", "紙飛行機 紙ひこうき paper_plane", ["紙飛行機が、空をまっすぐ横切る|a paper airplane crosses the sky in a straight line", "紙飛行機が、窓辺にそっと降りる|a paper airplane lands softly by the window"], ["紙飛行機を、空へ向かって飛ばす|throws a paper airplane into the sky"], {
			mat: "paper",
			near: "wind"
		}),
		prop("crane", "折り鶴", "the paper crane", "折り鶴 折り紙 千羽鶴 origami", ["窓辺の折り鶴はじっと動かず、光だけが移る|a paper crane stays perfectly still while only the light moves"], ["折り鶴を、手のひらにのせる|sets a paper crane on the open palm"], { mat: "paper" }),
		prop("lantern", "ランタン", "the lantern", "ランタン ちょうちん 提灯 灯篭 灯ろう 行灯 lantern", ["ランタンの中で、火が小さくゆれる|a small flame sways inside the lantern", "n:吊るされた灯ろうが、その場で静かに光る|hanging lanterns glow quietly in place"], ["ランタンを片手で高くかかげる|raises the lantern high in one hand", "ランタンを足もとに置いて、座る|sets the lantern down and sits beside it"], {
			time: "night",
			mat: "fire"
		}),
		prop("flame", "灯り", "the small light", "灯火 ともしび 灯し火 灯り 灯 あかり 明かり", ["n:暗い部屋に、小さな灯りがひとつともる|one small light comes on in a dark room", "n:窓のひとつにだけ、灯りが残っている|a light remains in just one window"], ["灯りに片手をかざして、火を守る|shields the small flame with one hand", "灯りをともして、一歩下がって見る|lights the lamp and steps back to look at it"], {
			time: "night",
			mat: "fire"
		}),
		prop("candle", "ろうそく", "the candle", "ろうそく ロウソク キャンドル 蝋燭 candle", ["ろうそくの火が、一度ゆれてまた立つ|the candle flame bends once and stands again", "消えたろうそくから、細いけむりがのぼる|a thin thread of smoke rises from a blown-out candle"], ["ろうそくに火を移す|passes the flame from one candle to another", "ろうそくの火を、ふっと吹き消す|blows out the candle"], {
			time: "night",
			mat: "fire"
		}),
		prop("lamp", "ランプ", "the lamp", "ランプ 電気スタンド 間接照明 豆電球 電球 スタンドライト lamp", ["机のランプが、まわりだけを丸く照らす|a desk lamp makes one round pool of light", "電球の光が、ふっと強くなる|the glow of a light bulb swells for a moment"], ["ランプのひもを引いて、灯りをつける|pulls the cord and turns on the lamp", "ランプの光に、手をかざす|holds a hand over the lamplight"], {
			time: "night",
			mat: "light"
		}),
		prop("streetlamp", "街灯", "the street lamp", "街灯 外灯 ガス灯 電灯 streetlight", ["n:街灯の下だけが、丸く明るい|only the circle under the street lamp is bright", "n:街灯が、手前から順に灯っていく|street lamps come on one after another"], ["街灯の光の輪の中へ、入ってくる|steps into the circle of the street lamp", "街灯の柱にもたれて、待つ|leans on the lamp post and waits"], {
			time: "night",
			mat: "light"
		}),
		prop("neon", "ネオン", "the neon lights", "ネオン ネオンサイン 電飾 イルミネーション LED neon", ["n:ネオンの色が、水たまりの中でゆれる|neon colors tremble in a puddle", "n:ネオンの光が、青から赤へ変わる|the neon shifts from blue to red"], ["ネオンの色を全身に受けて、立っている|stands soaked in neon color"], {
			time: "night",
			mat: "metal"
		}),
		prop("match", "マッチ", "the match", "マッチ ライター 火種 lighter", ["マッチの先に、ぱっと火がつく|a match head bursts into flame", "消えたマッチが、灰皿の上で細くけむる|a spent match smokes thinly on a tray"], ["マッチをすって、その火をじっと見る|strikes a match and stares at the flame"], { mat: "fire" }),
		prop("fire", "炎", "the flames", "焚き火 たき火 炎 キャンプファイヤー 暖炉 花火の火 篝火 火花 fire flame", ["炎の中から、火の粉が空へのぼる|sparks rise from the fire into the sky", "燃える火の向こうの景色が、ゆらめく|the view shimmers beyond the fire"], ["火の前に座り、顔に光を受ける|sits before the fire, its light on the face", "炎を背にして、まっすぐ立つ|stands straight with the flames behind"], {
			time: "night",
			mat: "fire",
			big: true
		}),
		prop("ring", "指輪", "the ring", "指輪 ネックレス ペンダント ピアス ロケット型 ring necklace", ["小さな指輪が、テーブルの上でひとつ光る|a small ring glints alone on the table", "指輪の影が、机の上に丸く落ちる|the round shadow of a ring falls on the desk"], ["指輪を外して、そっと置く|takes off the ring and sets it down", "首もとのペンダントに、指先でふれる|touches the pendant at the neck"], { mat: "metal" }),
		prop("clock", "時計", "the clock", "腕時計 懐中時計 時計 時計台 時計塔 砂時計 秒針 目覚まし clock watch", ["時計の針が、かちりとひとつ進む|the clock hand ticks forward once", "砂時計の砂が、細い線になって落ちる|sand falls in a thin line through an hourglass"], ["時計を見て、顔を上げる|checks the watch and looks up", "止まった時計のねじを、片手で巻く|winds a stopped watch"], { mat: "metal" }),
		prop("mirror", "鏡", "the mirror", "鏡 手鏡 姿見 三面鏡 mirror", ["鏡の中に、だれもいない部屋が映っている|the mirror shows an empty room", "割れた鏡に、空が何枚にも分かれて映る|a broken mirror splits the sky into pieces"], ["鏡の前に立ち、自分と目を合わせる|stands at the mirror and meets the reflection’s eyes", "鏡に背を向けて、歩きだす|turns away from the mirror and walks off"], { mat: "glass" }),
		prop("umbrella", "傘", "the umbrella", "傘 相合い傘 相合傘 日傘 ビニール傘 番傘 umbrella", ["閉じた傘が、玄関のすみに立てかけてある|a closed umbrella leans in the corner of the entrance", "r:道に置かれた傘に、雨粒がはねる|raindrops bounce on an umbrella left on the road"], ["傘を開いて、道へ出ていく|opens an umbrella and walks out", "傘を閉じて、空を見上げる|closes the umbrella and looks up at the sky"], { mat: "water" }),
		prop("hat", "帽子", "the hat", "帽子 麦わら帽子 シルクハット 中折れ帽 hat", ["帽子がひとつ、風に飛ばされて転がる|a hat is blown away and rolls", "椅子の背に、帽子だけがかかっている|only a hat hangs on the back of a chair"], ["帽子を片手でおさえて、顔を上げる|holds the hat with one hand and lifts the face"], { mat: "thread" }),
		prop("coat", "コート", "the coat", "コート トレンチコート 上着 ジャケット 革ジャン マント coat", ["壁にかけたコートが、すき間風でわずかにゆれる|a coat on the wall stirs in the draft", "椅子の上に、ぬいだ上着が残っている|a jacket is left over a chair"], ["コートのえりを立てて、歩きだす|turns up the coat collar and starts to walk"], { mat: "thread" }),
		prop("scarf", "マフラー", "the scarf", "マフラー ストール スカーフ セーター 毛糸 scarf", ["赤いマフラーが、風でまっすぐになびく|a red scarf streams straight in the wind", "たたんだマフラーの上を、光がゆっくりすべる|light slides slowly over the folded scarf"], ["マフラーに、口もとをうずめる|buries the mouth in the scarf"], { mat: "thread" }),
		prop("shoes", "くつ", "the shoes", "靴 くつ スニーカー ハイヒール ブーツ ガラスの靴 赤い靴 足音 shoes", ["スニーカーが片方、道の真ん中に残っている|one sneaker is left in the middle of the road", "水たまりに、くつの影がまたぐように映る|the shadow of a shoe crosses a puddle"], ["くつひもを結び直して、立ち上がる|ties the shoelaces and stands up", "くつをぬいで、はだしになる|takes off the shoes and goes barefoot"], { mat: "grain" }),
		prop("dress", "ドレス", "the dress", "ドレス ワンピース 衣装 スカート dress", ["吊るされたドレスのすそが、風でふくらむ|the hem of a hanging dress fills with wind", "布の表面を、光がゆっくりすべる|light slides slowly over the fabric"], ["すそをつまんで、くるりと回る|lifts the hem and spins once"], { mat: "thread" }),
		prop("mask", "仮面", "the mask", "狐のお面 きつねのお面 お面 能面 仮面 マスク 仮装 素顔 mask", ["仮面がひとつ、テーブルの上で光を受けている|a mask lies on the table in the light", "床に落ちた仮面の、目の穴だけが暗い|only the eye holes are dark in a mask on the floor"], ["仮面を片手で外し、顔を見せる|removes the mask with one hand and shows the face", "仮面をつけて、暗がりへ下がる|puts on the mask and steps back into the dark"], { mat: "glass" }),
		prop("crown", "王冠", "the crown", "王冠 ティアラ 冠 玉座 crown", ["王冠が、だれも座っていない椅子の上で光る|a crown shines on an empty throne", "床を転がった王冠が、ゆっくり止まる|a crown rolls across the floor and slowly stops"], ["王冠を自分の頭にのせて、前を見る|places the crown on the head and looks ahead"], { mat: "metal" }),
		prop("wing", "翼", "the wings", "翼 羽根 羽 天使の羽 wings feather", ["白い羽根が一枚、ゆっくり落ちてくる|a single white feather drifts down", "壁に、翼の形の影が広がる|a wing-shaped shadow opens on the wall"], ["大きな翼を、一気に広げる|spreads great wings all at once", "落ちてきた羽根を、片手で受ける|catches a falling feather in one hand"], {
			mat: "sky",
			big: true
		}),
		prop("suitcase", "トランク", "the suitcase", "スーツケース トランク 鞄 かばん カバン リュック 旅支度 荷物 suitcase", ["古いトランクが、駅の床にぽつんと置かれている|an old suitcase stands alone on the station floor", "開いたトランクに、たたんだ服が一枚だけ入っている|one folded shirt lies in an open suitcase"], ["トランクを片手に、角を曲がっていく|turns the corner with a suitcase in one hand"], { mat: "metal" }),
		prop("glasses", "めがね", "the glasses", "メガネ 眼鏡 めがね サングラス 虫眼鏡 ルーペ 双眼鏡 望遠鏡 天体望遠鏡 glasses telescope", ["机に置いためがねのレンズに、窓が映る|a window is mirrored in glasses on the desk", "望遠鏡が、夜空のほうを向いて立っている|a telescope stands pointing at the sky"], ["めがねをかけて、目の前をはっきり見る|puts on the glasses and sees clearly", "望遠鏡をのぞいて、そのまま動かなくなる|looks into the telescope and goes still"], { mat: "glass" }),
		prop("coffee", "コーヒー", "the cup of coffee", "コーヒー 珈琲 紅茶 ココア カフェオレ マグカップ coffee tea", ["コーヒーの湯気が、窓の光の中をのぼる|coffee steam rises through the window light", "カップの黒い水面に、灯りがひとつ映る|one light is mirrored in the dark surface of the cup"], ["カップを片手で置いて、ひと息つく|sets down the cup with one hand and exhales"], { mat: "smoke" }),
		prop("creamsoda", "クリームソーダ", "the green cream soda", "クリームソーダ メロンソーダ ソーダ ラムネ サイダー 炭酸 ジュース レモネード soda", ["緑のソーダの中を、泡がまっすぐのぼる|bubbles rise straight through green soda", "アイスがとけて、緑の中に白い筋が広がる|ice cream melts and white threads spread through the green"], ["ストローをくるりと回して、にっと笑う|twirls the straw and grins"], { mat: "glass" }),
		prop("wine", "お酒", "the glass of wine", "ワイン お酒 酒 ウイスキー ビール カクテル 日本酒 シャンパン 盃 乾杯 グラス wine whiskey", ["グラスの中で、赤い影がゆっくりゆれる|a red shadow sways slowly in the glass", "空のグラスに、街の灯りがさかさまに映る|city lights hang upside down in an empty glass"], ["グラスを片手で上げて、だれもいない席に向ける|raises a glass to the empty seat"], {
			time: "night",
			mat: "glass"
		}),
		prop("bread", "焼きたてのパン", "the fresh bread", "パン 食パン メロンパン クロワッサン トースト bread", ["焼きたてのパンが並び、湯気がふわりと立つ|fresh loaves line up with steam lifting from them", "パンの表面が、こんがりと色づいていく|the crust slowly turns golden"], ["パンの生地を、ぽんとたたいて丸める|pats the dough and rolls it into a ball", "パンの入ったかごを片手に、出かける|heads out with a basket of bread on one arm"], {
			time: "morning",
			mat: "smoke"
		}),
		prop("cake", "ケーキ", "the cake", "ケーキ ショートケーキ クッキー ドーナツ パンケーキ いちご イチゴ マカロン スイーツ cake", ["ケーキのいちごが、つやっと光る|the strawberry on the cake gleams", "粉砂糖が、雪のように降る|powdered sugar falls like snow"], ["大きなひと口を食べて、目をかがやかせる|takes a big bite and the eyes light up"], { mat: "grain" }),
		prop("candy", "キャンディ", "the candy", "キャンディ 飴 あめ玉 チョコレート チョコ 綿あめ わたあめ りんご飴 ガム candy chocolate", ["色とりどりのキャンディが、びんの中で光る|colorful candies shine in a jar", "キャンディが転がって、床で色がはねる|candies roll and color bounces across the floor"], ["キャンディを口に入れて、ほほをふくらませる|pops a candy in and puffs out a cheek"], { mat: "glass" }),
		prop("apple", "りんご", "the red apple", "りんご リンゴ 林檎 果実 レモン みかん さくらんぼ 桃 apple lemon", ["赤いりんごがひとつ、暗いテーブルで光る|one red apple shines on a dark table", "りんごが、坂道を転がっていく|an apple rolls down the slope"], ["りんごを片手で投げ上げて、受ける|tosses the apple up and catches it in one hand"], { mat: "plant" }),
		prop("noodle", "あつあつのごはん", "the hot meal", "ラーメン ごはん ご飯 おにぎり お弁当 弁当 カレー 味噌汁 たこ焼き 餃子 うどん 料理 ramen", ["どんぶりから、白い湯気が勢いよく上がる|white steam rushes up from the bowl", "炊きたてのごはんが、つやつや光る|freshly cooked rice glistens"], ["夢中でひと口ほおばる|takes a huge happy bite", "お皿を、向かいの席にそっと置く|sets a plate at the seat across"], { mat: "smoke" }),
		prop("flower", "一輪の花", "the single flower", "花束 一輪の花 花瓶 花びら 花 ブーケ flower", ["花びんの一輪の花に、窓の光が当たる|window light touches a single flower in a vase", "花びらが一枚、音もなくテーブルに落ちる|one petal falls silently on the table"], ["花を一輪、そっと地面に置く|gently lays one flower on the ground", "花束を片手に下げて、歩いてくる|walks up with a bouquet hanging from one hand"], { mat: "plant" }),
		prop("rose", "ばら", "the red rose", "薔薇 バラ ばら いばら 茨 rose", ["赤いばらの花びらが、暗い床に散る|red rose petals scatter on a dark floor", "暗やみの中で、ばらがゆっくり開く|a rose slowly opens in the dark"], ["ばらを一輪、後ろへ放り投げる|throws a single rose over the shoulder"], { mat: "plant" }),
		prop("sunflower", "ひまわり", "the sunflower", "ひまわり ヒマワリ 向日葵 sunflower", ["ひまわりが、青い空を背に立っている|a sunflower stands against the blue sky", "ひまわりの列に、雲の影が通る|the shadow of a cloud passes over a row of sunflowers"], ["ひまわりのあいだから、ひょいと顔を出す|pops up from between the sunflowers"], {
			time: "noon",
			mat: "plant"
		}),
		prop("dandelion", "たんぽぽの綿毛", "the dandelion fluff", "たんぽぽ タンポポ 綿毛 クローバー シロツメクサ 雑草 芽 種 種子 dandelion", ["たんぽぽの綿毛が、いっせいに空へはなれる|dandelion seeds lift off into the sky all at once", "アスファルトのすき間に、小さな花が咲いている|a small flower blooms in a crack of the asphalt"], ["綿毛を、ふうっと吹く|blows on the dandelion fluff"], {
			mat: "plant",
			near: "wind"
		}),
		prop("leaf", "落ち葉", "the fallen leaf", "落ち葉 木の葉 若葉 葉っぱ 銀杏 いちょう イチョウ 枯れ葉 枯葉 leaf", ["一枚の葉が、くるくる回りながら落ちる|one leaf spins as it falls", "落ち葉が、風で道のはしへ集まっていく|leaves gather at the roadside in the wind"], ["落ちてきた葉を、片手でつかまえる|catches a falling leaf in one hand"], {
			mat: "plant",
			near: "wind"
		}),
		prop("shell", "貝がら", "the seashell", "貝殻 貝がら 貝 シーグラス 真珠 seashell", ["ぬれた砂の上で、貝がらが小さく光る|a seashell shines on the wet sand", "貝がらのまわりを、うすい波が通りすぎる|a thin wave slides past a seashell"], ["貝がらを耳に当てて、目を閉じる|holds a shell to the ear and closes the eyes"], { mat: "water" }),
		prop("gem", "宝石", "the gemstone", "宝石 ダイヤ ダイヤモンド ルビー エメラルド 宝物 宝箱 水晶 ガラス玉 ビー玉 jewel diamond", ["宝石の中で、光が細かく折れて散る|light breaks into fine pieces inside a gemstone", "転がったビー玉が、床に色の影を落とす|a rolling marble casts colored light on the floor"], ["宝石を片手で光にかざす|holds the gem up to the light with one hand"], { mat: "glass" }),
		prop("brokenglass", "ガラスのかけら", "the shards of glass", "破片 かけら ガラスの破片 割れたガラス ひび割れ ガラス glass", ["ガラスのかけらに、ちがう景色がひとつずつ映る|each shard of glass mirrors a different view", "床のかけらが、光をばらばらにはね返す|shards on the floor scatter the light"], ["かけらの手前で立ち止まり、見下ろす|stops short of the shards and looks down"], { mat: "glass" }),
		prop("bottle", "びん", "the glass bottle", "小瓶 ボトルメール 瓶 びん 香水 薬 毒 bottle poison", ["空のびんの中で、光がゆれる|light sways inside an empty bottle", "波に運ばれて、びんが砂に着く|a bottle washes up on the sand"], ["びんのふたを、片手でひねって開ける|twists the bottle open with one hand"], { mat: "glass" }),
		prop("balloon", "風船", "the balloon", "風船 シャボン玉 気球 バルーン balloon bubble", ["赤い風船がひとつ、空へのぼっていく|a red balloon rises into the sky", "シャボン玉に、街がまるく映る|the town curves inside a soap bubble"], ["風船のひもを、そっとはなす|lets go of the balloon string"], { mat: "sky" }),
		prop("doll", "人形", "the doll", "人形 ぬいぐるみ テディベア マリオネット 操り人形 おもちゃ 玩具 ブリキ doll toy", ["棚の人形が、いっせいにこちらを向いている|the dolls on the shelf all face this way", "ぜんまいの切れたおもちゃが、ゆっくり止まる|a wind-up toy slowly runs down"], ["ぬいぐるみを片腕にかかえて、歩く|walks with a stuffed toy under one arm"], { mat: "thread" }),
		prop("cards", "トランプ", "the playing cards", "トランプ サイコロ ルーレット カジノ ギャンブル チェス ジョーカー cards dice", ["宙に舞ったトランプが、ゆっくり落ちてくる|playing cards thrown in the air drift down", "サイコロが転がり、テーブルのはしで止まる|dice roll and stop at the edge of the table"], ["カードを一枚だけ、指ではじく|flicks a single card with a finger"], { mat: "paper" }),
		prop("puzzle", "パズル", "the puzzle", "パズル ピース 欠けた ジグソー ブロック 積み木 puzzle", ["パズルが、最後のひとつを残して並んでいる|a puzzle lies finished except for one piece", "積み木の塔が、ゆっくりかたむく|a tower of blocks slowly tilts"], ["最後のピースを、片手ではめる|fits the last piece with one hand"], { mat: "grid" }),
		prop("game", "ゲーム機", "the game console", "ゲーム ゲーム機 ゲームセンター コントローラー レトロゲーム 8bit ドット絵 ピコピコ arcade", ["ブラウン管の光が、暗い部屋の壁でゆれる|the glow of a tube TV flickers on the dark wall", "ゲームセンターの光が、床に色のしまを作る|arcade lights paint stripes on the floor"], ["ボタンを連打して、思わず立ち上がる|mashes the buttons and jumps up"], { mat: "grid" }),
		prop("ball", "ボール", "the ball", "ボール サッカー 野球 バスケ バスケットボール テニス グローブ バット 部活 ball", ["ボールがはねて、だれもいないコートを横切る|a ball bounces across an empty court", "ゴールのネットが、ふわりとゆれる|the goal net sways"], ["ボールを片手で高く投げ上げる|throws the ball high with one hand"], {
			mat: "grain",
			big: true
		}),
		prop("bicycle", "自転車", "the bicycle", "自転車 ママチャリ ペダル bicycle bike", ["倒れた自転車の車輪が、まだ回っている|the wheel of a fallen bicycle is still turning", "壁に止めた自転車の影が、長くのびる|the shadow of a parked bicycle stretches along the wall"], ["自転車で、坂を一気に下る|rides a bicycle straight down the slope", "自転車を押して、ゆっくり歩く|pushes a bicycle, walking slowly"], {
			mat: "metal",
			big: true
		}),
		prop("motorcycle", "バイク", "the motorcycle", "バイク オートバイ 単車 スクーター ツーリング motorcycle", ["バイクの赤いテールランプが、線になってのびる|the red tail light of a motorcycle draws a line", "止まったバイクの金属に、街の光が流れる|city lights slide over the metal of a parked motorcycle"], ["バイクで、光の中をまっすぐ走り抜ける|races straight through the lights on a motorcycle", "ヘルメットを片手で外し、髪をふる|takes off the helmet with one hand and shakes the hair loose"], {
			mat: "metal",
			big: true
		}),
		prop("car", "車", "the car", "ドライブ 自動車 オープンカー タクシー 助手席 ハンドル 愛車 車 car", ["n:フロントガラスの上を、街灯の光が順に流れる|street lamps slide one by one over the windshield", "サイドミラーの中で、街が小さくなる|the city shrinks in the side mirror"], ["ハンドルに片手をかけて、前を見る|rests one hand on the wheel and looks ahead", "助手席の窓を開けて、風を受ける|opens the passenger window and takes the wind"], {
			mat: "metal",
			near: "streetlamp"
		}),
		prop("rails", "線路", "the railway tracks", "レール 枕木 rails", ["線路が、まっすぐ先まで光っている|the rails shine all the way into the distance", "線路のわきの草が、風でゆれる|grass beside the tracks sways in the wind"], ["線路ぞいの道を、同じ速さで歩く|walks the road along the tracks at a steady pace"], { mat: "metal" }),
		prop("airplane", "飛行機", "the airplane", "飛行機 飛行機雲 パイロット 夜間飛行 ヘリコプター airplane", ["飛行機雲が、青い空に一本のびていく|a vapor trail draws one line across the blue sky", "n:夜空を、赤い灯が点滅しながら横切る|a blinking red light crosses the night sky"], ["空を行く飛行機を、首を回して追う|follows an airplane across the sky with the eyes"], { mat: "sky" }),
		prop("rocket", "ロケット", "the rocket", "ロケット 人工衛星 UFO 流線形 rocket satellite", ["ロケットの光が、まっすぐ空へのぼる|a rocket climbs straight into the sky as a point of light", "白いけむりが、地面いっぱいに広がる|white smoke rolls out over the ground"], ["のぼっていく光に、大きく手をふる|waves widely at the rising light"], {
			mat: "fire",
			big: true
		}),
		prop("smallboat", "小さな舟", "the small boat", "小舟 舟 ボート ヨット 笹舟 いかだ 筏 boat", ["小さな舟が一そう、静かな水に浮かぶ|a small boat floats on quiet water", "舟をつなぐロープが、ゆるんでまた張る|the mooring rope slackens and tightens again"], ["小舟を、オールでゆっくりこぎ出す|rows a small boat slowly out", "舟の上に立って、岸のほうを見る|stands in the boat and looks toward the shore"], { mat: "water" }),
		prop("computer", "パソコン", "the computer", "パソコン モニター 画面 ディスプレイ キーボードを叩く プログラム コード 人工知能 computer", ["暗い部屋で、画面の光だけが壁に広がる|only the glow of a screen spreads on the dark wall", "機械の小さなランプが、呼吸するように点滅する|a small machine lamp blinks like breathing"], ["画面の光を顔に受けて、手を止める|stops the hands, face lit by the screen"], {
			time: "night",
			mat: "grid"
		}),
		prop("tv", "古いテレビ", "the old television", "テレビ ブラウン管 リモコン television", ["古いテレビの砂あらしが、部屋を白く照らす|television static lights the room white", "消えたテレビの画面に、部屋が映る|the room is mirrored in the dark TV screen"], ["テレビの前に座り、光を顔に受ける|sits before the television, its light on the face"], {
			time: "night",
			mat: "light"
		}),
		prop("key", "鍵", "the key", "鍵 合鍵 鍵穴 南京錠 ロッカー key", ["古い鍵がひとつ、手前で光っている|one old key shines in the foreground", "鍵穴から、細い光がもれる|a thin light leaks from a keyhole"], ["鍵を回して、扉を開ける|turns the key and opens the door", "合鍵を、ポストに落とす|drops the spare key into the mailbox"], { mat: "metal" }),
		prop("door", "扉", "the door", "扉 ドア 玄関 門 入り口 出口 door gate", ["少し開いた扉から、光が床にのびる|light stretches across the floor from a door left ajar", "閉じた扉の前に、影がひとつ落ちている|a single shadow lies before the closed door"], ["扉に手をかけて、一度だけ息を吸う|puts a hand on the door and takes one breath", "扉を開けて、まぶしい光の中へ出る|opens the door and steps into bright light"], { mat: "light" }),
		prop("chair", "空いた椅子", "the empty chair", "椅子 いす ソファ ロッキングチェア 空席 chair", ["空いた椅子に、光だけが座っているように落ちる|light falls on an empty chair as if someone sat there", "ゆり椅子が、だれも乗せずに小さくゆれる|a rocking chair moves slightly with no one in it"], ["空いた椅子のとなりに、静かに座る|quietly sits beside the empty chair"], { mat: "light" }),
		prop("curtain", "カーテン", "the curtain", "カーテン レース 幕 緞帳 curtain", ["白いカーテンが、風をはらんでふくらむ|a white curtain swells with wind", "カーテンのすき間の光が、床を細く切る|the gap in the curtain cuts a thin line of light on the floor"], ["カーテンを、一気に開ける|throws the curtain open"], { mat: "thread" }),
		prop("windchime", "風鈴", "the wind chime", "風鈴 うちわ 扇風機 蚊取り線香 すいか スイカ かき氷 wind_chime", ["風鈴の短冊が、くるりと回る|the paper strip of a wind chime turns once", "扇風機の風が、部屋のすだれをゆらす|a fan stirs the bamboo blind"], ["縁側に座って、うちわをゆっくり動かす|sits on the veranda moving a paper fan slowly"], {
			time: "noon",
			mat: "glass"
		}),
		prop("sword", "剣", "the sword", "剣 刀 聖剣 盾 鎧 弓矢 槍 刃 sword", ["地面に立った剣に、朝日が当たる|the morning sun hits a sword standing in the ground", "刃の表面を、光が一筋すべる|a line of light slides along the blade"], ["剣を片手で、まっすぐ前に構える|points the sword straight ahead with one hand"], {
			mat: "metal",
			big: true
		}),
		prop("chain", "鎖", "the chain", "鎖 檻 牢屋 かご 鳥かご 鳥籠 チェーン chain cage", ["切れた鎖が、床に落ちて光る|a broken chain lies shining on the floor", "開いた鳥かごが、窓辺で小さくゆれる|an open birdcage sways by the window"], ["鎖の外へ、一歩ふみ出す|takes one step beyond the chain", "鳥かごの扉を、指で開ける|opens the birdcage door with a finger"], { mat: "metal" }),
		prop("redthread", "赤い糸", "the red thread", "赤い糸 糸 ロープ 毛糸玉 蜘蛛の巣 クモの巣 thread", ["赤い糸が、床をはって部屋の外へ続く|a red thread runs along the floor and out of the room", "張った糸を、光がすべっていく|light slides along a taut thread"], ["指にかけた赤い糸を、そっと引く|gently pulls a red thread looped on a finger"], { mat: "thread" }),
		prop("smoke", "けむり", "the smoke", "煙 けむり タバコ 煙草 たばこ 蒸気 湯気 smoke", ["けむりが、光の中でゆっくりほどける|smoke slowly unravels in the light", "白い湯気が、暗い背景の前をのぼる|white steam rises against a dark background"], ["けむりの向こうから、ゆっくり姿を現す|slowly appears from behind the smoke"], { mat: "smoke" }),
		prop("bubble", "水たまり", "the puddle", "水たまり 水溜り 水しぶき 波紋 噴水 puddle ripple", ["水たまりに、さかさまの街が映る|the street hangs upside down in a puddle", "水たまりに、波紋がひとつ広がる|one ripple opens in the puddle"], ["水たまりを、大きく飛びこえる|jumps over a puddle in one leap"], { mat: "water" }),
		prop("waves", "波", "the waves", "波 荒波 潮騒 潮風 さざ波 潮 wave", ["白い波が、砂をなでて引いていく|a white wave strokes the sand and draws back", "波の先が、光を受けて一瞬すける|the crest of a wave turns clear in the light"], ["足もとまで来た波から、ひょいと下がる|steps back lightly from a wave at the feet"], { mat: "water" }),
		prop("dust", "光の中のほこり", "dust in the light", "ほこり 埃 塵 チリ dust", ["差しこむ光の中を、ほこりがゆっくり回る|dust turns slowly in a shaft of light"], ["光の筋の中に、片手を入れる|puts one hand into the shaft of light"], { mat: "grain" }),
		prop("sleepitems", "毛布", "the blanket", "毛布 ふとん 布団 枕 まくら パジャマ blanket pillow", ["しわの残ったシーツの上を、朝の光がのびる|morning light stretches over creased sheets"], ["毛布を肩までかけて、丸くなる|pulls the blanket to the shoulders and curls up"], { mat: "thread" }),
		prop("trophy", "メダル", "the medal", "メダル トロフィー 優勝 金メダル 表彰台 ゴールテープ trophy medal", ["金色の紙ふぶきが、ゆっくり降ってくる|golden confetti drifts down", "トロフィーに、たくさんの光が映る|many lights are mirrored in a trophy"], ["トロフィーを片手で高くかかげる|lifts the trophy high in one hand"], {
			mat: "light",
			big: true
		}),
		prop("magic", "魔法の光", "the glow of magic", "魔法 まほう 呪文 魔法陣 おまじない magic spell", ["小さな光の輪が、床の上でゆっくり開く|a small ring of light slowly opens on the floor", "光の粉が、物の形をなぞって消える|glowing dust traces the shape of things and fades"], ["指先でくるりと円を描き、光を出す|draws a circle with a fingertip and light appears"], {
			mat: "light",
			big: true
		}),
		prop("present", "プレゼント", "the gift box", "プレゼント 贈り物 ギフト おみやげ present gift", ["リボンのかかった箱が、テーブルで待っている|a ribboned box waits on the table"], ["後ろにかくした箱を、さっと差し出す|brings out a gift box hidden behind the back"], { mat: "thread" })
	];
	//#endregion
	//#region src/features/tools/mv-idea/lib/motifData/who.ts
	const who = (id, ja, en, keys, cuts, acts, o) => motif("who", id, ja, en, keys, cuts, acts, o);
	const being = (id, ja, en, keys, cuts, acts, o) => who(id, ja, en, keys, cuts, acts, {
		...o,
		creature: true
	});
	/**
	* 人物・生きものの辞書。
	* 人の cuts は「その人がいた跡」。顔を出さずに相手の気配を見せられ、
	* 「人物のカットを2つ続けない」の間に挟むカットにもなる。
	*/
	const PEOPLE = [
		who("grandmother", "祖母", "the grandmother", "曾祖母 曽祖母 ひいおばあちゃん 祖母 おばあちゃん おばあさん ばあちゃん 婆ちゃん grandma grandmother", ["籐の椅子に、たたんだひざ掛けだけが残っている|only a folded lap blanket remains on the rattan chair", "古い湯のみが、いつもの場所に置いてある|an old teacup sits in its usual place"], ["しわのある手を、そっと重ねる|folds the wrinkled hands together"], {
			partner: true,
			look: "白髪をまとめ、割烹着|gray hair tied back, a white kitchen apron"
		}),
		who("grandfather", "祖父", "the grandfather", "曾祖父 曽祖父 ひいおじいちゃん 祖父 おじいちゃん おじいさん じいちゃん 爺ちゃん grandpa grandfather", ["使いこんだ道具が、壁にきちんと並んでいる|well-used tools hang in order on the wall", "縁側に、将棋盤がひとつ残されている|a shogi board is left on the veranda"], ["ゆっくり立ち上がり、背中をのばす|slowly stands up and straightens the back"], {
			partner: true,
			look: "白いひげ、古い作業着|white beard, old work clothes"
		}),
		who("mother", "母", "the mother", "お母さん 母さん 母親 ママ おふくろ 母 mother mom", ["いすの背に、エプロンがかけてある|an apron hangs on the back of a chair", "台所に、ふたり分の食器が並んでいる|two sets of dishes are lined up in the kitchen"], ["ふり返って、やわらかく笑う|turns around with a soft smile"], {
			partner: true,
			look: "後ろで束ねた髪、エプロン|hair tied back, an apron"
		}),
		who("father", "父", "the father", "お父さん 父さん 父親 パパ 親父 おやじ 父 father dad", ["玄関に、大きなくつが一足ある|one large pair of shoes stands at the entrance", "椅子に、古い上着がかかっている|an old jacket hangs on the chair"], ["何も言わず、背中で片手を上げる|raises one hand without turning around"], {
			partner: true,
			look: "短い髪、着古したシャツ|short hair, a well-worn shirt"
		}),
		who("family", "家族", "the family", "家族 親子 我が家 夫婦 兄弟 姉妹 双子 family", ["食卓に、人数分の茶わんが並ぶ|bowls for everyone are set on the table", "玄関に、大小のくつが並んでいる|large and small shoes line up at the entrance"], ["並んで歩き、同じところで笑う|walk side by side and laugh at the same moment"], {
			partner: true,
			plural: true
		}),
		who("lover", "恋人", "the lover", "恋人 彼氏 彼女 元カレ 元カノ 初恋の人 好きな人 愛する人 運命の人 会えない人 大切な人 lover", ["ふたつ並んだマグカップの、片方だけが減っている|of two mugs side by side, only one has been drunk", "ベンチのとなりが、ひとり分空いている|there is an empty space for one on the bench"], ["人ごみの向こうで、一度だけふり返る|looks back once from beyond the crowd"], { partner: true }),
		who("couple", "ふたり", "the two of them", "ふたり 二人 カップル 僕ら 私たち 僕たち 俺たち couple", ["ふたつの影が、道の上で少しずつ近づく|two shadows slowly draw closer on the road", "ふたり分の足跡が、並んで続く|two lines of footprints run side by side"], ["少し離れて、同じ歩幅で歩く|walk a little apart in the same step"], {
			partner: true,
			plural: true
		}),
		who("friend", "友だち", "the friend", "同級生 友達 友だち 親友 仲間 相棒 戦友 クラスメイト friend friends", ["壁に、ふたつの落書きが並んでいる|two scribbles sit side by side on the wall", "机の上に、おそろいのキーホルダーがふたつある|two matching key rings lie on the desk"], ["こぶしを、軽く前に出す|holds out a light fist bump"], { partner: true }),
		who("you", "「君」", "the one the song calls “you”", "君 きみ あなた 貴方 お前 おまえ あの人 あの子 you", ["少し先の曲がり角を、影だけが曲がっていく|only a shadow turns the corner just ahead", "となりの席に、だれかの上着が残っている|someone’s jacket is left on the next seat"], ["少し先で足を止め、ふり返りかける|stops a little ahead and half turns back"], { partner: true }),
		who("baby", "赤ちゃん", "the baby", "赤ちゃん 赤ん坊 我が子 息子 娘 孫娘 baby", ["窓辺で、小さなモビールがゆっくり回る|a small mobile turns slowly by the window", "小さなくつ下が、洗たくひもでゆれる|tiny socks sway on the clothesline"], ["小さな手で、空の光をつかもうとする|tries to catch the light with a tiny hand"], {
			partner: true,
			look: "白い産着|a white baby gown"
		}),
		who("grandchild", "孫", "the grandchild", "孫 grandchild", ["柱の背比べの傷が、上へ続いている|height marks climb up the wooden pillar"], ["小さいころと同じ場所に、もう一度立つ|stands once more in the same place as in childhood"], { look: "紺のコート、動きやすいくつ|a navy coat, sturdy shoes" }),
		who("child", "子ども", "the child", "子ども 子供 こども 幼い 少年時代 幼なじみ 迷子 kid child children", ["小さな長ぐつが、玄関で片方たおれている|one small rain boot has fallen over at the entrance", "地面に、チョークの絵が残っている|chalk drawings remain on the ground"], ["両手を広げて、ぐるぐる回る|spins round and round with arms out", "遠くの空を指さして、ふり返る|points at the far sky and turns around"], { look: "黄色いレインコート|a yellow raincoat" }),
		who("boy", "少年", "the boy", "少年 男の子 boy", ["壁に、こげ茶のランドセルがかかっている|a brown school bag hangs on the wall"], ["ひざの土をはらって、また走りだす|brushes the dirt off a knee and runs again"], { look: "白いTシャツ、ひざ丈のズボン|a white T-shirt, knee-length shorts" }),
		who("girl", "少女", "the girl", "少女 女の子 おんなのこ girl", ["窓辺に、髪かざりがひとつ置いてある|a hair clip lies by the window"], ["髪をおさえて、風のほうを向く|holds the hair and turns into the wind"], { look: "白いワンピース、肩までの髪|a white dress, shoulder-length hair" }),
		who("schoolgirl", "女子高生", "the high school girl", "女子高生 女子校生 JK 女子中学生 制服の少女", ["かばんのキーホルダーが、歩くたびにゆれる|a key ring on a school bag swings with each step"], ["スカートをひるがえして、ふり返って笑う|turns with the skirt swinging and laughs", "友だちを手まねきして、先に走りだす|waves the others on and runs ahead"], { look: "紺の制服、赤いリボン|a navy school uniform with a red ribbon" }),
		who("student", "学生", "the student", "高校生 男子高校生 中学生 大学生 学生 受験生 卒業生 後輩 先輩 転校生 student", ["机に、消しゴムのかすと開いたノートが残っている|an open notebook and eraser crumbs are left on the desk"], ["かばんを肩にかけ直して、坂を上る|shifts the bag on the shoulder and climbs the slope"], { look: "白いシャツ、紺のカーディガン|a white shirt and navy cardigan" }),
		who("worker", "会社員", "the office worker", "会社員 サラリーマン OL 社会人 新入社員 社畜 上司 フリーター office_worker", ["かけた上着のポケットから、社員証のひもが出ている|an ID strap hangs from the pocket of a jacket"], ["ネクタイを片手でゆるめ、そのまま引き抜く|loosens the tie with one hand and pulls it off", "かばんを置いて、大きく息を吸う|puts down the bag and takes a deep breath"], { look: "紺のスーツ、ゆるんだネクタイ|a navy suit with a loosened tie" }),
		who("woman", "女", "the woman", "女性 おんな ヒロイン 女 woman lady", ["鏡台に、口紅が一本立ててある|a single lipstick stands on the dressing table"], ["髪をほどいて、前を向く|lets the hair down and faces forward"], { look: "黒のコート、結んだ髪|a black coat, hair tied back" }),
		who("man", "男", "the man", "男性 おとこ 男 man", ["壁の帽子かけに、帽子がひとつかかっている|one hat hangs on the wall rack"], ["上着のえりを直して、歩きだす|straightens the jacket collar and walks off"], { look: "黒いジャケット、短い髪|a black jacket, short hair" }),
		who("elder", "老人", "the old man", "老人 老婆 老夫婦 おばあさんになった 仙人 長老 old_man", ["使いこまれたつえが、壁に立てかけてある|a worn cane leans against the wall"], ["ゆっくり顔を上げて、遠くを見る|slowly lifts the face and looks far away"], { look: "灰色のセーター、深いしわ|a gray sweater, deep wrinkles" }),
		who("bride", "花嫁", "the bride", "花嫁 新郎 新婦 嫁 bride", ["白いベールが、窓の光の中でゆれる|a white veil sways in the window light"], ["ベールを上げて、前を見る|lifts the veil and looks ahead"], { look: "白いドレスとベール|a white dress and veil" }),
		who("traveler", "旅人", "the traveler", "旅人 冒険者 冒険家 放浪者 さすらい 探検家 巡礼 traveler", ["分かれ道に、古い道しるべが立っている|an old signpost stands at the fork in the road"], ["荷物を背負い直して、また歩きだす|shoulders the pack again and walks on"], { look: "砂色のマント、革のかばん|a sand-colored cloak and a leather bag" }),
		who("writer", "小説家", "the novelist", "小説家 作家 詩人 漫画家 画家 芸術家 芸術 writer poet artist", ["丸めた紙が、床にいくつも転がっている|crumpled paper balls lie on the floor"], ["ペンを止めて、窓の外を見る|stops the pen and looks outside"], { look: "着古したカーディガン、丸いめがね|a worn cardigan and round glasses" }),
		who("driver", "運転手", "the driver", "運転手 ドライバー タクシー運転手 レーサー 運び屋 トラック driver", ["ダッシュボードで、小さな飾りがゆれる|a small ornament sways on the dashboard"], ["ギアを入れて、前を見すえる|shifts the gear and stares ahead"], { look: "革の手袋、短い上着|leather gloves and a short jacket" }),
		who("nurse", "看護師", "the nurse", "看護師 医者 医師 ナース 博士 科学者 研究者 先生 教師 doctor nurse teacher", ["いすの背に、白衣がかかっている|a white coat hangs on the back of a chair"], ["白衣のすそをひるがえして、廊下を行く|strides down the hall, white coat swinging"], { look: "白衣|a white coat" }),
		who("chef", "料理人", "the cook", "料理人 シェフ パン職人 職人 店主 マスター 農夫 漁師 chef", ["使いこんだエプロンが、くぎにかかっている|a well-used apron hangs on a nail"], ["そでをまくって、仕事にとりかかる|rolls up the sleeves and gets to work"], { look: "白いエプロン、まくったそで|a white apron, rolled-up sleeves" }),
		who("maid", "メイド", "the maid", "メイド 執事 召使い maid butler", ["銀のおぼんが、棚の上で光る|a silver tray shines on the shelf"], ["おぼんを片手に、くるりと向きを変える|turns smoothly with a tray in one hand"], { look: "黒いワンピースと白いエプロン|a black dress with a white apron" }),
		who("band", "バンド", "the band", "バンドマン バンド ロックスター ギタリスト ドラマー ボーカリスト band", ["床に、何本ものコードがのびている|cables run across the floor", "ステッカーだらけのケースが、すみに積まれている|cases covered in stickers are stacked in the corner"], ["目を合わせて、同時に音を鳴らす|lock eyes and strike the first note together"], {
			plural: true,
			look: "黒い服、使いこんだブーツ|black clothes and worn boots"
		}),
		who("idol", "アイドル", "the idol", "アイドル 歌姫 歌手 シンガー スター ディーバ idol singer", ["舞台そでに、きらめく衣装がかかっている|a glittering costume hangs in the wings"], ["くるりと回って、正面を指さす|spins and points straight ahead"], { look: "きらめく短い衣装、リボン|a glittering stage outfit with a ribbon" }),
		who("dancer", "ダンサー", "the dancer", "ダンサー バレリーナ 踊り子 バレエ dancer", ["床に、トウシューズが片方置いてある|a single pointe shoe lies on the floor"], ["一歩ふみこんで、大きく回る|steps in and makes one wide turn"], {
			look: "動きやすい黒い服|simple black dance clothes",
			big: true
		}),
		who("dj", "DJ", "the DJ", "DJ ラッパー MC ビートメイカー rapper", ["ターンテーブルの上で、光が回る|light circles on a turntable"], ["片手を上げて、次の音を待つ|raises one hand and waits for the drop"], { look: "大きめのパーカー、キャップ|an oversized hoodie and a cap" }),
		who("detective", "探偵", "the detective", "探偵 刑事 名探偵 スパイ 警察 detective spy", ["壁の地図に、赤い糸が張られている|red thread is stretched over a map on the wall", "机の上に、虫めがねと手帳が置いてある|a magnifying glass and a notebook lie on the desk"], ["手帳を閉じて、ゆっくり顔を上げる|closes the notebook and slowly looks up", "帽子のつばを、指で少し下げる|lowers the brim of the hat with a finger"], { look: "トレンチコート、中折れ帽|a trench coat and a fedora" }),
		who("thief", "怪盗", "the phantom thief", "怪盗 泥棒 盗賊 ギャング マフィア 殺し屋 犯人 thief", ["ショーケースの中に、カードが一枚だけ残っている|only a single card remains in the display case"], ["マントをひるがえし、屋根のふちに立つ|stands on the roof edge, cape swirling"], { look: "黒いマント、白い手袋|a black cape and white gloves" }),
		who("princess", "お姫さま", "the princess", "お姫様 お姫さま 姫 プリンセス 女王 王女 シンデレラ 人魚姫 白雪姫 princess queen", ["長い階段に、くつが片方残っている|one shoe is left on the long stairs"], ["ドレスのすそを持ち上げて、階段をかけ下りる|lifts the hem and runs down the stairs"], { look: "淡い色のドレス、小さな冠|a pale dress and a small crown" }),
		who("prince", "王子", "the prince", "王子様 王子さま 王子 騎士 ナイト 勇者 ヒーロー 英雄 戦士 魔王 prince knight hero", ["壁に、古い盾がかけられている|an old shield hangs on the wall"], ["マントをはらって、前へ出る|sweeps back the cape and steps forward"], { look: "紺のマント、銀の飾り|a navy cape with silver fittings" }),
		who("witch", "魔女", "the witch", "魔女 魔法使い 魔法少女 魔術師 占い師 witch wizard", ["大なべの湯気が、色を変えながらのぼる|steam rises from a cauldron, changing color", "ほうきが、壁に立てかけてある|a broom leans against the wall"], ["指先に、小さな光をともす|lights a small glow at the fingertip", "とんがり帽子をかぶり直して、片目をつぶる|adjusts the pointed hat and winks"], { look: "黒いとんがり帽子、長いローブ|a black pointed hat and a long robe" }),
		who("pirate", "海賊", "the pirate", "海賊 船長 pirate captain", ["黒い旗が、風の中で大きくはためく|a black flag snaps in the wind"], ["船の先に足をかけ、行く先を指さす|puts a foot on the bow and points ahead"], { look: "革のコート、三角の帽子|a leather coat and a tricorn hat" }),
		who("sailor", "船乗り", "the sailor", "船乗り 水兵 水夫 sailor", ["太いロープが、きれいに巻いて置いてある|a thick rope lies neatly coiled"], ["額に手をかざして、遠くを見る|shades the eyes with one hand and looks far away"], { look: "紺色の厚い上着、毛糸の帽子|a thick navy jacket and a knit cap" }),
		who("teamcaptain", "キャプテン", "the team captain", "キャプテン 主将 team_captain", ["ベンチに、そろいのタオルがならぶ|matching towels line the bench"], ["両手をたたいて、声を出す|claps both hands and calls out"], { look: "腕に印を巻いたユニフォーム|a team uniform with an armband" }),
		who("clown", "ピエロ", "the clown", "ピエロ 道化師 道化 クラウン 手品師 マジシャン clown magician", ["玉乗りの玉が、だれも乗せずに転がる|a circus ball rolls with no one on it", "化粧台に、赤い鼻がひとつ置いてある|a red nose sits on the dressing table"], ["笑った顔のまま、動きを止める|freezes with the smile still on", "赤い鼻を、片手で外す|takes off the red nose with one hand"], { look: "白い化粧、しま模様の衣装|white face paint and a striped costume" }),
		who("samurai", "侍", "the samurai", "女侍 女剣士 侍 武士 忍者 浪人 剣士 花魁 舞妓 芸者 samurai ninja", ["障子に、松の影がゆれる|the shadow of a pine sways on the paper screen"], ["刀の柄に手をかけて、静かに止まる|rests a hand on the sword hilt and stands still"], { look: "黒い着物、束ねた髪|a black kimono, hair tied back" }),
		who("crowd", "人々", "the crowd", "人混み 人ごみ 雑踏 群衆 行進 大勢 みんな 観客 crowd", ["たくさんの影が、同じ向きに流れていく|many shadows stream in the same direction"], ["いっせいに、空を見上げる|look up at the sky all together"], {
			partner: true,
			plural: true
		}),
		being("ghost", "おばけ", "the ghost", "おばけ お化け 幽霊 ゴースト 亡霊 ゾンビ 妖怪 鬼 ghost", ["だれもいない廊下で、灯りが順に消える|the lights go out one by one in an empty hall"], ["壁を抜けて、ふわりと出てくる|drifts out through the wall"], {
			time: "night",
			look: "うすく透ける白い姿|a faintly transparent white figure"
		}),
		being("vampire", "吸血鬼", "the vampire", "吸血鬼 ヴァンパイア バンパイア ドラキュラ vampire", ["赤い月の前を、コウモリが横切る|a bat crosses in front of the red moon"], ["マントを広げて、窓辺に降り立つ|lands by the window with the cape spread"], {
			time: "night",
			look: "黒いマント、青白い顔|a black cape and a pale face"
		}),
		being("angel", "天使", "the angel", "天使 女神 神様 妖精 精霊 angel fairy", ["光の中を、白い羽根がいくつも落ちてくる|white feathers fall through the light"], ["白い翼をたたんで、そっと降りる|folds the white wings and lands softly"], { look: "白い服、小さな翼|white clothes and small wings" }),
		being("devil", "悪魔", "the demon", "悪魔 デビル 小悪魔 死神 堕天使 サキュバス devil demon", ["床に、角のある影がのびる|a horned shadow stretches over the floor"], ["指を鳴らして、にやりと笑う|snaps the fingers and grins"], {
			time: "night",
			look: "黒い服、小さな角|black clothes and small horns"
		}),
		being("mermaid", "人魚", "the mermaid", "人魚 マーメイド セイレーン mermaid", ["うろこの光が、深い水の中で消える|a glint of scales vanishes in deep water"], ["尾びれをひとふりして、光へのぼる|flicks the tail once and rises to the light"], { look: "青緑の尾びれ、長い髪|a blue-green tail and long hair" }),
		being("robot", "ロボット", "the robot", "ロボット アンドロイド サイボーグ 機械人形 機械の体 robot android", ["胸の小さなランプが、ゆっくり明滅する|a small lamp on a metal chest slowly blinks"], ["首をかしげて、手のひらを見る|tilts the head and looks at the open palm"], { look: "白い金属の体、丸い目の光|a white metal body with round glowing eyes" }),
		being("alien", "宇宙人", "the alien", "宇宙人 エイリアン 異星人 火星人 alien", ["丸い光が、地面にゆっくり降りる|a round light slowly lands on the ground"], ["長い指でピースサインを出す|makes a peace sign with long fingers", "大きな目をぱちりとさせて、首をかしげる|blinks the big eyes and tilts the head"], { look: "緑の肌、大きな黒い目|green skin and big black eyes" }),
		being("dragon", "竜", "the dragon", "ドラゴン 竜 龍 怪獣 恐竜 モンスター 怪物 dragon monster", ["大きな影が、山の上を横切る|a huge shadow passes over the mountains"], ["翼を広げて、雲を突き抜ける|spreads its wings and bursts through the clouds"], {
			big: true,
			look: "青いうろこ、大きな翼|blue scales and great wings"
		}),
		being("cat", "猫", "the cat", "黒猫 白猫 野良猫 子猫 ネコ ねこ にゃんこ 猫 cat", ["塀の上を、猫がしっぽを立てて歩く|a cat walks along the wall with its tail up", "日なたで、猫が大きくのびをする|a cat stretches in a patch of sun"], ["しっぽをぴんと立てて、先を歩く|walks ahead with the tail straight up", "首をかしげて、こちらをじっと見る|tilts the head and stares"], { look: "茶トラの毛、青い首輪|orange tabby fur and a blue collar" }),
		being("dog", "犬", "the dog", "子犬 愛犬 わんこ イヌ いぬ 犬 忠犬 dog puppy", ["犬が、玄関の前でじっと待っている|a dog waits quietly at the front door"], ["しっぽをふって、かけよってくる|runs up with its tail wagging"], { look: "茶色い毛、赤い首輪|brown fur and a red collar" }),
		being("rabbit", "うさぎ", "the rabbit", "うさぎ ウサギ 兎 ねずみ ネズミ リス りす ハムスター rabbit", ["草のあいだから、長い耳だけが出ている|only long ears show above the grass"], ["耳をぴくっとさせて、とびはねる|twitches the ears and hops away"], { look: "白い毛、長い耳|white fur and long ears" }),
		being("bear", "くま", "the bear", "クマ くま 熊 たぬき タヌキ パンダ bear", ["切り株の横に、大きな足跡が残っている|big paw prints are left beside a tree stump"], ["大きな体で、よいしょと座る|sits down with a heavy plop"], { look: "茶色い毛、丸い耳|brown fur and round ears" }),
		being("animals", "動物たち", "the forest animals", "森の動物たち 森の動物 動物たち どうぶつたち どうぶつ 動物 animals", ["木のかげから、丸い耳がいくつものぞく|round ears peek out from behind the trees", "切り株のテーブルに、小さなお皿が並ぶ|little plates line up on a tree-stump table"], ["列になって、順番に出てくる|come out one after another in a line"], {
			partner: true,
			plural: true,
			look: "うさぎ・くま・きつね・りす|a rabbit, a bear, a fox and a squirrel"
		}),
		being("fox", "きつね", "the fox", "きつね キツネ 狐 狼 オオカミ おおかみ fox wolf", ["鳥居の下を、きつねの影が横切る|the shadow of a fox crosses under the torii"], ["ふり返って、ついて来いと目で言う|looks back as if saying follow me"], { look: "金茶色の毛、太いしっぽ|golden-brown fur and a thick tail" }),
		being("lion", "ライオン", "the lion", "ライオン 虎 トラ 獅子 豹 百獣 馬 ペガサス 鹿 lion tiger horse", ["草原に、たてがみの影が立つ|the shadow of a mane stands on the plain"], ["たてがみを風になびかせて、立つ|stands with its mane in the wind"], {
			look: "金色のたてがみ|a golden mane",
			big: true
		}),
		being("birds", "鳥", "the birds", "小鳥 渡り鳥 白鳥 つばめ ツバメ 燕 カラス 烏 鴉 すずめ スズメ ハト 鳩 フクロウ ペンギン 鳥 bird crow", ["鳥の群れが、いっせいに飛び立つ|a flock of birds takes off all at once", "電線の上に、鳥が一羽だけ残る|a single bird stays on the power line"], ["羽を広げて、風に乗る|spreads its wings and rides the wind"], { look: "青い羽|blue feathers" }),
		being("gull", "カモメ", "the seagull", "カモメ かもめ 海鳥 ウミネコ seagull", ["カモメが、風に乗ってその場に浮かぶ|a seagull hangs in place on the wind"], ["翼を広げて、海の上をすべる|glides over the sea with its wings spread"], { look: "白い羽、灰色の翼|white feathers and gray wings" }),
		being("butterfly", "蝶", "the butterfly", "蝶々 ちょうちょ バタフライ 蝶 アゲハ 蛾 てんとう虫 butterfly", ["蝶が、花から花へゆっくり移る|a butterfly moves slowly from flower to flower"], ["羽を開いて、光の中へ飛び立つ|opens its wings and flies into the light"], { look: "青く光る羽|shining blue wings" }),
		being("firefly", "蛍", "the fireflies", "ホタル ほたる 蛍 firefly", ["n:草の上で、小さな光がついて消える|small lights go on and off above the grass"], ["光りながら、ゆっくりのぼっていく|rises slowly, glowing"], {
			time: "night",
			look: "小さな緑の光|a tiny green light"
		}),
		being("cicada", "セミ", "the cicada", "蝉 セミ せみ 蝉時雨 トンボ とんぼ 赤とんぼ 鈴虫 コオロギ カブトムシ cicada", ["木の幹に、セミのぬけがらが残っている|a cicada shell clings to the tree trunk", "赤とんぼが、草の先に止まる|a red dragonfly rests on the tip of the grass"], ["羽をふるわせて、飛び立つ|trembles its wings and takes off"], { look: "すきとおった羽|clear wings" }),
		being("fishes", "魚", "the fish", "金魚 熱帯魚 さかな 魚 クマノミ fish goldfish", ["赤い魚が一匹、水の中で向きを変える|one red fish turns in the water"], ["ひれを広げて、ゆっくり回る|spreads its fins and turns slowly"], { look: "赤い尾びれ|a red tail fin" }),
		being("whale", "くじら", "the whale", "クジラ くじら 鯨 イルカ いるか シャチ サメ whale dolphin", ["大きなくじらの影が、頭の上を通りすぎる|the shadow of a great whale passes overhead"], ["水面をやぶって、大きくはねる|breaks the surface in a great leap"], {
			look: "紺色の大きな体|a huge dark-blue body",
			big: true
		}),
		being("jellyfish", "くらげ", "the jellyfish", "くらげ クラゲ 海月 jellyfish", ["くらげが、光りながらゆっくり開いて閉じる|a glowing jellyfish slowly opens and closes"], ["かさをふくらませて、上へのぼる|swells its bell and drifts upward"], { look: "青白く透ける体|a pale transparent body" })
	];
	//#endregion
	//#region src/features/tools/mv-idea/lib/motifs.ts
	/**
	* 言葉 → 映像の素の辞書。
	* 曲の説明や歌詞に出てくる言葉から、場所・小道具・人物・天気・時間・動作を拾うために使う。
	* 中身は motifData/ に種類ごとに分けて置く。
	*/
	const MOTIFS = [
		...PLACES,
		...PROPS,
		...PEOPLE,
		...NATURE,
		...ACTS,
		...MORE
	];
	const BY_ID = new Map(MOTIFS.map((m) => [m.id, m]));
	function motifById(id) {
		return BY_ID.get(id);
	}
	/** 長い言葉から先に当てる。「港町の灯台」の「灯台」を「灯」が横取りしないように */
	const KEY_TABLE = MOTIFS.flatMap((m) => m.keys.map((key) => ({
		key,
		motif: m
	}))).filter((e) => e.key.length > 0).sort((a, b) => b.key.length - a.key.length);
	const isKanji = (c) => /[一-龯々〆ヶ]/.test(c);
	const isKatakana = (c) => /[ァ-ヴー]/.test(c);
	const isHiragana = (c) => /[ぁ-ん]/.test(c);
	const isAscii = (c) => /[A-Za-z0-9]/.test(c);
	/** ひらがなの短い言葉の前後に来てよい助詞。「ねころぶ」の「ねこ」などを拾わないため */
	const PARTICLE_BEFORE = "のをとがはにもやで";
	const PARTICLE_AFTER = "がはをのにとでもへやたちさ";
	/** 前後の文字を見て、別の言葉の一部になっていないかを確かめる */
	function standsAlone(text, at, key) {
		const before = text[at - 1] ?? "";
		const after = text[at + key.length] ?? "";
		if (/^[\x20-\x7e]+$/.test(key)) return !isAscii(before) && !isAscii(after);
		if (key.length === 1) {
			if (isKanji(key)) {
				if (isKanji(before) || isKanji(after)) return false;
				if (key === "風" && (isKatakana(before) || isAscii(before) || before === "い")) return false;
				return true;
			}
			return false;
		}
		if ([...key].every(isKatakana)) return key.length >= 4 || !isKatakana(before) && !isKatakana(after);
		if ([...key].every(isHiragana)) {
			if (text.startsWith(key, at + key.length)) return false;
			if (key.length >= 4) return true;
			if (before && isHiragana(before) && !PARTICLE_BEFORE.includes(before)) return false;
			if (key.length === 2 && after && isHiragana(after) && !PARTICLE_AFTER.includes(after)) return false;
		}
		return true;
	}
	/** 別の言葉の中に、辞書の言葉がまるごと入っているもの（「短パン」は焼きたてのパンではない） */
	const OTHER_WORDS = /短パン|海パン|綿パン|バタフライピー|ラジオ体操|見舞い?|振る舞い?|仕舞い?|かけら(?=れ|せ)|段ボール|ダンボール/g;
	/** 舞うのが自然の物なら、人の踊りではない（「雪が舞う」「桜の舞う」「舞う花びら」） */
	const FLUTTERS = "雪|桜|さくら|サクラ|花|花びら|花吹雪|葉|落ち葉|木の葉|紙|紙片|砂|羽|羽根|蝶|ちょう|ちょうちょ|ほこり|灰|火の粉|光|風|塵|綿毛|シャボン玉|鳥";
	const FLUTTER_BEFORE = new RegExp(`(${FLUTTERS})たち?$|(${FLUTTERS})$`);
	const FLUTTER_AFTER = new RegExp(`^(${FLUTTERS})`);
	function flutters(text, at, key) {
		if (!/^舞[ういっえ]/.test(key)) return false;
		const clause = text.slice(Math.max(0, at - 20), at).split(/[、。,.\n\s]/).pop() ?? "";
		const subject = clause.match(/^(.*)[がはもの][^がはもの]*$/)?.[1] ?? clause;
		return FLUTTER_BEFORE.test(subject) || FLUTTER_AFTER.test(text.slice(at + key.length));
	}
	/** 「女騎士」「若侍」の、立場の前につく1字 */
	const PERSON_PREFIX = /(?:^|[^一-龯々])([女男若老新])$/;
	/** 「海のない街」のように、無いと書かれているもの */
	const ABSENT = /^(の|が|は|も)?(ない|無い|無き|なき)/;
	/** 「教室に行けない」「故郷へ帰れない」のように、いまはいない場所だと分かる言い方 */
	const OUT_OF_REACH = /^(の中)?(に|へ|には|へは|まで)?(は|も)?(もう|まだ)?(行け|行か|入れ|入ら|戻れ|戻ら|帰れ|帰ら|通え|通わ|いられ|いなく|出られ|たどり着け|着け|近づけ)(ない|なかった|なく|ず|ません)/;
	/** 文の中の言葉を辞書と突き合わせる。長い言葉が使った文字は、短い言葉では使わない */
	function matchMotifs(text) {
		const source = String(text ?? "");
		const lower = source.toLowerCase();
		const used = new Uint8Array(source.length);
		const out = [];
		for (const m of source.matchAll(OTHER_WORDS)) used.fill(1, m.index, m.index + m[0].length);
		for (const { key, motif } of KEY_TABLE) {
			const needle = key.toLowerCase();
			let at = lower.indexOf(needle);
			while (at !== -1) {
				let free = true;
				for (let i = at; i < at + needle.length; i++) if (used[i]) {
					free = false;
					break;
				}
				const alone = standsAlone(source, at, key) || motif.kind === "who" && key.length === 1 && PERSON_PREFIX.test(source.slice(Math.max(0, at - 2), at)) && !isKanji(source[at + 1] ?? "");
				if (free && alone && !flutters(source, at, key)) {
					for (let i = at; i < at + needle.length; i++) used[i] = 1;
					out.push({
						motif,
						word: source.slice(at, at + needle.length),
						index: at,
						absent: ABSENT.test(source.slice(at + needle.length, at + needle.length + 4)) || motif.kind === "place" && OUT_OF_REACH.test(source.slice(at + needle.length, at + needle.length + 14))
					});
				}
				at = lower.indexOf(needle, at + 1);
			}
		}
		return out.sort((a, b) => a.index - b.index);
	}
	//#endregion
	//#region src/features/tools/mv-idea/lib/story/inflect.ts
	/** あ・い・う・え・お段 */
	const ROWS = {
		う: "わいうえお",
		く: "かきくけこ",
		ぐ: "がぎぐげご",
		す: "さしすせそ",
		つ: "たちつてと",
		ぬ: "なにぬねの",
		ぶ: "ばびぶべぼ",
		む: "まみむめも",
		る: "らりるれろ"
	};
	const GODAN_ENDS = Object.keys(ROWS);
	const TE = {
		う: "って",
		つ: "って",
		る: "って",
		く: "いて",
		ぐ: "いで",
		す: "して",
		ぬ: "んで",
		ぶ: "んで",
		む: "んで"
	};
	const I_ROW = /[いきぎしじちにひびみり]$/;
	const E_ROW = /[えけげせぜてでねへべめれ]$/;
	/** 「走る」のように、い・え段＋「る」でも五段で活用するもの（かなで書かれたとき） */
	const GODAN_RU = /(しゃべ|すべ|にぎ|はい|はし|ちぎ|ねじ|ひね|あせ|よこぎ|うらぎ|混じ|交じ)る$/;
	/** 漢字のすぐあとに「る」が付く、一段の動詞 */
	const ICHIDAN_KANJI = /[見着寝出得経似煮居診観]る$/;
	function classOf(plain) {
		if (plain.endsWith("する")) return "suru";
		if (/(^|[^ぁ-ん])来る$/.test(plain) || plain === "くる" || plain.endsWith("てくる")) return "kuru";
		if (!plain.endsWith("る")) return "godan";
		if (GODAN_RU.test(plain)) return "godan";
		if (ICHIDAN_KANJI.test(plain)) return "ichidan";
		const before = plain.slice(0, -1);
		return I_ROW.test(before) || E_ROW.test(before) ? "ichidan" : "godan";
	}
	function formsOf(plain, cls = classOf(plain)) {
		if (cls === "suru") {
			const s = plain.slice(0, -2);
			return {
				a: `${s}し`,
				i: `${s}し`,
				u: plain,
				e: `${s}すれ`,
				o: `${s}しよ`,
				te: `${s}して`,
				ta: `${s}した`
			};
		}
		if (cls === "kuru") {
			const s = plain.slice(0, -2);
			return plain.endsWith("来る") ? {
				a: `${s}来`,
				i: `${s}来`,
				u: plain,
				e: `${s}来れ`,
				o: `${s}来よ`,
				te: `${s}来て`,
				ta: `${s}来た`
			} : {
				a: `${s}こ`,
				i: `${s}き`,
				u: plain,
				e: `${s}くれ`,
				o: `${s}こよ`,
				te: `${s}きて`,
				ta: `${s}きた`
			};
		}
		const stem = plain.slice(0, -1);
		if (cls === "ichidan") return {
			a: stem,
			i: stem,
			u: plain,
			e: `${stem}れ`,
			o: `${stem}よ`,
			te: `${stem}て`,
			ta: `${stem}た`
		};
		const row = ROWS[plain.slice(-1)];
		if (!row) return {
			a: plain,
			i: plain,
			u: plain,
			e: plain,
			o: plain,
			te: plain,
			ta: plain
		};
		const te = /(行|^い|てい)く$/.test(plain) ? "って" : TE[plain.slice(-1)];
		return {
			a: stem + row[0],
			i: stem + row[1],
			u: plain,
			e: stem + row[3],
			o: stem + row[4],
			te: stem + te,
			ta: stem + te.replace(/て$/, "た").replace(/で$/, "だ")
		};
	}
	/** 「て」のうしろに付いて、意味を少しだけ変える言葉 */
	const AFTER_TE = /^(は|も)?(いる|いた|いて|いない|いなかった|いく|いった|いって|いき|ゆく|ゆき|くる|きた|きて|こない|こなかった|来ない|来なかった|くれない|くれなかった|くれる|くれた|くれて|くれ|もらう|もらった|もらい|もらって|あげる|あげた|しまう|しまった|しまい|しまって|おく|おいた|みる|みた|みて|ある|あった|来る|来た|来て|行く|行った|行って|行き|ほしい|ください|る|た)/;
	/** 文を次へつなぐ言葉 */
	const LINKS = /^(とき|と(?![きもい])|なら|から|ので|のに|のを|のが|のは|のも|ことを|ことが|ことに|けれども|けれど|けど|が(?=[、\s])|し(?=[、\s])|まま|たびに|たび|ほど|まで|ために|ため|ように|ような|ころ|あいだ|うちに|だろう|でしょう|です|のだ|んだ|よ(?=$|[、。\s])|ね(?=$|[、。\s])|だけ)/;
	const NONE = {
		neg: false,
		passive: false,
		going: false
	};
	function linked(text, end, form, extra = {}) {
		const link = text.slice(end).match(LINKS)?.[0] ?? "";
		const next = link === "と" || link === "なら" || link.startsWith("たび") ? "cond" : /^(ため|ために|ように|まで)$/.test(link) ? "purpose" : /^(から|ので|のに|けれども|けれど|けど|が|し|まま)$/.test(link) ? "te" : form;
		return {
			...NONE,
			end: end + link.length,
			form: next,
			link,
			...extra
		};
	}
	/** 動詞のうしろに付いて、続ける・始めるなどの意味をそえる動詞 */
	const HELPERS = [
		"続ける",
		"つづける",
		"始める",
		"はじめる",
		"終える",
		"終わる",
		"合う",
		"あう",
		"切る",
		"きる",
		"抜く",
		"ぬく",
		"直す",
		"なおす",
		"かける",
		"すぎる",
		"過ぎる",
		"まくる"
	];
	/** text の at から、その動詞が（どの活用でも）書かれていれば読む。いちばん長く読めたものを返す */
	function readConjugation(text, at, plain, cls = classOf(plain), depth = 0) {
		const f = formsOf(plain, cls);
		const rest = text.slice(at);
		const out = [];
		const has = (s) => rest.startsWith(s);
		if (has(f.te)) {
			let end = at + f.te.length;
			let form = "te";
			let going = false;
			let neg = false;
			if (depth === 0 ? text.slice(end).match(/^もら(?=[うっい])/) : null) {
				const r = readConjugation(text, end, "もらう", "godan", 1);
				if (r) out.push({
					...r,
					passive: true
				});
			}
			for (let i = 0; i < 3; i++) {
				const aux = text.slice(end).match(AFTER_TE);
				if (!aux) break;
				const word = aux[2];
				if ((word === "る" || word === "た") && /^[ぁ-ん]/.test(text.slice(end + aux[0].length)) && !LINKS.test(text.slice(end + aux[0].length))) break;
				end += aux[0].length;
				if (/^(い(る|た|て|ない|なかった)|る|た)$/.test(word)) going = true;
				if (/ない|なかった/.test(word)) neg = true;
				if (/^(ほしい|ください)$/.test(word)) {
					form = "wish";
					break;
				}
				form = word.endsWith("て") ? "te" : /(た)$/.test(word) ? "past" : word.endsWith("ない") ? "plain" : /[きいれ]$/.test(word) ? "stem" : "plain";
				if (form !== "te") break;
			}
			const nai = neg && !going ? text.slice(at, end).replace(/なかった$/, "ない") : void 0;
			out.push(form === "plain" || form === "past" ? linked(text, end, form, {
				going,
				neg,
				...nai ? { nai } : {}
			}) : {
				...NONE,
				end,
				form,
				link: "",
				going,
				neg
			});
		}
		if (has(f.ta)) {
			const end = at + f.ta.length;
			const more = text.slice(end).match(/^(ら|り)/)?.[0];
			if (more) out.push({
				...NONE,
				end: end + 1,
				form: more === "ら" ? "cond" : "te",
				link: more
			});
			else out.push(linked(text, end, "past"));
		}
		if (has(f.u)) out.push(linked(text, at + f.u.length, "plain"));
		const neg = f.a !== f.i || cls !== "godan" ? rest.slice(f.a.length).match(/^(なくな(って|った|る|り)|なかった|ないで|ない|なくて|なく|ずに|ず|ぬ)/)?.[0] : void 0;
		if (neg && has(f.a)) {
			const end = at + f.a.length + neg.length;
			const nai = `${f.a}${neg.startsWith("なくな") ? "なくなる" : "ない"}`;
			const plea = neg === "ないで" && /^($|[。!！?？\n「」『』]|と)/.test(text.slice(end));
			out.push(/^(ない|なかった|ぬ|なくなった|なくなる)$/.test(neg) ? linked(text, end, "plain", {
				neg: true,
				nai
			}) : {
				...NONE,
				end,
				form: plea ? "wish" : "te",
				link: "",
				neg: true,
				nai
			});
		}
		if (has(f.i)) {
			const end = at + f.i.length;
			const aux = text.slice(end).match(/^(ながらも|ながら|つつ|たい|たくて|たかった|たがる|ました|ます|ませんか|ません|そうに|そうな)/)?.[0];
			if (aux) {
				const form = /^(ながら|つつ)/.test(aux) ? "while" : aux.startsWith("た") ? "wish" : aux === "ました" ? "past" : "plain";
				if (aux === "ました" || aux === "ます") out.push(linked(text, end + aux.length, form));
				else out.push({
					...NONE,
					end: end + aux.length,
					form,
					link: "",
					neg: aux === "ません"
				});
			} else if (/^に(行|い[くっき]|来|く|出か|向か|帰|戻|もど)|^に、?[^、。\n]{1,10}?(へ|に|まで|を)(行|向か|来|登|のぼ|走|駆|出|入|忍|戻|帰|旅|飛|乗|急|通|越|渡)/.test(text.slice(end))) out.push({
				...NONE,
				end: end + 1,
				form: "purpose",
				link: "に"
			});
			else if (/^($|[、。,.!！?？\s\u3000])/.test(text.slice(end)) && f.i.length >= 2) out.push({
				...NONE,
				end,
				form: "stem",
				link: ""
			});
		}
		const helper = depth === 0 && has(f.i) ? HELPERS.find((h) => text.startsWith(h.slice(0, -1), at + f.i.length)) : void 0;
		if (helper) {
			const h = readConjugation(text, at + f.i.length, helper, classOf(helper), 1);
			if (h) out.push(h);
		}
		if (has(`${f.e}ば`)) out.push({
			...NONE,
			end: at + f.e.length + 1,
			form: "cond",
			link: "ば"
		});
		const trying = has(`${f.o}う`) ? text.slice(at + f.o.length + 1).match(/^と(しても|して|する|した|し(?=[、。]))/)?.[0] : void 0;
		if (trying) out.push({
			...NONE,
			end: at + f.o.length + 1 + trying.length,
			form: /して|し$/.test(trying) ? "te" : "plain",
			link: "",
			trying: true
		});
		if (has(`${f.o}う`)) out.push({
			...NONE,
			end: at + f.o.length + 1,
			form: "will",
			link: ""
		});
		if (depth === 0) {
			const p = readConjugation(text, at, cls === "godan" ? `${f.a}れる` : cls === "suru" ? `${f.u.slice(0, -2)}される` : `${f.a}られる`, "ichidan", 1);
			if (p) out.push({
				...p,
				passive: true
			});
			if (cls === "godan") {
				const can = readConjugation(text, at, `${f.e}る`, "ichidan", 1);
				if (can) out.push(can);
			}
			if (cls === "suru" && plain.length > 2) {
				const can = readConjugation(text, at, `${plain.slice(0, -2)}できる`, "ichidan", 1);
				if (can) out.push(can);
			}
		}
		return out.sort((a, b) => b.end - a.end)[0] ?? null;
	}
	/** 「持って」は持つ、「買って」は買う。漢字で、どの行の動詞かを決める */
	const TSU = /[持待立勝打育放保断]$/;
	const U = /[会買使歌思言払洗笑習誘吸失救拾追負迷奪願祝養酔漂向違叶合舞縫這狙装救競繕覆問祓疑伺慕纏]$/;
	const BU = /[飛遊呼選運並結学喜叫転浮忍及尊]$/;
	const MU = /[飲読住休込進包盗噛刻踏編摘悩苦望悲沈畳囲歩積摑掴拒臨阻頼憎睨含膨緩]$/;
	/** 辞書に無い動詞の、もとの形を推測する。読めなければ null */
	function guessVerb(text, at, startsNoun) {
		const run = text.slice(at).match(/^[一-龯々]{1,4}/)?.[0];
		const kata = text.slice(at).match(/^[ァ-ヴー]{2,10}/)?.[0];
		const ok = (r) => {
			if (!r) return false;
			const next = text[r.end] ?? "";
			return next === "" || !/[ぁ-ん]/.test(next) || startsNoun(r.end);
		};
		const tryPlain = (plain, cls) => {
			const reading = readConjugation(text, at, plain, cls);
			return ok(reading) ? {
				plain,
				reading
			} : null;
		};
		const noun = kata ?? (run && run.length >= 2 ? run : "");
		if (noun) {
			const hit = tryPlain(`${noun}する`);
			if (hit) return hit;
		}
		if (!run || run.length > 2) return null;
		const tail = text.slice(at + run.length).match(/^[ぁ-ん]{0,3}/)?.[0] ?? "";
		const found = [];
		for (let n = 0; n <= Math.min(2, tail.length); n++) {
			const stem = run + tail.slice(0, n);
			if (n > 0 && /^[がはをもとのだ]/.test(tail) && !/^[上下曲転広繋拡挙塞仕]が/.test(stem)) break;
			const last = stem.slice(-1);
			if (n > 0 && !/^[にでへ]$/.test(tail.slice(0, n)) && (I_ROW.test(last) || E_ROW.test(last))) {
				const hit = tryPlain(`${stem}る`, "ichidan");
				if (hit) found.push({
					...hit,
					rank: n - .5
				});
			}
			if (n === 0 && ICHIDAN_KANJI.test(`${stem}る`)) {
				const hit = tryPlain(`${stem}る`, "ichidan");
				if (hit) found.push({
					...hit,
					rank: -1
				});
			}
			for (const c of GODAN_ENDS) {
				if (c === "ぬ") continue;
				if (n > 0 && c === "る" && (I_ROW.test(last) || E_ROW.test(last))) continue;
				const hit = tryPlain(stem + c, "godan");
				if (!hit) continue;
				if (c === "う" && hit.reading.form === "stem") continue;
				const doubt = text.startsWith("っ", at + stem.length) ? c === "つ" ? TSU.test(stem) ? 0 : 3 : c === "う" ? U.test(stem) ? 0 : 2 : 1 : text.startsWith("ん", at + stem.length) ? c === "ぶ" ? BU.test(stem) ? 0 : 2 : c === "む" ? MU.test(stem) ? 0 : 1 : 3 : 0;
				const can = E_ROW.test(text[at + stem.length] ?? "") && !text.startsWith("ば", at + stem.length + 1) ? 1 : 0;
				found.push({
					...hit,
					rank: n + doubt * .1 + can
				});
			}
		}
		if (run) {
			const doing = tryPlain(`${run}をする`);
			if (doing) return doing;
		}
		const best = found.sort((a, b) => a.rank - b.rank || b.reading.end - a.reading.end)[0];
		return best ? {
			plain: best.plain,
			reading: best.reading
		} : null;
	}
	//#endregion
	//#region src/features/tools/mv-idea/lib/story/lexicon.ts
	/**
	* 名詞とその前につく言葉の、日本語と英語。
	* 映像の辞書（motifData）は「娘・息子・我が子」を1つの「赤ちゃん」にまとめているので、
	* できごとの英語をそこから作ると、別の人になってしまう。言葉ごとに言い分けるものを、ここに置く。
	*/
	const pairs = (source) => Object.fromEntries(source.trim().split(/\s*[\n;]\s*/).filter(Boolean).map((x) => {
		const at = x.lastIndexOf("=");
		return x.slice(0, at).split(" ").map((w) => [w, x.slice(at + 1)]);
	}).flat());
	/** 人と生きもの */
	const PEOPLE_EN = pairs(`
潜水士 ダイバー=the diver; スケボー少年=the skateboarding boy; ロックスター=the rock star; 
部下=the junior employee; 同僚=the coworker; 大家=the landlord; 隊長=the captain of the squad; 木こり=the woodcutter; 鍛冶屋=the blacksmith; 殿様=the feudal lord; 羊飼い=the shepherd; 神父=the priest; 修道女=the nun; 看守=the prison guard; 裁判官=the judge; 審判=the referee; 園児=the kindergarten child
娘=the daughter; 息子=the son; 子=the kid; 兵士=the soldier; 敵の兵士=the enemy soldier; 少年探偵=the boy detective; 少女探偵=the girl detective; 花火師=the fireworks maker; 清掃員=the cleaner; 敵=the enemy; バンドマン=the musician; 赤ずきん=Little Red Riding Hood; 運転手=the driver; 我が子=the child; 孫娘=the granddaughter; 兄 お兄さん お兄ちゃん=the older brother; 姉 お姉さん お姉ちゃん=the older sister; 弟=the younger brother; 妹=the younger sister
幼なじみ 幼馴染=the childhood friend; 親友=the best friend; 同級生 クラスメイト=the classmate; 仲間=the companions; 相棒=the partner; 戦友=the comrade; 彼氏=the boyfriend; 元カレ=the ex-boyfriend; 元カノ=the ex-girlfriend; 恋人=the lover; 初恋の人=the first love; 好きな人=the one they love
彼=the young man; 彼女=the young woman; 人 あの人=the stranger; 飼い主=the owner; 夫 旦那=the husband; 妻 嫁=the wife; 花嫁 新婦=the bride; 新郎=the groom; 兄弟=the brothers; 姉妹=the sisters; 双子=the twins; 夫婦=the married couple; 老夫婦=the elderly couple; 親子=the parent and child; 家族=the family; 迷子=the lost child
高校生=the high school student; 男子高校生=the high school boy; 女子高生 女子校生=the high school girl; 中学生=the middle school student; 小学生=the schoolchild; 大学生=the college student; 受験生=the exam student; 先輩=the older student; 後輩=the younger student; 転校生=the transfer student; 卒業生=the graduate; 先生 教師=the teacher; 部長=the club captain; 師匠=the master; 弟子=the apprentice
AI 人工知能=the AI; 双子の姉妹=the pair of twin sisters; 双子の兄弟=the pair of twin brothers; 酔っぱらい 酔っ払い=the tipsy man; おじさん おっちゃん=the middle-aged man; おばさん=the middle-aged woman; 怪人=the masked villain; 観客=the crowd; 老夫婦=the elderly couple; ファン=the fan; プロレスラー レスラー=the wrestler; マラソンランナー=the marathon runner; 博士=the professor; 客 お客さん=the customer; 人間=the human; 片思いの相手=the one they love; 別の人=the other person; アンドロイド=the android; 運び屋=the courier; 会社員 サラリーマン=the office worker; OL=the office worker; 上司=the boss; 新入社員=the new employee; 医者 医師=the doctor; 看護師 ナース=the nurse; 博士 科学者 研究者=the scientist; 刑事=the police detective; スパイ=the spy; 警察 警官 警察官=the police officer; 泥棒=the thief; 犯人=the culprit; ギャング マフィア=the gangster; 殺し屋=the hitman
女騎士=the female knight; 騎士 ナイト=the knight; 勇者 ヒーロー 英雄=the hero; 戦士=the warrior; 魔王=the demon king; 女王=the queen; 魔法使い=the wizard; 魔法少女=the magical girl; 占い師=the fortune teller; 女侍=the female samurai; 忍者=the ninja; 剣士 女剣士=the swordfighter; 舞妓 芸者=the geisha; 船長=the captain; 手品師 マジシャン=the magician
画家=the painter; 作家=the writer; 詩人=the poet; 漫画家=the manga artist; 漁師=the fisherman; 農夫=the farmer; パン職人=the baker; 職人=the craftsman; 店主 マスター=the shop owner; シェフ=the chef; 歌手 シンガー 歌姫=the singer; ギタリスト=the guitarist; ドラマー=the drummer; ラッパー=the rapper; バレリーナ=the ballerina; 踊り子=the dancer; レーサー=the racing driver; タクシー運転手=the taxi driver; 灯台守=the lighthouse keeper; 郵便配達員 配達員=the delivery worker; 郵便屋さん=the mail carrier; 駅員=the station attendant; 美容師=the hairdresser; 車掌=the conductor; 庭師=the gardener; 時計職人=the clockmaker; 人形師=the doll maker; 指揮者=the conductor; 投手 ピッチャー=the pitcher; 捕手 キャッチャー=the catcher; ボクサー=the boxer; ランナー=the runner; ライバル 宿敵 好敵手=the rival; 敵=the enemy; 登山家=the climber; 宇宙飛行士=the astronaut; 侍 武士=the samurai; 探偵=the detective; 怪盗=the phantom thief; 少年=the boy; 少女=the girl; 女性 女=the woman; 男性 男=the man; 祖母=the grandmother; 祖父=the grandfather; 母 お母さん 母親=the mother; 父 お父さん 父親=the father; 孫=the grandchild; 猫 ねこ ネコ=the cat; 犬 いぬ=the dog; 友達 友だち ともだち 友人=the friend; 子ども 子供 こども=the child; 女の子=the little girl; 男の子=the little boy; バンド仲間=the bandmates; 仲間たち=the friends; 監督 コーチ=the coach; 選手=the athlete; サンタ サンタクロース=Santa Claus
船乗り 水兵 水夫=the sailor; キャプテン 主将=the team captain; 生徒 学生=the student; 飛行士 パイロット=the pilot; 雪女=the snow spirit woman; 王子 王子様=the prince; 王女 王女様 姫 お姫様 プリンセス=the princess; 王様 国王=the king; ドラゴン 竜 龍=the dragon; 吸血鬼 ヴァンパイア バンパイア=the vampire; 人魚=the mermaid; 執事=the butler; メイド=the maid; 魔女=the witch; 天使=the angel; 悪魔=the devil; ピアニスト=the pianist; バイオリニスト ヴァイオリニスト=the violinist; ベーシスト=the bassist; ミュージシャン=the musician; 路上ミュージシャン ストリートミュージシャン=the street musician; シンガーソングライター=the singer-songwriter; ダンサー=the dancer; アイドル=the idol singer; 登山者=the climber; カップル=the couple; 旅人=the traveler; 村人=the villager; 店員=the shop clerk; 若者=the young person; 司書=the librarian; 海賊=the pirate; 盗賊=the bandit; 写真家 カメラマン=the photographer; 記者=the reporter; 消防士=the firefighter; 巫女=the shrine maiden; 巨人=the giant; 小人=the little dwarf; 転入生=the new student; 店長=the shop manager; 社長=the company president; 校長=the principal; 町の人 街の人=the townspeople
うさぎ ウサギ=the rabbit; いぬ=the dog; ねこ=the cat; くま=the bear; きつね=the fox; たぬき=the raccoon dog; りす=the squirrel; かえる カエル=the frog; ひつじ=the sheep;
黒猫=the black cat; 白猫=the white cat; 子猫=the kitten; 野良猫=the stray cat; 子犬=the puppy; 愛犬=the pet dog; 老犬=the old dog; 狼 オオカミ おおかみ=the wolf; 馬=the horse; 白馬=the white horse; 鹿=the deer; 虎 トラ=the tiger; 豹=the leopard; ペガサス=the pegasus; ねずみ ネズミ=the mouse; リス りす=the squirrel; ハムスター=the hamster; たぬき タヌキ=the raccoon dog; パンダ=the panda; ラクダ=the camel; 羊 ひつじ=the sheep; ペンギン=the penguin; フクロウ=the owl; カラス 烏=the crow; つばめ ツバメ 燕=the swallow; すずめ スズメ=the sparrow; 白鳥=the swan; 小鳥=the little bird; 渡り鳥=the migrating bird; 金魚=the goldfish; イルカ いるか=the dolphin; クジラ くじら 鯨=the whale; 怪獣=the giant monster; 恐竜=the dinosaur; モンスター 怪物=the monster; 妖精=the fairy; 女神=the goddess; 神様=the god; 鬼=the ogre; 妖怪=the yokai spirit; 幽霊 亡霊 ゴースト=the ghost; ゾンビ=the zombie; 死神=the grim reaper; 堕天使=the fallen angel; 青虫 毛虫 いもむし=the caterpillar; カブトムシ=the rhinoceros beetle; もぐら モグラ=the mole; アンドロイド=the android; 雪だるま=the snowman; おもちゃ=the toys; 人形=the doll; 老婆 おばあさん=the old woman; 老人 おじいさん=the old man; 群衆 観客=the crowd; みんな=everyone; ヒロイン=the heroine; 青年=the young man
`);
	/** 物・場所・景色 */
	const THINGS_EN = pairs(`
姿=the figure; 声援=cheers; 屋台=the food stall; 若いころ 若い頃=in their younger days; 控え室 控室 楽屋=the dressing room; 消しゴム=the eraser; 呪文=the spell; 舞台=the stage; 双子の姉=the twin older sister; 双子の妹=the twin younger sister; 双子の兄=the twin older brother; 双子の弟=the twin younger brother; 毛布=the blanket; 戦争=the war; 沖=the open sea; タイヤ=the tire; 朝日=the morning sun
初日の出=the first sunrise of the year; 首飾り=the necklace; 髪飾り=the hair ornament; 落書き=the doodles; 足跡=the footprints; 紙テープ=the paper streamers; 大合唱 合唱=the chorus; スネア=the snare drum; ソロ=the solo; 難破船=the wrecked ship; ヒール=the high heels; 暖炉=the fireplace; 絵=the painting; 本当のこと ほんとうのこと 真実=the truth; 黒板=the blackboard; 息=the breath; 灰=the ash; 人々=people; 礼=thanks; 待ち合わせ場所=the meeting place; 飾り=the ornament; 贈り物=the gift; 編み物=the knitting; 似顔絵=the portrait; 目覚まし時計=the alarm clock; 滑り台=the slide; 雪合戦=the snowball fight
街=the town; 町=the town; 村=the village; 都会=the big city; 世界=the world; 国=the land; 故郷 ふるさと=the hometown; 家=the house; 我が家=home; 空=the sky; 夜空=the night sky; 青空=the blue sky; 星=the stars; 満月=the full moon; 三日月=the crescent moon; 月明かり=the moonlight; 夕日 夕陽=the setting sun; 夕焼け=the sunset sky; 朝日=the morning sun; 朝焼け=the dawn sky; 日の出=the sunrise; 地平線=the horizon; 水平線=the sea horizon; 初雪=the first snow of the season; 粉雪=the powder snow; 雪だるま=the snowman; 雨粒=the raindrops; 雨音=the sound of rain; 雷=the lightning; 虹=the rainbow; 桜吹雪 花吹雪=the swirling cherry petals; 花びら=the petals; 花束=the bouquet; 種 種子=the seed; 芽=the sprout; 木=the tree; 大木 大樹=the great tree; 桜の木=the cherry tree; 葉=the leaves; 草=the grass; 波=the waves; 砂=the sand; 石=the stone; 岩=the rock; 坂道 坂=the slope; 道=the road; 帰り道=the way home; 通学路=the road to school; 線路=the railway tracks; 鳥居=the torii gate; 石段=the stone steps; 改札=the ticket gate; ホーム=the platform; ベンチ=the bench; ブランコ=the swing; 観覧車=the Ferris wheel; メリーゴーランド=the merry-go-round; 窓=the window; 扉 ドア=the door; 門=the gate; 屋根=the roof; 壁=the wall; 床=the floor; 天井=the ceiling; 机=the desk; テーブル=the table; ベッド=the bed; 棚=the shelf; 引き出し=the drawer; 冷蔵庫=the fridge; 鏡=the mirror
映画=the movie; 水筒=the canteen; 缶コーヒー=the canned coffee; 終バス 最終バス=the last bus; 舞台裏=the backstage area; 同窓会=the class reunion; ライブ=the concert; 35キロ地点=the 35 km mark; 満員電車=the packed train; ドラム缶=the oil drum; スラップベース=the bass; 授業=the class; 北=the north; 南=the south; 通信=the transmission; 地球=the Earth; 戦場=the battlefield; 頂上=the top; サンタ サンタクロース=Santa Claus; ペンライト=the glow stick; タオル=the towel; アルバム=the photo album; 隣 となり=their side; メール=the message; ヴァイオリン バイオリン=the violin; 財布=the wallet; もう一人の自分 もうひとりの自分=their other self; 未来の自分=their future self; 過去の自分 昔の自分=their past self; 心臓の音 鼓動=the heartbeat; 流れ星=the shooting star; 薬=the medicine; 段ボール箱 段ボール=the cardboard box; 飛行機=the airplane; 岸壁=the pier; 漁港=the fishing harbor; 花道=the walkway to the ring; 敵同士 敵どうし=enemies; 沿道=the roadside; 地球=the Earth; 現実=the real world; 返事=the reply; ひも 靴ひも=the shoelace; 高速 高速道路=the highway; たき火 焚き火=the campfire; ラスボス=the final boss; 音楽室=the music room; スタジオ=the studio; 銃=the gun; 髪=the hair; 荷物=the bags; 窓ぎわ 窓際=the window seat; おでん=the hot pot stew; 味噌汁 みそ汁=the miso soup; 弁当 お弁当=the lunch box;
玄関=the front entrance; 枕元=the bedside; 終電=the last train; 始発=the first train; 電車 列車=the train; 汽車=the steam train; 夜行列車 夜汽車=the night train; バス=the bus; 夜行バス=the night bus; 船=the ship; 舟=the small boat; ボート=the boat; 飛行機=the airplane; 飛行機雲=the vapor trail; 気球=the hot-air balloon; タクシー=the taxi; 助手席=the passenger seat; 宇宙船=the spaceship; ロケット=the rocket
手紙=the letter; お別れ さよなら さようなら 別れ=goodbye; ありがとう お礼=thanks; ラブレター=the love letter; 便せん 便箋=the letter paper; 封筒=the envelope; 日記=the diary; 楽譜=the sheet music; ノート=the notebook; 絵本=the picture book; 古本=the old book; 本=the book; 写真=the photograph; アルバム=the photo album; 切符 きっぷ=the ticket; チケット=the ticket; 地図=the map; 羅針盤 コンパス=the compass; 鍵=the key; 合鍵=the spare key; 指輪=the ring; ネックレス=the necklace; ペンダント=the pendant; 腕時計=the wristwatch; 懐中時計=the pocket watch; 砂時計=the hourglass; 時計台 時計塔=the clock tower; 手袋=the glove; マフラー=the scarf; セーター=the sweater; 帽子=the hat; 麦わら帽子=the straw hat; コート=the coat; 上着=the jacket; 赤い靴=the red shoes; ガラスの靴=the glass slipper; 靴=the shoes; スニーカー=the sneakers; ワンピース=the dress; ドレス=the dress; 制服=the school uniform; 第二ボタン=the uniform button; リボン=the ribbon; 傘=the umbrella; ビニール傘=the clear umbrella; 相合い傘 相合傘=the shared umbrella; 仮面=the mask; お面=the festival mask; 狐のお面=the fox mask; マント=the cape; 翼=the wings; 羽=the feather; 王冠=the crown; 剣=the sword; 刀=the katana; 宝石=the jewel; 宝物=the treasure; 宝箱=the treasure chest; ビー玉=the marble; ガラス玉=the glass bead; 貝がら 貝殻=the seashell; 小瓶 瓶=the small bottle
スノードーム=the snow globe; オルゴール=the music box; ミラーボール=the mirror ball; ランタン=the lantern; ろうそく ロウソク キャンドル=the candle; 灯り 明かり あかり=the light; 灯火=the lamplight; 街灯=the street lamp; ネオン=the neon lights; スポットライト=the spotlight; 火=the fire; 焚き火=the campfire; 花火=the fireworks; 線香花火=the sparkler; 花火大会=the fireworks show; 懐中電灯=the flashlight; 望遠鏡=the telescope; カメラ=the camera; フィルム=the film; スマホ=the phone; 電話=the phone; 公衆電話=the pay phone; ラジオ=the radio; レコード=the record; カセットテープ=the cassette tape; イヤホン=the earphones; ギター=the guitar; ピアノ=the piano; ベース=the bass; ドラム=the drums; バイオリン ヴァイオリン=the violin; 三味線=the shamisen; ハーモニカ=the harmonica; 口笛=a whistled tune; トランペット=the trumpet; マイク=the microphone; ステージ=the stage
マウンド=the pitcher’s mound; バッターボックス=the batter’s box; グラウンド グランド=the sports ground; コート裏=behind the court; 体育館=the gymnasium; リング=the boxing ring; ピッチ=the soccer pitch; スタジアム=the stadium; オアシス=the oasis; 感謝の手紙=the thank-you letter; 乗り方=how to ride; 歩き方=how to walk; 泳ぎ方=how to swim; 飛び方=how to fly; 作り方=how to make it; 弾き方=how to play; 歌い方=how to sing; 踊り方=how to dance; 笑い方=how to smile; 別人=a different person; ほうき=the broom; ボール=the ball; サッカーボール=the soccer ball; バット=the bat; グローブ=the glove; バトン=the baton; たすき=the relay sash; メダル=the medal; トロフィー=the trophy; ゴール=the finish line; ゴールテープ=the finish tape; 自転車=the bicycle; バイク=the motorcycle; 車=the car; トランク=the suitcase; カバン かばん=the bag; ランドセル=the school bag; 荷物=the package; 鞘=the scabbard; 帽子=the hat; 風船=the balloon; 紙飛行機=the paper airplane; 折り鶴=the paper crane; 凧=the kite; 笹舟=the bamboo-leaf boat; 灯籠 灯ろう=the floating lantern; ぬいぐるみ=the stuffed toy; パズル=the puzzle; トランプ=the playing cards; プレゼント=the present; ケーキ=the cake; パン=the bread; コーヒー=the coffee; クリームソーダ=the cream soda; アイス=the ice cream; りんご=the apple; おにぎり=the rice ball; お弁当 弁当=the boxed lunch; 味噌汁=the miso soup; ごはん 夕飯 晩ごはん 朝ごはん=the meal; お茶=the tea; 酒 お酒=the drink; ワイン=the wine; グラス=the glass; カップ=the cup; マグカップ=the mug; エプロン=the apron; 毛布=the blanket; 首輪=the collar; 糸=the thread; 赤い糸=the red thread; 鎖=the chain; 檻=the cage; 鳥かご=the birdcage; 影=the shadow; 影法師=the shadow; 落ち葉 枯れ葉=the fallen leaves; 打ち上げ花火=the fireworks; 忘れ物=the forgotten thing; 折りたたみ傘=the folding umbrella; 枕元=the bedside; 飼い主=the owner; 泣き声=the crying; 切り株=the tree stump; 木の葉=the leaves; 観覧席=the stands; 金メダル=the gold medal; 隣の席 となりの席=the next seat; 席=the seat; 椅子 いす=the chair; 光=the light; 風=the wind; 涙=the tears; 手=the hand; 背中=the back of the person in front; 横顔=the profile; 後ろ姿=the figure from behind; 笑顔=the smile; 瞳=the eyes; 夢=the dream; 思い出 想い出=the memories; 記憶=the memories; 過去=the past; 未来=the future; 声=the voice; 歌=the song; 足音=the footsteps; 名前=the name; 言葉=the words; 約束=the promise; 秘密=the secret; ご馳走=the feast; 海=the sea; 山=the mountain; 川=the river; 森=the forest; 湖=the lake; 砂漠=the desert; 島=the island; 橋=the bridge; 城=the castle; 塔=the tower; 階段=the stairs; らせん階段=the spiral staircase; 頂上 山頂=the summit; 人ごみ 人混み=the crowd; 水面=the surface of the water; 炎=the flames; 雪=the snow; 雨=the rain; 雲=the clouds; 霧=the fog; 月=the moon; 太陽=the sun; 桜=the cherry blossoms; 花=the flowers; 紅葉=the autumn leaves; ひまわり=the sunflowers; 朝=the morning; 夜=the night; 夜明け=the dawn; 夏=the summer; 冬=the winter; 春=the spring; 秋=the autumn; 子守唄 子守歌=the lullaby; 人生=life; 時間=time; 時=time; 敵=the enemy; 宿題=the homework; 髪=the hair; 荷台=the back of the bicycle; 屋台=the food stall; 金魚=the goldfish; 魚=the fish; 餌=the food; 薪=the firewood; 畑=the field
`);
	/** 名詞の前につく、ようすの言葉。英語は名詞の前に置く */
	/** 名詞として読む、送りがな入りの言葉のうち、ほかの表に無いもの */
	const EXTRA_NOUNS = [
		"控え室",
		"消しゴム",
		"母の日",
		"父の日",
		"窓ぎわ",
		"水ぎわ",
		"波打ちぎわ",
		"片思いの相手",
		"別の人",
		"お別れ",
		"本当のこと",
		"ほんとうのこと",
		"最初の一歩",
		"もう一人の自分",
		"もうひとりの自分",
		"未来の自分",
		"過去の自分",
		"昔の自分",
		"乗り方",
		"歩き方",
		"笑い方",
		"泣き方",
		"生き方",
		"作り方",
		"弾き方",
		"泳ぎ方",
		"使い方",
		"書き方",
		"歌い方",
		"踊り方",
		"飛び方",
		"結び方",
		"愛し方",
		"別れ方",
		"会社帰り",
		"仕事帰り",
		"学校帰り",
		"仕事終わり",
		"夏の終わり",
		"冬の終わり",
		"夜の終わり",
		"終わり",
		"始まり",
		"はじまり",
		"帰り",
		"となり",
		"隣り",
		"眠り",
		"祈り",
		"願い",
		"想い",
		"思い",
		"気持ち",
		"憧れ",
		"別れ道",
		"曲がり角",
		"通り",
		"大通り",
		"裏通り",
		"表通り",
		"商店街",
		"匂い",
		"におい",
		"香り",
		"笑い声",
		"歌声",
		"呼び声",
		"温もり",
		"ぬくもり",
		"優しさ",
		"寂しさ",
		"切なさ",
		"強さ",
		"弱さ",
		"悲しみ",
		"痛み",
		"光と影",
		"試合",
		"昼休み",
		"夏休み",
		"冬休み",
		"子ども",
		"子供",
		"こども",
		"女の子",
		"男の子",
		"あの頃",
		"あのころ",
		"町はずれ",
		"街はずれ",
		"村はずれ",
		"大みそか"
	];
	const ADJECTIVES = pairs(`
こわれかけの 壊れかけの=broken-down; 古びた=worn; 酔っぱらいの 酔っ払いの=tipsy; 嘘つきの うそつきの=lying; 無口な=quiet; 病気の=sick; 清掃員の=who works as a cleaner; 花火師の=who makes fireworks; 漁師の=who is a fisherman; 三人の 3人の=three; 四人の 4人の=four; 五人の 5人の=five; おまけの=extra; 形見の=treasured; 一人だけの=only; 最後の一人の=last; 喧嘩ばかりの けんかばかりの ケンカばかりの=always-quarreling; 枯れた=withered; 青い=blue; 若いころの 若い頃の=young; 別々の=separate; 同じ=same; 最後の=last; 最初の=first; 本当の ほんとうの=true; ひとり暮らしの 一人暮らしの=who lives alone; 補欠の 控えの=substitute; 新人の 新米の=rookie; 見習いの=apprentice; 引退した=retired; 小さな 小さい ちいさな=small; 大きな 大きい おおきな=big; 古い 古びた 古ぼけた=old; 新しい=new; 赤い=red; 青い=blue; 白い=white; 黒い=black; 黄色い=yellow; 金色の=golden; 銀色の=silver; 透明な=clear; 暗い=dark; 明るい=bright; 静かな=quiet; にぎやかな 賑やかな=lively; 冷たい=cold; 寒い=cold; 暖かい 温かい あたたかい あたたかな=warm; 熱い 暑い=hot; 懐かしい なつかしい=dear old; 美しい=beautiful; きれいな 綺麗な=beautiful; かわいい 可愛い=cute; 遠い=faraway; 近い=nearby; 長い=long; 短い=short; 高い=tall; 深い=deep; 広い=wide; 狭い せまい=narrow; 細い=thin; 丸い まるい=round; 重い=heavy; 軽い=light; 若い=young; 幼い=little; 寂しい さびしい さみしい 寂しげな=lonely; 優しい やさしい=gentle; 強い=strong; 弱い=frail; 不思議な ふしぎな=mysterious; 大切な 大事な=precious; 最後の さいごの=last; 最初の はじめての 初めての=first; 片方の 片方だけの=single; ひとつの 一つの=single; 二つの ふたつの=two; いつもの=usual; 誰もいない だれもいない=empty; 無人の=empty; 真っ暗な=pitch-dark; 真っ白な=pure white; 眩しい まぶしい=dazzling; 夜の=nighttime; 深夜の 真夜中の=late-night; 朝の=morning; 早朝の=early-morning; 夕方の 夕暮れの=evening; 放課後の=after-school; 冬の=winter; 夏の=summer; 春の=spring; 秋の=autumn; 雨の=rainy; 雪の=snowy; 夏休みの=summer-vacation; 満開の=full-bloom; 未来の=future; 異国の 外国の=foreign; 見知らぬ 知らない=unfamiliar; 忘れられた=forgotten; 壊れた こわれた=broken; 割れた=broken; さびた 錆びた=rusty; 色あせた=faded; 古びた=old; 手作りの=handmade; ガラスの=glass; 紙の=paper; 鉄の=iron; 木の=wooden; 銀の=silver; 金の=golden; 真っ赤な=bright red; 真っ青な=bright blue; 空っぽの=empty; からの=empty; 秘密の=secret; 魔法の=magic; 夢の=dream; 孤独な=lonely; 自由な=free; 無数の たくさんの=countless; 幻の=phantom; 最強の=mightiest; 小さめの=small
`);
	/** 名詞のうしろに置く言い方 */
	const PLACE_OF = pairs(`
黒板の=on the blackboard; 隣の席の となりの席の=in the next seat; 街じゅうの 町じゅうの 街中の=from all over town; 晴れの日の=on a sunny day; 水泳部の サッカー部の 野球部の 陸上部の 美術部の 演劇部の 吹奏楽部の 軽音部の バスケ部の=from the school club; 雨の日の=on a rainy day; 雪の日の=on a snowy day; 会社帰りの 仕事帰りの=on the way home from work; 学校帰りの=on the way home from school; 子どものころの 子供の頃の 子どもの頃の 子供のころの こどものころの 幼いころの 幼い頃の 少年時代の 幼少期の=of childhood; あのころの あの頃の 昔の あの日の かつての=of the old days; 記憶の中の 思い出の=of memory; 夢の中の=in the dream; 空の=in the sky; 窓の外の=outside the window; 学生時代の 学生のころの=of school days; 九回裏の=in the bottom of the ninth; 試合の=of the match; 試合前の=before the match; 結婚式の=of the wedding
`);
	/** 形容詞として読む「〜い」「〜な」（漢字1〜2字＋送りがな） */
	/** 「サンタの格好をした」 */
	const DRESSED = /^([一-龯々ァ-ヴー]{1,8})(?:の(?:格好|かっこう|恰好|仮装|コスプレ|変装)|の着ぐるみ)/;
	const ADJ_WORD = /^(?:[一-龯々ァ-ヴー]{1,8}(?:の(?:格好|かっこう|恰好|仮装|コスプレ|変装)(?:をした|の)|の着ぐるみを着た)|[赤青白黒古若甘苦辛痛重軽高低深浅長短早速遅強弱暗遠近狭広寒暑熱丸細太固淡濃緩鋭黄色新薄厚眠怖偉]い|明るい|冷たい|小さい|小さな|大きい|大きな|暖かい|温かい|優しい|美しい|悲しい|哀しい|寂しい|淋しい|嬉しい|楽しい|懐かしい|激しい|眩しい|愛しい|切ない|儚い|可愛い|幼い|柔らかい|新しい|珍しい|不思議な|静かな|[一-龯ァ-ヴー]{1,4}ばかりの|(?!好きな|嫌いな|様々な|色々な)[一-龯]{2,3}な(?=[一-龯ァ-ヴー])|綺麗な|大切な|大事な|孤独な|自由な|透明な|真っ[白赤青黒暗]な|賑やかな|穏やかな|鮮やかな|華やかな|見知らぬ|豪華な|平凡な|さびしい|さみしい|やさしい|かわいい|まぶしい|あたたかい|あたたかな|なつかしい|うれしい|たのしい|かなしい|ちいさな|おおきな|ふしぎな|きれいな|まるい|せつない|すてきな|素敵な|おしゃれな|にぎやかな|やわらかな|やわらかい|だれもいない|誰もいない|何もない|なにもない|人のいない|知らない|古びた|古ぼけた|色あせた|錆びた|さびた|壊れた|こわれた|割れた|忘れられた)/;
	/** 音のことば。楽器の名前があっても、画面に出す物ではない */
	const SOUND_OF = /^(の|が|と)?(歪み|歪んだ音|ひずみ|歪む|音色|音|鼓動|リフ|ビート|旋律|響き|メロディー?|リズム|ソロ|余韻|サウンド|グルーヴ|うねり|イントロ|アルペジオ|カッティング|ストローク|フレーズ|ハーモニー|コード|低音|高音|ループ|アンサンブル|伴奏|ノイズ|うなり|唸り|泣き声|のような音|が鳴る|が響く|が鳴り|が響)/;
	const SOUND_SOURCE = /(ギター|ベース|ドラム|ピアノ|シンセ(サイザー)?|バイオリン|ヴァイオリン|ストリングス|弦|管楽器|ブラス|ホーン|トランペット|サックス|フルート|オルガン|三味線|尺八|琴|太鼓|和太鼓|ハープ|チェロ|キーボード|808|スネア|キック|ハイハット|パーカッション|コーラス|クラップ|ハンドクラップ|レコード|マイク)$/;
	/** 話のできごとではなく、曲や映像そのものを言う言葉 */
	const SONG_NOUN = /^(曲|歌|楽曲|唄|ソング|バラード|ロック|ポップス?|ポップ|演歌|アニソン|HIPHOP|ヒップホップ|EDM|BGM|ローファイ|Lo-?fi|ナンバー|チューン|アンセム|サウンド|音楽|テーマ|MV|作品|物語|お?話|ストーリー|ラップ|童謡|ワルツ|メタル|パンク|ジャズ|コメディ|ドラマ|アイドル曲|ダークポップ|応援歌|ラブソング|失恋ソング|イメージ|世界観|雰囲気|感じ|つもり|設定|内容|シーン|場面|映像|MVです)/i;
	/** 時や気持ちなど、画面の主語にも物にもならない言葉 */
	const ABSTRACT_NOUN = /^(こと|もの|とき|ころ|頃|時|日|日々|毎日|夜|朝|昼|夕方|気持ち|想い|思い|気分|感情|心|理由|意味|人生|自分|勇気|希望|愛|恋|絶望|孤独|未練|後悔|切なさ|寂しさ|喜び|悲しみ|怒り|嫉妬|不安|期待|感謝|日常|現実|青春|時代|時間|瞬間|季節|一日|一晩|今日|昨日|明日|今|昔|いま|むかし|むこう|ため|よう|うち|まま|中|間|前|後|あと|さき|ほう|方|全部|途中|途中途中|道中|最高|最強|存在|関係|本当|本気|無限|永遠|奇跡|運命|自由)$/;
	//#endregion
	//#region src/features/tools/mv-idea/lib/story/verbs.ts
	function cut(source) {
		const role = source.match(/^(AB|A|B|-):/)?.[1];
		const [ja, en] = source.slice(role.length + 1).split("|");
		return {
			role,
			ja,
			en
		};
	}
	function verb(id, plains, en, o = {}) {
		const [ja, showEn] = o.show ? [o.show.slice(0, o.show.indexOf("|")), o.show.slice(o.show.indexOf("|") + 1)] : ["", ""];
		return {
			id,
			plains: plains.split(" "),
			en: ja === "{p}{v}" ? showEn : en,
			rel: o.rel ?? false,
			big: o.big ?? false,
			sight: o.sight ?? false,
			state: o.state ?? false,
			travel: o.travel ?? false,
			inner: o.inner ?? false,
			path: o.path ?? false,
			show: ja && ja !== "{p}{v}" ? {
				ja,
				en: showEn
			} : void 0,
			before: (o.before ?? []).map(cut),
			alts: (o.alts ?? []).map(cut),
			after: (o.after ?? []).map(cut)
		};
	}
	/** ふたりで同じ画に入る、たいていのできごとの前後に使えるカット */
	const NEAR = "AB:少し離れて、向かい合って立つ|stand facing each other, a little apart";
	const VERBS = [
		verb("chase", "追いかける 追う 追いつづける 追い続ける 追いかけ続ける 追いつめる 追い詰める 追跡する おいかける", "chases {o|the one ahead}", {
			rel: true,
			big: true,
			before: ["A:{B}の後ろ姿を見つけて、走りだす|spots {B} from behind and breaks into a run", "B:{A}に気づいて、身をひるがえす|notices {A} and whirls around to flee"],
			alts: [
				"B:{A}の手をすりぬけて、走って逃げる|slips past {A}’s hand and runs away",
				"-:逃げる影と追う影が、続けて壁を横切る|a fleeing shadow and a chasing shadow cross the wall, one after the other",
				"AB:画面の端と端を、同じ速さで走りぬける|run at the same speed at opposite edges of the frame",
				"B:一度だけふり返って、また走りだす|looks back once, then runs on",
				"-:走る足もとだけが、画面を横切っていく|only running feet cross the frame"
			],
			after: ["A:{B}の手首を、つかむ|catches {B} by the wrist"]
		}),
		verb("catchup", "追いつく 捕まえる 捕える つかまえる 逮捕する", "catches {t|}{o|}", {
			rel: true,
			big: true,
			before: ["A:{B}の背中に、片手をのばす|stretches one hand toward {B}’s back"],
			alts: ["B:立ち止まって、ふり返る|stops and turns around"],
			after: ["AB:息を切らしたまま、顔を見合わせる|look at each other, out of breath"]
		}),
		verb("flee", "逃げる 逃げ出す 逃げだす 逃げ続ける 逃げまわる 逃げ回る にげる 逃避行する 逃亡する 振り切る 振りきる", "runs away{f: from }{w: with }", {
			rel: true,
			big: true,
			before: ["A:うしろをふり返り、息をのむ|glances back and catches a breath"],
			alts: ["A:角を曲がって、走りぬける|turns the corner and keeps running", "-:走り去ったあとに、足音の気配だけが残る|only a sense of running steps remains after they have gone"],
			after: ["A:足を止めて、息を整える|stops and steadies the breath"]
		}),
		verb("wait", "待つ 待ち続ける 待ちつづける 待ちわびる まつ", "waits{o: for }{t: for }", {
			rel: true,
			state: true,
			before: ["A:立ち止まって、道の先を見る|stops and looks toward the far end of the way"],
			alts: [
				"A:立ったまま、同じほうを見つづける|keeps standing, looking the same way",
				"-:待つ人の影が、足もとでゆっくりのびる|the waiting figure’s shadow slowly grows longer",
				"A:うつむいて、また顔を上げる|looks down, then lifts the face again"
			],
			after: ["A:はっとして、一歩前へ出る|gives a start and steps forward"]
		}),
		verb("meet", "出会う 出逢う めぐり会う 巡り会う 知り合う であう", "meets {w}{t|someone new}", {
			rel: true,
			before: ["A:何かに気づいて、足を止める|notices something and stops", "B:ひとりで立っている|stands alone"],
			alts: [
				"AB:目が合って、動きが止まる|go still as their eyes meet",
				"B:少しおどろいて、笑う|looks a little surprised, then smiles",
				"-:ふたつの影が、少しずつ近づく|two shadows slowly draw closer"
			],
			after: ["AB:並んで、同じほうを見る|stand side by side, looking the same way"]
		}),
		verb("reunite", "再会する また会う 再び会う 会いに行く 会いにいく 会う 逢う 待ち合わせる 待ち合わせする", "meets {w}{t|again}", {
			rel: true,
			before: ["A:足を速めて、近づいていく|walks faster, coming closer", "B:こちらに気づいて、顔を上げる|notices and looks up"],
			alts: [
				"AB:少し離れたまま、見つめ合う|look at each other, still a little apart",
				"AB:同時に、ふっと笑う|break into a smile at the same moment",
				"-:ふたつの影が、ひとつに重なる|two shadows become one"
			],
			after: ["AB:並んで、ゆっくり歩きだす|start walking slowly, side by side"]
		}),
		verb("part", "別れる 離れる 離ればなれになる 離れ離れになる さよならする お別れする 引き離される", "parts{w: from }{t: from }{f: from }", {
			rel: true,
			show: "{p}{vte}、背を向ける|parts{w: from }{t: from }{f: from } and turns away",
			before: [NEAR],
			alts: [
				"B:背を向けて、歩いていく|turns away and walks off",
				"A:のばしかけた手を、ゆっくり下ろす|slowly lowers a hand that had begun to reach out",
				"-:ふたつの影が、少しずつ離れていく|two shadows slowly move apart"
			],
			after: ["A:ひとりで、同じ場所に立っている|stands alone in the same place"]
		}),
		verb("seeoff", "見送る 送り出す", "sees {o|someone} off", {
			rel: true,
			before: [NEAR],
			alts: [
				"B:一度だけふり返って、手をふる|looks back once and waves",
				"A:見えなくなるまで、その場を動かない|does not move until they are out of sight",
				"-:遠ざかる影が、小さくなっていく|a departing shadow grows smaller"
			],
			after: ["A:小さく手をふって、その手を胸に当てる|gives a small wave, then rests the hand on the chest"]
		}),
		verb("leave", "去る 立ち去る 走り去る 歩き去る 旅立つ 巣立つ 出発する 出ていく 出て行く 出る 飛び出す 飛びだす 抜け出す 抜けだす 家出する 卒業する 引っ越す 上京する", "leaves {o|}{f|}", {
			big: true,
			travel: true,
			before: ["A:ふり返って、もう一度だけ見わたす|turns back and looks around one last time"],
			alts: ["A:まっすぐ前を向いて、歩きだす|faces straight ahead and starts walking", "-:だれもいなくなった場所に、光だけが残る|only light remains where someone stood"],
			after: ["A:一度も止まらずに、遠ざかっていく|goes on into the distance without stopping"]
		}),
		verb("holdhands", "手をつなぐ 手を繋ぐ 手をとる 手を取る 手を取り合う 手をにぎる 手を握る 手を重ねる", "takes {w|someone}{t|} by the hand", {
			rel: true,
			show: "{p}{v}|joins hands{w: with }{t: with }",
			before: ["A:そっと、片手をさし出す|quietly holds out one hand"],
			alts: ["-:つないだ手と手が、小さくゆれる|two joined hands sway a little", "AB:手をつないだまま、並んで歩く|walk side by side, still holding hands"],
			after: ["AB:つないだ手を見て、笑う|look at their joined hands and smile"]
		}),
		verb("letgo", "手を離す 手を放す 手をはなす 手ばなす 手放す 離す 放す", "lets go of {o|the hand}", {
			rel: true,
			alts: ["-:離れた手と手のあいだに、光が入る|light enters the space between two parted hands", "A:開いた手のひらを、じっと見る|stares at an open palm"],
			after: ["A:手をにぎりしめて、顔を上げる|closes the hand and lifts the face"]
		}),
		verb("wave", "手をふる 手を振る 手を振り返す", "waves{t: at }{w: with }", {
			rel: true,
			alts: ["A:大きく、何度も手をふる|waves wide, again and again", "B:手をふり返す|waves back"],
			after: ["A:ふっていた手を、ゆっくり下ろす|slowly lowers the waving hand"]
		}),
		verb("hug", "抱きしめる 抱き締める 抱き合う だきしめる 抱き上げる 抱き寄せる 抱きつく 飛びつく 抱く", "holds {o|}{w|} close", {
			rel: true,
			big: true,
			before: ["A:両腕を、ゆっくり開く|slowly opens both arms"],
			alts: ["-:ふたつの影が、ひとつになる|two shadows become one", "A:目を閉じて、息をはく|closes the eyes and breathes out"],
			after: ["A:そっと、腕をほどく|gently loosens the arms"]
		}),
		verb("kiss", "キスする キスをする キスを交わす 口づける 口づけする 口づけをする 口づけを交わす くちづけする", "kisses {t|}{w|}{o|}", {
			rel: true,
			before: ["AB:顔を近づけて、止まる|lean close and pause"],
			alts: ["-:ふたつの影が、重なる|two shadows overlap"],
			after: ["AB:ひたいを合わせて、笑う|touch foreheads and smile"]
		}),
		verb("dance", "踊る 踊り続ける 踊りつづける 踊り明かす ダンスする 舞う おどる 舞い踊る", "dances{w: with }{t: to }", {
			big: true,
			before: ["A:肩で、リズムを取りはじめる|begins to catch the rhythm in the shoulders", "AB:手を取り合って、フロアの真ん中へ出る|take each other’s hands and step out to the middle"],
			alts: [
				"A:音の頭で大きくふみこみ、くるりと回る|steps in on the beat and spins",
				"AB:手をつないだまま、くるりと回る|spin around, hands joined",
				"-:回る影が、床の上で重なる|turning shadows overlap on the floor",
				"-:ステップをふむ足もとに、光が流れる|light streams past dancing feet"
			],
			after: ["A:最後の形のまま、ぴたりと止まる|freezes in the final pose", "AB:最後の形のまま、ぴたりと止まる|freeze together in the final pose"]
		}),
		verb("talk", "話す 話しかける 語り合う 語る 語りかける しゃべる おしゃべりする 話し合う 会話する 語り明かす", "talks{w: with }{t: to }{o: about }", {
			rel: true,
			alts: ["AB:向かい合って、うなずき合う|face each other and nod", "B:だまって、話を聞いている|listens without a word"],
			after: ["AB:同時に、ふっと笑う|smile at the same moment"]
		}),
		verb("come", "来る やって来る やってくる", "comes{t: to }{w: with }", {
			big: false,
			before: ["-:遠くから、足音が近づいてくる|footsteps draw closer from far away"],
			alts: ["A:少し先で足を止めて、こちらを見る|stops a few steps away and looks this way"],
			after: ["A:小さく、頭を下げる|gives a small bow of the head"]
		}),
		verb("call", "呼ぶ 呼びかける 声をかける 声を掛ける 名前を呼ぶ 電話する 電話をかける", "calls out to {o|}{t|someone}", {
			rel: true,
			alts: ["A:口もとに手をそえて、もう一度呼ぶ|cups a hand to the mouth and calls again", "B:呼ばれて、ふり返る|turns around at the call"],
			after: ["A:返事を待って、じっと耳をすます|listens closely for an answer"]
		}),
		verb("laughwith", "笑い合う 笑いあう 笑う わらう 微笑む ほほえむ ほほ笑む ふざけ合う", "laughs{w: with }", {
			rel: false,
			alts: ["A:こらえきれずに、ふき出す|bursts out laughing", "AB:顔を見合わせて、笑う|look at each other and laugh"],
			after: ["A:笑ったまま、空を見上げる|looks up at the sky, still smiling"]
		}),
		verb("quarrel", "けんかする ケンカする 喧嘩する 言い争う ぶつかり合う ぶつかる すねる 怒る 怒鳴る", "argues{w: with }{t: with }", {
			rel: true,
			big: true,
			before: [NEAR],
			alts: [
				"A:強い目で、まっすぐ前を見る|looks straight ahead with hard eyes",
				"B:顔をそむけて、だまる|looks away and falls silent",
				"AB:背中合わせに立つ|stand back to back"
			],
			after: ["A:うつむいて、くちびるを結ぶ|looks down and presses the lips together"]
		}),
		verb("makeup", "仲直りする 許し合う 許す 和解する 謝る", "makes up{w: with }{t: with }", {
			rel: true,
			before: ["AB:背中合わせのまま、だまっている|stay silent, back to back"],
			alts: ["A:片手を、まっすぐさし出す|holds out one hand"],
			after: ["AB:照れたように、笑い合う|laugh together, a little shy"]
		}),
		verb("fight", "戦う 闘う 戦い続ける 対決する 決闘する 対戦する 刀を交える 剣を交える 立ち向かう 挑む 挑戦する 一騎打ちする たたかう 争う", "fights{w: }{t: }", {
			rel: true,
			big: true,
			before: ["AB:間合いをとって、にらみ合う|keep their distance, eyes locked", "A:足を開いて、構える|sets the feet and takes a stance"],
			alts: [
				"B:ひるまず、一歩ふみこんでくる|steps in without flinching",
				"A:体ごと、前へふみこむ|drives forward with the whole body",
				"-:ふたつの影が、激しくぶつかる|two shadows clash hard"
			],
			after: ["A:肩で息をしながら、まだ立っている|still stands, breathing hard"]
		}),
		verb("protect", "守る 守り続ける 守りぬく かばう まもる 助ける 救う 救い出す 助け出す 支える たすける 看病する", "protects {o|someone}", {
			rel: true,
			big: true,
			before: ["A:前に出て、両腕を広げる|steps in front and spreads both arms"],
			alts: ["B:その背中を、見上げる|looks up at that back", "A:ふり返って、うなずく|turns and nods"],
			after: ["AB:並んで立ち、前を見る|stand side by side, looking ahead"]
		}),
		verb("watchover", "見守る 見つめる みつめる 見つめ合う 見つめあう 見つめ続ける ながめる 眺める 見る みる 見下ろす 見渡す 見わたす", "watches {o|}{w|}", {
			show: "{p}{v}|looks at {o|what is ahead}{w: together with }",
			alts: ["A:まばたきもせずに、見ている|watches without blinking", "-:見つめる先で、光がゆっくり動く|light moves slowly in the direction of the gaze"],
			after: ["A:目を細めて、少しだけ笑う|narrows the eyes and smiles a little"]
		}),
		verb("passby", "すれ違う すれちがう 行き違う", "passes by {w|}{t|}", {
			rel: true,
			before: ["AB:反対の向きから、歩いてくる|walk toward each other from opposite directions"],
			alts: ["-:ふたつの影が、すれちがう|two shadows pass each other", "B:気づかずに、通りすぎる|walks past without noticing"],
			after: ["A:足を止めて、ふり返る|stops and turns around"]
		}),
		verb("snuggle", "寄り添う 寄りそう よりそう 肩を並べる 肩を寄せる 肩を寄せ合う もたれる 並んで座る", "leans close{t: to }{w: to }", {
			rel: true,
			alts: ["AB:並んで座り、同じほうを見る|sit side by side, looking the same way", "-:ふたつの影が、並んでのびる|two shadows stretch out side by side"],
			after: ["A:肩に頭をあずけて、目を閉じる|rests the head on a shoulder and closes the eyes"]
		}),
		verb("live", "暮らす 過ごす 住む くらす 生きる 生き続ける 飼う 育つ", "spends the days{w: with }", {
			rel: false,
			state: true,
			alts: ["A:いつもの場所に座って、外を見る|sits in the usual spot and looks out", "AB:並んで、同じことをして笑う|do the same thing side by side and laugh"],
			after: ["A:ゆっくり立ち上がり、背のびをする|slowly stands up and stretches"]
		}),
		verb("play", "遊ぶ 遊びまわる じゃれる じゃれ合う たわむれる かくれんぼする キャッチボールをする キャッチボールする 鬼ごっこをする 鬼ごっこする", "plays{w: with }{o: at }", {
			big: true,
			alts: ["A:はずむように、走りまわる|runs around with a bounce", "AB:追いかけ合って、笑う|chase each other, laughing"],
			after: ["A:息を切らして、笑う|laughs, out of breath"]
		}),
		verb("takehome", "連れて帰る 連れ帰る つれて帰る", "brings {o|someone} home", {
			before: ["A:しゃがんで、目の高さを合わせる|crouches down to eye level"],
			alts: ["A:ならんで、ゆっくり歩く|walks slowly side by side"],
			after: ["A:となりを見て、少し笑う|looks to the side and smiles a little"]
		}),
		verb("give", "くれる 渡す 手渡す 贈る プレゼントする あげる 届ける 差し出す さし出す 送る 配る 配達する 分け合う 分ける わたす とどける くばる 返す 託す 残す", "gives {o|it}{t: to }{w: with }", {
			rel: true,
			before: ["A:{o}を、両手で大事に持っている|holds {o} carefully in both hands"],
			alts: ["B:{o}を受け取って、顔を上げる|receives {o} and looks up", "-:手から手へ、{o}がわたる|{o} passes from hand to hand"],
			after: ["A:からになった手を、そっとにぎる|gently closes an empty hand"]
		}),
		verb("water", "水をやる 水をあげる 水やりをする 水やりする", "waters {t|the flowers}", {
			before: ["A:じょうろに、水をためる|fills a watering can"],
			alts: ["-:葉っぱの上を、しずくがすべる|a drop of water slides down a leaf", "A:しゃがんで、土の色を確かめる|crouches down and looks closely at the soil"],
			after: ["A:じょうろを置いて、芽をながめる|sets the watering can down and gazes at the little plant"]
		}),
		verb("feed", "えさをやる えさをあげる 餌をやる 餌をあげる エサをやる エサをあげる ごはんをあげる ごはんをやる", "feeds {t|the little one}", {
			before: ["A:器を持って、そっと近づく|comes closer with a bowl in both hands"],
			alts: ["A:食べるようすを、しゃがんで見守る|crouches down and watches the eating"],
			after: ["A:からになった器を、手に取る|picks up the empty bowl"]
		}),
		verb("receive", "受け取る もらう 受けとる 受け止める 受けとめる キャッチする 受け継ぐ 譲り受ける", "receives {o|it}{f: from }{t: from }", {
			rel: true,
			alts: ["A:受け取った{o}を、じっと見る|looks closely at {o}", "-:手から手へ、{o}がわたる|{o} passes from hand to hand"],
			after: ["A:{o}を、胸に当てる|presses {o} to the chest"]
		}),
		verb("deceive", "だます 騙す 裏切る 傷つける うらぎる 見捨てる 置いていく 置き去りにする", "betrays {o|someone}", {
			rel: true,
			show: "{B}に背を向けて、口もとだけで笑う|turns away from {B}, smiling with only the mouth",
			before: [NEAR],
			alts: ["B:その場に立ちつくす|stands frozen on the spot", "A:目をそらして、だまる|looks away and says nothing"],
			after: ["B:こぶしをにぎって、顔を上げる|clenches a fist and lifts the face"]
		}),
		verb("steal", "盗む 盗み出す 奪う 奪い合う 奪い返す ぬすむ 取り返す 取り戻す とりもどす", "steals {o|it}{f: from }", {
			big: true,
			show: "{p}{v}|takes {o|it}{f: from }",
			before: ["A:あたりを見まわして、音を立てずに近づく|looks around and creeps closer"],
			alts: ["-:のびてきた手が、{o}にふれる|a reaching hand touches {o}"],
			after: ["A:{o}を片手に、にやりと笑う|grins with {o} in one hand"]
		}),
		verb("confess", "告白する 想いを伝える 思いを伝える 気持ちを伝える 伝える 打ち明ける プロポーズする", "confesses the feelings{t: to }", {
			rel: true,
			before: ["A:うつむいて、息をすう|looks down and breathes in"],
			alts: ["A:顔を上げて、まっすぐ見る|lifts the face and looks straight on", "B:目を見開いて、動きを止める|goes still, eyes wide"],
			after: ["AB:照れたように、下を向いて笑う|look down and smile shyly"]
		}),
		verb("promise", "約束する 誓う 誓い合う 指切りする 結婚する 結ばれる ゆびきりする", "makes a promise{w: with }{t: to }", {
			rel: true,
			alts: ["-:小指と小指が、からむ|two little fingers link", "AB:向かい合って、うなずく|face each other and nod"],
			after: ["AB:同じほうを向いて、歩きだす|turn the same way and start walking"]
		}),
		verb("miss", "思い出す 思いだす 思い返す 思い続ける 想う 思う 偲ぶ 懐かしむ 回想する おもいだす 覚える", "remembers {o|those days}{w: with }", {
			inner: true,
			show: "{o}を思い出して、目を閉じる|closes the eyes, remembering {o}",
			before: ["A:何かに気づいて、手を止める|notices something, the hands going still"],
			alts: ["-:金色の光の中に、{o}がぼんやり浮かぶ|{o} appears hazily in golden light", "A:昔と同じほうを、じっと見る|gazes the same way as long ago"],
			after: ["A:目を開けて、少しだけ笑う|opens the eyes and smiles a little"]
		}),
		verb("love", "愛する 恋する 恋をする 好きになる 憧れる あこがれる 片思いする 恋に落ちる 愛し合う 慕う ときめく", "falls for {o|}{t|}{w|}", {
			rel: true,
			inner: true,
			show: "{B}を、少し離れた所から見つめる|gazes at {B} from a little way off",
			alts: ["B:気づかずに、横を向いている|looks the other way, unaware", "A:胸に手を当てて、うつむく|puts a hand to the chest and looks down"],
			after: ["A:思いきって、一歩前へ出る|gathers courage and takes a step forward"]
		}),
		verb("teach", "教える 教わる 習う 導く 連れていく 連れて行く 案内する 励ます 応援する 誘う つれていく 連れ出す 連れだす", "leads {o|}{t|} on", {
			rel: true,
			show: "{p}{v}|guides {o|}{t|}{w|} by example",
			alts: ["A:ふり返って、手まねきする|turns back and beckons", "B:うなずいて、あとに続く|nods and follows"],
			after: ["AB:並んで、前を見る|look ahead, side by side"]
		}),
		verb("age", "年をとる 年を取る 年老いる 老いる", "grows old", {
			state: false,
			show: "{p}{v}|moves more slowly than before, grown old",
			before: ["A:前より、ゆっくり歩く|walks more slowly than before"],
			alts: ["A:日なたで、静かに目を細める|narrows the eyes quietly in the sun"],
			after: ["A:そばに寄って、体をあずける|comes close and leans in"]
		}),
		verb("raise", "育てる 世話をする 世話する 面倒を見る", "takes care of {o|it}", {
			state: true,
			alts: ["A:{o}に、顔を近づける|brings the face close to {o}", "-:{o}に、やわらかい光が当たる|soft light falls on {o}"],
			after: ["A:{o}を見て、うれしそうに笑う|looks at {o} and smiles with joy"]
		}),
		verb("carryback", "おんぶする 背負う おぶう 肩車する 抱える 抱っこする だっこする かつぐ", "carries {o|it}{t: on }", {
			state: true,
			alts: ["A:背すじをのばして、しっかり立つ|straightens up and stands firm", "-:{o}の影が、いっしょにゆれる|the shadow of {o} sways along"],
			after: ["A:一歩ずつ、たしかめるように進む|moves on, one careful step at a time"]
		}),
		verb("welcome", "迎える 出迎える 迎えに行く 迎えに来る 迎えにいく むかえる", "welcomes {o|someone}", {
			rel: true,
			alts: ["B:走って、近づいてくる|comes running closer", "A:両手を広げて、待っている|waits with open arms"],
			after: ["AB:並んで、歩きだす|start walking side by side"]
		}),
		verb("beg", "なつく 甘える おねだりする なでる 撫でる ふれる 触れる 触る さわる 頭をなでる", "gently touches {o|}{t|}", {
			rel: false,
			alts: ["A:指先だけで、そっとふれる|touches with only the fingertips"],
			after: ["A:手をとめて、やわらかく笑う|pauses the hand and smiles softly"]
		}),
		verb("journey", "旅をする 旅する 旅を続ける 冒険する 冒険をする 探検する 探険する たびをする 巡る めぐる 旅に出る 旅へ出る 冒険に出る さまよう 彷徨う 放浪する 旅立ちをする", "travels{f: from }{t: toward }{o: through }{w: with }", {
			travel: true,
			path: true,
			before: ["A:行く先を見つめて、最初の一歩をふみ出す|looks toward the way ahead and takes the first step"],
			alts: [
				"A:道の先を見て、歩きつづける|keeps walking, eyes on the way ahead",
				"-:歩いてきた足跡が、うしろに長く続く|a long line of footprints trails behind",
				"A:立ち止まって、来た道をふり返る|stops and looks back along the way they came"
			],
			after: ["A:足を止めて、目の前の景色を見わたす|stops and takes in the view ahead"]
		}),
		verb("goto", "向かう 行く 目指す めざす 通う むかう 前に進む 前へ進む 進む 進み続ける 近づく 駆けつける 急ぐ 出かける 出掛ける でかける", "heads{t: for | off}{o: along }", {
			travel: true,
			path: true,
			before: ["A:顔を上げて、最初の一歩をふみ出す|lifts the face and takes the first step"],
			alts: ["A:前だけを見て、進みつづける|keeps going, eyes ahead", "-:進む影が、地面を流れていく|a moving shadow flows over the ground"],
			after: ["A:足を止めて、前を見る|stops and looks ahead"]
		}),
		verb("arrive", "着く 到着する たどり着く たどりつく 辿り着く つく 辿りつく 行き着く 降り立つ", "arrives{t: at }", {
			travel: true,
			alts: ["A:足を止めて、まわりを見わたす|stops and looks around", "A:深く、息をすいこむ|takes a deep breath"],
			after: ["A:ゆっくり、笑顔になる|slowly breaks into a smile"]
		}),
		verb("return", "帰る 戻る 帰ってくる 戻ってくる もどる 帰郷する 帰省する 里帰りする 帰宅する 引き返す", "returns{t: to }{f: from }", {
			travel: true,
			before: ["A:立ち止まって、なつかしそうに見る|stops and looks, as if at something dear"],
			alts: ["A:ゆっくりした足どりで、歩いていく|walks on with slow steps"],
			after: ["A:足を止めて、小さく息をはく|stops and lets out a small breath"]
		}),
		verb("walk", "歩く 歩き続ける 歩きつづける 散歩する 歩きだす 歩き出す 歩きまわる 歩いていく 歩いて行く 遠回りする 寄り道する たどる 辿る 通る 通りぬける 通り抜ける", "walks{o: along }{t: toward }{w: with }", {
			path: true,
			state: true,
			alts: [
				"-:歩く足もとだけが、画面を進む|only walking feet move across the frame",
				"A:歩きながら、少しだけ顔を上げる|lifts the face a little while walking",
				"AB:並んで、同じ歩幅で歩く|walk side by side in step"
			],
			after: ["A:足を止めて、ふり返る|stops and turns around"]
		}),
		verb("run", "走る 走りだす 走り出す 走り抜ける 走りぬける 走り続ける 走りつづける 駆ける 駆け抜ける 駆けぬける 駆け出す 駆けだす 駆け上がる 駆け下りる 疾走する はしる 突っ走る 駆け回る", "runs{o: through }{t: toward }{w: with }", {
			big: true,
			path: true,
			before: ["A:息をすって、前を見すえる|breathes in and fixes the eyes ahead"],
			alts: [
				"A:前のめりになって、速さを上げる|leans forward and speeds up",
				"-:地面をける足もとが、流れていく|feet kick the ground and stream past",
				"-:まわりの光が、線になって流れる|the lights around blur into lines"
			],
			after: ["A:ひざに手をついて、息をはく|leans hands on knees and breathes out"]
		}),
		verb("ride", "乗る 乗りこむ 乗り込む 飛び乗る 運転する こぐ 漕ぐ 走らせる 飛ばす ドライブする 車を走らせる またがる のる", "rides {t|}{o|}{w: with }", {
			path: true,
			state: true,
			alts: ["A:流れる景色のほうへ、顔を向ける|turns toward the passing scenery", "-:外の光が、手もとを流れていく|outside light flows over the hands"],
			after: ["A:少しだけ前のめりになって、先を見る|leans forward a little and looks ahead"]
		}),
		verb("fly", "飛ぶ 飛び立つ 飛びたつ 舞い上がる 羽ばたく はばたく 飛んでいく とぶ 飛び回る 空を飛ぶ", "flies{o: across }{t: toward }{w: with }", {
			big: true,
			path: true,
			before: ["A:両腕を広げて、風を受ける|spreads both arms and catches the wind"],
			alts: ["A:地面から、ふわりとはなれる|lifts lightly off the ground", "-:小さくなった地上を、影がすべっていく|a shadow glides over the shrinking ground below"],
			after: ["A:風の中で、目を細める|narrows the eyes in the wind"]
		}),
		verb("jump", "跳ぶ 飛び越える 飛びこむ 飛び込む ジャンプする 飛び跳ねる はねる 飛び降りる ダイブする", "leaps{o: over }{t: into }", {
			big: true,
			before: ["A:助走をつけて、ふみ切る|takes a run-up and pushes off"],
			alts: ["A:空中で、体をのばす|stretches out in midair"],
			after: ["A:着地して、顔を上げる|lands and lifts the face"]
		}),
		verb("swim", "泳ぐ もぐる 潜る およぐ 漂う ただよう 沈んでいく", "swims{o: through }{t: down into }{w: with }", {
			path: true,
			alts: ["A:水の中で、大きくひとかきする|takes one long stroke underwater", "-:泡が、光のほうへのぼっていく|bubbles rise toward the light"],
			after: ["A:水面へ、ゆっくり上がっていく|slowly rises toward the surface"]
		}),
		verb("climb", "登る 上る のぼる 上がる 登りつめる 登り切る かけ上がる", "climbs {o|}{t|}", {
			big: true,
			path: true,
			alts: ["A:上を見て、次の一歩を出す|looks up and takes the next step", "-:一歩ずつ、足もとが高くなっていく|step by step, the feet climb higher"],
			after: ["A:いちばん高い所で、息をはく|breathes out at the highest point"]
		}),
		verb("godown", "降りる 下りる 下る 降りていく おりる", "goes down {o|}{f: from }{t: to }", {
			path: true,
			alts: ["A:一段ずつ、ゆっくり下りる|comes down slowly, step by step"],
			after: ["A:最後の一歩で、足を止める|stops on the last step"]
		}),
		verb("cross", "渡る 越える こえる 超える 乗り越える くぐる 横切る 抜ける 曲がる わたる ぬける 通りすぎる 通り過ぎる", "crosses {o|}", {
			path: true,
			alts: ["A:足を止めずに、進む|moves on without stopping"],
			after: ["A:渡りきって、ふり返る|reaches the other side and looks back"]
		}),
		verb("enter", "入る 入りこむ 入り込む 忍びこむ 忍び込む 迷いこむ 迷い込む 迷う 迷子になる 遭難する まよう 飛び入る", "enters {t|}{o|}", {
			before: ["A:入り口で、足を止める|stops at the entrance"],
			alts: ["A:あたりを見まわしながら、奥へ進む|moves deeper in, looking around"],
			after: ["A:足を止めて、上を見上げる|stops and looks up"]
		}),
		verb("hide", "隠れる かくれる 身をひそめる 閉じこもる 引きこもる 忍ぶ", "hides{t: in }{f: from }", {
			alts: ["A:物かげから、そっとのぞく|peeks out from the shadows"],
			after: ["A:そっと、顔を出す|quietly shows the face"]
		}),
		verb("fall", "落ちる 転ぶ ころぶ 倒れる たおれる 崩れ落ちる 転落する つまずく 落ちていく", "falls{t: into }{f: from }", {
			big: true,
			alts: ["A:片手をついて、体を支える|props the body on one hand"],
			after: ["A:顔を上げて、立とうとする|lifts the face and tries to stand"]
		}),
		verb("standup", "立ち上がる 立ちあがる 起き上がる 起きあがる 立つ 立ちつくす 立ち尽くす たちあがる たつ", "stands up{t: at }", {
			state: true,
			show: "{p}{v}|stands{t: at }",
			before: ["A:ひざに手をついて、下を見る|leans on the knees and looks down"],
			alts: ["A:背すじを、ゆっくりのばす|slowly straightens the back"],
			after: ["A:前を向いて、動かない|faces forward and does not move"]
		}),
		verb("sit", "座る すわる 腰かける 腰を下ろす しゃがむ うずくまる 寝ころぶ 寝転ぶ 寝そべる ひざを抱える 膝を抱える", "sits down{t: on }{w: with }", {
			state: true,
			alts: ["A:ひざの上に手を置いて、前を見る|rests the hands on the knees and looks ahead"],
			after: ["A:ゆっくり立ち上がる|slowly stands up"]
		}),
		verb("stop", "立ち止まる 立ちどまる 足を止める とどまる 止まる", "stops{t: at }", {
			alts: ["A:その場で、息をひそめる|holds the breath on the spot"],
			after: ["A:また、ゆっくり歩きだす|slowly starts walking again"]
		}),
		verb("lookback", "ふり返る 振り返る 振り向く ふり向く ふりかえる ふりむく", "looks back{o: at }{t: at }", {
			alts: ["A:肩ごしに、目だけを向ける|glances over the shoulder"],
			after: ["A:また、前を向く|faces forward again"]
		}),
		verb("lookup", "見上げる 仰ぐ 空を仰ぐ みあげる 顔を上げる 上を向く", "looks up{o: at }{t: at }{w: with }", {
			state: true,
			show: "{p}{v}|looks up{o: at |}",
			before: ["A:何かに気づいて、足を止める|notices something and stops"],
			alts: [
				"A:上を見たまま、白い息をはく|breathes out, still looking up",
				"-:見上げる先から、{o}がゆっくりおりてくる|{o} comes down slowly from above",
				"A:片手を、上へのばす|reaches one hand upward"
			],
			after: ["A:見上げた顔を、ゆっくりもどす|slowly lowers the uplifted face"]
		}),
		verb("peek", "のぞく 覗く のぞきこむ のぞき込む 覗き込む 覗きこむ", "peers into {o|}{t|}", {
			before: ["A:{o}を、目の高さまで持ち上げる|lifts {o} up to eye level"],
			alts: [
				"-:のぞく目に、{o}の光が映る|the light of {o} reflects in a watching eye",
				"A:{o}に、もっと顔を近づける|brings the face even closer to {o}",
				"-:{o}の中で、小さな光がゆれる|a tiny light sways inside {o}"
			],
			after: ["A:{o}から、ゆっくり顔を上げる|slowly looks up from {o}"]
		}),
		verb("pickup", "拾う 拾い上げる 見つけ出す 見つける 見かける 発見する ひろう みつける 手に入れる 手にする 掘り出す", "finds {o|something}", {
			big: false,
			show: "{p}{v}|finds {o|something} and picks it up",
			before: ["-:足もとに、{o}がある|{o} lies at someone’s feet"],
			alts: ["A:しゃがんで、{o}に手をのばす|crouches and reaches for {o}", "A:{o}を、手のひらにのせる|rests {o} on an open palm"],
			after: ["A:{o}を、大事そうに包む|closes the hand around {o} with care"]
		}),
		verb("lose", "なくす 失くす 無くす 失う 落とす 忘れる 置き忘れる 見失う うしなう 忘れてしまう", "realizes that {o|something} is gone", {
			show: "{p}なくしたことに気づく|realizes that {o|something} is gone",
			before: ["A:ふと、自分の手もとを見る|suddenly looks down at the hands"],
			alts: ["-:{o}が、ぽつんと残っている|{o} is left there, all alone", "A:足もとを、ゆっくり見まわす|slowly looks over the ground"],
			after: ["A:何もない手を、そっとにぎる|gently closes an empty hand"]
		}),
		verb("missed", "逃す のがす 乗り遅れる", "misses {o|the train}{t|}", {
			show: "走り去る{o}を、立ったまま見送る|watches {o|it} leave without them",
			before: ["A:走ってきて、足を止める|comes running and stops short"],
			after: ["A:肩を落として、息をはく|lets the shoulders drop and breathes out"]
		}),
		verb("search", "探す 捜す さがす 探し続ける 探しつづける 探し回る 探しまわる 探し歩く 探しに行く さがし歩く 探し求める", "searches for {o|something}", {
			rel: true,
			before: ["A:立ち止まって、あたりを見まわす|stops and looks around"],
			alts: [
				"A:しゃがんで、すみをのぞく|crouches and peers into a corner",
				"A:顔を上げて、別のほうへ歩きだす|looks up and walks another way",
				"-:光が、すみからすみへ動いていく|a light moves from corner to corner"
			],
			after: ["A:はっと目を見開いて、足を止める|stops with widened eyes"]
		}),
		verb("hold", "持つ 握る にぎる 握りしめる にぎりしめる 握り締める 抱きかかえる 抱えて歩く 手に持つ つかむ 掴む 掴み取る もつ 身につける つけている 首にかける", "holds {o|it}", {
			state: true,
			alts: [
				"A:手の中の{o}を、じっと見る|looks closely at {o} in the hand",
				"-:{o}に、光がすっと当たる|light falls across {o}",
				"A:{o}を、胸の近くへ引き寄せる|draws {o} close to the chest"
			],
			after: ["A:{o}を持ったまま、顔を上げる|lifts the face, still holding {o}"]
		}),
		verb("open", "開ける 開く ひらく あける 開け放つ ほどく 解く こじ開ける", "opens {o|it}", {
			before: ["A:{o}の前で、手を止める|pauses in front of {o}"],
			alts: ["-:開いた{o}から、光がもれる|light spills from {o} as it opens"],
			after: ["A:開いた先を見て、息をのむ|catches a breath at what lies beyond"]
		}),
		verb("close", "閉じる 閉める しめる とじる 閉ざす しまう たたむ", "closes {o|it}", {
			alts: ["-:{o}が、静かに閉じる|{o} closes quietly"],
			after: ["A:手を置いたまま、しばらく動かない|keeps a hand there, not moving for a while"]
		}),
		verb("write", "書く 書き続ける 書き残す 綴る つづる 描く 描き続ける 書きとめる 手紙を書く 絵を描く", "writes {o|}{t: to }", {
			state: true,
			show: "{p}{v}|writes {o|}{t: to }",
			alts: ["-:動く手もとに、光が落ちる|light falls on a moving hand", "A:手を止めて、少し考える|pauses the hand and thinks for a moment"],
			after: ["A:手を置いて、顔を上げる|puts the hand down and looks up"]
		}),
		verb("read", "読む 読み返す 読みふける めくる よむ", "reads {o|}", {
			state: true,
			alts: ["-:開いた{o}に、光が落ちている|light rests on {o}, lying open", "A:読むのをやめて、遠くを見る|stops reading and looks into the distance"],
			after: ["A:そっと{o}を閉じて、目を閉じる|gently closes {o}, then the eyes"]
		}),
		verb("make", "作る 焼く 作り続ける つくる 編む 縫う 組み立てる 料理する 煮込む こねる 淹れる 仕上げる 咲かせる", "makes {o|something}{w: with }{t: for }", {
			state: true,
			alts: ["-:{o}が、少しずつ形になっていく|{o} slowly takes shape", "A:手もとを見つめて、ていねいに動かす|works with care, eyes on the hands"],
			after: ["A:できた{o}を見て、うなずく|looks at the finished {o} and nods"]
		}),
		verb("eat", "食べる 飲む 飲み干す 味わう ほおばる たべる のむ 食事する", "has {o|a bite}{w: with }", {
			state: true,
			alts: ["-:{o}が、目の前に置かれている|{o} sits in front", "A:ひと口味わって、目を細める|takes one taste and narrows the eyes"],
			after: ["A:ふうっと、満足そうに息をはく|lets out a satisfied breath"]
		}),
		verb("playmusic", "弾く 奏でる 鳴らす 吹く 演奏する 叩く たたく 弾き語る かき鳴らす 掻き鳴らす 爪弾く セッションする", "plays {o|music}{w: with }{t: to }", {
			big: true,
			state: true,
			before: ["A:{o}の前で、息をととのえる|steadies the breath before {o}"],
			alts: ["-:{o}に、光が当たる|light strikes {o}", "A:目を閉じて、音に体をあずける|closes the eyes and leans into the sound"],
			after: ["A:最後の音を聞きながら、顔を上げる|lifts the face, listening to the last note"]
		}),
		verb("light", "ともす 灯す 灯りをともす 点ける 火をつける 照らす", "lights {o|a small light}", {
			show: "{p}{v}|lights {o|a small light}",
			before: ["-:明かりのない暗い所に、手がのびる|a hand reaches out in the dark"],
			alts: ["-:{o}が、ひとつ灯る|{o} comes on", "A:灯ったばかりの光に、顔を近づける|leans toward the light that has just come on"],
			after: ["A:光の中で、静かに目を細める|narrows the eyes quietly in the light"]
		}),
		verb("putout", "消す 吹き消す", "puts out {o|the light}", {
			alts: ["-:{o}が、ふっと消える|{o} goes out in a breath"],
			after: ["A:暗い中で、じっと動かない|stays still in the dark"]
		}),
		verb("burn", "燃やす 焼き払う", "burns {o|it}", {
			big: true,
			alts: ["-:{o}が、端から火に包まれる|{o} catches fire from the edge"],
			after: ["A:火を見つめたまま、動かない|does not move, watching the fire"]
		}),
		verb("break", "壊す こわす 破る 砕く 割る ぶち壊す 引き裂く 叩き割る 破り捨てる 打ち破る 突き破る 断ち切る", "breaks {o|it}", {
			big: true,
			before: ["A:{o}を、強い目で見る|looks hard at {o}"],
			alts: ["-:{o}に、ひびが走る|a crack runs through {o}"],
			after: ["A:肩で息をして、立っている|stands there, breathing hard"]
		}),
		verb("fix", "直す なおす 修理する 磨く 洗う 拭く 掃除する 片づける 片付ける 塗る 手入れする", "mends {o|it}", {
			state: true,
			show: "{p}{v}|works carefully on {o|it}",
			alts: ["-:{o}が、少しずつきれいになる|{o} slowly comes clean"],
			after: ["A:手を止めて、出来をたしかめる|stops and checks the work"]
		}),
		verb("throw", "投げる 投げこむ 投げ込む 投げ捨てる 捨てる なげる 流す 放つ 飛ばしてやる 蹴る 打つ 埋める", "throws {o|it}{t: to }", {
			big: true,
			show: "{p}{v}|throws {o|it}{t: to |}",
			before: ["A:{o}を、じっと見る|looks hard at {o}"],
			alts: ["-:{o}が、弧をえがいて遠ざかる|{o} arcs away into the distance"],
			after: ["A:投げたほうを、見つづける|keeps looking where it went"]
		}),
		verb("buy", "買う 選ぶ えらぶ 売る", "chooses {o|something}", {
			alts: ["A:{o}を手にとって、うれしそうに見る|picks up {o} and looks at it with joy"],
			after: ["A:{o}を大事に持って、歩きだす|walks off, holding {o} with care"]
		}),
		verb("putaway", "おさめる 収める 納める 戻す", "puts {o|it} away{t: into }", { alts: ["-:{o}に、最後の光が当たる|a last light falls on {o}"] }),
		verb("take", "撮る 写真を撮る とる 録る 写す カメラを向ける 撮り続ける", "takes a photo of {o|the scene}", {
			alts: ["A:片目を閉じて、ねらいを定める|closes one eye and frames the shot"],
			after: ["A:カメラを下ろして、同じほうを見る|lowers the camera and looks the same way"]
		}),
		verb("wear", "着る 着替える かぶる はく 履く まとう 羽織る つける 脱ぐ 身にまとう 着飾る 結ぶ しめなおす", "puts on {o|it}", {
			show: "{p}{v}|has {o|it} on",
			state: true,
			alts: ["-:{o}が、光の中でゆれる|{o} sways in the light", "A:{o}に、そっと手をふれる|touches {o} lightly"],
			after: ["A:前を向いて、背すじをのばす|faces forward and straightens the back"]
		}),
		verb("umbrella", "傘をさす 差す さす 傘を差す 傘をひらく", "holds up {o|an umbrella}", {
			state: true,
			alts: ["-:傘のふちから、しずくが落ちる|drops fall from the edge of the umbrella"],
			after: ["A:傘を少しかたむけて、上を見る|tilts the umbrella and looks up"]
		}),
		verb("carry", "運ぶ はこぶ 引く 引きずる 押す 並べる ならべる 飾る 集める あつめる 積む 植える 埋めて植える 包む", "carries {o|it}{t: to }", {
			state: true,
			show: "{p}{v}|handles {o|it} with care{t: at }",
			alts: ["-:{o}が、少しずつふえていく|{o} slowly adds up", "A:{o}を、ていねいに置く|sets {o} down with care"],
			after: ["A:一歩さがって、ながめる|steps back and looks"]
		}),
		verb("stretch", "手をのばす 手を伸ばす 手を差し伸べる 手をさしのべる のばす 伸ばす つかもうとする", "reaches out{t: toward }{o: }", {
			show: "{p}{v}|reaches a hand out{t: toward }",
			alts: ["-:のびた手の先に、光がある|there is light beyond an outstretched hand"],
			after: ["A:のばした手を、にぎりしめる|closes the outstretched hand"]
		}),
		verb("shout", "叫ぶ 叫び続ける 叫びつづける シャウトする 吠える ほえる 絶叫する 声を張り上げる さけぶ", "shouts{t: at }{o: }", {
			big: true,
			show: "{p}{v}|shouts with everything they have{t: toward }",
			before: ["A:下を向いて、大きく息をすう|looks down and draws a deep breath"],
			alts: ["A:体を折るようにして、声を出しきる|bends forward, letting the voice out completely"],
			after: ["A:声を出しきって、息をはく|breathes out, the voice spent"]
		}),
		verb("sing", "歌う ラップする たたみかける まくしたてる 歌い続ける 歌いつづける うたう 口ずさむ 熱唱する 歌いきる 歌い切る 歌を届ける", "sings{t: to }{w: with }{o: }", {
			show: "{p}{v}|sings{t: to }{w: with }",
			state: true,
			before: ["A:目を閉じて、息をすう|closes the eyes and breathes in"],
			alts: ["A:遠くへ届けるように、歌う|sings as if to someone far away"],
			after: ["A:歌い終えて、息をはく|finishes singing and breathes out"]
		}),
		verb("cry", "泣く 泣きだす 泣き出す 涙を流す 涙する 涙をこぼす 泣き続ける なく 泣きじゃくる 涙ぐむ", "holds back tears", {
			show: "目をうるませて、顔を上げる|lifts the face with wet eyes",
			alts: ["A:そでで、一度だけ目もとをこする|rubs the eyes once with a sleeve", "A:背中を向けて、肩をふるわせる|turns away, shoulders trembling"],
			after: ["A:顔を上げて、まっすぐ前を見る|lifts the face and looks straight ahead"]
		}),
		verb("holdback", "こらえる 堪える 我慢する 涙をこらえる 涙を我慢する", "holds back {o|the tears}", {
			before: ["A:くちびるを、きゅっと結ぶ|presses the lips tightly together"],
			alts: ["A:上を向いて、まばたきをする|looks up and blinks"],
			after: ["A:ゆっくり、息をはく|slowly breathes out"]
		}),
		verb("strikeout", "三振に取る 三振にとる 打ち取る 三振を奪う 抑える", "strikes out {o|the batter}", {
			rel: true,
			big: true,
			before: ["A:胸の前で、ボールをにぎりなおす|resets the grip on the ball in front of the chest"],
			alts: ["A:大きく振りかぶって、腕を振りぬく|winds up and swings the arm through", "-:ボールが、まっすぐミットへ吸いこまれる|the ball flies straight into the mitt"],
			after: ["A:こぶしを、小さくにぎる|makes a small fist"]
		}),
		verb("makeup2", "化粧する 化粧をする メイクする メイクをする 紅をさす 口紅を塗る", "puts on makeup", {
			before: ["A:自分の顔を、じっと見る|looks closely at their own face"],
			alts: ["A:目もとに、そっと色をのせる|gently adds color around the eyes"],
			after: ["A:顔を上げて、自分と目を合わせる|lifts the face and meets their own eyes"]
		}),
		verb("getlost", "はぐれる 離れてしまう 見えなくなる", "gets separated{w: from }", {
			rel: true,
			before: ["A:人のあいだで、足を止める|stops among the passing people"],
			alts: ["A:左右を見て、だれかを探す|looks left and right, searching for someone"],
			after: ["A:ひとりで、立ちつくす|stands there alone"]
		}),
		verb("sleep", "眠る 寝る ねむる 眠りにつく うたた寝する 昼寝する 眠りに落ちる 眠り続ける 居眠りする", "sleeps{w: beside }{t: in }", {
			state: true,
			alts: ["-:寝息に合わせて、影がゆっくり動く|a shadow moves slowly with each sleeping breath", "A:寝返りをうって、顔をこちらに向ける|turns over toward us"],
			after: ["A:ゆっくり、目を開ける|slowly opens the eyes"]
		}),
		verb("answercall", "電話がかかる 電話が鳴る 電話に出る 着信がある", "answers a call{f: from }", {
			show: "{B}からの電話に出る|answers a call from {B}",
			before: ["A:光ったスマホに、手をのばす|reaches for a glowing phone", "-:伏せたスマホのふちが、光る|the edge of a face-down phone lights up"],
			alts: ["A:スマホを耳に当てて、うなずく|nods with the phone to one ear"],
			after: ["A:電話を切って、少しだけ笑う|ends the call with a small smile"]
		}),
		verb("wake", "目を覚ます 目覚める 目をさます 起きる 目がさめる 目が覚める めざめる 夢から覚める", "wakes up{t: in }{f: from }", {
			before: ["A:目を閉じたまま、小さく動く|stirs with eyes still closed"],
			alts: ["A:体を起こして、まわりを見る|sits up and looks around"],
			after: ["A:まぶしそうに、目を細める|narrows the eyes at the light"]
		}),
		verb("dream", "夢を見る 夢見る ゆめみる 夢を追う 夢を追いかける 夢を描く", "dreams{w: of }{t: of }", {
			inner: true,
			show: "目を閉じて、夢を見ている|closes the eyes and dreams",
			alts: ["-:まぶたの向こうのような、やわらかい光が広がる|a soft light spreads, as if behind closed eyelids"],
			after: ["A:ゆっくり、目を開ける|slowly opens the eyes"]
		}),
		verb("pray", "祈る 願う 願いをかける 祈り続ける いのる ねがう 手を合わせる 信じる 信じ続ける 願い続ける", "prays{t: to }{o: for }", {
			inner: true,
			show: "両手を合わせて、目を閉じる|joins both hands and closes the eyes",
			alts: ["A:目を閉じたまま、静かに息をはく|breathes out quietly with closed eyes"],
			after: ["A:目を開けて、上を見る|opens the eyes and looks up"]
		}),
		verb("realize", "気づく 気付く 知る わかる 分かる 悟る きづく 見抜く", "realizes it", {
			inner: true,
			show: "はっと顔を上げて、動きを止める|looks up with a start and goes still",
			alts: ["A:目を見開いて、少しだけ前に出る|eyes widen as they lean forward a little"],
			after: ["A:ゆっくり、やわらかい顔になる|the face slowly softens"]
		}),
		verb("decide", "決める 決意する 覚悟する あきらめる 諦める 受け入れる 誓いを立てる", "makes up their mind", {
			inner: true,
			show: "小さくうなずいて、まっすぐ前を見る|gives a small nod and looks straight ahead",
			alts: ["A:目を閉じて、ひとつ息をはく|closes the eyes and lets out one breath"],
			after: ["A:一歩、前へふみ出す|takes one step forward"]
		}),
		verb("worry", "悩む 迷い続ける 考える 苦しむ 落ち込む うつむく 後悔する 悔やむ ためらう 不安になる おびえる 失恋する 震える ふるえる 孤独になる", "hangs their head in thought", {
			inner: true,
			show: "うつむいて、手もとを見つめる|looks down at their hands",
			alts: ["A:目を閉じて、ひたいに手を当てる|closes the eyes, a hand on the forehead"],
			after: ["A:ゆっくり、顔を上げる|slowly lifts the face"]
		}),
		verb("whisper", "つぶやく ささやく 囁く 呟く", "whispers{t: to }{o: }", {
			show: "小さく口を動かして、つぶやく|moves the lips and whispers",
			alts: ["A:くちびるを結んで、目をふせる|closes the lips and lowers the eyes"]
		}),
		verb("hearit", "聞く 聴く 再生する 耳をすます 耳を澄ます 耳をかたむける きく", "listens{o: to }{t: to }", {
			state: true,
			alts: ["A:目を閉じて、耳をすます|closes the eyes and listens closely"],
			after: ["A:目を開けて、音のするほうを見る|opens the eyes toward the sound"]
		}),
		verb("glare", "にらむ 睨む にらみ合う 睨み合う にらみつける", "glares{t: at }{o: at }", {
			rel: true,
			big: true,
			show: "{p}目をそらさず、にらみ合う|lock eyes and hold the stare",
			before: ["A:ゆっくり、足を止める|slowly comes to a stop"],
			alts: ["A:目だけを、ぐっと細める|narrows the eyes", "-:2つの影が、向かい合って動かない|two shadows face each other without moving"],
			after: ["A:ふっと、肩の力を抜く|lets the shoulders drop"]
		}),
		verb("stopping", "やむ 止む 降りやむ 鳴りやむ", "stops", { sight: true }),
		verb("trap", "閉じこめる 閉じ込める とらえる 捕らえる とじこめる 閉ざす", "traps {o|someone}{t: in }"),
		verb("put", "置く 供える 手向ける", "sets down {o|it}{t: on }", {
			show: "{p}{v}|sets down {o|it}{t: on }",
			before: ["A:{o}を持って、そっと近づく|comes closer without a sound, holding {o}"],
			alts: ["-:置かれた{o}に、光がゆっくり当たる|light slowly falls on {o} where it was set down", "A:音を立てないように、手をはなす|lets go without making a sound"],
			after: ["A:一歩さがって、ながめる|steps back and looks"]
		}),
		verb("giveride", "乗せる", "puts {o|it}{t: on }", {
			alts: ["A:前を向いたまま、口もとだけで笑う|smiles with just the corners of the mouth, facing ahead", "B:外の景色を、じっと見る|looks closely at the view outside"],
			after: ["A:一度だけ、となりを見る|glances to the side just once"]
		}),
		verb("putin", "入れる しのばせる", "slips {o|it} in{t: for }", {
			before: ["A:{o}を、手のひらにのせる|rests {o} on the palm"],
			after: ["A:手をはなして、小さくうなずく|lets go and gives a small nod"]
		}),
		verb("attach", "貼る はる 貼りつける", "puts up {o|it}{t: on }", {
			before: ["A:{o}を、少しのあいだ見つめる|looks at {o} for a moment"],
			alts: ["-:貼られた{o}に、光がゆっくり当たる|light slowly falls on {o}"],
			after: ["A:一歩さがって、{o}をながめる|steps back and looks at {o}"]
		}),
		verb("befriend", "仲良くなる 仲よくなる なかよくなる 打ち解ける", "makes friends{w: with }{t: with }", {
			rel: true,
			before: ["AB:少し離れて、たがいのようすを見る|watch each other from a little way off"],
			alts: ["AB:少しずつ、近づいていく|slowly move closer together"],
			after: ["AB:顔を見合わせて、笑う|look at each other and laugh"]
		}),
		verb("teaparty", "お茶会をする お茶をする 乾杯をする", "has tea{w: with }", {
			alts: ["-:湯気が、ゆっくりのぼる|steam slowly rises"],
			after: ["A:カップを置いて、小さく笑う|sets the cup down and smiles a little"]
		}),
		verb("packing", "荷造りする 荷造りをする 荷物をまとめる", "packs up the things in the room", {
			alts: ["-:箱が、少しずつ増えていく|the boxes slowly pile up"],
			after: ["A:手を止めて、部屋を見わたす|stops and looks around the room"]
		}),
		verb("pretend", "気づかないふりをする", "looks straight ahead, pretending not to notice", {
			alts: ["A:一瞬だけ、目がとまる|the eyes stop for just a moment"],
			after: ["A:窓の外へ、目をそらす|looks away"]
		}),
		verb("bully", "いじめる からかう", "picks on {o|someone}", {}),
		verb("turnup", "出てくる でてくる", "turns up{f: from }", {}),
		verb("cutoff", "途切れる 途絶える とぎれる", "cuts out", { sight: true }),
		verb("silent", "黙る だまる 黙りこむ 黙り込む 押し黙る", "says nothing", {
			state: true,
			alts: ["A:口を開きかけて、また閉じる|starts to speak, then closes the mouth"],
			after: ["A:小さく、息をはく|lets out a small breath"]
		}),
		verb("quit", "辞める やめる 退職する 解散する バンドを解散する", "leaves {o|it} behind", {
			show: "荷物を持って、背を向ける|picks up a bag and turns away",
			before: ["A:机の上を、片づける|clears off the desk"],
			alts: ["A:一度だけ、ふり返る|looks back just once"],
			after: ["A:大きく、息をはく|lets out a deep breath"]
		}),
		verb("shoot", "シュートを決める ゴールを決める 点を決める シュートする シュートを打つ シュートを放つ 得点する", "takes the shot and scores", {
			big: true,
			before: ["A:相手をかわして、前を向く|slips past an opponent and faces the goal"],
			alts: ["-:ボールが、まっすぐ飛んでいく|the ball flies straight ahead", "A:思いきり、足をふりぬく|swings the leg through with full force"],
			after: ["A:こぶしを、高く上げる|raises a fist high"]
		}),
		verb("thank", "感謝を伝える 感謝する お礼を言う ありがとうを言う ありがとうを伝える お祝いを言う 礼を言う", "thanks {t|someone}{o|}", {
			rel: true,
			before: ["A:言葉をさがして、少しうつむく|looks down a little, searching for the words"],
			alts: ["A:相手の目を見て、ゆっくり話す|speaks slowly, eyes on the other", "B:少しおどろいて、顔を上げる|looks up, a little surprised"],
			after: ["AB:照れたように、笑い合う|laugh together, a little shy"]
		}),
		verb("say", "言う 告げる 伝える 言い残す", "says {o|a few words}{t: to }", {
			rel: true,
			show: "{p}{v}|says {o|a few words}{t: to }",
			before: ["A:口を開きかけて、また閉じる|starts to speak, then closes the mouth"],
			alts: ["A:相手の目を見て、ゆっくり話す|speaks slowly, eyes on the other"],
			after: ["A:言い終えて、小さくうなずく|finishes speaking and gives a small nod"]
		}),
		verb("band", "バンドをやる バンドを組む バンドをする バンドを始める ライブをする ライブをやる", "plays music{w: with }", {
			big: true,
			before: ["A:楽器をかまえて、目で合図をする|lifts the instrument and gives a cue with the eyes"],
			alts: ["A:指先を、すばやく動かす|moves quick fingers over the instrument", "A:体をゆらして、音を重ねる|sways and plays on top of the others"],
			after: ["A:最後の音を聞きながら、笑い合う|laughs together as the last note fades"]
		}),
		verb("practice", "練習する 特訓する 鍛える 頑張る がんばる 努力する 働く はたらく 働き続ける 勉強する 残業する 練習を続ける", "practices {o|}{w: with }", {
			state: true,
			show: "{p}{v}|keeps at {o|the work}{w: with }",
			alts: ["A:汗をぬぐって、もう一度構える|wipes the sweat and gets ready again", "-:くり返す動きの影が、床に落ちる|the shadow of a repeated movement falls on the floor"],
			after: ["A:手をひざについて、顔を上げる|leans on the knees and lifts the face"]
		}),
		verb("compete", "試合をする 試合する 競う 競い合う 出場する 走りきる レースをする 投げ合う", "competes{w: with }{t: with }", {
			big: true,
			before: ["A:目を閉じて、息をととのえる|closes the eyes and steadies the breath"],
			alts: ["A:歯をくいしばって、前へ出る|grits the teeth and pushes ahead", "B:負けずに、前へ出る|pushes ahead, not giving in"],
			after: ["A:その場にひざをついて、息をはく|drops to the knees and breathes out"]
		}),
		verb("win", "勝つ 優勝する ゴールする 勝ち取る つかみ取る 夢をかなえる 夢を叶える ゴールテープを切る 成功する", "wins", {
			big: true,
			show: "{p}{v}|crosses the last line and wins{t: at }",
			alts: ["A:両腕を、高くつき上げる|throws both arms high"],
			after: ["A:空を見上げて、大きく息をはく|looks up and breathes out deeply"]
		}),
		verb("losegame", "負ける 敗れる 失敗する 挫折する まける", "loses", {
			show: "負けて、その場にひざをつく|loses and drops to the knees",
			alts: ["A:うつむいて、こぶしをにぎる|looks down and clenches a fist"],
			after: ["A:もう一度、顔を上げる|lifts the face once more"]
		}),
		verb("transform", "変身する 生まれ変わる 変わる なる 姿を変える 化ける 成長する 大人になる 羽化する 変わっていく うまれかわる", "turns into {t|someone new}", {
			big: true,
			before: ["A:自分の手を、じっと見る|stares at their own hands"],
			alts: ["-:光が全身を包み、輪郭だけが見える|light wraps the whole body, leaving only an outline"],
			after: ["A:新しい姿で、ゆっくり顔を上げる|slowly lifts the face in the new form"]
		}),
		verb("swell", "爆発する 盛り上がる もりあがる はじける 弾ける 解き放つ 解放される 開放される 高まる", "throws both arms wide as light bursts all around", {
			big: true,
			show: "顔を上げ、両腕を大きく広げる|lifts the face and throws both arms wide",
			before: ["A:目を閉じて、息をためる|closes the eyes and holds the breath"],
			alts: ["-:光が、いっせいにはじける|lights burst all at once"],
			after: ["A:腕を下ろして、大きく息をはく|lowers the arms and breathes out deeply"]
		}),
		verb("calm", "静かになる", "stands still in the quiet", {
			show: "静かに立って、目を閉じている|stands quietly with eyes closed",
			alts: ["A:目を閉じたまま、ゆっくり息をする|breathes slowly with eyes closed"]
		}),
		verb("brighten", "笑顔になる", "slowly breaks into a smile", {
			show: "顔をほころばせて、笑顔になる|slowly breaks into a smile",
			before: ["A:うつむいたまま、動かない|keeps looking down, not moving"],
			after: ["A:笑ったまま、前を見る|looks ahead, still smiling"]
		}),
		verb("swing", "振る 振り回す 回す", "waves {o|it} from side to side", {
			big: true,
			before: ["A:{o}を、ぎゅっとにぎる|grips {o} tightly"],
			alts: ["-:{o}が、光の中でゆれる|{o} sways in the light"],
			after: ["A:腕を下ろして、息をはく|lowers the arm and breathes out"]
		}),
		verb("overflow", "あふれる 溢れる あふれ出す こぼれる 零れる こぼれ落ちる", "spills over{f: from }", { sight: true }),
		verb("launch", "打ち上げる", "launches {o|a firework}{t: into }", {
			big: true,
			before: ["A:空を見上げて、時を待つ|looks up at the sky and waits for the moment"],
			alts: ["A:顔が、上からの光に照らされる|has the face lit by the light from above"],
			after: ["A:消えていく光を、最後まで見ている|watches the light until it is gone"]
		}),
		verb("swap", "入れ替わる 入れかわる", "trades places{t: with }{w: with }", {
			big: true,
			before: ["A:手をのばして、相手の手に重ねる|reaches out until the two hands meet"],
			alts: ["A:自分の手を、裏返して見る|turns the hands over and looks at them"],
			after: ["A:ゆっくり、まばたきをする|blinks slowly"]
		}),
		verb("appear", "見える 見えてくる 現れる あらわれる 浮かぶ 浮かび上がる 浮かびあがる 映る 映し出される みえる うかぶ 広がる ひろがる 映し出す よみがえる 蘇る 姿を現す 出てくる 顔を出す", "comes into view", { sight: true }),
		verb("shine", "光る 輝く きらめく ひかる かがやく 灯る ともる 照らされる 光りだす 光り出す きらきら光る またたく 瞬く 点滅する", "shines{t: on }", { sight: true }),
		verb("sway", "揺れる ゆれる なびく 揺らめく ゆらめく はためく", "sways{t: in }", { sight: true }),
		verb("fallrain", "降る 降りだす 降り出す 降り続く 降りそそぐ 降り注ぐ 降り積もる ふる 積もる つもる 舞い落ちる 舞い降りる 散る ちる 舞い散る", "falls{t: on }", { sight: true }),
		verb("bloom", "咲く さく 咲き誇る 咲き乱れる 芽吹く 芽を出す", "blooms{t: in }", { sight: true }),
		verb("delivered", "届く とどく", "arrives{f: from }", { sight: true }),
		verb("sound", "鳴る 響く 鳴り響く 聞こえる 聞こえてくる 流れる 鳴りつづける 鳴り続ける ひびく ながれる きこえる", "drifts through the air", { sight: true }),
		verb("sink", "沈む しずむ 暮れる", "sinks", { sight: true }),
		verb("rise", "昇る 明ける のぼってくる 夜が明ける", "rises", { sight: true }),
		verb("vanish", "消える 消えていく 消え去る 溶ける とける 溶けていく きえる 消えてしまう 燃え尽きる 崩れる 枯れる", "fades away{t: into }", {
			sight: false,
			alts: ["-:いなくなった所に、光だけが残る|only light remains where it was"]
		}),
		verb("passaway", "いなくなる 亡くなる 死ぬ この世を去る", "slowly fades into the light", {
			show: "ふり返ってから、光の中へ消えていく|looks back, then slowly fades into the light",
			alts: ["-:いなくなった所に、光だけが残る|only light remains where someone was"]
		}),
		verb("burnself", "燃える 燃え上がる もえる", "burns", { sight: true }),
		verb("move", "動く 動きだす 動き出す 動きつづける 回る まわる 回り続ける", "begins to move", { sight: false }),
		verb("be", "ある いる 置いてある", "is there{t: at }", { sight: true }),
		verb("dumped", "ふられる フラれる 振られる", "gets turned down{t: by }", {
			rel: true,
			show: "{p}{v}|stands still after being turned down{t: by }",
			alts: ["A:笑おうとして、うまく笑えない|tries to smile and cannot"],
			after: ["A:上を向いて、息をはく|looks up and breathes out"]
		}),
		verb("curse", "呪いをかける のろいをかける 魔法をかける 術をかける", "casts a spell on {t|someone}{o|}", {
			rel: true,
			big: true,
			before: ["A:指先を、まっすぐ向ける|points a finger straight ahead"],
			alts: ["-:光の粉が、うずを巻いて落ちてくる|glowing dust swirls down", "B:動きが止まり、目を見開く|goes still with widened eyes"],
			after: ["A:指先を、ゆっくり下ろす|slowly lowers the hand"]
		}),
		verb("answer", "答える こたえる 返事をする 返事する", "answers{t: }{o: }", {
			rel: true,
			show: "{p}{v}|answers{t: }",
			alts: ["A:少し考えてから、口を開く|thinks for a moment, then begins to speak"],
			after: ["A:小さく、うなずく|gives a small nod"]
		}),
		verb("backtoback", "背中合わせになる 背中合わせに立つ 背中を合わせる", "stands back to back{w: with }", {
			rel: true,
			big: true,
			before: ["AB:少しずつ、うしろ向きに近づく|step backward toward each other"],
			alts: ["-:ふたつの背中が、ぴたりと合う|two backs meet", "AB:背中を合わせたまま、同時に顔を上げる|lift their faces at the same moment, still back to back"],
			after: ["AB:背中をはなして、ふり向く|part and turn around to face each other"]
		}),
		verb("ash", "灰になる ちりになる 塵になる 光になる 泡になる 石になる", "turns to ash", {
			big: true,
			before: ["A:光のほうへ、一歩ふみ出す|takes one step toward the light"],
			alts: ["A:指先から、少しずつくずれていく|slowly crumbles from the fingertips", "-:細かい粒が、風に流れていく|fine grains drift away on the wind"],
			after: ["-:立っていた所に、光だけが残る|only light remains where someone stood"]
		}),
		verb("chorus", "大合唱になる 合唱になる 大合唱する 合唱する 声を合わせる", "turns into one big chorus", {
			big: true,
			show: "{p}みんなで声を合わせて歌う|sings together with everyone around, in one big chorus",
			before: ["A:となりの声に、耳をかたむける|listens to the voice alongside"],
			alts: ["-:重なる影が、同じ拍でゆれる|overlapping shadows sway to the same beat", "A:両手を広げて、声を受けとめる|spreads both arms, taking in the voices"],
			after: ["A:歌い終えて、まわりを見わたす|finishes singing and looks around"]
		}),
		verb("gather", "集まる 集まってくる あつまる 寄ってくる", "gathers{t: in }{w: with }", {
			before: ["-:いくつもの足音が、近づいてくる|many footsteps draw closer"],
			alts: ["-:影が、ひとつ、またひとつとふえていく|shadows join one after another"],
			after: ["A:まわりを見て、少しだけ笑う|looks around and smiles a little"]
		}),
		verb("lie", "嘘をつく うそをつく ウソをつく", "tells a lie{t: to }", {
			show: "目をそらして、{p}嘘をつく|looks away and tells a lie{t: to }",
			before: ["A:口を開きかけて、目をふせる|starts to speak and lowers the eyes"],
			alts: ["A:笑顔のまま、目だけが笑っていない|keeps smiling, but not with the eyes"],
			after: ["A:ひとりになって、息をはく|breathes out once alone"]
		}),
		verb("funnyface", "変な顔をする へんな顔をする 変顔をする おかしな顔をする", "makes a funny face{t: at }", {
			alts: ["A:ほっぺたを、両手でつぶす|squishes both cheeks with the hands"],
			after: ["A:手をはなして、相手の顔をうかがう|lets go and waits for a reaction"]
		}),
		verb("cover", "毛布をかける 毛布を掛ける 布団をかける 上着をかける", "lays a cover gently over {t|someone}", {
			rel: true,
			before: ["A:足音をしのばせて、近づく|comes closer on quiet feet"],
			alts: ["A:肩まで、そっと引きあげる|pulls it gently up to the shoulders"],
			after: ["A:しばらく、寝顔を見ている|watches the sleeping face for a while"]
		}),
		verb("loseeachother", "はぐれる 見失う", "loses sight of {o|the other}{w|} in the crowd", {
			rel: true,
			alts: ["A:人ごみの中で、ふり返る|turns around in the crowd", "A:背のびをして、まわりをさがす|stands on tiptoe, searching around"],
			after: ["A:足を止めて、名前を呼ぶ|stops and calls out the name"]
		}),
		verb("roll", "転がす ころがす", "rolls {o|it}{t: toward }", {
			alts: ["-:転がった先で、ゆっくり止まる|it rolls and slowly comes to a stop"],
			after: ["A:止まった先を、じっと見る|stares at where it stopped"]
		}),
		verb("mimic", "まねをする 真似をする まねする 真似する", "does an imitation", {
			alts: ["A:おおげさに、体を動かす|moves with big, playful gestures"],
			after: ["A:手をとめて、反応をうかがう|stops and waits for a reaction"]
		}),
		verb("bow", "礼をする お辞儀をする おじぎをする 頭を下げる", "bows deeply{t: to }", {
			before: ["A:背すじをのばして、前を見る|straightens up and looks ahead"],
			alts: ["A:頭を下げたまま、しばらく動かない|stays bowed for a while"],
			after: ["A:ゆっくり、顔を上げる|slowly lifts the face"]
		}),
		verb("drunk", "酔う 酔っぱらう 酔っ払う", "gets tipsy", {
			show: "{p}{v}|is a little tipsy",
			alts: ["A:壁に手をついて、足をとめる|puts a hand on the wall and stops"]
		}),
		verb("freeze", "凍る 凍りつく 凍える こおる", "freezes", {
			alts: ["-:白い霜が、少しずつ広がる|white frost slowly spreads"],
			after: ["A:動けないまま、目だけを動かす|moves only the eyes, unable to move"]
		}),
		verb("strand", "立ち往生する 足止めされる", "is stranded{t: on }", {
			state: true,
			alts: ["A:行く先を見て、肩をすくめる|looks down the road and shrugs"],
			after: ["A:その場に、腰を下ろす|sits down right there"]
		}),
		verb("swallow", "飲みこむ 飲み込む のみこむ 包みこむ 包み込む", "swallows {o|everything}", {
			big: true,
			alts: ["-:暗い色が、足もとから広がる|darkness spreads from the ground up"],
			after: ["-:あとには、何も残っていない|nothing is left behind"]
		}),
		verb("darken", "濃くなる 暗くなる 黒くなる", "grows darker", { sight: true }),
		verb("snap", "切れる ちぎれる", "snaps", { sight: true }),
		verb("flat", "パンクする", "goes flat", { sight: true }),
		verb("arch", "かかる 架かる", "stretches across{t: }", { sight: true }),
		verb("begin", "始まる はじまる 終わる おわる 続く つづく 残る のこる", "goes on", { sight: true })
	];
	/**
	* 同じ仲間の動詞でも、英語では言い分けるもの。
	* 日本語の側は書かれたままなので、英語だけが「飲む→食べる」のようにずれないようにする。
	*/
	const OWN_EN = {
		灰になる: "turns to ash and scatters",
		ちりになる: "turns to dust and scatters",
		塵になる: "turns to dust and scatters",
		光になる: "turns into light",
		泡になる: "turns into sea foam",
		石になる: "turns to stone",
		継ぐ: "takes over {o|the family trade}",
		始める: "starts {o|something new}",
		貸す: "lends {o|it}{t: to }",
		取り残される: "is left behind{t: on }",
		取り残す: "leaves {o|someone} behind{t: on }",
		故障する: "breaks down",
		巻く: "wraps {o|it} around the neck",
		座りこむ: "sinks down and sits{t: at }",
		座り込む: "sinks down and sits{t: at }",
		間違える: "gets {o|it} wrong",
		観覧車を回す: "turns the Ferris wheel",
		忍び込む: "sneaks into {t|the building}{o|}",
		忍びこむ: "sneaks into {t|the building}{o|}",
		疲れる: "looks worn out{t: by }",
		疲れ果てる: "looks worn out{t: by }",
		抜く: "pulls out {o|it}",
		浴びる: "is bathed in {o|the light}",
		送り出す: "sends {o|someone} off{t: to }",
		越える: "crosses {o|}",
		こえる: "crosses {o|}",
		超える: "goes beyond {o|}",
		乗り越える: "gets over {o|it}",
		飛び降りる: "jumps down{f: from }",
		足止めされる: "is held up{t: at }",
		包みこむ: "wraps around {o|everything}",
		包み込む: "wraps around {o|everything}",
		引退する: "bows deeply to the crowd one last time",
		乾杯する: "raises a glass{w: with }",
		船を出す: "takes the boat out",
		泣き笑いする: "laughs and cries at once",
		同じ夢を見る: "dreams the same dream",
		描く: "draws {o|a picture}",
		描き続ける: "keeps drawing {o|a picture}",
		絵を描く: "draws a picture",
		飲む: "drinks {o|from a glass}{w: with }",
		飲み干す: "drinks up {o|the glass}",
		のむ: "drinks {o|}",
		食べる: "eats {o|a bite}{w: with }",
		読む: "reads {o|}{t: to }",
		電話する: "calls {t|someone} on the phone",
		電話をかける: "calls {t|someone} on the phone",
		演奏する: "plays {o|music}{w: with }",
		髪を切る: "cuts the hair short",
		切る: "cuts {o|it}",
		囲む: "sits around {o|the fire}",
		倒す: "defeats {o|the enemy}",
		下ろす: "lowers {o|it}",
		おろす: "lowers {o|it}",
		転校する: "moves away to another school",
		お祝いを言う: "congratulates {t|someone}",
		再生する: "plays back {o|the recording}",
		抱きつく: "throws both arms around {o|}{t|someone}",
		飛びつく: "jumps into the arms of {o|}{t|someone}",
		めくる: "turns the pages of {o|the book}",
		投函する: "mails {o|the letter}",
		立つ: "stands{t: at }",
		振る: "waves {o|it} from side to side",
		回す: "swings {o|it} around",
		焼く: "bakes {o|}{t: for }",
		編む: "knits {o|}{t: for }",
		縫う: "sews {o|}{t: for }",
		組み立てる: "puts {o|it} together",
		淹れる: "brews {o|a cup}{t: for }",
		料理する: "cooks {o|a meal}{w: with }",
		捨てる: "throws away {o|it}",
		蹴る: "kicks {o|the ball}",
		打つ: "hits {o|the ball}",
		埋める: "buries {o|it}{t: in }",
		流す: "sets {o|it} adrift{t: on }",
		放つ: "releases {o|it}{t: into }",
		シュートする: "takes the shot",
		シュートを打つ: "takes the shot",
		脱ぐ: "takes off {o|it}",
		結ぶ: "ties {o|it}{t: to }",
		つける: "puts on {o|it}",
		押す: "pushes {o|it}",
		引く: "pulls {o|it}",
		並べる: "lines up {o|them}{t: on }",
		ならべる: "lines up {o|them}",
		飾る: "puts up {o|decorations}{t: on }",
		集める: "gathers {o|them}",
		あつめる: "gathers {o|them}",
		植える: "plants {o|a seedling}{t: in }",
		包む: "wraps {o|it}",
		置く: "sets down {o|it}{t: on }",
		供える: "offers {o|it}{t: at }",
		運ぶ: "carries {o|it}{t: to }",
		積む: "stacks {o|them}",
		落とす: "drops {o|it}{t: into }",
		忘れる: "forgets {o|it}",
		助ける: "rescues {o|someone}",
		救う: "rescues {o|someone}",
		救い出す: "rescues {o|someone}{f: from }",
		助け出す: "rescues {o|someone}{f: from }",
		支える: "supports {o|someone}",
		看病する: "tends to {o|someone} by the bedside",
		配る: "hands out {o|them}{t: to }",
		配達する: "delivers {o|it}{t: to }",
		届ける: "delivers {o|it}{t: to }",
		送る: "sends {o|it}{t: to }",
		返す: "gives {o|it} back{t: to }",
		分け合う: "shares {o|it}{w: with }",
		分ける: "shares {o|it}{w: with }{t: with }",
		残す: "leaves {o|it} behind",
		盗む: "steals {o|it}{f: from }",
		取り戻す: "takes {o|it} back{f: from }",
		取り返す: "takes {o|it} back{f: from }",
		運転する: "drives {o|the car}",
		こぐ: "pedals {o|}",
		漕ぐ: "rows {o|}",
		走らせる: "drives {o|}",
		ドライブする: "drives{w: with }{o: along }",
		車を走らせる: "drives the car{w: with }",
		卒業する: "graduates{f: from }",
		引っ越す: "moves away{t: to }{f: from }",
		旅立つ: "sets off{t: for }{f: from }",
		出る: "leaves {o|}{f|}",
		飛び出す: "runs out {o:of |}{f: of }",
		逮捕する: "arrests {o|someone}",
		捕まえる: "catches {o|someone}",
		つかまえる: "catches {o|someone}",
		勉強する: "studies {o|}{w: with }",
		働く: "works hard{w: with }",
		泣く: "cries",
		笑う: "laughs{w: with }",
		微笑む: "smiles{t: at }",
		怒る: "glares, angry{t: at }",
		謝る: "bows the head in apology{t: to }",
		大人になる: "grows up",
		成長する: "grows",
		生まれ変わる: "is reborn{t: as }",
		散る: "scatters{t: over }",
		舞い散る: "scatters{t: over }",
		積もる: "piles up{t: on }",
		溶ける: "melts away{t: into }",
		終わる: "comes to an end",
		残る: "remains{t: on }",
		始まる: "begins{f: from }",
		広がる: "spreads out{t: across }",
		現れる: "appears{t: in }",
		映る: "is reflected{t: in }",
		浮かぶ: "floats up{t: in }",
		流れる: "flows by{t: into }",
		鳴る: "rings out",
		響く: "echoes{t: through }",
		見える: "comes into view{f: from }",
		眺める: "gazes at {o|the view}{w: with }",
		ながめる: "gazes at {o|the view}{w: with }",
		見下ろす: "looks down at {o|below}",
		見つめ合う: "gazes into each other’s eyes{w: with }",
		さまよう: "wanders{o: through }",
		冒険する: "goes on an adventure{w: with }",
		通う: "goes every day{t: to }",
		飼う: "lives with {o|a pet}",
		暮らす: "lives{w: with }",
		住む: "lives{w: with }{t: in }",
		磨く: "polishes {o|it}",
		洗う: "washes {o|it}",
		掃除する: "sweeps {o|the floor}",
		塗る: "paints {o|it}",
		登る: "climbs {o|}{t: up }",
		上る: "climbs {o|}{t: up }",
		乗る: "rides {t|}{w: with }",
		乗りこむ: "gets on {t|}",
		乗り込む: "gets on {t|}",
		潜る: "dives{t: into }",
		飛び込む: "dives{t: into }",
		飛びこむ: "dives{t: into }",
		告白する: "confesses the feelings{t: to }",
		結婚する: "marries {w|}{t|}",
		おんぶする: "carries {o|} on the back",
		背負う: "carries {o|it} on the back",
		肩車する: "carries {o|} on the shoulders",
		誘う: "invites {o|}{t|}",
		教える: "teaches {t|}{o: }",
		案内する: "shows {o|}{t|} the way",
		応援する: "cheers for {o|}{t|}",
		励ます: "encourages {o|}{t|}",
		待つ: "waits{o: for }",
		探検する: "explores {o|the place}",
		探険する: "explores {o|the place}",
		前に進む: "moves forward",
		前へ進む: "moves forward",
		遭難する: "is lost in the wild",
		受け止める: "catches {o|it}",
		受けとめる: "catches {o|it}",
		キャッチする: "catches {o|it}",
		見かける: "catches sight of {o|someone}",
		声をかける: "speaks to {t|someone}",
		声を掛ける: "speaks to {t|someone}",
		拾う: "picks up {o|something}",
		拾い上げる: "picks up {o|something}",
		見つける: "finds {o|something}",
		発見する: "discovers {o|something}",
		手に入れる: "gets hold of {o|it}"
	};
	/** 三人称の s を外す */
	const bareVerb = (en) => en.replace(/^(\w+)/, (w) => w === "goes" ? "go" : w === "is" ? "are" : w.endsWith("ies") ? w.replace(/ies$/, "y") : /(ch|sh|ss|x)es$/.test(w) ? w.slice(0, -2) : w.replace(/s$/, ""));
	const verbEn = (plain, def) => OWN_EN[plain] ?? def?.en;
	const INDEX = /* @__PURE__ */ new Map();
	for (const v of VERBS) for (const p of v.plains) if (!INDEX.has(p)) INDEX.set(p, v);
	const verbOf = (plain) => INDEX.get(plain);
	/** 長い書き方から先に当てる（「走り抜ける」を「走る」と読まない） */
	const KNOWN_VERBS = [
		...INDEX.keys(),
		"できる",
		"やる"
	].sort((a, b) => b.length - a.length);
	/** 「再会」「逃避行」のように、名詞で書かれたできごと */
	const EVENT_NOUNS = {
		キス: "キスする",
		口づけ: "キスする",
		まね: "まねをする",
		真似: "まねをする",
		爆発: "爆発する",
		再会: "再会する",
		別れ: "別れる",
		お別れ: "別れる",
		さよなら: "別れる",
		出会い: "出会う",
		旅: "旅をする",
		旅立ち: "旅立つ",
		門出: "旅立つ",
		逃避行: "逃げる",
		追いかけっこ: "追いかける",
		キャッチボール: "キャッチボールをする",
		けんか: "けんかする",
		ケンカ: "けんかする",
		喧嘩: "けんかする",
		仲直り: "仲直りする",
		デート: "歩く",
		散歩: "散歩する",
		約束: "約束する",
		告白: "告白する",
		待ち合わせ: "待ち合わせる",
		対決: "戦う",
		決闘: "戦う",
		戦い: "戦う",
		一騎打ち: "戦う",
		冒険: "冒険する",
		練習: "練習する",
		挑戦: "挑戦する",
		帰省: "帰る",
		里帰り: "帰る",
		帰郷: "帰る",
		見送り: "見送る",
		ドライブ: "車を走らせる",
		荷造り: "荷造りする",
		お茶会: "お茶会をする",
		試合: "試合をする",
		変身: "変身する",
		引っ越し: "引っ越す",
		卒業: "卒業する",
		ダンス: "踊る",
		片思い: "片思いする",
		片想い: "片思いする",
		失恋: "別れる",
		結婚式: "結婚する",
		かくれんぼ: "かくれんぼする",
		おつかい: "歩く"
	};
	//#endregion
	//#region src/features/tools/mv-idea/lib/story/parse.ts
	const PARTICLES = /^(に向かって(?=[一-龯])|のために|のため(?=[、。])|の代わりに|のかわりに|として|からの|までの|への|での|との|とは|には|では(?!ぐれ)|じゃ(?=な[くい])|へは|からは|まで|から|だけを|だけが|だけの|だけ|しか|より|って|が|は|を|に|で|と|へ|も|の|や)/;
	const SPACE = /[\s\u3000]/;
	const STOP = /[、。,.!！?？「」『』()（）\n・…―—〜~]/;
	/** 名詞の前後の「〜が」「〜と」ではなく、動詞の送りがなの一部であるもの */
	const VERB_KANA = /^([上下曲転広繋拡挙塞仕]が[らりるれろっ]|落と[さしすせそ]|積も[らりるれっ]|[燃冷増癒費絶]や[さしすせそ]|[奏撫愛茹]で[るて]|[動乾明]か[さしすせそ]|向か[わいうえおっ])/;
	const MARKERS = [
		[/^(最初|はじめ(?!て)|始め|冒頭|出だし|イントロ|序盤)(は|に|では|で|には|から)?(?=[、\s一-龯ァ-ヴぁ-ん])/, "start"],
		[/^(大サビ|ラスサビ|最後のサビ|サビ)(では|で|は|に|には|から)(?=[、\s一-龯ァ-ヴぁ-ん])/, "chorus"],
		[/^(いちばん最後|最後の最後|最後|ラスト|結末|エンディング|終わり|終盤|クライマックス)(には|に|は|では|で)(?=[、\s一-龯ァ-ヴぁ-ん])/, "end"],
		[/^(やがて|ついに|とうとう|いつしか)、?/, null]
	];
	const ADVERBS = /^(([一-龯ァ-ヴー]{1,6}が)?(見えなくなる|いなくなる|聞こえなくなる|夜が明ける|朝が来る|日が暮れる|声がかれる|力つきる|力尽きる)まで|(だれ|誰)(にも|とも|も)(?!いな|居な)|(だまって|黙って)(?!い|る|た)|無言で|何も言わずに|ひとり(?=もう一度|静かに|だまって|黙って)|[0-9０-９一二三四五六七八九十百千何数]+(年|日|か月|ヶ月|時間|週間)(ぶりに|ぶりの|後に|後の)|裸足で|はだしで|久しぶりに|ひさしぶりに|ゆっくり(と)?|そっと|ずっと|きっと|もっと|やっと|ふと|じっと|そして|それから|自分らしく|らしく|大声で|大きな声で|小声で|雨の中|雪の中|けれど|けど|でも|だけど|しかし|まるで|いつも|いつまでも|どこまでも|何度も|なんども|もう一度|もういちど|一度だけ|一度|また|もう|まだ|すぐ(に)?|突然|急に|静かに|激しく|強く|優しく|やさしく|高く|遠く(へ|に|まで|から)?|近く(で|に)?|大きく|小さく|楽しく|元気に|少しずつ|だんだん(と)?|どんどん|少しだけ|少し|ひとりで|一人で|ひとりきりで|一人きりで|ふたりで|二人で|二人とも|ふたりとも|２人で|2人で|ふたりきりで|二人きりで|みんなで|全員で|いっしょに|一緒に|互いに|お互いに|向かい合って|毎晩|毎日|毎朝|毎年|今日(も|は)?|今夜(も|は|だけは)?|明日(は|も)?|昨日|いつか|今も|いまも|今は|いまは|昔(は|から)?|むかし(は)?|とても|すごく|ただ|ひたすら|全力で|必死に|夢中で|こっそり(と)?|はじめて|初めて|片手に|両手に|まっすぐ(に)?|ぎゅっと|ぽつんと|ひとつずつ|一つずつ|一人ずつ(に)?|一歩ずつ|力いっぱい|思いきり|思い切り|最後まで|朝まで|夜明けまで|夜通し|一晩中|一日中|どこかで|どこかへ|どこか|誰かに|なぜか|本当は|ほんとうは|自分で|自ら|その(?=とき|後|あと)|それでも|だから|実は|じつは|[何数]+(年|日|か月|ヶ月|時間|週間)も|ある(日|朝|夜|晩)|[三四五六七八九3-9３-９]人(全員)?で(?!は))/;
	const GREETING = /^[「『]?(行ってきます|いってきます|行ってらっしゃい|いってらっしゃい|ただいま|おかえり(なさい)?|さよなら|さようなら|またね|ありがとう|ごめんね?|おめでとう|おはよう|おやすみ|大好き|好き)[」』]?(と|って)(?=[、一-龯ァ-ヴぁ-ん])/;
	/** かなだけで書かれた、人や物の名前になりやすい言葉。うしろに助詞が来る形のときだけ使う */
	const KANA_NOUN = /^([ぁ-んー]{2,8}?)(?=(が|は|を|に|で|と|の|も|へ|から|まで)(?:[、一-龯ァ-ヴぁ-ん]|$))/;
	const NOT_NOUN = /^(何|それ|これ|あれ|どれ|そこ|ここ|あそこ|こと|もの|とき|よう|ため|まま|そう|こう|どう|なに|いつ|いま|まだ|もう|また|ずっと|そして|でも|けど|から|ので|のに|して|した|する|なり|なっ|いる|ある|ない|たち|だけ|ほど|くらい|ぐらい|など|ながら|つつ|たび|ところ|むこう|あいだ|うち|さき|あと|まえ|そば|となり|なか|うえ|した|ほう)$/;
	const PERSON_SUFFIX = /^(たち|達|さん|ちゃん|くん|君(?=[がはをにとの])|さま|様|同士|どうし)/;
	/** 辞書に無い名詞に付くと、人だと分かる言葉（「生徒たち」「店長さん」） */
	const PERSON_MARK = /^(たち|達|さん|ちゃん|くん|さま|様)(?=[がはをにとのもへやで、。\s]|から|だけ|$)/;
	const COUNT = /^([0-9０-９]{1,2}人組|[0-9０-９一二三四五六七八九十]{1,2}人(?!暮)|[0-9０-９一二三四五六七八九十]{1,2}匹|ふたり|二人)/;
	const PERSON_TAIL = /(員|士|師|者|手|家|屋さん|娘|兵|職人|選手|監督|さん|くん|ちゃん|さま|王|侍|姫|騎士|人|役|生)$/;
	const NOT_PERSON = /(上手|下手|両手|片手|右手|左手|拍手|相手方|我が家|家|部屋|人生|先生き|誕生|一生|人工|今人)$/;
	const PLACE_TAIL = /(町|村|市|県|駅|店|屋|館|室|場|園|島|湖|寺|城|塔|所|堂|街|国|区|港|谷|浜|前|裏|中|下|上|ランド|パーク|ホール|センター|タワー|ルーム|ハウス|スタジアム|アリーナ|ビル|フロア|カフェ|通り)$/;
	/** 送りがなの入った名詞（「思い出」「落ち葉」）。動詞と取り違えないように、先に当てる */
	const WORD_NOUNS = [.../* @__PURE__ */ new Set([
		...Object.keys(PEOPLE_EN),
		...Object.keys(THINGS_EN),
		...Object.keys(EVENT_NOUNS),
		...EXTRA_NOUNS
	])].filter((w) => w.length >= 2).sort((a, b) => b.length - a.length);
	/** 「子どものころの」「放課後の」。ひとかたまりで、うしろの名詞を説明する言葉 */
	const WHOLE_MODS = [...Object.keys(PLACE_OF), ...Object.keys(ADJECTIVES)].filter((w) => w.endsWith("の")).sort((a, b) => b.length - a.length);
	const NOT_AFTER_NOUN = /^(す(?![ぐべみず])|した|して|し[、。]|さ[れせ])/;
	function wordNoun(text, at) {
		const word = WORD_NOUNS.find((w) => text.startsWith(w, at)) ?? "";
		if (!word) return "";
		const rest = text.slice(at + word.length);
		if (NOT_AFTER_NOUN.test(rest)) return "";
		return /[ぁ-ん]/.test(word) || !/^[一-龯々ァ-ヴー]/.test(rest) ? word : "";
	}
	/**
	* 「首飾りを」「落書きを」「待ち合わせの」。動詞の「飾る・書く」が名詞になったもの。
	* うしろに「を・は・の・も・が」が来たら、動詞ではなく名詞。ここで読まないと、相手や物がだまって消える。
	*/
	const OKURI_NOUN = /^[一-龯々]{1,4}(?:[わらさかたなばまけげせてべめれきぎしちびみりえ]?[きぎしちびみりけげせてべめれえ](?=を)|[わらさかたなばまけげせてべめれきぎしちびみりえ]?[きぎしちびみりけげせべめれえ](?=[はもの](?!の))|[わらさかたなばまけげせべめれえ]?[きぎちびみりけげせべめれ](?=が(?![らりるれろっ]))|い(?=[をは]))/;
	function okuriNoun(text, at) {
		const word = text.slice(at).match(OKURI_NOUN)?.[0] ?? "";
		return /^(初めて|改めて|極めて|決して|全て|果たして|若し|但し|少し|美し|愛し|激し|優し|寂し|悲し|楽し|嬉し|苦し|正し|新し|珍し|懐かし|恋し)/.test(word) ? "" : word;
	}
	/** 「私」「僕」。歌う人自身＝主役のこと */
	const SELF = /^(私|僕|俺|わたし|あたし|ぼく|おれ|自分|主人公|うち|我)$/;
	const PRONOUN = /^(彼|彼女|相手|その人|あの人|君|きみ|あなた|お前|おまえ|あの子|その子)$/;
	const PAIR = /^(二人|ふたり|2人|２人|両者|お互い)$/;
	/** 自分のことや、役の名前。うしろに「〜は◯◯。」とあれば、その人のこと */
	const ROLE = /^(私|僕|俺|わたし|あたし|ぼく|おれ|主人公|彼|彼女|あの人|その人|犯人|正体|黒幕|相手|語り手|主役)$/;
	/** この文の中だけで分かった、人の名前（「ユキはハルトに告白する」のユキとハルト） */
	let names$1 = /* @__PURE__ */ new Set();
	/** かたかなの名前。「告白する」のような、人どうしのできごとの前後にある、辞書に無い言葉だけを人と読む */
	function findNames(text, matches) {
		const out = /* @__PURE__ */ new Set();
		const known = (w, at) => matches.some((m) => m.index < at + w.length && at < m.index + m.word.length) || Object.hasOwn(THINGS_EN, w) || Object.hasOwn(PEOPLE_EN, w) || Object.hasOwn(EVENT_NOUNS, w) || SONG_NOUN.test(w) || SOUND_SOURCE.test(w);
		for (const s of text.matchAll(/[^。！!？?\n]+/g)) {
			if (!KNOWN_VERBS.some((v) => {
				const d = verbOf(v);
				return v.length >= 2 && d !== void 0 && (d.rel || d.inner || /^(cry|laughwith|shout|whisper|sing|sleep|wake|sit)$/.test(d.id)) && s[0].includes(v.endsWith("する") ? v.slice(0, -2) : v.slice(0, -1));
			})) continue;
			const found = [...s[0].matchAll(/(?<![ァ-ヴー])([ァ-ヴー]{2,6})(は|が|と|に|を|も|の)/g)].filter((m) => !known(m[1], s.index + m.index));
			if (!found.some((m) => /[はが]/.test(m[2]))) continue;
			for (const m of found) if (/[はがと]/.test(m[2]) || m[2] === "に" && found.length > 1) out.add(m[1]);
		}
		return out;
	}
	function nounKind(head, motif, particle) {
		if (names$1.has(head)) return "who";
		if (/^[0-9０-９一二三四五六七八九十百千何数]+(秒|分|時|時間|年|日|週間|か月|ヶ月|回|周|歳|才)(間|目|前|後)?$/.test(head)) return "time";
		if (/^([0-9０-９一二三四五六七八九十]{1,2}|何)人(組)?$/.test(head)) return "who";
		if (/(^|の)(日|前の日|次の日)$|記念日$|誕生日$/.test(head)) return "time";
		if (/.(曲|歌|ソング|バラード|ポップス?|ロック|ナンバー|ワルツ|チューン)$/.test(head) || SONG_NOUN.test(head) && !motif) return "song";
		if (/^.{2,}[0-9０-９一二三四五六七八九十]人(組|兄弟|姉妹)?$/.test(head) && Object.hasOwn(PEOPLE_EN, head.replace(/[0-9０-９一二三四五六七八九十]人(組|兄弟|姉妹)?$/, ""))) return "who";
		if (Object.hasOwn(PEOPLE_EN, head) || SELF.test(head) || PRONOUN.test(head) || PAIR.test(head)) return "who";
		if (motif && motif.kind !== "act") return motif.kind;
		if (ABSTRACT_NOUN.test(head)) return "abstract";
		if (Object.hasOwn(THINGS_EN, head)) return (PLACE_TAIL.test(head) || /(ライブ|会|式)$/.test(head)) && /^(で|に|へ|から|まで)/.test(particle) ? "place" : "prop";
		if (SONG_NOUN.test(head)) return "song";
		if (PERSON_TAIL.test(head) && !NOT_PERSON.test(head) && /^(が|は|も|を|と|に|の|$)/.test(particle)) return "who";
		if (PLACE_TAIL.test(head) && head.length >= 2) return "place";
		return motif?.kind === "act" ? "act" : "other";
	}
	/** 「帰りたくないと君が言った」「待ってるよと叫ぶ」。話した中身は、ひとまとまりで読む */
	const QUOTE = /^「?([^、。「」\n]{2,20}?(?:ない|たい|だ|よ|ね|ぞ|な|う|く|す|つ|む|る|た|て|ろ|え))」?と(?=[^、。\n]{0,8}?(?:言[うっいわ]|叫|つぶや|呟|ささや|囁|告げ|願|祈))/;
	/** 「最初は静かで」「最後は温かくなる」。動詞ではないが、画面のようすを言っている */
	const STATES = [
		[/^(気づか|気付か|知ら|見|聞こえ)ないふりを(する|して|した|し)/, "気づかないふりをする"],
		[/^(静か|しずか|穏やか|おだやか)(に始まって|に始まり|に始まる|に入って|に入り|で|に|だ|$)(?=[、。\s]|$)/, "静かになる"],
		[/^(温か|暖か|あたたか|明る|あかる|やさし|優し|幸せ|しあわせ|前向き|ポジティブ|ハッピー)(く|い|に|な)*(気持ちに)?(なる|なって|なり|終わる|終わって|終わり|おわる|晴れる|包まれる)/, "笑顔になる"]
	];
	/** 1つの文を、名詞・動詞・副詞に切る */
	function tokenize(text, from, to, matches, sounds, missed) {
		const out = [];
		const nouns = /* @__PURE__ */ new Map();
		for (const m of matches) if (m.motif.kind !== "act") nouns.set(m.index, m);
		const src = text.slice(0, to);
		const startsNoun = (i) => nouns.has(i) || wordNoun(src, i) !== "" || /[一-龯々ァ-ヴーA-Za-z0-9]/.test(src[i] ?? "") || /^(ふたり|ひとり|みんな|わたし|ぼく|きみ|あなた|もの|こと|ところ|おもちゃ|たち)/.test(src.slice(i));
		let i = from;
		const readVerb = (at) => {
			const first = src[at];
			let best = null;
			for (const plain of KNOWN_VERBS) {
				if (plain[0] !== first) continue;
				if (plain === "やる" && src[at - 1] !== "を") continue;
				const stem = plain.length - (classOf(plain) === "suru" ? 2 : 1);
				if (best && stem < best.stem) continue;
				const cls = classOf(plain);
				if (!src.startsWith(cls === "suru" ? plain.slice(0, -2) : plain.slice(0, -1), at)) continue;
				const reading = readConjugation(src, at, plain, cls);
				if (!reading) continue;
				const next = src[reading.end] ?? "";
				if (/[ぁ-ん]/.test(next) && !startsNoun(reading.end) && ![
					"te",
					"cond",
					"while",
					"purpose"
				].includes(reading.form) && reading.link === "" && !/^(はず|まま|ところ|こと|もの|の)/.test(src.slice(reading.end))) continue;
				if (!best || stem > best.stem || reading.end > best.reading.end) best = {
					plain,
					def: verbOf(plain),
					reading,
					stem
				};
			}
			if (best) return best;
			const front = src.slice(at).match(/^[一-龯々][いきしちにひみりぎじびえけせてねめれげぜべ](?=[一-龯々][ぁ-ん])/)?.[0];
			if (front && !/[にてで]$/.test(front) && !nouns.has(at) && !nouns.has(at + 1)) {
				const back = readVerb(at + 2);
				if (back && back.plain !== "する" && back.reading.form !== "stem") {
					const plain = `${front}${back.plain}`;
					return {
						plain,
						def: verbOf(plain) ?? (/(出す|始める|続ける|終える|きる|切る)$/.test(back.plain) ? back.def : void 0),
						reading: back.reading
					};
				}
			}
			if (!/[一-龯々ァ-ヴ]/.test(first)) return null;
			const g = guessVerb(src, at, startsNoun);
			if (g && (/[にと]なる$/.test(g.plain) || src.startsWith("向け", at))) return null;
			return g ? {
				plain: g.plain,
				def: verbOf(g.plain),
				reading: g.reading
			} : null;
		};
		const readNoun = (at) => {
			let p = at;
			const mods = [];
			let head = "";
			let headAt = at;
			let motif;
			let person = false;
			for (let guard = 0; guard < 6; guard++) {
				const whole = WHOLE_MODS.find((w) => src.startsWith(w, p));
				if (whole && /[一-龯ァ-ヴぁ-んA-Za-z]/.test(src[p + whole.length] ?? "")) {
					mods.push(whole);
					p += whole.length;
					continue;
				}
				const adj = src.slice(p).match(ADJ_WORD)?.[0];
				if (adj && (startsNoun(p + adj.length) || KANA_NOUN.test(src.slice(p + adj.length)))) {
					mods.push(adj);
					p += adj.length;
					continue;
				}
				headAt = p;
				const hit = nouns.get(p);
				const count = src.slice(p).match(COUNT)?.[0];
				const run = src.slice(p).match(/^[一-龯々〆ヶァ-ヴーA-Za-z0-9０-９]+/)?.[0] ?? "";
				let word = hit && hit.word.length >= run.length ? hit.word : run;
				if (count && count.length >= word.length) word = count;
				if (hit && word === hit.word) {
					const more = src.slice(p + word.length).match(/^[一-龯々ァ-ヴー]+/)?.[0];
					if (more && !/[ぁ-ん]$/.test(word)) word += /^[0-9０-９一二三四五六七八九十]+人/.test(more) ? "" : more;
				}
				if (/^お?[一-龯]/.test(src.slice(p)) && src[p] === "お" && !hit) word = src.slice(p).match(/^お[一-龯]+/)?.[0] ?? word;
				const known = wordNoun(src, p) || okuriNoun(src, p);
				if (known.length > word.length) word = known;
				if (!word) {
					const kana = src.slice(p).match(KANA_NOUN)?.[1];
					if (!kana || NOT_NOUN.test(kana)) return null;
					word = kana;
				}
				if (!word || NOT_NOUN.test(word)) return null;
				const kanaTail = src.slice(p + word.length).match(/^(ども(?!の?ころ)|ども|さん|ちゃん|くん)/)?.[0];
				if (kanaTail && !(hit && hit.word.length > word.length)) word += kanaTail;
				motif = hit && word.startsWith(hit.word) && (hit.word === word || !/[一-龯ァ-ヴ]{2,}$/.test(word.slice(hit.word.length))) ? hit.motif : matchMotifs(word).filter((m) => m.motif.kind !== "act" && word.endsWith(m.word)).pop()?.motif;
				head = word;
				p += word.length;
				const mark = !motif && !Object.hasOwn(PEOPLE_EN, head) && !Object.hasOwn(THINGS_EN, head) && /[一-龯々ァ-ヴー]$/.test(head) ? src.slice(p).match(PERSON_MARK)?.[0] : void 0;
				if (mark) {
					head += mark;
					p += mark.length;
					person = true;
				}
				const suffix = src.slice(p).match(PERSON_SUFFIX)?.[0];
				if (suffix && (motif?.kind === "who" || Object.hasOwn(PEOPLE_EN, head) || PERSON_TAIL.test(head))) {
					head += suffix;
					p += suffix.length;
				}
				const many = src.slice(p).match(COUNT)?.[0];
				if (many && (motif?.kind === "who" || Object.hasOwn(PEOPLE_EN, head))) {
					head += many;
					p += many.length;
				}
				const sound = SOUND_SOURCE.test(head) ? src.slice(p).match(SOUND_OF)?.[0] : void 0;
				if (sound) {
					sounds.push(`${head}${sound}`.replace(/^と/, ""));
					p += sound.length;
					const particle = src.slice(p).match(PARTICLES)?.[0] ?? "";
					return {
						text: src.slice(at, p),
						head: `${head}${sound}`,
						mods,
						kind: "sound",
						start: at,
						end: p + particle.length,
						particle,
						comma: STOP.test(src[p + particle.length] ?? ""),
						mates: []
					};
				}
				const no = src.slice(p).match(/^(への|での|との|からの|までの|の)(?=.)/)?.[0];
				if (no && !/^の(ため|代わりに|かわりに)/.test(src.slice(p)) && !/^の(が|は|を|に|で|も)(?![一-龯])/.test(src.slice(p))) {
					const next = p + no.length;
					const more = startsNoun(next) || ADJ_WORD.test(src.slice(next)) || KANA_NOUN.test(src.slice(next)) || /^お[一-龯]/.test(src.slice(next));
					const inner = src.slice(p).match(/^の(中|上|下|前|横|隣|奥|端|すみ|隅|真ん中|むこう|向こう|そば|近く|裏|底|間)(?=(で|に|へ|を|から|は|が|まで|の|、|$))/)?.[0];
					if (inner && motif?.kind !== "who") {
						head += inner;
						p += inner.length;
						if (!src.startsWith("の", p)) break;
						mods.push(`${head}の`);
						p += 1;
						continue;
					}
					if (more && !readVerbOnly(next)) {
						mods.push(`${head}${no}`);
						p = next;
						continue;
					}
				}
				break;
			}
			if (!head) return null;
			if (head.length === 1 && VERB_KANA.test(src.slice(headAt))) return null;
			let particle = src.slice(p).match(PARTICLES)?.[0] ?? "";
			if (particle === "には" && readVerb(p + 1)?.def) particle = "に";
			const rest = src[p + particle.length] ?? "";
			if (!particle && rest && /[ぁ-ん]/.test(rest) && !SPACE.test(rest)) {
				if (!motif && !Object.hasOwn(PEOPLE_EN, head)) return null;
			}
			const only = particle === "だけが" ? particle.length : 0;
			if (only > 0) particle = "が";
			const toward = particle === "に向かって" ? particle.length : 0;
			if (toward > 0) particle = "に";
			const kind = src.startsWith("向け", p) ? "song" : particle === "として" ? "abstract" : person ? "who" : nounKind(head, motif, particle);
			return {
				text: `${mods.join("")}${head}${only > 0 ? "だけ" : ""}`,
				head,
				mods,
				kind,
				motif: motif?.kind === "act" ? void 0 : motif,
				start: at,
				end: p + (toward || only || particle.length),
				...only > 0 ? { only: true } : {},
				particle,
				comma: STOP.test(rest) || rest === "",
				mates: []
			};
		};
		/** 「の」のうしろが動詞なら、名詞をつながない */
		function readVerbOnly(at) {
			if (nouns.has(at)) return false;
			if (/^(まね|真似|キス|口づけ)を/.test(src.slice(at))) return false;
			const v = readVerb(at);
			return v !== null && v.reading.form !== "stem" && /[ぁ-ん]/.test(src[at + 1] ?? "");
		}
		/** 読めずに飛ばした、直前の1文字の場所 */
		let skipped = -2;
		while (i < to) {
			const c = src[i];
			if (STOP.test(c)) {
				out.push({
					type: "break",
					at: i
				});
				i++;
				continue;
			}
			if (SPACE.test(c)) {
				i++;
				continue;
			}
			const rest = src.slice(i);
			const mark = MARKERS.map(([re, marker]) => ({
				m: rest.match(re)?.[0],
				marker
			})).find((x) => x.m);
			if (mark?.m && (mark.marker === null || out.length === 0 || out[out.length - 1].type !== "noun" || STOP.test(src[i - 1] ?? ""))) {
				out.push({
					type: "mark",
					marker: mark.marker,
					at: i,
					end: i + mark.m.length
				});
				i += mark.m.length;
				continue;
			}
			const greet = rest.match(GREETING)?.[0];
			if (greet) {
				out.push({
					type: "adverb",
					text: greet,
					at: i
				});
				i += greet.length;
				continue;
			}
			const before = out[out.length - 1];
			const quote = !before || before.type === "break" || before.type === "mark" || before.type === "noun" && /^(が|は|も|に|で)$/.test(before.noun.particle) ? rest.match(QUOTE) : null;
			if (quote && !(startsNoun(i) && /^[一-龯ァ-ヴーぁ-ん]{1,6}(が|は|も|で)/.test(quote[1]))) {
				out.push({
					type: "adverb",
					text: `「${quote[1]}」と`,
					at: i
				});
				i += quote[0].length;
				continue;
			}
			const whole = WHOLE_MODS.find((w) => /^(昔|あの日|あのころ|あの頃)の/.test(w) && rest.startsWith(w) && startsNoun(i + w.length)) ? readNoun(i) : null;
			if (whole) {
				out.push({
					type: "noun",
					noun: whole
				});
				i = whole.end;
				continue;
			}
			const manner = rest.match(/^([一-龯々]{1,2}しくて|[一-龯々]くて|やさしくて|さびしくて|かわいくて)(?=[、。\s]|$)/)?.[0];
			if (manner) {
				missed.push(manner);
				i += manner.length;
				continue;
			}
			const adverb = rest.match(ADVERBS)?.[0];
			if (adverb) {
				out.push({
					type: "adverb",
					text: adverb,
					at: i
				});
				i += adverb.length;
				continue;
			}
			const state = STATES.map(([re, plain]) => ({
				m: rest.match(re)?.[0],
				plain
			})).find((x) => x.m);
			if (state?.m) {
				const reading = {
					end: i + state.m.length,
					form: "te",
					link: "",
					neg: false,
					passive: false,
					going: false
				};
				out.push({
					type: "verb",
					plain: state.plain,
					def: verbOf(state.plain),
					reading,
					at: i
				});
				i = reading.end;
				continue;
			}
			const like = rest.match(/^[一-龯々ァ-ヴーぁ-ん]{1,8}?(のように|みたいに)/)?.[0];
			if (like) {
				out.push({
					type: "adverb",
					text: like,
					at: i
				});
				i += like.length;
				continue;
			}
			const adj = rest.match(ADJ_WORD)?.[0];
			if (adj && startsNoun(i + adj.length)) {
				const n = readNoun(i);
				if (n) {
					out.push({
						type: "noun",
						noun: n
					});
					i = n.end;
					continue;
				}
			}
			const noise = rest.match(/^(側(になる|に回る|へ回る|にまわる)|向けて|向けた|はずの|ままの|ような|ように|みたいな|みたいに|たびに|だった|である|です|だけど|だ)/)?.[0];
			if (noise) {
				i += noise.length;
				continue;
			}
			const event = wordNoun(src, i);
			if (event && Object.hasOwn(EVENT_NOUNS, event) && !readVerb(i)?.def) {
				const at = i + event.length;
				const doing = (src.startsWith("を", at) ? 1 : 0) ? readConjugation(src, at + 1, "する") ?? readConjugation(src, at + 1, "果たす") : null;
				if (doing) {
					out.push({
						type: "verb",
						plain: EVENT_NOUNS[event],
						def: verbOf(EVENT_NOUNS[event]),
						reading: doing,
						at: i
					});
					i = doing.end;
					continue;
				}
			}
			const v = skipped === i - 1 && /[ぁ-ん]/.test(c) && /[あ-こた-んさしすせそ]/.test(src[i - 1]) && !/[をでにがはもとだ]/.test(src[i - 1]) ? null : readVerb(i);
			const hit = nouns.get(i);
			const known = wordNoun(src, i);
			if (v && !(known && i + known.length >= v.reading.end - (v.reading.form === "stem" ? 1 : 0) && !/^(て|で|た|だ)/.test(src.slice(i + known.length))) && !(hit && i + hit.word.length >= v.reading.end) && !(v.reading.form === "stem" && Object.hasOwn(EVENT_NOUNS, src.slice(i, v.reading.end)))) {
				out.push({
					type: "verb",
					plain: v.plain,
					def: v.def,
					reading: v.reading,
					at: i
				});
				i = v.reading.end;
				continue;
			}
			const n = readNoun(i);
			const denied = n && /^(では|じゃ)$/.test(n.particle) ? src.slice(n.end).match(/^な(くて|く|かった|い)、?/)?.[0] : void 0;
			if (n && denied) {
				out.push({
					type: "denied",
					noun: n
				});
				i = n.end + denied.length;
				continue;
			}
			const work = n && n.mods.length > 0 && n.particle === "を" && n.head !== "練習" && Object.hasOwn(EVENT_NOUNS, n.head) ? readConjugation(src, n.end, "する") : null;
			if (n && work) {
				const whole = /^(キス|口づけ|まね|真似)$/.test(n.head);
				out.push({
					type: "verb",
					plain: whole ? `${n.text}をする` : EVENT_NOUNS[n.head],
					def: verbOf(EVENT_NOUNS[n.head]),
					reading: work,
					at: n.start
				});
				i = work.end;
				continue;
			}
			if (n) {
				const prev = out[out.length - 1];
				if (prev?.type === "noun" && /^(と|や)$/.test(prev.noun.particle) && !prev.noun.comma && prev.noun.end === n.start && (n.particle !== "" || n.end >= to) && !/^(と|や)$/.test(n.particle) && prev.noun.kind === n.kind && (n.kind === "who" ? /^(が|は|も|の|を|に|で|)$/.test(n.particle) : true)) {
					out.pop();
					out.push({
						type: "noun",
						noun: {
							...n,
							start: prev.noun.start,
							mates: [...prev.noun.mates, prev.noun]
						}
					});
				} else out.push({
					type: "noun",
					noun: n
				});
				i = n.end;
				continue;
			}
			skipped = i;
			i++;
		}
		return out;
	}
	const isTimeNoun = (n) => n.kind === "time" || /^(とき|時|日|夜|朝|昼|夕方|ころ|頃|春|夏|秋|冬|あと|後|前|まえ|今|昔)$/.test(n.head);
	function parseStory(text) {
		const matches = matchMotifs(text);
		const parsed = {
			clauses: [],
			loose: [],
			sounds: [],
			marks: [],
			missed: [],
			denied: [],
			same: []
		};
		names$1 = findNames(text, matches);
		const ends = [...text.matchAll(/[。!！?？\n]+/g)];
		let from = 0;
		let sentence = 0;
		for (const stop of [...ends.map((m) => ({
			at: m.index,
			next: m.index + m[0].length
		})), {
			at: text.length,
			next: text.length
		}]) {
			if (stop.at > from) readSentence(text, from, stop.at, sentence++, matches, parsed);
			from = stop.next;
		}
		return parsed;
	}
	function readSentence(text, from, to, sentence, matches, parsed) {
		const tokens = tokenize(text, from, to, matches, parsed.sounds, parsed.missed);
		let args = [];
		let adverbs = [];
		let marker = null;
		let start = from;
		/** いま話している人（「男性が、」）。あとの節にも引きつぐ */
		let topic;
		const push = (t, head, own = args, keep = [], inside = false) => {
			const by = own[own.length - 1];
			const holder = by?.kind === "who" && by.particle === "の" && by.end === t.at && /^[^を]{1,4}を/.test(t.plain) ? by : void 0;
			if (holder) own = own.slice(0, -1);
			else if (by?.kind === "who" && by.particle === "の" && by.end === t.at) own = [...own.slice(0, -1), {
				...by,
				particle: "が"
			}];
			const list = topic && !inside && !own.some((a) => /^(が|は|も)$/.test(a.particle) && a.kind === "who") && !own.includes(topic) ? [topic, ...own] : own;
			parsed.clauses.push({
				plain: t.plain,
				def: t.def,
				reading: t.reading,
				args: list,
				adverbs,
				head,
				marker,
				sentence,
				aside: false,
				raw: text.slice(t.at, t.reading.end - t.reading.link.length),
				...holder ? { owner: holder } : {},
				start: Math.min(start, ...own.map((a) => a.start)),
				end: head ? Math.max(t.reading.end, head.end) : t.reading.end,
				verbAt: t.at
			});
			args = keep;
			adverbs = [];
			start = t.reading.end;
		};
		tokens.forEach((t, i) => {
			if (t.type === "mark") {
				marker = t.marker ?? marker;
				parsed.marks.push({
					start: t.at,
					end: t.end
				});
				if (t.marker) topic = void 0;
				return;
			}
			if (t.type === "adverb") {
				adverbs.push(t);
				return;
			}
			if (t.type === "break") return;
			if (t.type === "denied") {
				parsed.denied.push(t.noun);
				return;
			}
			if (t.type === "noun") {
				const n = t.noun;
				const prev = tokens[i - 1];
				const last = parsed.clauses[parsed.clauses.length - 1];
				if (prev?.type === "verb" && /^(前|まえ|とき|時|あと|後|間|あいだ|うち|頃|ころ)$/.test(n.text) && /^(に|は|、|)$/.test(n.particle)) {
					if (/^(前|まえ)$/.test(n.text) && last && last.verbAt === prev.at && !last.args.some((a) => a.kind === "who")) {
						parsed.clauses.pop();
						adverbs.push({
							text: text.slice(last.start, n.end),
							at: last.start
						});
					}
					return;
				}
				if (prev?.type === "verb" && last && last.verbAt === prev.at && !last.head && (last.reading.form === "plain" || last.reading.form === "past") && last.reading.link === "") {
					last.head = n;
					last.end = Math.max(last.end, n.end);
					last.aside = n.particle !== "" && n.kind !== "song";
					if (last.aside) for (let k = parsed.clauses.length - 2; k >= 0; k--) {
						const p = parsed.clauses[k];
						if (p.sentence !== sentence || p.reading.form !== "te" || p.args.some((a) => a !== topic) || p.end !== last.verbAt) break;
						p.aside = true;
					}
				}
				const eventNoun = Object.hasOwn(EVENT_NOUNS, n.head) && !/^(を|に|へ|で|では|には)$/.test(n.particle) ? EVENT_NOUNS[n.head] : void 0;
				const next = tokens[i + 1];
				if (eventNoun && (next === void 0 || next.type === "break" || n.particle === "の")) {
					const whoMod = n.mods.map((m) => m.replace(/(との|の)$/, "")).filter((m) => Object.hasOwn(PEOPLE_EN, m) || matchMotifs(m).some((x) => x.motif.kind === "who" && m.endsWith(x.word)));
					const people = [...n.mates, ...whoMod.map((w) => ({
						text: w,
						head: w,
						mods: [],
						kind: "who",
						motif: matchMotifs(w).filter((x) => x.motif.kind === "who").pop()?.motif,
						start: n.start,
						end: n.end,
						particle: "が",
						comma: false,
						mates: []
					}))].filter((p) => p.kind === "who");
					const subject = people.length > 0 ? [{
						...people[people.length - 1],
						particle: "が",
						mates: people.slice(0, -1)
					}] : [];
					const reading = {
						end: n.end,
						form: "plain",
						link: "",
						neg: false,
						passive: false,
						going: false
					};
					push({
						plain: eventNoun,
						def: verbOf(eventNoun),
						reading,
						at: n.start
					}, void 0, [...args, ...subject]);
					return;
				}
				args.push(n);
				if (n.kind === "who" && (n.particle === "は" || /^(が|も)$/.test(n.particle) && n.comma) && !topic) topic = n;
				return;
			}
			const next = tokens[i + 1];
			if (next?.type === "verb" && next.def?.id === "practice" && next.at === t.reading.end && t.reading.form === "plain" && t.def) {
				const thing = text.slice(next.at, next.reading.end).startsWith("練習を") ? "練習をする" : "練習する";
				tokens[i + 1] = {
					...next,
					plain: `${t.plain}${thing}`,
					def: {
						...next.def,
						en: `practices how to ${bareVerb(verbEn(t.plain, t.def) ?? "")}`
					}
				};
				return;
			}
			if (next?.type === "noun" && (t.reading.form === "plain" || t.reading.form === "past") && t.reading.link === "" && next.noun.start === t.reading.end) {
				const doer = args.find((a) => a.kind === "who" && /^(が|は)$/.test(a.particle));
				if (next.type === "noun" && next.noun.kind === "who" && /^(と|に|を)$/.test(next.noun.particle) && doer && args.some((a) => a.particle === "を" && a.kind !== "who" && a.start > doer.start)) {
					topic = doer;
					const before = args.slice(0, args.indexOf(doer));
					push(t, void 0, args.slice(args.indexOf(doer) + 1), before, true);
					return;
				}
				const outer = args.filter((a) => a.comma && !(a.kind === "who" && a.particle === "と") || /^は$/.test(a.particle));
				push(t, void 0, args.filter((a) => !outer.includes(a)), outer.filter((a) => a.kind !== "who" || !/^(が|も)$/.test(a.particle)));
			} else push(t);
		});
		const lastClause = parsed.clauses[parsed.clauses.length - 1];
		if (lastClause?.sentence === sentence && args.length === 1 && /^(を|へ|に)$/.test(args[0].particle) && !lastClause.head && !lastClause.args.some((a) => a.particle === args[0].particle)) {
			lastClause.args = [...lastClause.args, args[0]];
			lastClause.end = Math.max(lastClause.end, args[0].end);
			args = [];
		}
		const mine = parsed.clauses.filter((c) => c.sentence === sentence);
		const role = [...args, ...mine.flatMap((c) => c.args)].find((a) => a.kind !== "sound" && a.particle === "は" && ROLE.test(a.head));
		const is = role && (mine.length === 0 ? args.find((a) => a.kind === "who" && a !== role && a.particle === "" && a.start > role.start) : mine[0].args.find((a) => a.kind === "who" && a !== role && a.particle === "で" && a.start > role.start));
		if (role && is) {
			parsed.same.push({
				from: role,
				to: is
			});
			args = args.filter((a) => a !== role);
			for (const c of mine) c.args = c.args.filter((a) => a !== is);
			if (!args.includes(is)) args.push(is);
		}
		parsed.loose.push(...args.filter((a) => !isTimeNoun(a)));
	}
	//#endregion
	//#region src/features/tools/mv-idea/lib/story/romaji.ts
	/**
	* かたかなの名前を、英語のプロンプトに書ける形にする（「ユキ」→「Yuki」）。
	* 日本語のまま渡すと、動画AIが文字として画面に描いてしまうことがあるため。
	*/
	const PAIRS = "キャ kya キュ kyu キョ kyo シャ sha シュ shu ショ sho チャ cha チュ chu チョ cho ニャ nya ニュ nyu ニョ nyo ヒャ hya ヒュ hyu ヒョ hyo ミャ mya ミュ myu ミョ myo リャ rya リュ ryu リョ ryo ギャ gya ギュ gyu ギョ gyo ジャ ja ジュ ju ジョ jo ビャ bya ビュ byu ビョ byo ピャ pya ピュ pyu ピョ pyo ファ fa フィ fi フェ fe フォ fo ティ ti ディ di ウィ wi ウェ we ヴァ va ヴィ vi ヴェ ve ヴォ vo シェ she ジェ je チェ che ア a イ i ウ u エ e オ o カ ka キ ki ク ku ケ ke コ ko サ sa シ shi ス su セ se ソ so タ ta チ chi ツ tsu テ te ト to ナ na ニ ni ヌ nu ネ ne ノ no ハ ha ヒ hi フ fu ヘ he ホ ho マ ma ミ mi ム mu メ me モ mo ヤ ya ユ yu ヨ yo ラ ra リ ri ル ru レ re ロ ro ワ wa ヲ o ン n ガ ga ギ gi グ gu ゲ ge ゴ go ザ za ジ ji ズ zu ゼ ze ゾ zo ダ da ヂ ji ヅ zu デ de ド do バ ba ビ bi ブ bu ベ be ボ bo パ pa ピ pi プ pu ペ pe ポ po ヴ vu";
	const TABLE = /* @__PURE__ */ new Map();
	PAIRS.split(" ").forEach((k, i, all) => {
		if (i % 2 === 0) TABLE.set(k, all[i + 1]);
	});
	//#endregion
	//#region src/features/tools/mv-idea/lib/story/story.ts
	const PREPOSED = /^(inside|on top of|under|in front of|beside|beyond|deep in|at the edge of|in the middle of|around) /;
	const POSITION = [
		[/の?中$/, "inside"],
		[/の?上$/, "on top of"],
		[/の?下$/, "under"],
		[/の?前$/, "in front of"],
		[/の?(横|隣|そば|近く)$/, "beside"],
		[/の?(むこう|向こう)$/, "beyond"],
		[/の?(奥|底)$/, "deep in"],
		[/の?(端|すみ|隅)$/, "at the edge of"],
		[/の?真ん中$/, "in the middle of"],
		[/の?(まわり|周り)$/, "around"]
	];
	const has = (o, k) => Object.hasOwn(o, k);
	/** 言葉そのものの英語。辞書に無ければ null */
	function wordEn(word, motif) {
		if (has(PEOPLE_EN, word)) return PEOPLE_EN[word];
		if (has(THINGS_EN, word)) return THINGS_EN[word];
		const exact = matchMotifs(word).filter((m) => m.motif.kind !== "act").find((m) => m.word === word);
		if (exact) return exact.motif.en;
		for (const [re, prep] of POSITION) {
			const base = word.replace(re, "");
			if (base !== word && base.length > 0) {
				const en = wordEn(base);
				if (en) return `${prep} ${en}`;
			}
		}
		for (let i = 1; i < word.length; i++) {
			const tail = word.slice(i);
			if (tail.length >= 2 && (has(PEOPLE_EN, tail) || has(THINGS_EN, tail))) return `${PEOPLE_EN[tail] ?? THINGS_EN[tail]} (“${word}”)`;
		}
		return motif ? `${motif.en} (“${word}”)` : null;
	}
	/** その人が、だれかにとってどういう人かを言う言葉 */
	const KIN = /^(幼なじみ|幼馴染|親友|友達|友だち|ともだち|友人|同級生|クラスメイト|仲間|相棒|戦友|恋人|初恋の人|ライバル|宿敵|先輩|後輩|双子)$/;
	function nounEn(n) {
		if (n.only) return `only ${nounEn({
			...n,
			only: false,
			text: n.text.replace(/だけ$/, "")
		}).replace(/^the (?=[\w-]+s$)/, "")}`;
		const several = n.mods.find((m) => /^([二三四五六七八九]|[2-9２-９])人の$/.test(m) || m === "ふたりの");
		if (several && (n.motif?.kind === "who" || has(PEOPLE_EN, n.head))) return nounEn({
			...n,
			head: `${n.head}${several === "ふたりの" ? "二人" : several.slice(0, -1)}`,
			mods: n.mods.filter((m) => m !== several)
		});
		if (/^([0-9０-９]{1,2}|[三四五六七八九])人組?$/.test(n.head)) {
			const who = n.mods[n.mods.length - 1]?.replace(/の$/, "");
			if (who && wordEn(who) && (has(PEOPLE_EN, who) || matchMotifs(who).some((m) => m.motif.kind === "who"))) return nounEn({
				...n,
				head: `${who}${n.head}`,
				mods: n.mods.slice(0, -1)
			});
			if (n.mods.length === 0) return `the group of ${"一二三四五六七八九".indexOf(n.head[0]) + 1 || Number(n.head.normalize("NFKC").match(/\d+/)?.[0])} people`;
		}
		const count = n.head.match(/([0-9０-９一二三四五六七八九]{1,2})(人組?|匹)$/)?.[0];
		const bare = count ? n.head.slice(0, -count.length) : n.head.replace(/(たち|(?<!友)達)$/, "");
		if (n.text === "窓の外") return "the view outside the window";
		const middle = /^(まわり|周り)$/.test(n.head) ? wordEn(n.mods[n.mods.length - 1]?.replace(/の$/, "") ?? "") : null;
		if (middle) return `around ${middle}`;
		const base = n.head === "笑顔" ? "a smile" : wordEn(bare || n.head, n.motif);
		if (!base) return `“${n.text}”`;
		if (n.mods.includes("敵同士の")) return `the pair of enemy ${base.replace(/^the /, "")}s`;
		let en = n.head === "娘" && n.mods.some((m) => /^(村|町|街|島|山|港町|里|宿|酒場|花屋|茶屋)の$/.test(m)) ? "the young woman" : base;
		if (count || bare !== n.head) {
			const digit = count ? "一二三四五六七八九".indexOf(count[0]) + 1 || Number(count.normalize("NFKC").match(/\d+/)?.[0]) : 0;
			const noun = en.replace(/^the /, "");
			const many = /(s|x|ch|sh)$/.test(noun) ? `${noun}es` : /[^aeiou]y$/.test(noun) ? `${noun.slice(0, -1)}ies` : `${noun}s`;
			en = `the group of ${digit ? `${digit} ` : ""}${many.replace(/childs$/, "children").replace(/womans$/, "women").replace(/mans$/, "men")}`;
		}
		const prep = en.match(PREPOSED)?.[0] ?? "";
		if (prep) en = en.slice(prep.length);
		const back = [];
		/** 「古い写真の中の母」の「古い」は、母ではなく写真のこと */
		let skip = "";
		const list = [...n.mods].reverse();
		for (const [i, m] of list.entries()) {
			if (m === skip) {
				skip = "";
				continue;
			}
			const deep = m.match(/^(.+?)の(中|上|下|前|そば|横)の$/);
			if (deep && (n.motif?.kind === "who" || has(PEOPLE_EN, n.head)) && !has(PLACE_OF, m)) {
				const x = wordEn(deep[1]);
				const adj = list[i + 1];
				if (adj && has(ADJECTIVES, adj) && !ADJECTIVES[adj].startsWith("who ")) skip = adj;
				const at = {
					中: "in",
					上: "on",
					下: "under",
					前: "in front of",
					そば: "beside",
					横: "beside"
				}[deep[2]] ?? "in";
				back.push(x ? `${at} ${skip ? x.replace(/^the /, `the ${ADJECTIVES[skip]} `) : x}` : `(“${m.replace(/の$/, "")}”)`);
				continue;
			}
			const as = m.match(DRESSED)?.[1];
			if (as) back.push(`dressed as ${(wordEn(as) ?? `“${as}”`).replace(/^the /, "a ")}`);
			else if (has(ADJECTIVES, m) && ADJECTIVES[m].startsWith("who is ") && /^(息子|娘|妻|弟子|孫|子ども|子|母|父|家族)$/.test(n.head)) en = en.replace(/^the /, `the ${ADJECTIVES[m].replace(/^who is (an?|the) /, "")}’s `);
			else if (has(ADJECTIVES, m) && ADJECTIVES[m].startsWith("who ")) back.push(ADJECTIVES[m]);
			else if (has(ADJECTIVES, m)) en = en.startsWith("the ") ? en.replace(/^the /, `the ${ADJECTIVES[m]} `) : `${ADJECTIVES[m]} ${en}`;
			else if (has(PLACE_OF, m)) back.push(PLACE_OF[m]);
			else {
				const inner = m.replace(/(からの|までの|への|での|との|の)$/, "");
				const x = inner === m ? null : wordEn(inner);
				const person = n.motif?.kind === "who" || has(PEOPLE_EN, n.head);
				if (x && person && has(PEOPLE_EN, inner)) {
					if (/^(老人|老婆|おじいさん|おばあさん)$/.test(n.head)) {
						en = `the old ${x.replace(/^the /, "")}`;
						continue;
					}
					if (KIN.test(inner) && !KIN.test(n.head)) {
						back.push(`who is ${x.replace(/^the /, /^the [aeiou]/.test(x) ? "an " : "a ")}`);
						continue;
					}
				}
				if (x && person && matchMotifs(inner).some((k) => k.motif.creature && k.word === inner)) {
					en = en.replace(/^the /, `the ${x.replace(/^the /, "")} `);
					continue;
				}
				if (person && (inner === "仮面" || inner === "覆面")) {
					en = en.replace(/^the /, "the masked ");
					continue;
				}
				if (person && inner === "人間") {
					en = en.replace(/^the /, "the human ");
					continue;
				}
				if (x && person && matchMotifs(inner).some((k) => k.motif.kind === "place")) {
					back.push(`from ${x}`);
					continue;
				}
				if (x && person) {
					en = /^(女|男|女性|男性|少女|少年|青年|老人|老婆|女の子|男の子|子|若者)$/.test(n.head) ? en.replace(/^the /, `${x} `) : en.replace(/^the /, `${x}${x.endsWith("s") ? "’" : "’s"} `);
					continue;
				}
				if (x && en.startsWith("how to")) {
					en = `${en.replace(/ it$/, "")} ${x}`;
					continue;
				}
				if (x && m.endsWith("までの")) {
					back.push(`to ${x}`);
					continue;
				}
				back.push(x ? `${m.endsWith("からの") ? "from" : /^(inside|on top of|under|in front of|beside|beyond|deep in|at the edge)/.test(x) ? "" : "of"} ${x}`.trim() : `(“${m.replace(/の$/, "")}”)`);
			}
		}
		return [`${prep}${en}`, ...back].join(" ");
	}
	/** そのできごとを、主語まで入れた1文にする */
	const sentenceOf = (c) => c.cast.length === 0 ? c.ja : `${c.cast.map((x) => x.short).join("と")}が、${c.ja}`;
	//#endregion
	//#region src/features/tools/mv-idea/lib/moods.ts
	const mood = (id, ja, en, keys, color, light, acts, peaks, plays, cuts, listener, negated) => ({
		id,
		ja,
		en,
		keys: keys.split(" "),
		color: parseLine(color),
		light: parseLine(light),
		acts: acts.map(parseLine),
		peaks: peaks.map(parseLine),
		plays: plays.map(parseLine),
		cuts: cuts.map(parseLine),
		listener,
		negated
	});
	const MOODS = [
		mood("sad", "切なさ", "bittersweet and restrained", "切ない 切な せつな 哀し 哀愁 悲し かなし 哀 泣ける 失恋 儚 はかな sad", "くすんだ青に、琥珀色の灯りをひとつ|muted blue with a single amber light", "横からの弱い光、長い影|weak light from the side, long shadows", ["立ち止まって、少しだけ下を見る|stops and looks slightly down", "何か言いかけて、口を閉じる|starts to say something and closes the mouth"], ["こらえていた顔を、ゆっくり上げる|slowly lifts the face after holding back", "届かないほうへ、一歩だけふみ出す|takes one step toward what cannot be reached"], ["まばたきを一度。すぐには動かない|blinks once and waits before moving", "息を吸って、はくまでに間をおく|breathes in and pauses before letting it out"], ["開いたままの扉から、光が細く入る|a thin light enters through a door left open"], "言えなかった言葉が、まだ残っている人"),
		mood("nostalgic", "懐かしさ", "nostalgic and warm", "ノスタルジ 懐かし なつかし 郷愁 思い出 レトロ セピア 追憶 nostalgic", "色あせた黄色と、うすい緑|faded yellow and pale green", "夕方の低い光、やわらかいにじみ|low late-afternoon light with a soft bloom", ["古い木の柱に、そっと手をのせる|gently lays a hand on an old wooden post", "昔と同じ場所で、足を止める|stops in the same place as long ago"], ["昔の自分とすれちがうように、ふり返る|turns as if passing a younger self", "光の中で、思わず笑ってしまう|breaks into a smile in the light"], ["目もとだけ、少しゆるむ|only the eyes soften", "遠くを見る時間を、長めにとる|holds a long look into the distance"], ["壁に残った日焼けの跡に、光が当たる|light falls on a sun-faded mark on the wall"], "帰りたい場所をひとつ持っている人"),
		mood("lonely", "孤独", "lonely and quiet", "孤独 寂し 淋し さみし さびし ひとりぼっち 独りぼっち 一人ぼっち 虚し むなし 空虚 lonely", "深い紺と灰色、遠くにだけ暖色|deep navy and gray with warmth only in the distance", "遠くの小さな光だけ、手前は暗い|small distant lights, dark foreground", ["広い場所で、ひとりだけ動かずに立つ|stands still, alone in a wide space", "だれもいないとなりを、ちらっと見る|glances at the empty space beside"], ["人の流れの逆へ、ひとりで歩きだす|walks alone against the flow of people", "暗い中の、たったひとつの光へ向かう|moves toward the only light in the dark"], ["視線を合わせず、すぐにそらす|avoids eye contact and looks away", "肩を少しすぼめている|keeps the shoulders slightly drawn in"], ["広い床に、小さな光がひとつだけ落ちている|one small patch of light lies on a wide floor"], "夜に、ひとりで音楽を聴いている人"),
		mood("warm", "あたたかさ", "warm and tender", "あたたか 温か 暖か ぬくもり 優し やさし ほっこり 穏やか おだやか 癒 いやし warm gentle", "琥珀色と、生成りの白|amber and off-white", "窓からのやわらかい光|soft light from a window", ["だれかのために、花を一輪そっと置く|quietly sets down a single flower for someone", "ふと顔を上げて、やわらかく笑う|looks up with a soft smile"], ["両腕を広げて、むかえ入れる|opens both arms in welcome", "光のほうへ、ゆっくりふり返る|slowly turns toward the light"], ["口もとがゆるむまで、少し待つ|waits a moment until the mouth softens", "動きは小さく、急がない|moves small and unhurried"], ["机の上で、湯気と光がまざる|steam and light mingle over a table"], "一日の終わりに、ほっとしたい人"),
		mood("calm", "静けさ", "calm and mellow", "落ち着 落着 眠れる 寝る前 チル リラックス 静か しずか 癒し ゆったり のんびり ゆるい lofi lo-fi ローファイ ローファイな まったり chill calm", "茶色と、落ち着いた緑|brown and a subdued green", "机の灯りひとつ、まわりは暗め|one desk lamp, the rest kept dim", ["いすに深く座り、肩の力を抜く|sinks into the chair and lets the shoulders drop", "同じ姿勢のまま、ゆっくり首でリズムを取る|keeps the pose, nodding slowly to the rhythm"], ["外の空気を、ゆっくり吸いこむ|slowly breathes in the outside air", "目を閉じて、音に体をあずける|closes the eyes and leans into the sound"], ["ほとんど動かず、呼吸だけが見える|almost still, only the breathing visible", "まばたきはゆっくり|blinks slowly"], ["棚の上の植物の影が、壁でゆれる|the shadow of a plant sways on the wall"], "作業や夜ふかしのそばに、音を置きたい人", "restless"),
		mood("restless", "落ち着かなさ", "restless and uneasy", "不安 焦り 焦燥 あせり そわそわ ざわざわ 迷い 葛藤 もどかし 混乱 苛立 いらだ anxious", "青緑と、にごった黄色|teal and a murky yellow", "点いたり消えたりする不安定な光|unsteady light that flickers", ["同じ場所を、行ったり来たりする|paces back and forth in the same spot", "指先で、そばの物を何度もたたく|taps whatever is nearby again and again with a fingertip"], ["すべてをふり切るように、走りだす|breaks into a run as if shaking everything off", "頭をふって、まっすぐ前を見る|shakes the head and looks straight ahead"], ["視線が定まらず、左右に動く|the eyes keep shifting left and right", "息が浅く、早い|breathes short and fast"], ["蛍光灯が、一度だけまたたく|a fluorescent tube flickers once"], "答えが出ないまま、夜をすごしている人"),
		mood("weary", "しんどさ", "weary and heavy", "疲れ つかれ しんど 無気力 だるい けだる 憂鬱 ゆううつ 鬱 絶望 どん底 tired", "灰色がかった青|grayish blue", "上からの冷たい光、目もとは影|cold light from above, eyes in shadow", ["その場に、ゆっくり座りこむ|slowly sinks down to sit on the spot", "重い足どりで、数歩だけ進む|takes only a few heavy steps"], ["座ったまま、ゆっくり顔を上げる|slowly lifts the face while still sitting", "ふらつきながらも、立ち上がる|stands up unsteadily"], ["まぶたが重く、反応が遅れる|heavy eyelids, a delayed response", "肩で息をする|breathes with the shoulders"], ["床に置かれたかばんに、暗い光が落ちる|dim light falls on a bag left on the floor"], "がんばりすぎて、少し休みたい人"),
		mood("happy", "楽しさ", "cheerful and bright", "元気 明る あかる ハッピー 楽し たのし 陽気 わくわく ワクワク うきうき ウキウキ 嬉し うれし happy fun", "黄色と空色、はっきりした白|yellow and sky blue with clean white", "正面からの明るい昼の光|bright midday light from the front", ["スキップするように、角を曲がってくる|comes skipping around the corner", "見つけた物を、得意げに見せる|proudly shows off a discovery"], ["思いきり跳ねて、両手を上げる|jumps high with both hands up", "くるっと回って、こちらに笑いかける|spins around and grins this way"], ["目を大きく開けて、すぐ笑う|eyes wide, then a quick laugh", "動きは大きく、はずむように|big, bouncy movements"], ["色とりどりの紙ふぶきが、空から降る|colorful confetti falls from the sky"], "朝から気分を上げたい人", "weary"),
		mood("cute", "かわいさ", "cute and playful", "かわい 可愛 キュート ラブリー 甘い あまい ふわふわ キラキラ きらきら ゆめかわ kawaii cute", "うすいピンクと、ミントグリーン|pale pink and mint green", "影のうすい、やわらかい光|soft, nearly shadowless light", ["ほほに手を当てて、考えるふりをする|puts a hand to the cheek, pretending to think", "物かげから、ひょこっと顔を出す|pops the face out from behind something"], ["指でハートを作って、前に出す|makes a finger heart and holds it out", "その場でぴょんと跳ねて、ポーズを決める|hops on the spot and strikes a pose"], ["首を少しかしげる|tilts the head a little", "口をとがらせてから、笑う|pouts, then smiles"], ["小さなリボンが、風でくるくる回る|a small ribbon twirls in the wind"], "好きな物に囲まれていたい人"),
		mood("love", "恋しさ", "romantic and tender", "恋し 恋の 恋を 恋は 恋に 恋心 初恋 ときめき ドキドキ どきどき 片想い 片思い 両想い ロマンチ 愛し 愛おし いとし ラブソング 恋愛 甘酸っぱ love romantic", "うすい桃色と、夕方の金色|soft peach and evening gold", "逆光で、髪のふちが光る|backlight glowing along the hair", ["気づかれないように、そっと横を見る|steals a careful sideways glance", "髪を直して、小さく息をはく|fixes the hair and lets out a small breath"], ["ためらいをふり切って、かけよる|shakes off the hesitation and runs over", "目が合った瞬間に、動きを止める|freezes the moment their eyes meet"], ["視線が合うと、少し遅れて笑う|smiles a beat after eye contact", "呼吸が一度、止まる|the breath catches once"], ["ふたつの影が、少しだけ重なる|two shadows overlap slightly"], "だれかを思って、眠れない人"),
		mood("hope", "希望", "hopeful and uplifting", "希望 前向き 勇気 応援 未来へ 夢を追 明日 励ま はげま ポジティブ 立ち直 再出発 スタート hope", "朝の白と、すんだ青|morning white and clear blue", "低い太陽の、まっすぐな光|straight light from a low sun", ["くつひもを結び直して、立ち上がる|reties the shoelaces and stands up", "一度だけ来た道を見て、前を向く|looks back at the road once, then faces forward"], ["光へ向かって、まっすぐ走る|runs straight toward the light", "顔を上げて、大きく息を吸う|lifts the face and takes a deep breath"], ["目に力がもどるまでを、ゆっくり見せる|lets strength slowly return to the eyes", "あごを少し上げる|raises the chin slightly"], ["雲が切れて、地面に光の道ができる|the clouds part and a path of light opens on the ground"], "もう一度、始めようとしている人"),
		mood("hot", "熱さ", "intense and burning", "激し 熱い 熱く 熱血 情熱 燃え エネルギ 魂 叫び パワフル アツい 闘志 passion", "赤と黒、するどい白い光|red and black with hard white light", "後ろからの強い光、深い影|strong backlight, deep shadows", ["こぶしを握り、下を向いて息を整える|clenches a fist, head down, steadying the breath", "上着をぬぎ捨てて、前に出る|throws off the jacket and steps forward"], ["全身を使って、前へ体をぶつける|throws the whole body forward", "顔を上げ、にらむように前を見る|lifts the face with a fierce stare"], ["首筋に力が入り、あごが上がる|tension in the neck, chin rising", "息が荒く、肩が上下する|breathes hard, shoulders heaving"], ["火花が、暗い空間に散る|sparks scatter in the dark"], "負けたくないものがある人"),
		mood("speed", "疾走感", "fast and driving", "疾走 スピード 駆け抜 突き抜け ドライブ感 爽快 アップテンポ ノリの良 speed fast", "青から白へのびる光|streaks from blue to white", "横に流れる光の筋|streaks of light sliding sideways", ["助走のように、歩く速さを上げていく|walks faster and faster like a run-up", "風を切って、髪を後ろへなびかせる|cuts through the wind, hair streaming back"], ["画面の左から右へ、一気にかけ抜ける|sprints across the frame from left to right", "前に体をたおして、さらに速くなる|leans forward and goes even faster"], ["前だけを見て、まばたきしない|eyes fixed ahead, unblinking", "体を低くして、勢いを残す|stays low and keeps the momentum"], ["道の白い線が、一直線に後ろへ飛ぶ|white road lines fly straight backward"], "走りだす前に、火をつけたい人"),
		mood("cool", "かっこよさ", "stylish and confident", "かっこい カッコイ カッコよ クール スタイリッシュ おしゃれ オシャレ お洒落 都会的 洗練 cool stylish", "黒と銀、差し色に一色だけ|black and silver with one accent color", "片側だけを照らす、かたい光|hard light on one side only", ["ポケットに手を入れて、ゆっくり歩いてくる|walks up slowly with a hand in the pocket", "えりを直して、横を向く|fixes the collar and turns to the side"], ["カメラの前で止まり、目だけを上げる|stops at the camera and raises only the eyes", "音に合わせて、するどく向きを変える|snaps around on the beat"], ["表情はほとんど変えない|keeps the face nearly unchanged", "止まるときは、ぴたりと止まる|stops dead when stopping"], ["金属の面を、光が一筋すべる|a line of light slides over polished metal"], "自分の歩き方を決めている人"),
		mood("dark", "暗さ", "dark and ominous", "ダーク 闇 暗い 暗く 不気味 怖 こわい ホラー 病み 毒 退廃 ゴシック 狂気 呪 残酷 dark horror", "黒と深い赤|black and deep red", "下からの弱い光、大きな影|weak light from below, large shadows", ["暗がりから、半分だけ顔を出す|shows only half the face from the dark", "背を向けたまま、動きを止める|freezes with the back turned"], ["ふり返って、強い光に顔をさらす|turns and hard light hits the face", "自分の影より少しおくれて、動きだす|starts to move a beat later than the shadow"], ["まばたきをしないで、少し笑う|smiles slightly without blinking", "首をゆっくりかたむける|slowly tilts the head"], ["廊下の奥の灯りが、ひとつずつ消える|lights at the end of the hall go out one by one"], "明るい歌では、片づかない夜がある人"),
		mood("angry", "怒り", "furious and sharp", "怒り 怒 ムカつ むかつ 憎 恨 許せな 反抗 反骨 キレる 苛烈 angry rage", "赤と、冷たい白|red and a cold white", "点滅する強い光、つぶれた黒|hard flashing light and crushed blacks", ["ゆっくり立ち上がり、正面をにらむ|rises slowly and glares straight ahead", "歯をくいしばって、下を向く|clenches the jaw and looks down"], ["丸めた紙を、力いっぱい投げ捨てる|hurls away a crumpled sheet of paper", "カメラへ向かって、まっすぐつめよる|walks right up to the camera"], ["声を出す前に、一度笑う|laughs once before speaking out", "こぶしが小さくふるえる|the fist trembles slightly"], ["床のかけらが、足音に合わせてふるえる|shards on the floor tremble with each step"], "いい子でいるのを、やめたい人"),
		mood("jealous", "嫉妬", "jealous and obsessive", "嫉妬 ジェラシー やきもち 独占 執着 束縛 未練 重い愛 ヤンデレ jealous", "深い緑と、紫|deep green and violet", "鏡にはね返った、ゆがんだ光|warped light thrown back by a mirror", ["すき間から、じっと向こうを見ている|watches the other side through a gap", "同じ物を、何度も並べ直す|keeps rearranging the same object"], ["笑った顔を、すっと真顔にもどす|smiles, then lets the smile vanish at once", "つかんだ物を、はなさない|refuses to let go of what is held"], ["笑ったまま、目だけが動かない|smiles while the eyes stay still", "指先に、少しずつ力が入る|the fingertips slowly tighten"], ["二つ並んだグラスの、片方がたおれている|one of two glasses has fallen over"], "好きすぎて、苦しくなったことがある人"),
		mood("revenge", "復讐心", "cold and vengeful", "復讐 リベンジ 仕返し ざまぁ 逆襲 下剋上 見返して 見返す revenge", "黒と、一点の赤|black with a single point of red", "横からの冷たい光、片目は影|cold side light, one eye in shadow", ["手袋をはめて、静かに立ち上がる|pulls on gloves and quietly stands", "名前のリストから、目を上げる|looks up from a list"], ["閉まる扉の前で、ふり返って笑う|turns and smiles before the closing door", "逆光の中を、ゆっくり歩いてくる|walks slowly out of the backlight"], ["声を荒げず、目だけで見せる|no raised voice, only the eyes", "動きは最小限、正確に|minimal, exact movements"], ["倒れたチェスの駒が、盤の上で止まる|a fallen chess piece comes to rest on the board"], "悔しさを、力に変えたい人"),
		mood("emo", "エモさ", "raw and emotional", "エモい エモく エモーショナル 感動 胸が熱 胸に響 青春 emotional emo", "夕焼けのオレンジと、青い影|sunset orange with blue shadows", "低い夕日の逆光、レンズに入る光|low sunset backlight flaring into the lens", ["屋根のない場所で、空を見て立つ|stands under the open sky, looking up", "仲間の背中を、少し後ろから見る|watches a friend’s back from a little behind"], ["息が切れるまで走って、笑いだす|runs until out of breath and starts laughing", "空に向かって、思いきり声を出す|lets the voice go at the sky"], ["笑っているのに、目もとは真剣|smiling, but the eyes are serious", "髪が風で乱れたまま、直さない|leaves the wind-blown hair as it is"], ["校舎の窓が、いっせいに夕日で光る|every window of the building flares with the sunset"], "あの夏に、置いてきたものがある人"),
		mood("epic", "壮大さ", "grand and epic", "壮大 雄大 荘厳 神聖 スケール 圧倒 ドラマチック 劇的 オーケストラ シンフォ 英雄的 epic", "金色と、深い青|gold and deep blue", "雲の切れ間からの、大きな光の柱|great shafts of light through the clouds", ["広い景色の中に、小さく立っている|stands tiny in a vast landscape", "風の中で、ゆっくり前へ進む|moves slowly forward in the wind"], ["光の柱の中へ、歩み出る|walks out into a shaft of light", "両腕を広げ、空を仰ぐ|spreads both arms and looks to the sky"], ["動きはゆっくり、大きく|slow, large movements", "視線は遠く、水平線の先へ|the gaze goes far, past the horizon"], ["大きな雲が割れて、光が地面に届く|a great cloud splits and light reaches the ground"], "大きな景色の前で、息をのみたい人"),
		mood("dreamy", "幻想", "dreamy and ethereal", "幻想 夢のよう ファンタジ 神秘 不思議 浮遊感 ふわっと 透明感 透明 ミステリアス 謎めい 謎 dreamy mystic", "うすい紫と、水色の光|pale violet and light aqua", "霧の中に広がる、やわらかい光|soft light spreading through mist", ["宙に浮いた光の粒に、指を近づける|brings a finger close to a floating mote of light", "足音のない床を、ゆっくり歩く|walks slowly over a silent floor"], ["足を地面からはなし、光の中に浮かぶ|leaves the ground and floats in the light", "光の粒に囲まれて、ゆっくり目を開ける|slowly opens the eyes, circled by motes of light"], ["夢の中のように、反応が半拍おくれる|reacts half a beat late, as in a dream", "目を細めて、光を見る|narrows the eyes at the light"], ["光の粒が、ゆっくり上へのぼっていく|motes of light rise slowly upward"], "少しのあいだ、別の世界に行きたい人"),
		mood("sexy", "色っぽさ", "sultry and slow-burning", "セクシー 色っぽ 妖艶 官能 大人っぽ アダルト 艶 ムーディ 誘惑 sexy sultry", "ワインの赤と、金色|wine red and gold", "低い位置の暖かい光、深い影|warm light from low down, deep shadows", ["グラスの向こうから、目だけを向ける|looks over the glass with only the eyes", "髪を片側に寄せて、横を向く|sweeps the hair to one side and turns away"], ["ゆっくり歩いて、光と影を交互に抜ける|walks slowly through bands of light and shadow", "肩越しに、ふり返る|looks back over the shoulder"], ["動きは遅く、止まる前に余韻を残す|slow movements that trail off before stopping", "目を伏せてから、上げる|lowers the eyes, then raises them"], ["赤い布の上を、光がゆっくりすべる|light slides slowly over red fabric"], "夜の時間を、ゆっくり楽しみたい人"),
		mood("comic", "おかしさ", "comic and absurd", "コミカル 爆笑 笑える ギャグ ユーモア おもしろ 面白 コメディ ふざけ シュール ネタ くだらな 変な funny comedy", "原色の赤・青・黄|primary red, blue and yellow", "影をつけない、平らで明るい光|flat, bright light without shadows", ["真顔のまま、変なことを続ける|keeps doing something odd with a straight face", "大げさに驚いて、のけぞる|reacts with an exaggerated lean back"], ["キメ顔で止まった直後に、つまずく|strikes a cool pose, then trips", "大まじめに、全力の決めポーズをする|holds a full-power pose in complete seriousness"], ["間を一拍あけてから、反応する|waits one beat before reacting", "表情を、急に変える|changes expression all at once"], ["倒れたいすが、一拍おいてもう一つ倒れる|one chair falls, and a beat later another falls"], "何も考えずに、笑いたい人"),
		mood("regret", "悔しさ", "regretful and aching", "悔し くやし 後悔 悔い 未練がまし 罪悪感 罪 懺悔 regret", "青と、焼けたオレンジ|blue and burnt orange", "背中側からの光、顔は暗い|light from behind, the face kept dark", ["手のひらを見て、ゆっくり閉じる|looks at the palm and slowly closes it", "引き返しかけて、立ち止まる|starts to turn back and stops"], ["来た道を、全力でもどる|runs back the way with everything", "もう届かない背中へ、手をのばす|reaches toward a back already out of reach"], ["くちびるを結んで、下を見る|presses the lips together and looks down", "息をはいてから、目を閉じる|exhales, then closes the eyes"], ["書きかけの紙が、床に落ちている|a half-written page lies on the floor"], "あの日に、もどれたらと思う人"),
		mood("thanks", "感謝", "grateful and sincere", "感謝 ありがと ありがとう 恩返し 祝福 おめでと 祝う お祝い 祝い 祈り 平和 thanks grateful", "明るい金色と、白|bright gold and white", "全体に回った、やわらかい光|soft light all around", ["ていねいに、頭を下げる|bows with care", "受け取った花を、胸の前で見る|looks at a flower just received, held at the chest"], ["ふり返って、大きく手をふる|turns and waves widely", "まっすぐ前を見て、笑う|looks straight ahead and smiles"], ["すぐに言葉にせず、一度うなずく|nods once before any words", "目を見て、ゆっくり笑う|meets the eyes and smiles slowly"], ["テーブルの花に、光が当たっている|light rests on the flowers on the table"], "伝えそびれた「ありがとう」がある人")
	];
	new Map(MOODS.map((m) => [m.id, m]));
	parseLine("実写の映画調。フィルムの粒子を少し|live-action film look with fine film grain"), parseLine("手描きの2Dアニメ。背景は絵の具で描いたような質感|hand-drawn 2D animation with painted backgrounds, flat cel shading"), parseLine("絵本の挿絵。やわらかい水彩と、紙の質感|picture-book illustration in soft watercolor on textured paper"), parseLine("太い線と平らな色のコミック調|comic-style 2D animation with bold lines and flat colors"), parseLine("80年代のセル画アニメ調。少しにじんだ色|1980s cel animation look with slightly bleeding colors"), parseLine("つやのある3DCG|polished 3D animation with glossy surfaces"), parseLine("ドット絵のゲーム画面風|pixel-art game look"), parseLine("墨と和紙の質感。色は少なめ|ink-wash look on Japanese paper with few colors"), parseLine("ねんど人形のコマ撮り|stop-motion clay animation"), parseLine("切り絵のコマ撮り|layered paper-cut stop motion"), parseLine("油絵の筆あとが残る絵|oil painting with visible brush strokes"), parseLine("線と面だけの抽象的なモーション|abstract motion graphics made of lines and planes");
	const genre = (id, ja, keys, pace, vocal, places, props, style, mood) => ({
		id,
		ja,
		keys: keys.split(" "),
		pace,
		vocal,
		places: places.split(" "),
		props: props.split(" "),
		style,
		mood
	});
	/** 上から順に当てる。「ダークポップ」を「ポップ」より先に見るため、細かいものを上に置く */
	const GENRES = [
		genre("lofi", "ローファイ", "lofi lo-fi ローファイ チルホップ chillhop 作業用", -1, false, "room window laundromat veranda", "record lamp coffee", "anime", "calm"),
		genre("enka", "演歌・歌謡", "演歌 歌謡 民謡 ムード歌謡 昭和歌謡 enka", -1, true, "harbor station bar snowfield", "wine umbrella suitcase", "film", "sad"),
		genre("kids", "童謡・キッズ", "童謡 子ども 子供 こども キッズ 絵本 子守唄 知育 みんなのうた kids nursery", 0, true, "meadow bakery forest park", "balloon bread candy", "picturebook", "happy"),
		genre("vocaloid", "ボカロ・ダークポップ", "ボカロ vocaloid ダークポップ 病みかわ 電波 ハイパーポップ hyperpop darkpop", 1, true, "maze classroom downtown mansion", "mask cards mirror", "comic", "dark"),
		genre("metal", "メタル", "メタル metal ハードコア スクリーモ デスコア djent", 1, true, "ruins factory battlefield", "fire chain guitar", "film", "hot"),
		genre("punk", "パンク", "パンク punk メロコア スカ ガレージロック ガレージパンク", 1, true, "alley livehouse parking", "guitar shoes newspaper", "comic", "angry"),
		genre("synthwave", "シンセウェイブ・シティポップ", "シンセウェイブ synthwave シティポップ citypop city vaporwave ヴェイパー レトロウェイブ 80年代 80s", 0, true, "highway downtown hotel", "car neon cassette", "retro", "cool"),
		genre("edm", "EDM・ダンス", "edm ハウス house テクノ techno トランス trance ダブステップ dubstep ダンス dance ドラムンベース dnb フューチャーベース future electro エレクトロ ユーロビート クラブ", 1, false, "club futurecity tunnel", "neon headphone motorcycle", "cg", "speed"),
		genre("hiphop", "ヒップホップ", "ヒップホップ hiphop hip-hop ラップ rap トラップ trap ドリル drill ブーンバップ", 0, true, "alley footbridge parking", "mic shoes cassette", "film", "cool"),
		genre("rnb", "R&B・ソウル", "r&b rnb ソウル soul ファンク funk ネオソウル", -1, true, "bar hotel rooftop", "wine mirror lamp", "film", "sexy"),
		genre("jazz", "ジャズ・ボサノバ", "ジャズ jazz ボサノバ ボサノヴァ bossa スウィング swing ビッグバンド", -1, true, "bar cafe alley", "horn piano wine", "film", "cool"),
		genre("idol", "アイドル", "アイドル idol k-pop kpop ガールズ ボーイズ カワイイ kawaii", 1, true, "livehouse amusement schoolyard", "mic creamsoda candy", "anime", "happy"),
		genre("anison", "アニソン", "アニソン アニメ anime 主題歌 オープニング op エンディング", 1, true, "rooftop schoolyard railcrossing", "coat sword bicycle", "anime", "hope"),
		genre("wafu", "和風", "和風 和ロック 和楽器 雅楽 琴 三味線 祭囃子 japanese", 0, true, "shrine onsen festival", "lantern mask umbrella", "ink", "dreamy"),
		genre("game", "ゲーム音楽", "チップチューン chiptune 8bit 8-bit ゲーム game rpg", 1, false, "maze castle virtual", "game sword key", "pixel", "speed"),
		genre("classical", "クラシック・アンビエント", "クラシック classical オーケストラ orchestra アンビエント ambient ピアノソロ インスト instrumental サウンドトラック サントラ 劇伴 ヒーリング 環境音楽 bgm", -1, false, "lake forest museum abovecloud", "piano strings wing", "film", "epic"),
		genre("latin", "ラテン・レゲエ", "レゲエ reggae ラテン latin サルサ レゲトン reggaeton ボサ サンバ トロピカル tropical 沖縄", 0, true, "beach festival shotengai", "fire drums hat", "film", "happy"),
		genre("folk", "フォーク・アコースティック", "フォーク folk アコースティック acoustic 弾き語り カントリー country ケルト celtic ブルース blues", -1, true, "road riverside oldhome", "guitar letter bicycle", "film", "nostalgic"),
		genre("ballad", "バラード", "バラード ballad ラブソング スロー", -1, true, "beach bridge window", "letter umbrella photo", "film", "sad"),
		genre("rock", "ロック", "ロック rock オルタナ alternative シューゲイザー ポストロック ギターロック エモ emo バンド", 1, true, "rooftop livehouse tunnel", "guitar shoes streetlamp", "film", "hot"),
		genre("pop", "ポップス", "j-pop jpop ポップ pop 歌もの ポップス", 0, true, "city park station", "phone bicycle umbrella", "anime", "happy")
	];
	GENRES[GENRES.length - 1];
	//#endregion
	//#region src/features/tools/mv-idea/lib/extract.ts
	/** 同じ文字列なら必ず同じ数になる。案の選び方を「曲ごとに違うが、毎回同じ」にするための種 */
	function hashText(text) {
		let h = 2166136261;
		for (let i = 0; i < text.length; i++) {
			h ^= text.charCodeAt(i);
			h = Math.imul(h, 16777619);
		}
		return h >>> 0;
	}
	const TIMES = {
		dawn: {
			ja: "夜明け",
			en: "dawn",
			light: {
				ja: "地平線からの細いオレンジの光",
				en: "a thin band of orange light from the horizon"
			}
		},
		morning: {
			ja: "朝",
			en: "morning",
			light: {
				ja: "窓や木のあいだから入る、朝の低い光",
				en: "low morning light"
			}
		},
		noon: {
			ja: "昼",
			en: "midday",
			light: {
				ja: "真上に近い、昼のはっきりした光",
				en: "clear midday sunlight"
			}
		},
		dusk: {
			ja: "夕方",
			en: "dusk",
			light: {
				ja: "西からの低い夕日",
				en: "low sunset light from the west"
			}
		},
		night: {
			ja: "夜",
			en: "night",
			light: {
				ja: "街灯や窓の明かりだけの夜の光",
				en: "night, lit only by lamps and windows"
			}
		}
	};
	new RegExp(`^(曲|歌|楽曲|ソング|バラード|ロック|ポップス?|演歌|アニソン|EDM|BGM|ローファイ|ナンバー|チューン|アンセム|サウンド|音楽|テーマ|MV|作品|物語|ラップ|童謡|ワルツ|メタル|パンク|ジャズ)`);
	new Set("船出 航海 船旅 リハーサル レコーディング 帰省 田舎 地元 黒板 リング フェス コンサート ミラーボール 祭り お祭り 花火大会 盆踊り 部室 優勝 着信 メッセージ 既読 電話 携帯 ドライブ ツーリング 乾杯 料理 部活 サッカー 野球 バスケ バスケットボール テニス ギャンブル カジノ 弾き語り 夜間飛行 パイロット 素顔 仮装 ゲーム 足音 子守唄 子守歌 深夜放送 旅支度 荷物 欠けた ひび割れ 魔法 まほう 呪文 おまじない 眠れない 動物 どうぶつ 旅 芸術 冒険 街中 都市".split(" "));
	//#endregion
	//#region src/features/tools/mv-idea/lib/phrases.ts
	const COMPOSITIONS = {
		wideEstablish: {
			ja: "ワイドショット(状況説明)",
			en: "wide establishing shot"
		},
		medium: {
			ja: "ミディアムショット",
			en: "medium shot"
		},
		closeUp: {
			ja: "クローズアップ",
			en: "close-up shot"
		},
		overShoulder: {
			ja: "オーバーショルダー",
			en: "over-the-shoulder shot"
		},
		longLonely: {
			ja: "ロングショット(孤独感)",
			en: "extreme long shot, small subject in frame"
		},
		insert: {
			ja: "インサート(小道具)",
			en: "insert shot, detail of a prop"
		},
		symmetry: {
			ja: "シンメトリー構図",
			en: "symmetrical composition, centered"
		},
		silhouetteLong: {
			ja: "シルエットのロングショット",
			en: "backlit silhouette, long shot"
		},
		lowAngle: {
			ja: "ローアングル",
			en: "low angle shot"
		},
		topDown: {
			ja: "真俯瞰",
			en: "top-down overhead shot"
		},
		handFace: {
			ja: "クローズアップ(手・目元)",
			en: "extreme close-up of hands and eyes"
		},
		wideAngle: {
			ja: "広角ワイド",
			en: "wide angle lens shot"
		},
		textCenter: {
			ja: "文字中心のフラット構図",
			en: "flat graphic layout, large empty center for text"
		},
		bgWithLowerText: {
			ja: "背景+下部に歌詞スペース",
			en: "background plate with clear empty space at the bottom third"
		},
		fullText: {
			ja: "画面全面テキスト",
			en: "minimal flat background, full-frame negative space"
		},
		negativeSpace: {
			ja: "余白を活かした配置",
			en: "minimalist composition, generous negative space"
		},
		diagonal: {
			ja: "対角線の配置",
			en: "diagonal composition, dynamic asymmetry"
		},
		singleWide: {
			ja: "一枚絵のワイド",
			en: "wide illustrated scene, detailed key art"
		},
		scenery: {
			ja: "引きの風景",
			en: "wide landscape view"
		},
		faceCloseUp: {
			ja: "寄りの表情カット",
			en: "close-up portrait, emotional expression"
		},
		birdsEye: {
			ja: "俯瞰の全景",
			en: "bird's eye view of the whole location"
		},
		throughFrame: {
			ja: "窓越し・隙間越しの構図",
			en: "seen through a gap in the foreground, natural foreground framing"
		},
		abstractCenter: {
			ja: "中央対称の抽象構図",
			en: "abstract radial symmetry, centered"
		},
		fullTexture: {
			ja: "全面テクスチャ",
			en: "full frame texture, macro abstract"
		},
		horizonMinimal: {
			ja: "地平線のあるミニマル構図",
			en: "minimal horizon line composition"
		},
		vortex: {
			ja: "渦の中心構図",
			en: "spiral vortex centered composition"
		},
		grid: {
			ja: "格子・反復構図",
			en: "repeating geometric grid pattern"
		},
		fixedWide: {
			ja: "定点のワイド",
			en: "locked-off wide shot"
		},
		handsDetail: {
			ja: "手元のクローズアップ",
			en: "close-up of hands, shallow focus"
		},
		windowBacklit: {
			ja: "窓辺の逆光構図",
			en: "backlit window scene, rim light"
		},
		alleyLong: {
			ja: "路地のロングショット",
			en: "long shot down a narrow alley"
		},
		tableTop: {
			ja: "テーブル俯瞰",
			en: "overhead flat lay of a table"
		},
		roomWide: {
			ja: "斜め俯瞰の部屋全景",
			en: "high angle three-quarter view of a room interior"
		},
		deskMedium: {
			ja: "机上のミディアム",
			en: "medium shot of a desk setup"
		},
		exteriorLong: {
			ja: "外景のロングショット",
			en: "exterior long shot of the building"
		},
		backView: {
			ja: "後ろ姿",
			en: "medium shot from behind"
		},
		profile: {
			ja: "横顔",
			en: "profile shot from the side"
		},
		bust: {
			ja: "胸から上",
			en: "medium close-up, chest up"
		},
		fullBody: {
			ja: "全身",
			en: "full body shot"
		},
		smallFigure: {
			ja: "遠くに小さく立つ",
			en: "extreme long shot, a small figure in a large space"
		},
		sideTrack: {
			ja: "横から追う全身",
			en: "full body side view"
		},
		highAngle: {
			ja: "見下ろす角度",
			en: "high angle shot looking down"
		},
		objectMacro: {
			ja: "物の大写し",
			en: "macro close-up of the object"
		},
		objectFront: {
			ja: "手前に物、奥はぼかす",
			en: "object in the foreground, background out of focus"
		},
		lookUpWide: {
			ja: "下から見上げる広い画",
			en: "wide shot looking up"
		},
		lowWide: {
			ja: "地面すれすれの広い画",
			en: "wide shot from ground level"
		},
		sideWide: {
			ja: "真横からの広い画",
			en: "wide side-on view"
		},
		handsOnly: {
			ja: "手元だけ",
			en: "close-up of the hands only, face out of frame"
		},
		shoulderDown: {
			ja: "肩から下だけ",
			en: "framed from the shoulders down, face out of frame"
		},
		textSpaceSide: {
			ja: "片側を大きく空けた画",
			en: "subject on one side, the other half left empty"
		},
		textSpaceTop: {
			ja: "上半分を空けた画",
			en: "subject in the lower half, clear empty space above"
		}
	};
	const CAMERA_MOVES = {
		slowDollyIn: {
			ja: "ゆっくりドリーイン",
			en: "slow dolly in"
		},
		slowDollyOut: {
			ja: "ゆっくりドリーアウト",
			en: "slow dolly out"
		},
		fixed: {
			ja: "固定",
			en: "locked-off static camera"
		},
		pan: {
			ja: "横パン",
			en: "slow horizontal pan"
		},
		tilt: {
			ja: "縦チルト",
			en: "slow vertical tilt"
		},
		handheld: {
			ja: "手持ち風の微揺れ",
			en: "subtle handheld camera shake"
		},
		orbit: {
			ja: "ゆっくり回り込み",
			en: "slow orbit around the subject"
		},
		slowZoomIn: {
			ja: "ゆっくりズームイン",
			en: "slow zoom in"
		},
		slowZoomOut: {
			ja: "ゆっくりズームアウト",
			en: "slow zoom out"
		},
		verySlowZoomIn: {
			ja: "極めてゆっくりのズームイン",
			en: "almost imperceptible slow push in"
		},
		verySlowZoomOut: {
			ja: "極めてゆっくりのズームアウト",
			en: "almost imperceptible slow pull out"
		},
		bgZoom: {
			ja: "背景のゆっくりズーム",
			en: "slow zoom on the background plate"
		},
		scrollH: {
			ja: "横スクロール",
			en: "horizontal scrolling movement"
		},
		scrollV: {
			ja: "縦スクロール",
			en: "vertical scrolling movement"
		},
		focusPull: {
			ja: "フォーカス送り",
			en: "rack focus"
		},
		forward: {
			ja: "ゆっくり前進",
			en: "slow forward travelling"
		},
		rotate: {
			ja: "回転",
			en: "slow rotation"
		},
		wave: {
			ja: "波のような揺れ",
			en: "gentle undulating drift"
		},
		infiniteZoom: {
			ja: "無限ズーム",
			en: "endless zoom loop"
		},
		follow: {
			ja: "同じ速さで横について行く",
			en: "tracking shot moving at the same speed"
		},
		followBack: {
			ja: "後ろからついて行く",
			en: "following shot from behind"
		},
		craneUp: {
			ja: "ゆっくり上へ引き上げる",
			en: "slow crane up"
		},
		craneDown: {
			ja: "ゆっくり下へ降りる",
			en: "slow crane down"
		}
	};
	const SUBJECT_MOVES = {
		walk: {
			ja: "歩く",
			en: "walking slowly"
		},
		stopTurn: {
			ja: "立ち止まり振り返る",
			en: "stopping and turning around"
		},
		handAction: {
			ja: "手元の動作",
			en: "small hand gesture"
		},
		lookUp: {
			ja: "空を見上げる",
			en: "looking up at the sky"
		},
		startRun: {
			ja: "走り出す",
			en: "starting to run"
		},
		sway: {
			ja: "リズムに合わせて揺れる",
			en: "swaying gently to the rhythm"
		},
		hairWind: {
			ja: "髪や衣装が風になびく",
			en: "hair and clothes flowing in the wind"
		},
		reachOut: {
			ja: "手を伸ばす",
			en: "reaching out a hand"
		},
		turnAround: {
			ja: "振り向く",
			en: "turning to face the camera"
		},
		still: {
			ja: "静止",
			en: "standing still"
		},
		graphicFadeIn: {
			ja: "グラフィックがフェードイン",
			en: "graphic elements gently fading in"
		},
		graphicBounce: {
			ja: "グラフィックが拍で弾む",
			en: "graphic elements pulsing on the beat"
		},
		graphicFlow: {
			ja: "グラフィックが流れて消える",
			en: "elements drifting out of frame"
		},
		graphicOneByOne: {
			ja: "要素が順番に現れる",
			en: "elements appearing one after another"
		},
		graphicGlow: {
			ja: "光がにじむ",
			en: "soft glow pulsing"
		},
		frozen: {
			ja: "静止(絵の中の時間が止まる)",
			en: "completely still, frozen moment"
		},
		hairOnly: {
			ja: "髪だけ揺れる",
			en: "only the hair moves gently"
		},
		lightFlicker: {
			ja: "光の明滅",
			en: "light softly flickering"
		},
		weatherOnly: {
			ja: "雨や雪だけ動く",
			en: "only rain or snow particles falling"
		},
		blinkOnly: {
			ja: "瞬きだけ",
			en: "only a slow blink"
		},
		particlePulse: {
			ja: "粒子が拍で脈動",
			en: "particles pulsing on the beat"
		},
		fluidFlow: {
			ja: "流体がうねる",
			en: "fluid shapes undulating"
		},
		patternGrow: {
			ja: "模様が増殖",
			en: "patterns multiplying outward"
		},
		colorShift: {
			ja: "色が転調",
			en: "colors shifting hue"
		},
		steam: {
			ja: "コーヒーの湯気が立つ",
			en: "steam rising from a cup"
		},
		passerby: {
			ja: "人が通り過ぎる",
			en: "a passerby crossing the frame"
		},
		pageTurn: {
			ja: "ページをめくる",
			en: "turning a page"
		},
		rainOnGlass: {
			ja: "雨粒が窓を伝う",
			en: "raindrops running down the glass"
		},
		curtain: {
			ja: "カーテンが揺れる",
			en: "curtains swaying softly"
		},
		headBob: {
			ja: "一定リズムで頭を揺らす",
			en: "head bobbing in a steady loop"
		},
		ambientLoop: {
			ja: "湯気や雨の環境ループ",
			en: "looping ambient steam and rain"
		},
		screenBlink: {
			ja: "画面内の明かりが明滅",
			en: "screen light blinking in a loop"
		},
		pendulum: {
			ja: "振り子の反復",
			en: "a pendulum swinging in a loop"
		}
	};
	/** 日本語ラベル → 英語トークンの逆引き表(全フレーズを1つに統合) */
	const JA_TO_EN = /* @__PURE__ */ new Map();
	for (const table of [
		COMPOSITIONS,
		CAMERA_MOVES,
		SUBJECT_MOVES
	]) for (const phrase of Object.values(table)) JA_TO_EN.set(phrase.ja, phrase.en);
	//#endregion
	//#region src/features/tools/mv-idea/lib/songKit.ts
	const INDOOR_IDS = /* @__PURE__ */ new Set([
		"bakery",
		"trainride",
		"spaceship",
		"nightbus",
		"bus",
		"dorm",
		"bath",
		"market",
		"basement",
		"jail",
		"schoolfest",
		"schooltrip",
		"room",
		"kitchen",
		"window",
		"attic",
		"hotel",
		"hospital",
		"office",
		"classroom",
		"library",
		"cafe",
		"bar",
		"karaoke",
		"theater",
		"livehouse",
		"club",
		"agency",
		"laundromat",
		"musicroom",
		"museum",
		"lab",
		"elevator",
		"restaurant",
		"infirmary",
		"aquarium",
		"factory",
		"rink",
		"mansion",
		"church"
	]);
	/** 屋内とも屋外とも言える場所。小物をしぼらない */
	const BOTH_IDS = /* @__PURE__ */ new Set([
		"castle",
		"mansion",
		"church",
		"ruins",
		"village",
		"stairs",
		"engawa",
		"oldhome",
		"circus",
		"ship",
		"garage",
		"dreamland",
		"virtual",
		"agency",
		"onsen",
		"amusement",
		"tunnel"
	]);
	/** 建物や街灯の無い場所 */
	const NATURE_IDS = /* @__PURE__ */ new Set([
		"bamboo",
		"tropics",
		"northland",
		"beach",
		"sea",
		"breakwater",
		"island",
		"underwater",
		"lake",
		"waterfall",
		"mountain",
		"forest",
		"deepforest",
		"meadow",
		"flowerfield",
		"ricefield",
		"desert",
		"snowfield",
		"cave",
		"abovecloud",
		"space",
		"moonland",
		"mars",
		"battlefield",
		"garden",
		"lighthouse",
		"shrine",
		"graveyard"
	]);
	const INDOOR_LINE = /机|いす|部屋|棚|床|ベッド|テーブル|カーテン|天井|ひざ掛け|椅子|カップ|皿|鏡台|化粧台|グラス|玄関|湯のみ|台所|食器|となりの席|レジ|畳|引き出し|洗面|電球|窓辺|廊下|こたつ|ソファ|枕|壁に|壁の|壁が|フック|暖炉|レコード|ピアノ|冷蔵庫|流し台|オーブン|時計の針|窓から|障子|ふすま|扉から/;
	const OUTDOOR_LINE = /波が|波の|草の|空から|砂(?!時計)|海|道の|道を|道に|地平|雪が|川の|川面|落ち葉|水たまり|土手|電線|ブランコ|自転車|信号|街灯|通りを|並木|街の|ビルの|坂を|坂の|草の上|寝ころんで、空/;
	const EMPTY_PLACE = /(だれも|誰も|人の|人気の|人けの)(い)?ない|無人|廃墟/;
	const CROWD_LINE = /人ごみ|人混み|人の影|人波|行き交う|大勢|となりの席の人|客が/;
	const TOWN_LINE = /建物|ビル|街の|街灯|信号|ネオン|電線|看板|自動販売機|車の|車が|道路|シャッター|店の|扉|ドア|窓|部屋|だれもいない道/;
	/** 家の中だけの小物。オフィスや教室に、台所や布団を映さない */
	const HOME_LINE = /台所|食器|玄関|こたつ|畳|枕|ベッド|鏡台|冷蔵庫|流し台/;
	const HOME_IDS = /* @__PURE__ */ new Set([
		"room",
		"kitchen",
		"window",
		"attic",
		"dorm",
		"hotel",
		"bath",
		"schooltrip",
		"hospital",
		"infirmary"
	]);
	/** 地面から離れた場所に、道や自転車を映さない */
	const HIGH_IDS = /* @__PURE__ */ new Set([
		"veranda",
		"rooftop",
		"footbridge"
	]);
	const GROUND_LINE = /自転車|道を|道の|道に|車が|水たまり|土手/;
	/**
	* その文に出てくる小物が、場所に合うか。駅のホームに机、竹林に窓、のような取り合わせを外す。
	* その場所のために書いてある文は、いつでも使ってよい。
	*/
	/** 「だれもいない街」に、人ごみや行き交う人を映していないか */
	const crowded = (line, place) => EMPTY_PLACE.test(place.ja) && CROWD_LINE.test(line.ja);
	function suits(line, place) {
		if (crowded(line, place)) return false;
		if (place.motifs.some((m) => m.cuts.includes(line) || m.acts.includes(line))) return true;
		const ids = place.motifs.map((m) => m.id);
		if (ids.some((id) => BOTH_IDS.has(id))) return true;
		const inside = isIndoor(place);
		if (inside && HOME_LINE.test(line.ja) && !ids.some((id) => HOME_IDS.has(id))) return false;
		if (inside) return !OUTDOOR_LINE.test(line.ja) || /窓/.test(line.ja);
		if (ids.some((id) => HIGH_IDS.has(id)) && GROUND_LINE.test(line.ja)) return false;
		return !INDOOR_LINE.test(line.ja) && !(ids.some((id) => NATURE_IDS.has(id)) && TOWN_LINE.test(line.ja));
	}
	/** 屋根のある場所か。場面に合わない小物（屋上の机、部屋の波）を避けるために見る */
	/** 辞書に無い場所は、名前で決める（「娘の枕元」「校舎の廊下」） */
	const INDOOR_NAME = /(室|屋|店|館|部屋|枕元|ルーム|スタジオ|廊下|玄関|台所|食卓|布団|ベッド|校舎)(の中)?$/;
	const isIndoor = (p) => p.motifs.some((m) => INDOOR_IDS.has(m.id)) || p.motifs.every((m) => m.id.startsWith("free")) && INDOOR_NAME.test(p.ja);
	/** その時間・天気の場面で使ってよい文か */
	/** その時間帯に見えるはずのない光。夜の祭りに「夕日」が差しこまないようにする */
	const offHours = (ja, time) => {
		if (time === "night") return /夕日|夕焼け|夕方の|朝の|朝日|朝焼け|午後|日ざし|木もれ日|青空|影が足もと/.test(ja);
		if (time === "dusk") return /朝の|朝日|朝焼け|星|月が|月の|深夜|夜/.test(ja);
		return /夕日|夕焼け|星|月が|月の|深夜|夜の|ネオン|街灯|暗い中|暗がり/.test(ja);
	};
	//#endregion
	//#region src/features/tools/mv-idea/lib/tales.ts
	/**
	* 話が読み取れた曲のための、企画の「仕掛け」。
	* どの案にも、書いてあるできごと（だれが・だれを・どうする）を必ず入れる。
	* 案どうしの違いは「同じ話を、どう見せるか」に置く。
	*/
	const story = (k) => k.story;
	const vary = (k, id, ...titles) => titles[hashText(`${k.h}:${k.seed}:${id}`) % titles.length];
	const doing = (e) => e.said;
	const names = (list) => list.map((c) => c.short).join("と");
	/** 相手が、画面に出してよい人か */
	const partner = (k) => {
		const s = story(k);
		return s.other && !s.other.gone && s.events.some((e) => !e.past && (e.cast.includes(s.other) || e.to === s.other)) ? s.other : null;
	};
	const pairName = (k) => partner(k) ? `${k.hero.short}と${partner(k)?.short}` : k.hero.short;
	/** できごとを短く。「怪盗を追いかける」。景色が核の話では、きっかけの動き（「スノードームをのぞく」） */
	const brief = (k) => {
		const { core, journey, events } = story(k);
		if (journey) return `${journey.from.short.replace(/の上$/, "")}から${journey.to.short}へ`;
		const act = core.cast.length > 0 ? core : events.find((e) => e.trigger && e.cast.length > 0) ?? events.find((e) => e.cast.length > 0 && !e.past && e.def?.rel);
		if (!act) return "";
		const said = act.said.length <= 4 ? `${act.where}${act.said}` : act.said;
		return said.length <= 14 ? said : act.said.length <= 14 ? act.said : "";
	};
	/** 「怪盗を追いかける探偵」。長くなるときは、出てくる人の名前だけ */
	const doer = (k) => {
		const { core, journey } = story(k);
		const who = names(core.cast) || k.hero.short;
		if (journey) return `${journey.to.short}をめざす${who}`;
		return brief(k) && `${brief(k)}${who}`.length <= 20 ? `${brief(k)}${who}` : pairName(k);
	};
	/** 題のもと。長い言い回しは、題が2行にならないように短くする */
	function headline(k) {
		const s = story(k);
		const c = s.core;
		const who = names(c.cast) || k.hero.short;
		const act = doing(c);
		const seen = c.cast.length === 0;
		const out = [];
		if (seen) {
			const trigger = s.events.find((e) => e.trigger && e.start < c.start);
			if (trigger?.thing) out.push(`${trigger.thing.short}をのぞいた、${k.hero.short}`.replace("をのぞいた", trigger.def?.id === "peek" ? "をのぞいた" : "と"));
			if (c.thing) out.push(`${c.thing.ja}`);
			out.push(act.length <= 20 ? act : `${c.thing?.short ?? k.hero.short}が見える`);
		} else if (s.journey) out.push(`${s.journey.to.ja}へ`, `${s.journey.from.short.replace(/の上$/, "")}から${s.journey.to.short}へ、${who}の旅`);
		else {
			if (`${act}${who}`.length <= 22) out.push(`${act}、${who}`);
			if (c.place && !act.includes(c.place.short) && `${c.place.short}で、${act}`.length <= 22) out.push(`${c.place.short}で、${act}`);
			if (s.end && s.end.marker === "end" && s.end.said.length <= 14) out.push(`${s.end.said}まで`);
			if (out.length === 0) out.push(`${who}と、${c.thing?.short ?? c.place?.short ?? s.other?.short ?? "一曲ぶんの話"}`);
		}
		return out;
	}
	const plainTitle = (k, id) => {
		const list = headline(k);
		return list[hashText(`${k.h}:${k.seed}:${id}`) % list.length];
	};
	/** 話に出てくる物。題や見せ場の象徴に使う。仮に置いた物は使わない */
	function symbolOf(k) {
		const s = story(k);
		const own = [s.core, ...s.events].map((e) => e.thing).find((t) => t && !s.cast.some((c) => t.ja.includes(c.word)));
		const p = k.props[0];
		if (own && k.props.some((x) => x.short === own.short || own.ja.includes(x.short))) return own;
		return p ?? own ?? null;
	}
	const where = (k) => story(k).journey ? `${story(k).journey?.from.ja}から${story(k).journey?.to.ja}まで` : k.p2.id !== k.p1.id ? `${k.p1.ja}と、${k.p2.ja}` : k.p1.ja;
	const gist = (k) => story(k).gist;
	const coreText = (k) => sentenceOf(story(k).core);
	/** 話の順に並べた4つの場面 */
	function steps(k, b) {
		const s = story(k);
		const before = s.events.filter((e) => e !== s.core && e !== s.end && e.start < s.core.start && !e.past);
		const later = s.events.filter((e) => e !== s.core && e !== s.end && e.start > s.core.start && !e.past && !e.def?.state);
		const past = s.events.find((e) => e.past);
		const lead = before[0] ?? s.core.before.find((c) => c.cast.length > 0);
		return [
			`${b.open.ja}。${past ? `昔の光の中に、${sentenceOf(past)}` : `まだ、${k.hero.short}は映さない`}`,
			lead ? `${sentenceOf(lead)}${before[1] ? `。続けて、${sentenceOf(before[1])}` : ""}` : `${k.hero.short}が、${k.p1.short}に現れる`,
			`${coreText(k)}${later[0] ? `。そのあと、${sentenceOf(later[0])}` : ""}`,
			b.endText
		];
	}
	const base = {
		climax: "act",
		tale: true
	};
	const has2 = (k) => partner(k) ? 1 : 0;
	const open = (k) => story(k).journey ? `${story(k).journey?.from.short}の景色だけで始め、ここから先へ進むと分かるようにする` : `人はまだ映さず、${k.p1.short}の空気だけを見せる`;
	const DEVICES = [
		{
			...base,
			id: "tale-order",
			approach: "story",
			endWithHero: true,
			fit: () => 1,
			title: (k) => plainTitle(k, "order"),
			line: (k) => `${gist(k)}。このできごとを、起きた順に追いかける`,
			world: (k) => `${where(k)}。書いてあるできごとだけで進め、説明の字幕は入れない`,
			how: () => "起きた順に並べた、できごと",
			openTail: open,
			chorusLead: () => "サビの頭が、この話でいちばん大きなできごと。",
			endTail: () => "冒頭と同じ構図で、変わったことだけが分かるようにする",
			flow: steps
		},
		{
			...base,
			id: "tale-sides",
			approach: "story",
			endWithHero: true,
			fit: (k) => has2(k) * 2.2 - (has2(k) ? 0 : 99),
			title: (k) => vary(k, "sides", `${k.hero.short}の側、${partner(k)?.short ?? ""}の側`, `${partner(k)?.short ?? ""}から見た、${k.hero.short}`, `${pairName(k)}、それぞれの一曲`),
			line: (k) => `${gist(k)}。1番は${k.hero.short}の側から、2番は${partner(k)?.short ?? "相手"}の側から、同じできごとを見せる`,
			world: (k) => `${where(k)}。1番と2番で、同じ場所を反対側から撮る`,
			how: (k) => `${pairName(k)}の、2つの見え方`,
			openTail: open,
			chorusLead: () => "サビで、2人の見え方が1つの画面に重なる。",
			endTail: () => "冒頭と同じ構図の中に、2つの見え方が並ぶ",
			flow: (k, b) => {
				const f = steps(k, b);
				return [
					f[0],
					`${k.hero.short}の側から。${f[1]}`,
					`${f[2]}。2番は、同じことを${partner(k)?.short ?? "相手"}の側から`,
					f[3]
				];
			}
		},
		{
			...base,
			id: "tale-behind",
			approach: "story",
			endWithHero: true,
			fit: () => .9,
			title: (k) => vary(k, "behind", `${doer(k)}の、すぐうしろで`, plainTitle(k, "behind")),
			line: (k) => `${gist(k)}。カメラは${k.hero.short}のすぐうしろにいて、見ているものをいっしょに見る`,
			world: (k) => `${where(k)}。いつも${k.hero.short}の肩ごしの高さで撮り、本人より先のことは見せない`,
			how: (k) => `${k.hero.short}と同じ高さの、近いカメラ`,
			openTail: open,
			chorusLead: () => "サビで初めて、カメラが前へ回りこむ。",
			endTail: () => "カメラは、また少しだけうしろへ下がる",
			flow: steps
		},
		{
			...base,
			id: "tale-voice",
			approach: "performance",
			endWithHero: true,
			fit: (k) => /^(silent|sleep|whisper)$/.test(story(k).core.def?.id ?? "") ? -100 : 1.2,
			title: (k) => vary(k, "voice", `${story(k).end?.marker === "end" && (story(k).end?.said.length ?? 99) <= 12 ? `${story(k).end?.said}まで、歌う` : `${doer(k)}の歌`}`, story(k).core.cast.includes(k.hero) && brief(k) && story(k).core.def?.id !== "sing" ? `歌いながら、${brief(k)}` : `${doer(k)}と、一曲`),
			line: (k) => `${k.hero.creature ? `音に合わせて動く${k.hero.short}` : `歌う${k.hero.short}の姿`}を軸に、${gist(k)}場面を、サビのたびにはさむ`,
			world: (k) => `${where(k)}。歌う場面とできごとの場面は、同じ服・同じ光でそろえる`,
			how: () => "歌う姿と、できごとの行き来",
			openTail: () => "声が入る瞬間まで、顔は見せない",
			chorusLead: () => "サビは、歌声とできごとを同時に見せる。",
			endTail: () => "歌い終えた顔ではなく、できごとの結末で終わる",
			flow: (k, b) => {
				const f = steps(k, b);
				return [
					f[0],
					`${k.hero.creature ? "音に合わせて動きはじめる" : "歌いだす"}。合間に、${f[1]}`,
					f[2],
					f[3]
				];
			}
		},
		{
			...base,
			id: "tale-light",
			approach: "performance",
			endWithHero: true,
			fit: (k) => k.time.id === "night" ? 1.4 : .4,
			title: (k) => vary(k, "light", `光の中の、${doer(k)}`, `光が当たる一瞬、${brief(k) || pairName(k)}`),
			line: (k) => `${gist(k)}。その姿を、光が当たった一瞬だけ見せていく`,
			world: (k) => `${where(k)}。まわりを暗く落とし、${k.mood.color.ja}が当たった所だけを見せる`,
			how: () => "光が当たる所と、当たらない所",
			openTail: () => "ほとんど暗いまま始め、光を1つだけ入れる",
			chorusLead: () => "サビで、全体が一度に明るくなる。",
			endTail: () => "光が、ゆっくり1つにもどる",
			flow: steps
		},
		{
			...base,
			id: "tale-beat",
			approach: "performance",
			endWithHero: true,
			fit: (k) => story(k).core.def?.big ? 1.3 : .3,
			title: (k) => vary(k, "beat", `拍ごとに、${brief(k) || pairName(k)}`, `${brief(k) || pairName(k)}、拍に乗って`),
			line: (k) => `${gist(k)}。その動きを、足・手・顔・影に分けて、拍に合わせて切っていく`,
			world: (k) => `${where(k)}。1つのできごとを細かく分け、音の頭にそろえてつなぐ`,
			how: () => "拍に合わせて分けた、体の動き",
			openTail: () => "音が鳴る前に、止まった画を1つ置く",
			chorusLead: () => "サビで、分けていた動きが1つにつながる。",
			endTail: () => "最後の音と同時に、動きが止まる",
			flow: steps
		},
		{
			...base,
			id: "tale-witness",
			approach: "slice-of-life",
			endWithHero: false,
			fit: (k) => symbolOf(k) && k.props.length > 0 ? 2 : -99,
			title: (k) => vary(k, "witness", `${symbolOf(k)?.short}が見ていた、${pairName(k)}`, `${symbolOf(k)?.short}だけが知っている`, `${symbolOf(k)?.short}と、${pairName(k)}`),
			line: (k) => `${gist(k)}。その一部始終を、${symbolOf(k)?.ja}がそばで見ていたように撮る`,
			world: (k) => `${where(k)}。${symbolOf(k)?.short}を何度も手前に置き、できごとはその向こうに見せる`,
			how: (k) => `そばにある${symbolOf(k)?.short}`,
			openTail: (k) => `${symbolOf(k)?.short}を先に見せて、だれの話かはまだ言わない`,
			chorusLead: () => "サビで、できごとにピントが移る。",
			endTail: (k) => `${symbolOf(k)?.short}が、最後まで画面に残る`,
			flow: steps
		},
		{
			...base,
			id: "tale-gesture",
			approach: "slice-of-life",
			endWithHero: true,
			fit: () => 1,
			title: (k) => vary(k, "gesture", `${doer(k)}の、手と目`, `言葉のない、${doer(k)}`),
			line: (k) => `${gist(k)}。それを、手・目・足もとの小さな動きだけで見せる`,
			world: (k) => `${where(k)}。全身はサビまで取っておき、近い画を重ねる`,
			how: () => "手や目の、小さな動き",
			openTail: open,
			chorusLead: () => "サビで初めて、全身と場所の広さを見せる。",
			endTail: () => "最後にもう一度、小さな動きにもどる",
			flow: steps
		},
		{
			...base,
			id: "tale-between",
			approach: "slice-of-life",
			endWithHero: true,
			fit: () => .8,
			title: (k) => vary(k, "between", `${brief(k) || pairName(k)}、その前とあと`, `${doer(k)}の、長い${k.time.id === "night" ? "夜" : "一日"}`),
			line: (k) => `${gist(k)}。その前とあとの静かな時間を、長めに見せる`,
			world: (k) => `${where(k)}。できごとの前の静けさと、あとの静けさを同じ長さで撮る`,
			how: () => "できごとの前とあとの、静かな時間",
			openTail: open,
			chorusLead: () => "静けさを破って、できごとが起きる。",
			endTail: () => "何も言わない時間を、少しだけ残す",
			flow: steps
		},
		{
			...base,
			id: "tale-picture",
			approach: "still-anime",
			endWithHero: true,
			fit: () => 1,
			title: (k) => vary(k, "picture", `絵本のように、${plainTitle(k, "picture")}`, `絵でめくる、${doer(k)}`, `${doer(k)}の、紙芝居`),
			line: (k) => `${gist(k)}。1つのできごとを1枚の絵にし、めくるように見せる`,
			world: (k) => `${where(k)}。1枚に入れるできごとは1つだけにする`,
			how: () => "1枚ずつめくる絵",
			openTail: open,
			chorusLead: () => "サビは、見開きいっぱいの大きな絵。",
			endTail: () => "最後の1枚を、ゆっくり引いていく",
			flow: steps
		},
		{
			...base,
			id: "tale-shadow",
			approach: "still-anime",
			endWithHero: true,
			fit: () => .8,
			title: (k) => vary(k, "shadow", `影絵の、${doer(k)}`, `影から始まる、${doer(k)}`),
			line: (k) => `${gist(k)}。サビまでは影の形で、サビからは色のついた絵で見せる`,
			world: (k) => `${where(k)}。前半は黒い影と${k.mood.color.ja}だけ、サビで全部の色を入れる`,
			how: () => "影から色への変わり方",
			openTail: open,
			chorusLead: () => "サビの頭で、影に色がつく。",
			endTail: () => "色が、また影にもどる",
			flow: steps
		},
		{
			...base,
			id: "tale-again",
			approach: "loop",
			endWithHero: true,
			onePlace: true,
			fit: () => 1,
			title: (k) => vary(k, "again", `何度でも、${brief(k) || pairName(k)}`, `くり返す、${doer(k)}`),
			line: (k) => `${gist(k)}。その動きを、終わりが始まりにつながる輪にしてくり返す`,
			world: (k) => `${k.p1.ja}だけ。カメラはほとんど動かさず、くり返すたびに光を少し変える`,
			how: () => "終わりが始まりにつながる、くり返し",
			openTail: open,
			chorusLead: () => "サビで、くり返しがいちばん大きくなる。",
			endTail: () => "最初のコマにつながる形で終わる",
			flow: steps
		},
		{
			...base,
			id: "tale-far",
			approach: "loop",
			endWithHero: true,
			onePlace: true,
			fit: () => .8,
			title: (k) => vary(k, "far", `遠くから見た、${doer(k)}`, `広い画の中の、${doer(k)}`),
			line: (k) => `${gist(k)}。それを、遠くに置いた動かないカメラで見つづける`,
			world: (k) => `${k.p1.ja}だけ。人は小さく、場所を大きく見せる`,
			how: () => "動かないカメラと、小さな人影",
			openTail: open,
			chorusLead: () => "サビで、遠くの動きがはっきり見える。",
			endTail: () => "人がいなくなっても、少しだけ撮りつづける",
			flow: steps
		},
		{
			...base,
			id: "tale-words",
			approach: "lyric-graphic",
			endWithHero: false,
			fit: () => 1,
			title: (k) => vary(k, "words", `言葉と影の、${doer(k)}`, `文字が語る、${doer(k)}`),
			line: (k) => `${gist(k)}。人は影だけにして、歌詞の文字といっしょに見せる`,
			world: (k) => `${where(k)}。文字を置く場所を先に空け、影と物で話を進める`,
			how: () => "歌詞の文字と、影",
			openTail: () => "文字を1つだけ置いて始める",
			chorusLead: () => "サビは、文字と影を同時に大きく動かす。",
			endTail: () => "最後の1行だけが残る",
			flow: (k, b) => shadowSteps(k, b)
		},
		{
			...base,
			id: "tale-place",
			approach: "lyric-graphic",
			endWithHero: false,
			fit: () => .8,
			title: (k) => vary(k, "place", `${doer(k)}がいた場所`, `${k.p1.source === "fallback" ? "その場所" : k.p1.short}に残った言葉`),
			line: (k) => `${gist(k)}。その場所と影だけを映し、できごとは歌詞の文字に語らせる`,
			world: (k) => `${where(k)}。人の顔は出さず、いた跡と影だけを見せる`,
			how: () => "場所に残った影と、歌詞",
			openTail: () => "場所だけを見せ、文字はまだ出さない",
			chorusLead: () => "サビで、影が大きく動く。",
			endTail: () => "場所だけが、また残る",
			flow: (k, b) => shadowSteps(k, b)
		},
		{
			...base,
			id: "tale-lights",
			approach: "abstract",
			endWithHero: false,
			fit: () => 1,
			title: (k) => vary(k, "lights", `光になった、${doer(k)}`, `光だけで見る、${doer(k)}`),
			line: (k) => `${gist(k)}。${partner(k) ? `${k.hero.short}と${partner(k)?.short}を2つの光に` : `${k.hero.short}を1つの光に`}置きかえ、動きだけで見せる`,
			world: (k) => `何もない空間に、${k.mood.color.ja}の光。人も物も描かず、動き方だけでできごとを伝える`,
			how: (k) => partner(k) ? "2つの光の、近づき方と離れ方" : "1つの光の、動き方",
			openTail: () => "光を1つだけ置く",
			chorusLead: () => "サビで、光の動きがいちばん大きくなる。",
			endTail: () => "光が、最初の場所にもどる",
			flow: (k, b) => shadowSteps(k, b)
		},
		{
			...base,
			id: "tale-colors",
			approach: "abstract",
			endWithHero: false,
			fit: () => .8,
			title: (k) => vary(k, "colors", `色で読む、${doer(k)}`, `色と線の、${doer(k)}`),
			line: (k) => `${gist(k)}。${partner(k) ? "2人" : k.hero.short}の動きを、色と線の動きに置きかえる`,
			world: (k) => `${k.p1.ja}の色を取り入れた、何もない空間。線の速さと向きで、できごとを伝える`,
			how: () => "線の速さと、色の重なり",
			openTail: () => "線を1本だけ引いて始める",
			chorusLead: () => "サビで、線がいちばん速くなる。",
			endTail: () => "線が、1本にもどる",
			flow: (k, b) => shadowSteps(k, b)
		}
	];
	/** 人を出さない企画の、4つの場面 */
	function shadowSteps(k, b) {
		const s = story(k);
		return [
			b.open.ja,
			`「${sentenceOf(s.events.find((e) => e !== s.core && !e.past) ?? s.core)}」を、形と影で少しずつ見せる`,
			b.climax.ja,
			b.endText
		];
	}
	/** 人の出てこないできごと（「廃校の廊下で足音が聞こえる」）が核の曲の題 */
	const BARE_TITLES = {
		"tale-behind": (s, k) => `${k.hero.short}のそばで、${s}`,
		"tale-voice": (s) => `${s}まで、歌う`,
		"tale-light": (s) => `光が当たる一瞬、${s}`,
		"tale-beat": (s) => `拍ごとに、${s}`,
		"tale-gesture": (s) => `${s}、その時の手と目`,
		"tale-between": (s) => `${s}、その前とあと`,
		"tale-picture": (s) => `絵でめくる、${s}`,
		"tale-shadow": (s) => `影の中で、${s}`,
		"tale-again": (s) => `何度でも、${s}`,
		"tale-far": (s) => `遠くで、${s}`,
		"tale-words": (s) => `言葉と影で、${s}`,
		"tale-lights": (s) => `光だけで、${s}`,
		"tale-colors": (s) => `色と線で、${s}`
	};
	DEVICES.map((d) => ({
		...d,
		title: (k) => {
			const { core } = story(k);
			const bare = BARE_TITLES[d.id];
			return bare !== void 0 && core.cast.length === 0 && !brief(k) && core.said.length <= 14 ? bare(core.said, k) : d.title(k);
		}
	}));
	//#endregion
	//#region src/features/tools/mv-idea/lib/cutting.ts
	/** 時間帯そのものを見せるカット（朝焼け、伸びる影など）。クリスマスや誕生日は、曲に出てきたときだけ使う */
	const HOURS = /* @__PURE__ */ new Set([
		"dawn",
		"morning",
		"noon",
		"dusk",
		"night",
		"midnight"
	]);
	const TIME_MOTIFS = MOTIFS.filter((m) => HOURS.has(m.id));
	const FACE = /顔|目を|目が|まばたき|口を|笑|にら|息を|表情|うなず|ほほ|泣|つぶや|にっこり/;
	/** 画面の外へ出ていく動き。終わりの状態を変えるために分けて見る */
	const LEAVING = /(ていく|走る|走りだす|抜ける|通る|歩く|進む|かけ上がる|歩きだす)$/;
	COMPOSITIONS.bust, COMPOSITIONS.handsOnly, COMPOSITIONS.closeUp, COMPOSITIONS.shoulderDown, COMPOSITIONS.overShoulder, COMPOSITIONS.overShoulder, COMPOSITIONS.backView, COMPOSITIONS.shoulderDown, COMPOSITIONS.medium, COMPOSITIONS.silhouetteLong, COMPOSITIONS.fullBody, COMPOSITIONS.sideWide, COMPOSITIONS.backView, COMPOSITIONS.throughFrame, COMPOSITIONS.medium, COMPOSITIONS.fullBody, COMPOSITIONS.backView, COMPOSITIONS.profile;
	COMPOSITIONS.medium, COMPOSITIONS.fullBody, COMPOSITIONS.wideAngle, COMPOSITIONS.lowAngle, COMPOSITIONS.sideWide;
	COMPOSITIONS.fullBody, COMPOSITIONS.sideTrack, COMPOSITIONS.wideAngle, COMPOSITIONS.backView, COMPOSITIONS.lowAngle;
	COMPOSITIONS.closeUp.ja, COMPOSITIONS.bust.ja, COMPOSITIONS.profile.ja;
	COMPOSITIONS.objectMacro.ja, COMPOSITIONS.insert.ja, COMPOSITIONS.handsOnly.ja;
	COMPOSITIONS.wideEstablish.ja, COMPOSITIONS.birdsEye.ja, COMPOSITIONS.lookUpWide.ja, COMPOSITIONS.lowWide.ja, COMPOSITIONS.sideWide.ja, COMPOSITIONS.symmetry.ja, COMPOSITIONS.smallFigure.ja, COMPOSITIONS.wideAngle.ja, COMPOSITIONS.scenery.ja, COMPOSITIONS.longLonely.ja, COMPOSITIONS.silhouetteLong.ja;
	const ENDS = {
		human: [{
			ja: "動きを終えて止まり、髪と服だけが揺れている",
			en: "the movement finishes and holds; only hair and clothes keep moving"
		}, {
			ja: "その姿勢のまま、静かに息をしている",
			en: "holds the pose, breathing quietly"
		}],
		face: [{
			ja: "表情を保ったまま、動きが止まる",
			en: "the expression holds and the movement comes to rest"
		}],
		moving: [{
			ja: "画面の外へ抜けて、景色だけが残る",
			en: "leaves the frame; only the scenery remains"
		}, {
			ja: "遠ざかって小さくなる",
			en: "grows small in the distance"
		}],
		animal: [{
			ja: "動きを終えて、こちらを向いて止まる",
			en: "finishes the movement and stops, facing us"
		}],
		thing: [
			{
				ja: "動きが静まり、光だけがゆっくり変わる",
				en: "the motion settles; only the light keeps changing slowly"
			},
			{
				ja: "同じ速さのまま、静かに続いている",
				en: "continues quietly at the same speed"
			},
			{
				ja: "明るさが、ほんの少しだけ落ちる",
				en: "the brightness drops just a little"
			},
			{
				ja: "最後は、ほとんど動かなくなる",
				en: "comes almost to a stop"
			}
		]
	};
	/** 動きに合う、カットの終わりの状態 */
	function endsFor(action, who, o = {}) {
		if (who === "none") return ENDS.thing;
		if (who === "animal") return ENDS.animal;
		if (LEAVING.test(action) && !o.last) return ENDS.moving;
		return FACE.test(action) || o.singing ? ENDS.face : ENDS.human;
	}
	/** AIが崩しやすいもの。運営者が実際の制作で失敗したものだけを入れる */
	const CAUTIONS = [
		[/涙|泣/, "涙は崩れやすいところです。「目がうるむ」までにして、こぼれる所は見せないと安定します"],
		[/マイク/, "両手でにぎると指が溶けやすいので、「片手で持つ」と書くと安定します"],
		[/カップ|グラス|コップ|湯のみ|ソーダ/, "両手で包むと指が崩れやすいので、片手か、机に置いたままにすると安定します"],
		[/ギター|ピアノ|弦|鍵盤|バイオリン|ドラム|三味線/, "弾いている指は崩れやすいところです。手元を小さく映すか、肩から上にすると安定します"],
		[/窓|ガラス/, "窓の水滴はねばって見えがちです。雨は窓の外に降らせ、「ガラスはきれいなまま」と書くと安定します"],
		[/星/, "「星」は星型のマークになりがちです。「小さな光の点」と書くと夜空らしくなります"],
		[/看板|手紙|本の|ページ|新聞|文字|画面|ポスター|日記|黒板|切符|楽譜|はがき/, "文字は崩れます。読めない距離やぼけにして、必要な文字は編集で載せてください"],
		[/鏡/, "鏡の中の動きはずれやすいので、映る側を少しぼかすと目立ちません"],
		[/自転車|こぐ/, "足とペダルがずれやすいので、足元は映さないと安定します"],
		[/抱き|抱え|手をつな|つないだ手|にぎり合/, "体が重なる所は溶けやすいので、短く切って使うのが安心です"],
		[/人ごみ|人混み|観客|客席|行列|群衆/, "大勢の顔は崩れます。後ろ姿か、ぼかしにすると安定します"]
	];
	function cautionsFor(...texts) {
		const joined = texts.join("。");
		return CAUTIONS.filter(([re]) => re.test(joined)).map(([, note]) => note).slice(0, 2);
	}
	COMPOSITIONS.backView.ja, COMPOSITIONS.smallFigure.ja, COMPOSITIONS.silhouetteLong.ja, COMPOSITIONS.sideTrack.ja, COMPOSITIONS.longLonely.ja, COMPOSITIONS.scenery.ja, COMPOSITIONS.wideEstablish.ja, COMPOSITIONS.birdsEye.ja, COMPOSITIONS.topDown.ja, COMPOSITIONS.roomWide.ja, COMPOSITIONS.fixedWide.ja;
	COMPOSITIONS.handsOnly.ja, COMPOSITIONS.handsDetail.ja;
	//#endregion
	//#region src/features/tools/mv-idea/lib/names.ts
	const STYLE_CONVERSIONS = [
		{
			names: ["新海誠", "新海"],
			elements: "逆光と強いレンズフレア、彩度の高い空の色、緻密で密度の高い背景、感傷的な色彩設計"
		},
		{
			names: [
				"スタジオジブリ",
				"ジブリ",
				"宮崎駿",
				"宮﨑駿"
			],
			elements: "手描き質感、柔らかい自然光、緑豊かな背景密度、素朴で丸みのあるキャラクター表現、牧歌的な時代感"
		},
		{
			names: ["細田守"],
			elements: "フラットな陰影の少ない色面、夏の強い日差し、広角気味の構図、日常と非日常の対比"
		},
		{
			names: [
				"庵野秀明",
				"エヴァンゲリオン",
				"エヴァ"
			],
			elements: "大胆な文字組みの挿入、明滅する高速カット、極端なローアングル構図、電柱や鉄塔など無機物の背景密度"
		},
		{
			names: ["京都アニメーション", "京アニ"],
			elements: "柔らかいハイライトの髪の質感、繊細な日常芝居の被写体の動き、透明感のある光、丁寧な背景密度"
		},
		{
			names: ["ufotable"],
			elements: "エフェクトと3Dカメラワークの融合、コントラストの強い光、疾走感のある編集速度"
		},
		{
			names: ["MAPPA"],
			elements: "シャープな輪郭線、彩度を抑えた色、重心の低いカメラワーク、リアル寄りのキャラクター表現"
		},
		{
			names: ["湯浅政明"],
			elements: "伸縮する大胆なデフォルメ、原色に近い色使い、うねるカメラワーク、速い編集速度"
		},
		{
			names: ["ウェス・アンダーソン", "ウェスアンダーソン"],
			elements: "左右対称の構図、パステル調の色、水平・垂直移動だけのカメラワーク、レトロな時代感"
		},
		{
			names: ["クリストファー・ノーラン", "ノーラン"],
			elements: "実写的な質感、青とオレンジの対比色、時間の交差する編集構成、重低音を意識した編集速度"
		},
		{
			names: ["ヴィルヌーヴ"],
			elements: "霧がかった単色の色面、巨大構造物のスケール構図、ゆっくりとした編集速度、静かな光"
		},
		{
			names: ["ティム・バートン", "ティムバートン"],
			elements: "ゴシック調の暗い色、渦巻くシルエットの背景、細長くデフォルメされたキャラクター表現"
		},
		{
			names: ["フィンチャー"],
			elements: "緑や黄色に転んだ暗い色調、正確に固定されたカメラワーク、影の多い光、速すぎない編集速度"
		},
		{
			names: ["タランティーノ"],
			elements: "ビビッドな色、トランクショットなど遊びのある構図、レトロな時代感、会話主体の長回し編集速度"
		},
		{
			names: ["A24"],
			elements: "自然光中心の淡い色、フィルムグレインの質感、余白の多い構図、ゆったりした編集速度"
		},
		{
			names: [
				"ディズニーランド",
				"ディズニーシー",
				"ウォルト・ディズニー",
				"ディズニー"
			],
			elements: "大きく表情豊かなキャラクター表現、宝石のような明るい色、なめらかな動き、おとぎ話の時代感"
		},
		{
			names: ["ピクサー"],
			elements: "つやのある3DCGの質感、丸みのあるキャラクター表現、暖かい光、奥行きのある構図"
		},
		{
			names: ["鬼滅の刃", "鬼滅"],
			elements: "太い筆の線の効果、水や炎のうねる動き、和装のキャラクター表現、夜の濃い色"
		},
		{
			names: ["呪術廻戦", "チェンソーマン"],
			elements: "太く荒い線、暗い色調、広角の構図、緩急の強い編集速度"
		},
		{
			names: ["ガンダム"],
			elements: "重さのある機械の動き、宇宙の暗い背景、見上げるローアングル構図",
			stand: "大きなロボット"
		},
		{
			names: [
				"ピカチュウ",
				"ポケモン",
				"ポケットモンスター"
			],
			elements: "丸く親しみやすい生きものの表現、明るい原色、草原や森の広い背景",
			stand: "小さな生きもの"
		},
		{
			names: [
				"初音ミク",
				"鏡音リン",
				"鏡音レン",
				"巡音ルカ",
				"重音テト",
				"結月ゆかり",
				"音街ウナ",
				"可不"
			],
			elements: "電子的な光の色、近未来のステージ、細い線のきらめき",
			stand: "歌い手"
		},
		{
			names: ["ドラえもん"],
			elements: "丸い線、平らで明るい色、昭和の住宅街の時代感",
			stand: "丸いロボット"
		}
	];
	/** 「〇〇風」と書いても、特定の人や作品を指さない英語（様式・機材・ジャンルの名前） */
	const GENERIC_LATIN = /^(vhs|sf|mv|pv|cg|3dcg|3d|2d|cm|dj|rpg|edm|rock|pop|jazz|r&b|lo-?fi|lofi|hip-?hop|city|retro|vintage|anime|manga|cyber|cyberpunk|steampunk|y2k|j-?pop|k-?pop|cinematic|film|pixel|dot|neon|gothic|punk|metal|led|tv|ai|sns|live|vlog|noir|art|pop-?art|usa|nyc|uk|ny|la)$/i;
	/** 正規表現の特殊文字をエスケープする(変換表に記号を含む名前が増えても壊れないように) */
	function escapeRegExp(s) {
		return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	}
	/** 「〇〇風」「〇〇っぽい」などの語尾ごと当てる */
	const TAIL = "(監督|さん|作品|映画|アニメ)?(風の|風な|風|調の|調|っぽい|っぽく|のような|のように|みたいな|みたいに|系の|系|似の|に似た)?";
	function patternOf(name) {
		return new RegExp(`${escapeRegExp(name)}(?!ー)${TAIL}`, "g");
	}
	/** 固有名詞を一般要素へ変換する。変換した場合はメモを返す */
	function neutralizeStyleText(text) {
		let out = String(text ?? "");
		const notes = [];
		for (const conv of STYLE_CONVERSIONS) for (const name of conv.names) {
			const pattern = patternOf(name);
			if (!pattern.test(out)) continue;
			pattern.lastIndex = 0;
			out = out.replace(pattern, conv.elements);
			notes.push(`「${name}」→ 一般要素(${conv.elements})に変換しました`);
			break;
		}
		return {
			text: out,
			notes
		};
	}
	/** 名前だけを取り除き、代わりに入れる画の要素を別に返す */
	function liftNames(text) {
		let out = String(text ?? "");
		const found = [];
		for (const conv of STYLE_CONVERSIONS) for (const name of conv.names) {
			const pattern = patternOf(name);
			if (!pattern.test(out)) continue;
			pattern.lastIndex = 0;
			out = out.replace(pattern, (all) => conv.stand && all === name ? conv.stand : "");
			if (!found.some((f) => f.elements === conv.elements)) found.push({
				name,
				elements: conv.elements
			});
		}
		out = out.replace(/([A-Za-z][A-Za-z0-9&.-]{1,})(さん)?(風の?な?|っぽい|みたいな|のような)/g, (all, name) => {
			if (GENERIC_LATIN.test(name)) return all;
			if (!found.some((f) => f.name === name)) found.push({
				name,
				elements: ""
			});
			return "";
		});
		if (found.length > 0) out = out.replace(/^[\s、,・の]+|[\s、,・]+$/g, "").replace(/([、,])\s*[、,]+/g, "$1").replace(/(^|[、。\n])\s*[のがはをにとで](?=[一-龯ァ-ヴ])/g, "$1").replace(/[  ]{2,}/g, " ");
		return {
			text: out,
			found
		};
	}
	/** 手で書いた1文から、作家名などだけを外す。画の要素に置きかえると、文の途中では壊れた日本語になるため */
	function removeNames(text) {
		const done = liftNames(text);
		return {
			text: done.text,
			names: done.found.map((f) => f.name)
		};
	}
	//#endregion
	exports.ADJECTIVES = ADJECTIVES;
	exports.CAMERA_MOVES = CAMERA_MOVES;
	exports.COMPOSITIONS = COMPOSITIONS;
	exports.MOODS = MOODS;
	exports.MOTIFS = MOTIFS;
	exports.THINGS_EN = THINGS_EN;
	exports.TIMES = TIMES;
	exports.TIME_MOTIFS = TIME_MOTIFS;
	exports.cautionsFor = cautionsFor;
	exports.crowded = crowded;
	exports.endsFor = endsFor;
	exports.isIndoor = isIndoor;
	exports.matchMotifs = matchMotifs;
	exports.motifById = motifById;
	exports.neutralizeStyleText = neutralizeStyleText;
	exports.nounEn = nounEn;
	exports.offHours = offHours;
	exports.parseStory = parseStory;
	exports.removeNames = removeNames;
	exports.suits = suits;
	exports.verbOf = verbOf;
});
