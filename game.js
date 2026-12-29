// ============================================================
// MODEL
// Holds all data (CASES, STORIES) and mutable game state.
// Knows nothing about the DOM.
// ============================================================

class GameModel {
    constructor() {
        this.cases = [
            {
                id: 'lastbus',
                title: '最終バスの魔法',
                image: 'assets/mystery_lastbus.webp',
                description: '深夜二時、時刻表にないバスで出会った少女。'
            },
            {
                id: 'hoshi',
                title: '星のフィルム',
                image: 'assets/mystery_hoshi.webp',
                description: '廃映画館で見つかった、映らないフィルムの謎。',
                audio: 'assets/hoshi_no_film.wav'
            },
            {
                id: 'reloop',
                title: 'RE:LOOP',
                image: 'assets/mystery_reloop.webp',
                description: '午前3時、同じ証言を繰り返す白い部屋の女性。'
            }
        ];

        this.stories = {
            // ==========================================
            // CASE 1: 最終バスの魔法
            // ==========================================
            lastbus_intro: {
                id: 'lastbus_intro',
                scene: 'cafe',
                text: '閉店間際のカフェ・メモリア。\n\n窓の外では、街灯が雨に溶けている。\n\n「探偵さん、探して欲しい人がいるんです」\n\n依頼人の女性は、一枚の切符をテーブルに置いた。\n行き先の欄だけが、空白のまま。',
                image: 'assets/mystery_lastbus.webp',
                choices: [
                    { text: '「この切符は？」', next: 'lastbus_ticket' },
                    { text: '「探している人のことを教えて」', next: 'lastbus_story' },
                    { text: '「顔色が悪いですね…話して」', next: 'lastbus_empathy' }
                ]
            },
            lastbus_empathy: {
                id: 'lastbus_empathy',
                scene: 'cafe',
                text: '「…あの夜、私、全部投げ出すつもりだったんです」\n\n彼女はカップを両手で包む。\n\n「でも、ある人に救われた。お礼も言えないまま」',
                choices: [
                    { text: '「その夜のことを話してください」', next: 'lastbus_story' },
                    { text: '温かいココアを差し出す', next: 'lastbus_cocoa' }
                ]
            },
            lastbus_cocoa: {
                id: 'lastbus_cocoa',
                scene: 'cafe',
                text: '湯気の向こうで、彼女の肩の力が少しだけ抜けた。\n\n「…あの子も、こんなふうに温かかった」\n\n「隣に座っていただけなのに、ずっと寒くなかったんです」',
                choices: [
                    { text: '「あの子、というのは？」', next: 'lastbus_story' },
                    { text: '「切符を見せてもらえますか」', next: 'lastbus_ticket' }
                ]
            },
            lastbus_story: {
                id: 'lastbus_story',
                scene: 'cafe',
                text: '「深夜二時。終電を逃して、停留所で途方に暮れていたら…」\n\n「バスが来たんです。時刻表にない、鈍色のバスが」\n\n「乗っていたのは、女の子がひとりだけ。\n初めて見る顔なのに、ずっと前から知っている気がして」',
                choices: [
                    { text: '「その子と何を話した？」', next: 'lastbus_words' },
                    { text: '「その路線を調べよう」', next: 'lastbus_route' },
                    { text: '「切符を見せて」', next: 'lastbus_ticket' }
                ]
            },
            lastbus_ticket: {
                id: 'lastbus_ticket',
                scene: 'deduction',
                text: '古い紙の切符。\n日付は確かに、先月のあの夜だ。\n\nだが、路線番号は「０」。\n\n「この街に、０番のバスなんて走っていない…」',
                choices: [
                    { text: '切符を裏返す', next: 'lastbus_ticket_back' },
                    { text: '「彼女の言葉を聞かせて」', next: 'lastbus_words' },
                    { text: '「路線を調べよう」', next: 'lastbus_route' }
                ]
            },
            lastbus_ticket_back: {
                id: 'lastbus_ticket_back',
                scene: 'deduction',
                text: '裏に、鉛筆で薄く書かれた文字。\n\n『迷子なら、降りないで』\n\n「…私の字です」\n依頼人の声が震えた。\n「でも、こんなもの書いた覚えはありません」',
                choices: [
                    { text: '「どういうことだ…」', next: 'lastbus_words' },
                    { text: '「停留所へ行ってみよう」', next: 'lastbus_route' }
                ]
            },
            lastbus_words: {
                id: 'lastbus_words',
                scene: 'memory',
                text: '「彷徨ってるの？」\n\nそう聞かれて、私は「終点まで」と答えました。\n\n「迷子なら、降りちゃだめ。迷宮が深まるだけ」\n「最後まで辿れば、必ず見えてくるものがある」\n\nお礼を言う前に、彼女は次の停留所で、夜に溶けるように降りていった。',
                choices: [
                    { text: '「どんな子だった？」', next: 'lastbus_girl' },
                    { text: '「なぜ途中で降りなかった？」', next: 'lastbus_why' },
                    { text: '「その停留所へ行こう」', next: 'lastbus_route' }
                ]
            },
            lastbus_girl: {
                id: 'lastbus_girl',
                scene: 'memory',
                text: '「マフラーを巻いていて…横顔が、月明かりに溶けていくみたいでした」\n\n「見慣れない顔なのに、笑い方だけ、どこかで見たことがあるんです」\n\n「ずっと昔の…ずっと遠くで」',
                choices: [
                    { text: '「停留所へ行こう」', next: 'lastbus_route' },
                    { text: '「切符をもう一度見せて」', next: 'lastbus_ticket' }
                ]
            },
            lastbus_why: {
                id: 'lastbus_why',
                scene: 'memory',
                text: '「降りたら、全部終わる気がしたんです」\n\n「でも、あの子に『降りちゃだめ』って言われて…\nなぜか、もう少しだけ乗っていようと思えた」\n\n彼女は、そっと胸に手を当てた。',
                choices: [
                    { text: '「その子は、どんな子だった？」', next: 'lastbus_girl' },
                    { text: '「停留所へ行こう」', next: 'lastbus_route' }
                ]
            },
            lastbus_route: {
                id: 'lastbus_route',
                scene: 'exterior',
                text: '深夜二時。\n私たちは、あの停留所に立っていた。\n\n吐息だけが白く浮かぶ。\n\n時刻表を見ても、０番の路線はどこにもない。',
                choices: [
                    { text: '時刻表を詳しく調べる', next: 'lastbus_timetable' },
                    { text: 'ベンチを調べる', next: 'lastbus_bench' },
                    { text: '耳を澄ます', next: 'lastbus_listen' }
                ]
            },
            lastbus_timetable: {
                id: 'lastbus_timetable',
                scene: 'deduction',
                text: '時刻表の裏に、消えかけた文字がある。\n\n『０番線　終点：夜明け』\n\n「路線の名前じゃない…行き先そのものが、時間なんだ」',
                choices: [
                    { text: '夜警に話を聞く', next: 'lastbus_guard' },
                    { text: 'ベンチを調べる', next: 'lastbus_bench' },
                    { text: '耳を澄ます', next: 'lastbus_listen' }
                ]
            },
            lastbus_guard: {
                id: 'lastbus_guard',
                scene: 'exterior',
                text: '通りかかった夜警の老人が、懐中電灯を下ろした。\n\n「０番線かい？　十年前に廃止になったよ」\n\n「でもね、たまに見たって人がいるんだ。\n決まって、帰り道をなくした人ばかりさ」',
                choices: [
                    { text: '「その人たちは、どうなった？」', next: 'lastbus_guard_more' },
                    { text: 'ベンチを調べる', next: 'lastbus_bench' }
                ]
            },
            lastbus_guard_more: {
                id: 'lastbus_guard_more',
                scene: 'exterior',
                text: '「みんな、朝になったら少しだけ顔が明るくなってたよ」\n\n老人は笑って、夜の向こうへ歩いていった。\n\n遠くで、エンジンの音がした気がする。',
                choices: [
                    { text: '耳を澄ます', next: 'lastbus_listen' },
                    { text: 'ベンチを調べる', next: 'lastbus_bench' }
                ]
            },
            lastbus_listen: {
                id: 'lastbus_listen',
                scene: 'memory',
                text: '雨音にまじって、遠くからエンジンの音。\n\n7拍と5拍が交互に刻まれる、不思議なリズム。\n\n「メロディが…近づいてくる」',
                choices: [
                    { text: '音のする方を見る', next: 'lastbus_arrive' },
                    { text: '急いでベンチを調べる', next: 'lastbus_bench' }
                ]
            },
            lastbus_bench: {
                id: 'lastbus_bench',
                scene: 'exterior',
                text: 'ベンチの上に、まだ温かいマフラーが置かれている。\n\n「これ…あの子が巻いていたものです」\n\nマフラーの端に、刺繍の文字。\n依頼人と同じイニシャルだった。',
                choices: [
                    { text: 'マフラーを依頼人に巻いてあげる', next: 'lastbus_scarf' },
                    { text: '「まさか…」', next: 'lastbus_arrive' },
                    { text: '時刻表も調べる', next: 'lastbus_timetable' }
                ]
            },
            lastbus_scarf: {
                id: 'lastbus_scarf',
                scene: 'memory',
                text: 'マフラーを巻いた瞬間、彼女の目から涙がこぼれた。\n\n「…この匂い、知ってる。\n子どもの頃、母が編んでくれたマフラーと同じ」\n\nその時、ヘッドライトが私たちを照らした。',
                choices: [
                    { text: 'バスの方を見る', next: 'lastbus_arrive' },
                    { text: '「少女の正体を推理する」', next: 'lastbus_deduce' }
                ]
            },
            lastbus_arrive: {
                id: 'lastbus_arrive',
                scene: 'exterior',
                text: 'ヘッドライトが、濡れたアスファルトを照らす。\n\n滑り込んできたのは、鈍色のバス。\n行き先表示には「終点」とだけ。\n\n扉の向こうに、人影はない。\n空いた座席に、かすかな温度だけが残っている。',
                choices: [
                    { text: '依頼人と一緒に乗る', next: 'lastbus_ride' },
                    { text: '「少女の正体を推理する」', next: 'lastbus_deduce' },
                    { text: '乗らずに見送る', next: 'lastbus_letgo' }
                ]
            },
            lastbus_letgo: {
                id: 'lastbus_letgo',
                scene: 'exterior',
                text: 'バスの扉が、ゆっくり閉まりかける。\n\n依頼人が、私の袖をつかんだ。\n\n「…お願い。今度は、最後まで乗りたいんです」',
                choices: [
                    { text: '「行こう」と扉に手をかける', next: 'lastbus_ride' },
                    { text: '「先に、ひとつだけ確かめたい」', next: 'lastbus_deduce' }
                ]
            },
            lastbus_deduce: {
                id: 'lastbus_deduce',
                scene: 'deduction',
                text: '見慣れない顔なのに、懐かしい。\n同じイニシャル。\n行き先は、夜明け。\n\n「あの子は、あの夜のあなたに必要だった誰か。\nそれが誰なのかは…謎のままでいい」',
                choices: [
                    { text: 'バスに乗る', next: 'lastbus_ride' },
                    { text: '依頼人に推理を伝える', next: 'lastbus_tell' }
                ]
            },
            lastbus_tell: {
                id: 'lastbus_tell',
                scene: 'cafe',
                text: '「誰だったのか、知りたいですか？」\n\n彼女は少し考えて、首を横に振った。\n\n「…いいえ。知らないままでいい。\nその代わり、終点まで連れていってください」',
                choices: [
                    { text: 'バスに乗る', next: 'lastbus_ride' }
                ]
            },
            lastbus_ride: {
                id: 'lastbus_ride',
                scene: 'memory',
                text: 'バスは、誰も知らない路線を走る。\nガラスの向こうで、夜景が滲んで流れていく。\n\n依頼人は窓に額を寄せて、小さく息を吐いた。\n\n空席には、誰かの体温が残っている。',
                choices: [
                    { text: '空席に座る', next: 'lastbus_seat' },
                    { text: '窓の外を見る', next: 'lastbus_window' },
                    { text: '終点まで静かに待つ', next: 'lastbus_solve' }
                ]
            },
            lastbus_seat: {
                id: 'lastbus_seat',
                scene: 'memory',
                text: '座席の隙間に、小さな紙切れが挟まっていた。\n\n『恐れないで。\nあなたはもう、ひとりで歩ける』\n\n依頼人は、紙切れを胸に当てて目を閉じた。',
                choices: [
                    { text: '終点を待つ', next: 'lastbus_solve' },
                    { text: '窓の外を見る', next: 'lastbus_window' }
                ]
            },
            lastbus_window: {
                id: 'lastbus_window',
                scene: 'exterior',
                text: '窓ガラスに映る依頼人の横顔。\n\nその隣に一瞬だけ、マフラーを巻いた少女の姿が重なって見えた。\n\n瞬きをすると、もう誰もいない。',
                choices: [
                    { text: '終点を待つ', next: 'lastbus_solve' },
                    { text: '空席を調べる', next: 'lastbus_seat' }
                ]
            },
            lastbus_solve: {
                id: 'lastbus_solve',
                scene: 'deduction',
                text: '終点の停留所。\n扉が開くと、空が白み始めていた。\n\n「…お礼を言えなかったんじゃない。\nもう、ちゃんと受け取っていたんですね」\n\n【CASE SOLVED: 最終バスの魔法】',
                choices: [
                    { text: '【証拠品（楽曲）を再生する】', next: 'ending_lastbus' }
                ]
            },
            ending_lastbus: {
                id: 'ending_lastbus',
                scene: 'cafe',
                ending: true,
                endingType: 'music',
                sunoUrl: 'https://suno.com/song/433cca5f-458c-4097-8505-9b885d0dfd0c',
                text: '夜明けの停留所で、彼女は小さく手を振った。\n誰もいない、バスの去った方へ。\n\n「恐れないで」\nあの囁きは、きっともう、彼女の中で灯り続けている。\n\nそれは、夜明けまで解けない、最終バスの魔法。',
                choices: []
            },

            // ==========================================
            // CASE 2: 星のフィルム
            // ==========================================
            hoshi_intro: {
                id: 'hoshi_intro',
                scene: 'exterior',
                text: '廃墟となった映画館「オリオン座」。\n\n「ここに幽霊が出るって噂、本当ですか？」\n\n好奇心旺盛な大学生が、私に依頼してきた。\n\n「映写室から、光が漏れているのを見たって」',
                image: 'assets/mystery_hoshi.webp',
                choices: [
                    { text: '映写室へ向かう', next: 'hoshi_room' },
                    { text: '「どんな幽霊？」', next: 'hoshi_rumor' }
                ]
            },
            hoshi_rumor: {
                id: 'hoshi_rumor',
                scene: 'exterior',
                text: '「古い制服を着た、おじいさんだそうです」\n\n「なるほど。この劇場の元支配人かもしれないな」',
                choices: [
                    { text: '映写室へ向かう', next: 'hoshi_room' },
                    { text: '「支配人について詳しく」', next: 'hoshi_manager' }
                ]
            },
            hoshi_manager: {
                id: 'hoshi_manager',
                scene: 'cafe',
                text: '「閉館の日まで、毎晩ひとりで映写機を回していたそうです」\n\n「最後にかけるはずだった映画があったけど、\n結局、誰にも見せられなかったって」\n\n「…その映画を探せば、彼に会えるかもしれない」',
                choices: [
                    { text: '映写室へ向かう', next: 'hoshi_room' }
                ]
            },
            hoshi_film_light: {
                id: 'hoshi_film_light',
                scene: 'memory',
                text: '非常灯にかざすと、コマの一枚一枚に星が瞬いていた。\n\nそして最後のコマに、小さな手書きの文字。\n\n『いつか、満員の客席で』',
                choices: [
                    { text: '映写機のスイッチを入れる', next: 'hoshi_solve' }
                ]
            },
            hoshi_room: {
                id: 'hoshi_room',
                scene: 'memory',
                text: '埃っぽい映写室。\n\nそこには、古びた映写機と、散らばったフィルムの山。\n\nカチ…カチ…\n\n誰もいないはずなのに、リールが空回りする音が響く。',
                choices: [
                    { text: '映写機を調べる', next: 'hoshi_projector' },
                    { text: 'フィルムの山を探る', next: 'hoshi_film_search' },
                    { text: '壁のポスターを見る', next: 'hoshi_search' }
                ]
            },
            hoshi_projector: {
                id: 'hoshi_projector',
                scene: 'memory',
                text: '映写機はまだ温かい。\nついさっきまで誰かが使っていたようだ。\n\nレンズを覗き込むと、微かな光が見える。',
                choices: [
                    { text: '本体に触れる', next: 'hoshi_warmth' },
                    { text: 'レンズを覗く', next: 'hoshi_lens' },
                    { text: 'フィルムを探す', next: 'hoshi_film_search' }
                ]
            },
            hoshi_warmth: {
                id: 'hoshi_warmth',
                scene: 'memory',
                text: '鉄の冷たさの中に、人の体温のような温もりを感じる。\n\n「まだ、ここにいるんですね」',
                choices: [
                    { text: 'フィルムを探す', next: 'hoshi_film_search' },
                    { text: 'レンズを覗く', next: 'hoshi_lens' }
                ]
            },
            hoshi_lens: {
                id: 'hoshi_lens',
                scene: 'memory',
                text: 'レンズの奥に、星空のような光の粒が見えた。\n\nこれはただの光じゃない。想いの輝きだ。',
                choices: [
                    { text: 'フィルムを探す', next: 'hoshi_film_search' },
                    { text: '本体に触れる', next: 'hoshi_warmth' }
                ]
            },
            hoshi_search: {
                id: 'hoshi_search',
                scene: 'memory',
                text: '部屋の隅に、古いポスターが貼ってある。\n\n『星降る夜の約束』\n\n主演女優の笑顔が、どこか寂しげだ。\n\n「この映画…結局公開されなかった幻の作品じゃ…」',
                choices: [
                    { text: 'フィルムを探す', next: 'hoshi_film_search' },
                    { text: '映写機を調べる', next: 'hoshi_projector' }
                ]
            },
            hoshi_film_search: {
                id: 'hoshi_film_search',
                scene: 'memory',
                text: '散乱するフィルムの山をかき分ける。\n\nどれも劣化してボロゴロだ。\n\nしかし、その中から微かな「音」が聞こえる。',
                choices: [
                    { text: '『星のフィルム』を手に取る', next: 'hoshi_film' },
                    { text: '『東京ラブロマンス』を手に取る', next: 'hoshi_wrong_film_1' },
                    { text: '『真夜中のカウボーイ』を手に取る', next: 'hoshi_wrong_film_2' }
                ]
            },
            hoshi_wrong_film_1: {
                id: 'hoshi_wrong_film_1',
                scene: 'memory',
                text: 'フィルムはボロボロで、触れると崩れてしまった。\n\n「これじゃない…もっと特別な想いが込められたものだ」',
                choices: [
                    { text: '別のフィルムを探す', next: 'hoshi_film_search' }
                ]
            },
            hoshi_wrong_film_2: {
                id: 'hoshi_wrong_film_2',
                scene: 'memory',
                text: 'タイトルは魅力的だが、何も聞こえてこない。\n\nただの物質としてのフィルムだ。',
                choices: [
                    { text: '別のフィルムを探す', next: 'hoshi_film_search' }
                ]
            },
            hoshi_film: {
                id: 'hoshi_film',
                scene: 'memory',
                text: '一本のフィルムだけ、埃を被っていない。\nタイトルは『星のフィルム』。\n\n「これだ。幽霊が見たがっていたのは」\n\n私は映写機にフィルムをセットする。',
                choices: [
                    { text: '映写機のスイッチを入れる', next: 'hoshi_solve' },
                    { text: 'フィルムを光に透かす', next: 'hoshi_film_light' }
                ]
            },
            hoshi_solve: {
                id: 'hoshi_solve',
                scene: 'deduction',
                text: 'スクリーンに映し出されたのは、満天の星空だった。\n\nそして、今は亡き劇場の主人が、客席に向かって深々とお辞儀をする映像。\n\n「ありがとう。さようなら」\n\n音のない映像から、感謝の想いが溢れ出してくる。\n\n【CASE SOLVED: 星のフィルム】',
                choices: [
                    { text: '【証拠品（楽曲）を確認する】', next: 'ending_hoshi' }
                ]
            },
            ending_hoshi: {
                id: 'ending_hoshi',
                scene: 'cafe',
                ending: true,
                endingType: 'music',
                audio: 'assets/hoshi_no_film.wav',
                sunoUrl: 'https://suno.com/song/1a53a83c-a6c4-4a65-9a58-d6ab92acae09',
                text: 'フィルムが回り終わると、映写室の気配は消えていた。\n\n残されたのは、星空のようにキラキラとした余韻だけ。\n\nそれは、銀幕の向こう側へ旅立った彼らへの、最後の手向けだったのかもしれない。',
                choices: []
            },

            // ==========================================
            // CASE 3: RE:LOOP
            // ==========================================
            reloop_intro: {
                id: 'reloop_intro',
                scene: 'cafe',
                text: '午前3時。カフェ・メモリアに、雨音のグルーヴが響く。\n\n扉を開けて入ってきたのは、白いコートの女性。\n首筋に、青く点滅するネオンタトゥー。\n\n「探偵さん。私、同じ夜を繰り返しているんです」',
                image: 'assets/mystery_reloop.webp',
                choices: [
                    { text: '「繰り返している？」', next: 'reloop_testimony' },
                    { text: '「そのタトゥーは？」', next: 'reloop_tattoo' },
                    { text: '「落ち着いて。ゆっくりでいい」', next: 'reloop_empathy' }
                ]
            },
            reloop_empathy: {
                id: 'reloop_empathy',
                scene: 'cafe',
                text: '彼女の瞳は、深い青。\nけれど、焦点がどこにも合っていない。\n\n「この会話も…もう何度目か、わからないんです」',
                choices: [
                    { text: '「話を聞かせて」', next: 'reloop_testimony' },
                    { text: '首筋の光に目をやる', next: 'reloop_tattoo' }
                ]
            },
            reloop_tattoo: {
                id: 'reloop_tattoo',
                scene: 'deduction',
                text: '点滅する青い光。\nよく見ると、それは文字列だった。\n\n『LOOP_COUNT: 99』\n\n「誰かが仕込んだプログラム…？」',
                choices: [
                    { text: 'タトゥーにそっと触れる', next: 'reloop_touch' },
                    { text: '「誰に仕込まれた？」', next: 'reloop_who' },
                    { text: '「証言を聞かせて」', next: 'reloop_testimony' }
                ]
            },
            reloop_touch: {
                id: 'reloop_touch',
                scene: 'memory',
                text: '指先に、静電気のような痺れ。\n\n一瞬、知らない景色が流れ込んできた。\n白い部屋。合わせ鏡。止まった時計。\n\n「今の…私の記憶です」',
                choices: [
                    { text: '「その部屋はどこに？」', next: 'reloop_room' },
                    { text: '「最初から話して」', next: 'reloop_testimony' }
                ]
            },
            reloop_who: {
                id: 'reloop_who',
                scene: 'cafe',
                text: '「…思い出せないんです」\n\n「思い出そうとすると、頭の中で何かが上書きされる。\n消しゴムで、そっと消されるみたいに」\n\n彼女はこめかみを押さえた。',
                choices: [
                    { text: '「無理に思い出さなくていい」', next: 'reloop_testimony' },
                    { text: '「上書きされる前の記憶を探そう」', next: 'reloop_room' }
                ]
            },
            reloop_testimony: {
                id: 'reloop_testimony',
                scene: 'memory',
                text: '「白い部屋で目が覚めるんです。合わせ鏡の、冷たい部屋」\n\n「時計は午前3時。雨の音がして…」\n\n「そして、また同じ朝が来ない」\n\n彼女は、一言一句同じ言葉を、もう一度繰り返した。',
                choices: [
                    { text: '「その部屋へ案内して」', next: 'reloop_room' },
                    { text: '証言の録音を聞き比べる', next: 'reloop_compare' },
                    { text: '台本にない質問をする', next: 'reloop_question' }
                ]
            },
            reloop_question: {
                id: 'reloop_question',
                scene: 'cafe',
                text: '同じ証言しか返ってこないなら、\n違う質問をすればいい。\n\n彼女は、少しだけ戸惑った顔をした。',
                choices: [
                    { text: '「好きな曲は？」', next: 'reloop_song' },
                    { text: '「最初の夜のことを覚えてる？」', next: 'reloop_first' },
                    { text: 'やはり証言を聞き比べる', next: 'reloop_compare' }
                ]
            },
            reloop_song: {
                id: 'reloop_song',
                scene: 'memory',
                text: '「好きな…曲…」\n\n言葉が出てこない。\nけれど、彼女は無意識にハミングを始めた。\n\n証言とはまるで違う、明るいメロディ。\n「プログラムにない旋律だ」',
                choices: [
                    { text: 'そのメロディを録音する', next: 'reloop_compare' },
                    { text: '「部屋へ行こう」', next: 'reloop_room' }
                ]
            },
            reloop_first: {
                id: 'reloop_first',
                scene: 'memory',
                text: '「最初の夜…」\n\n「誰かと、約束をしていた気がします。\n『明日の朝、一緒に外へ出よう』って」\n\n「でも、その明日が…来なかった」',
                choices: [
                    { text: '「その約束を果たしに行こう」', next: 'reloop_room' },
                    { text: '証言を聞き比べる', next: 'reloop_compare' }
                ]
            },
            reloop_compare: {
                id: 'reloop_compare',
                scene: 'deduction',
                text: '99回分の証言を、ビートに重ねて聞き比べる。\n\n同じシーン。同じセリフ。同じ恐怖。\n\n…いや。\n100回目だけ、言葉と言葉の間が、コンマ2秒ずれている。',
                choices: [
                    { text: 'ズレの直前を拡大する', next: 'reloop_zoom' },
                    { text: '「ズレた瞬間を探しに行こう」', next: 'reloop_room' },
                    { text: '彼女に別の質問をする', next: 'reloop_question' }
                ]
            },
            reloop_zoom: {
                id: 'reloop_zoom',
                scene: 'deduction',
                text: 'コンマ2秒の隙間。\n音量を上げると、そこには小さな息づかい。\n\n…すすり泣きだった。\n\n「プログラムが止めきれなかった、本当の声だ」',
                choices: [
                    { text: '白い部屋へ向かう', next: 'reloop_room' }
                ]
            },
            reloop_room: {
                id: 'reloop_room',
                scene: 'exterior',
                text: '街外れのビル。最上階の、白い部屋。\n\n四方の鏡が、私たちを無限に映し出す。\n\nどの鏡の中でも、時計は午前3時で止まっていた。',
                choices: [
                    { text: '鏡を調べる', next: 'reloop_mirror' },
                    { text: '時計を調べる', next: 'reloop_clock' },
                    { text: '雨音に耳を澄ます', next: 'reloop_rain' }
                ]
            },
            reloop_mirror: {
                id: 'reloop_mirror',
                scene: 'deduction',
                text: '鏡に映る彼女は、99人。\n全員が、同じ顔で微笑んでいる。\n\nただひとつ、奥の鏡の彼女だけが――\n泣いていた。',
                choices: [
                    { text: '「あれが本当のあなただ」', next: 'reloop_tear' },
                    { text: '手前の鏡を割る', next: 'reloop_wrong_mirror' },
                    { text: '時計も調べる', next: 'reloop_clock' }
                ]
            },
            reloop_wrong_mirror: {
                id: 'reloop_wrong_mirror',
                scene: 'deduction',
                text: 'ガシャン――\n\n割れた鏡は、一瞬で元に戻った。\nタトゥーの数字がひとつ増える。\n\n『LOOP_COUNT: 100』\n\n「…力ずくじゃ、ループは止まらない」',
                choices: [
                    { text: 'もう一度、鏡をよく見る', next: 'reloop_mirror' },
                    { text: '雨音に耳を澄ます', next: 'reloop_rain' }
                ]
            },
            reloop_clock: {
                id: 'reloop_clock',
                scene: 'deduction',
                text: '時計の裏に、上書きされたデータの痕跡。\n\n『記憶：削除済み』\n『証言：固定』\n\n「嘘のルールで、本当の記憶を沈めているのか」',
                choices: [
                    { text: '針を無理やり進める', next: 'reloop_hand' },
                    { text: '鏡を調べる', next: 'reloop_mirror' },
                    { text: '雨音に耳を澄ます', next: 'reloop_rain' }
                ]
            },
            reloop_hand: {
                id: 'reloop_hand',
                scene: 'deduction',
                text: '針を押すと、指の下でカチリと音がした。\n\n…そして、元の位置へ跳ね返る。\n\n「時計を動かす鍵は、時計の中にはない」',
                choices: [
                    { text: '鏡を調べる', next: 'reloop_mirror' },
                    { text: '雨音に耳を澄ます', next: 'reloop_rain' }
                ]
            },
            reloop_rain: {
                id: 'reloop_rain',
                scene: 'memory',
                text: '雨音のループ。\nその中に、かすかに別の音がまじる。\n\n「誰か…止めて」\n\n震える声。プログラムには書けない、彼女の本音だった。',
                choices: [
                    { text: '声のする鏡へ向かう', next: 'reloop_tear' },
                    { text: '鏡を確かめる', next: 'reloop_mirror' },
                    { text: '時計を確かめる', next: 'reloop_clock' }
                ]
            },
            reloop_tear: {
                id: 'reloop_tear',
                scene: 'memory',
                text: '彼女の頬を、一筋の涙が伝う。\n\n計算外の軌道。\nプログラムには書けない、ソウルの証拠。\n\nタトゥーの文字が乱れる。\n『LOOP_COUNT: ERROR』',
                choices: [
                    { text: '「この手で鎖を断ち切る」', next: 'reloop_solve' },
                    { text: 'あのメロディを口ずさむ', next: 'reloop_hum' },
                    { text: '涙をそっと拭う', next: 'reloop_wipe' }
                ]
            },
            reloop_hum: {
                id: 'reloop_hum',
                scene: 'memory',
                text: '私が口ずさむと、彼女の唇も動き出した。\n\n二つの声が重なり、白い部屋に響く。\n鏡の中の99人が、ひとりずつ消えていく。\n\n「…思い出した。これ、約束の朝に歌うはずだった曲」',
                choices: [
                    { text: '奥の鏡へ手を伸ばす', next: 'reloop_solve' }
                ]
            },
            reloop_wipe: {
                id: 'reloop_wipe',
                scene: 'cafe',
                text: '指先で涙を拭うと、彼女は小さく笑った。\n\n「…泣いたの、いつぶりだろう」\n\n「怖いけど、もう同じ夜には戻りたくない」',
                choices: [
                    { text: '「一緒に出よう」', next: 'reloop_solve' },
                    { text: 'あのメロディを口ずさむ', next: 'reloop_hum' }
                ]
            },
            reloop_solve: {
                id: 'reloop_solve',
                scene: 'deduction',
                text: '「ループの鍵は、プログラムじゃない。\nあなたが流した、その涙だ」\n\n私は彼女の手を取り、奥の鏡へ踏み出した。\n\n鏡が砕け、白い部屋に朝の光が差し込む。\n時計の針が、午前3時1分を指した。\n\n【CASE SOLVED: RE:LOOP】',
                choices: [
                    { text: '【証拠品（楽曲）を再生する】', next: 'ending_reloop' }
                ]
            },
            ending_reloop: {
                id: 'ending_reloop',
                scene: 'cafe',
                ending: true,
                endingType: 'music',
                sunoUrl: 'https://suno.com/song/23d855de-82f7-4c41-b61e-3c870f9e1995',
                text: '「…もう、廻らないんですね」\n\n彼女の瞳に、澄んだ青が戻っていた。\nタトゥーの光は、静かに消えている。\n\n2人で抜け出した、午前3時の向こう側。\n新しい記憶が、ここから刻まれ始める。',
                choices: []
            }
        };

        this._state = {
            currentScene: null,
            collectedClues: [],
            gameEnded: false,
            isTyping: false
        };
    }

    get currentScene() { return this._state.currentScene; }
    get collectedClues() { return this._state.collectedClues; }
    get gameEnded() { return this._state.gameEnded; }
    get isTyping() { return this._state.isTyping; }

    getSceneData(sceneId) {
        return this.stories[sceneId] || null;
    }

    getCaseStartScene(caseId) {
        const map = { lastbus: 'lastbus_intro', hoshi: 'hoshi_intro', reloop: 'reloop_intro' };
        return map[caseId] || null;
    }

    selectCase(caseId) {
        const startScene = this.getCaseStartScene(caseId);
        if (!startScene) return false;
        this._state.currentScene = startScene;
        this._state.collectedClues = [];
        this._state.gameEnded = false;
        this._state.isTyping = false;
        return true;
    }

    advanceToScene(sceneId) {
        this._state.currentScene = sceneId;
        this._state.gameEnded = false;
        this._state.isTyping = false;
    }

    setTyping(value) { this._state.isTyping = value; }

    endGame() { this._state.gameEnded = true; }

    reset() {
        this._state = { currentScene: null, collectedClues: [], gameEnded: false, isTyping: false };
    }
}

// ============================================================
// VIEW
// Responsible for all DOM creation and manipulation.
// Receives callbacks from the controller; never mutates model.
// ============================================================

class GameView {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.typingTimer = null;

        // キーボードで遊んでいる間だけ、画面が変わるたびに次に操作する場所へ移す。
        // マウスやタップのときは移さない（画面が勝手に動かないように）
        this.usingKeyboard = false;
        this.container.addEventListener('keydown', () => { this.usingKeyboard = true; }, true);
        this.container.addEventListener('pointerdown', () => { this.usingKeyboard = false; }, true);
    }

    // --- Keyboard support ---

    /** button ではない要素を、キーボードの Enter と Space でも押せるようにする */
    _makePressable(el, onPress) {
        el.setAttribute('role', 'button');
        el.tabIndex = 0;
        el.addEventListener('click', onPress);
        el.addEventListener('keydown', (e) => {
            if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat) return;
            e.preventDefault();
            onPress(e);
        });
    }

    _focusForKeyboard(el) {
        if (this.usingKeyboard && el) el.focus();
    }

    // --- Rain effect ---

    createRainEffect() {
        const rainContainer = document.createElement('div');
        rainContainer.className = 'rain-container';

        for (let i = 0; i < 50; i++) {
            const drop = document.createElement('div');
            drop.className = 'rain-drop';
            drop.style.left = `${Math.random() * 100}%`;
            drop.style.animationDuration = `${0.5 + Math.random() * 0.5}s`;
            drop.style.animationDelay = `${Math.random() * 2}s`;
            rainContainer.appendChild(drop);
        }

        this.container.appendChild(rainContainer);
    }

    _preserveRain() {
        const rain = this.container.querySelector('.rain-container');
        this.container.innerHTML = '';
        if (rain) {
            this.container.appendChild(rain);
        } else {
            this.createRainEffect();
        }
    }

    // --- Case select screen ---

    renderCaseSelect(cases, onSelectCase) {
        this._preserveRain();

        const wrapper = document.createElement('div');
        wrapper.className = 'case-select-screen';
        wrapper.innerHTML = `
            <div class="neon-title">
                <div class="neon-cafe">CAFE</div>
                <div class="neon-memoria">MEMORIA</div>
            </div>
            <div class="game-subtitle">
                <p>依頼を選択してください</p>
            </div>
            <div class="case-list"></div>
        `;

        const caseList = wrapper.querySelector('.case-list');
        cases.forEach(c => {
            const btn = document.createElement('div');
            btn.className = 'case-card';
            btn.innerHTML = `
                <div class="case-thumb" style="background-image: url('${c.image}?v=2'); background-size: cover; background-repeat: no-repeat; background-position: center; background-color: #000;"></div>
                <div class="case-info">
                    <h3>${c.title}</h3>
                    <p>${c.description}</p>
                </div>
            `;
            this._makePressable(btn, () => onSelectCase(c.id));
            caseList.appendChild(btn);
        });

        this.container.appendChild(wrapper);
        this._focusForKeyboard(caseList.firstElementChild);
    }

    // --- Scene rendering ---

    getSceneClass(sceneType) {
        const map = { exterior: 'scene-exterior', cafe: 'scene-cafe', memory: 'scene-memory', deduction: 'scene-deduction' };
        return map[sceneType] || 'scene-default';
    }

    renderScene(sceneData, callbacks) {
        this.container.className = `game-container ${this.getSceneClass(sceneData.scene)}`;
        this._preserveRain();

        // Header
        const header = document.createElement('header');
        header.className = 'game-header';
        header.innerHTML = `<div class="game-logo" style="cursor:pointer">CAFE MEMORIA</div>`;
        const gameLogo = header.querySelector('.game-logo');
        gameLogo.setAttribute('aria-label', 'CAFE MEMORIA 依頼の一覧に戻る');
        this._makePressable(gameLogo, callbacks.onRestart);
        this.container.appendChild(header);

        // Main content area
        const main = document.createElement('main');
        main.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2rem;height:100%;width:100%;box-sizing:border-box;overflow-y:auto;';
        main.tabIndex = -1;
        main.addEventListener('click', callbacks.onSkip);
        main.addEventListener('keydown', (e) => {
            if (e.target !== main || (e.key !== 'Enter' && e.key !== ' ')) return;
            e.preventDefault();
            if (!e.repeat) callbacks.onSkip();
        });

        // Optional scene image
        if (sceneData.image) {
            const img = document.createElement('img');
            img.src = sceneData.image;
            img.alt = '';
            img.style.cssText = 'width:100%;max-width:300px;max-height:30vh;object-fit:contain;background-color:#000;border-radius:12px;margin-bottom:1.5rem;box-shadow:0 10px 30px rgba(0,0,0,0.5);border:1px solid rgba(255,255,255,0.1);';
            main.appendChild(img);
        }

        // Text box
        const textArea = document.createElement('div');
        textArea.style.cssText = 'background:rgba(0,0,0,0.7);backdrop-filter:blur(10px);padding:2rem;border-radius:12px;width:100%;max-width:600px;min-height:120px;margin-bottom:1.5rem;border:1px solid rgba(255,255,255,0.1);box-shadow:0 5px 15px rgba(0,0,0,0.3);';

        const p = document.createElement('p');
        p.className = 'game-text';
        p.style.cssText = 'line-height:2;font-size:1.1rem;letter-spacing:0.05em;';
        textArea.appendChild(p);
        main.appendChild(textArea);

        // Choices container (hidden until typing ends)
        const choicesContainer = document.createElement('div');
        choicesContainer.className = 'game-choices';
        choicesContainer.style.cssText = 'display:none;flex-direction:column;gap:0.8rem;width:100%;max-width:600px;';
        main.appendChild(choicesContainer);

        this.container.appendChild(main);

        // Footer hint
        const footer = document.createElement('footer');
        footer.className = 'game-footer';
        footer.innerHTML = '<span>画面をクリックでスキップ</span>';
        this.container.appendChild(footer);
        this._focusForKeyboard(main);

        return { textElement: p, choicesContainer };
    }

    // --- Typing animation ---

    startTyping(text, textElement, choicesContainer, sceneData, callbacks) {
        let index = 0;
        textElement.textContent = '';

        const cursor = document.createElement('span');
        cursor.className = 'typing-cursor';
        textElement.appendChild(cursor);

        if (this.typingTimer) clearInterval(this.typingTimer);

        this.typingTimer = setInterval(() => {
            if (index < text.length) {
                textElement.insertBefore(document.createTextNode(text.charAt(index)), cursor);
                index++;
            } else {
                this.finishTyping(choicesContainer, sceneData, callbacks);
                callbacks.onTypingEnd();
            }
        }, 30);
    }

    skipTyping(sceneData, callbacks) {
        clearInterval(this.typingTimer);
        const textEl = this.container.querySelector('.game-text');
        if (textEl) textEl.textContent = sceneData.text;
        const choicesContainer = this.container.querySelector('.game-choices');
        if (choicesContainer) this.finishTyping(choicesContainer, sceneData, callbacks);
        callbacks.onTypingEnd();
    }

    finishTyping(choicesContainer, sceneData, callbacks) {
        clearInterval(this.typingTimer);

        const cursor = this.container.querySelector('.typing-cursor');
        if (cursor) cursor.remove();

        choicesContainer.innerHTML = '';
        choicesContainer.style.display = 'block';
        choicesContainer.style.animation = 'fadeIn 0.5s ease-out';

        if (sceneData.choices && sceneData.choices.length > 0) {
            sceneData.choices.forEach(choice => {
                const btn = this._createChoiceButton(choice.text, () => callbacks.onChoice(choice.next));
                choicesContainer.appendChild(btn);
            });
        }

        if (sceneData.ending) {
            callbacks.onEnding();
            this._appendEndingUI(choicesContainer, sceneData, callbacks.onRestart);
        }

        this._focusForKeyboard(choicesContainer.querySelector('button, a'));
    }

    _createChoiceButton(label, onClick) {
        const btn = document.createElement('button');
        btn.className = 'choice-btn';
        btn.innerHTML = `<span class="arrow">▶</span> ${label}`;
        btn.style.cssText = 'display:block;width:100%;padding:1rem 1.5rem;margin:0.5rem 0;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.2);color:#fff;border-radius:8px;text-align:left;cursor:pointer;font-family:inherit;font-size:1rem;transition:all 0.3s ease;';

        btn.onmouseover = () => {
            btn.style.background = 'rgba(255,255,255,0.15)';
            btn.style.borderColor = '#00d4ff';
            btn.style.transform = 'translateX(5px)';
        };
        btn.onmouseout = () => {
            btn.style.background = 'rgba(255,255,255,0.05)';
            btn.style.borderColor = 'rgba(255,255,255,0.2)';
            btn.style.transform = 'translateX(0)';
        };

        btn.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
        return btn;
    }

    _appendEndingUI(choicesContainer, sceneData, onRestart) {
        if (sceneData.sunoUrl) {
            const songId = sceneData.sunoUrl.split('/').pop();

            const embedContainer = document.createElement('div');
            embedContainer.style.cssText = 'margin-top:20px;margin-bottom:20px;';
            embedContainer.innerHTML = `
                <iframe width="100%" height="152" scrolling="no" frameborder="no" allow="autoplay"
                    src="https://suno.com/embed/${songId}"></iframe>
            `;
            choicesContainer.appendChild(embedContainer);

            const audioBtn = document.createElement('a');
            audioBtn.className = 'choice-btn audio-link-btn';
            audioBtn.href = sceneData.sunoUrl;
            audioBtn.target = '_blank';
            audioBtn.innerHTML = `<span class="arrow">🎵</span> Suno公式サイトで聴く`;
            audioBtn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;padding:0.8rem 1.5rem;margin-top:1rem;background:linear-gradient(45deg,#8a2be2,#00d4ff);border:none;border-radius:20px;color:#fff;font-weight:bold;text-decoration:none;box-shadow:0 5px 15px rgba(138,43,226,0.4);transition:transform 0.3s;';

            audioBtn.onmouseover = () => {
                audioBtn.style.transform = 'translateY(-2px)';
                audioBtn.style.boxShadow = '0 8px 20px rgba(138,43,226,0.6)';
            };
            audioBtn.onmouseout = () => {
                audioBtn.style.transform = 'translateY(0)';
                audioBtn.style.boxShadow = '0 5px 15px rgba(138,43,226,0.4)';
            };

            choicesContainer.appendChild(audioBtn);
        }

        const restartBtn = document.createElement('button');
        restartBtn.className = 'restart-btn';
        restartBtn.innerHTML = '他の事件を解決する';
        restartBtn.style.cssText = 'display:block;width:100%;max-width:300px;margin:2rem auto 0;background:transparent;border:1px solid rgba(255,255,255,0.5);color:rgba(255,255,255,0.8);padding:0.8rem 2rem;border-radius:30px;cursor:pointer;font-family:inherit;transition:all 0.3s;';

        restartBtn.onmouseover = () => {
            restartBtn.style.borderColor = '#fff';
            restartBtn.style.color = '#fff';
            restartBtn.style.boxShadow = '0 0 10px rgba(255,255,255,0.2)';
        };
        restartBtn.onmouseout = () => {
            restartBtn.style.borderColor = 'rgba(255,255,255,0.5)';
            restartBtn.style.color = 'rgba(255,255,255,0.8)';
            restartBtn.style.boxShadow = 'none';
        };

        restartBtn.addEventListener('click', (e) => { e.stopPropagation(); onRestart(); });
        choicesContainer.appendChild(restartBtn);
    }
}

// ============================================================
// CONTROLLER
// Wires Model and View together. Handles user-action callbacks.
// ============================================================

class MidnightCafeMystery {
    constructor(containerId) {
        this.model = new GameModel();
        this.view = new GameView(containerId);

        this.view.createRainEffect();
        this._showCaseSelect();
    }

    _showCaseSelect() {
        this.view.renderCaseSelect(this.model.cases, (caseId) => this._onSelectCase(caseId));
    }

    _onSelectCase(caseId) {
        if (this.model.selectCase(caseId)) {
            this._showCurrentScene();
        }
    }

    _showCurrentScene() {
        const sceneData = this.model.getSceneData(this.model.currentScene);
        if (!sceneData) return;

        const { textElement, choicesContainer } = this.view.renderScene(sceneData, {
            onRestart: () => this._onRestart(),
            onSkip: () => this._onSkip(),
            onChoice: (nextId) => this._onChoice(nextId),
            onEnding: () => this.model.endGame(),
            onTypingEnd: () => this.model.setTyping(false)
        });

        this.model.setTyping(true);
        this.view.startTyping(sceneData.text, textElement, choicesContainer, sceneData, {
            onRestart: () => this._onRestart(),
            onSkip: () => this._onSkip(),
            onChoice: (nextId) => this._onChoice(nextId),
            onEnding: () => this.model.endGame(),
            onTypingEnd: () => this.model.setTyping(false)
        });
    }

    _onSkip() {
        if (!this.model.isTyping) return;
        const sceneData = this.model.getSceneData(this.model.currentScene);
        this.view.skipTyping(sceneData, {
            onRestart: () => this._onRestart(),
            onSkip: () => this._onSkip(),
            onChoice: (nextId) => this._onChoice(nextId),
            onEnding: () => this.model.endGame(),
            onTypingEnd: () => this.model.setTyping(false)
        });
    }

    _onChoice(nextSceneId) {
        this.model.advanceToScene(nextSceneId);
        this._showCurrentScene();
    }

    _onRestart() {
        this.model.reset();
        this._showCaseSelect();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.mysteryGame = new MidnightCafeMystery('game-container');
});
