// 試験用に書いた5曲の歌詞（200秒・区切りの時刻つき）。空行だけ・見出しつきの歌詞と、SRT・LRC の時刻データを作る
// 200秒・区切りの本当の時刻は mk.py と同じ
const SEC=[['i',0,14],['v',14,44],['c',44,74],['i',74,84],['v',84,114],['c',114,144],['b',144,160],['c',160,188],['i',188,200]]
const spread=(lines,s,e)=>lines.map((t,i)=>{const d=(e-s)/lines.length;return{text:t,start:+(s+d*i).toFixed(2),end:+(s+d*(i+1)-0.4).toFixed(2)}})
const song=(v1,c,v2,b,c3)=>{const parts=[null,v1,c,null,v2,c,b,c3||c,null];return SEC.map(([k,s,e],i)=>({k,s,e,lines:parts[i]?spread(parts[i],s,e):[]}))}
const A=song(['改札を抜けた朝の風','イヤホン越しの波の音','制服のポケットに','海の家のレシート','日焼けの跡がまだ痛い','言いそびれたまま夏が行く'],['ソーダ水に沈む太陽','君が笑えば泡になる','防波堤まで走ってく','サンダル片手に走ってく'],['夕立ちのあとの商店街','金魚すくいの袋が揺れて','浴衣の帯をなおす指','線香花火が落ちるまで','名前を呼べずにいた','下駄の音だけ遠くなる'],['九月の教室','空っぽの机','窓の外は入道雲'])
const B=song(['終電逃した午前零時','コンビニの灯りに虫が集まる','缶ビールひとつ分の孤独','スマホの画面がまぶしくて','既読のつかない吹き出しが','胸の奥で点滅してる'],['ネオンの海で溺れてる','ビルの谷間に月が落ちる','誰か僕を見つけてくれ','この街は眠らない'],['タクシーの窓に雨粒','ラジオから古いジャズ','運転手は何も聞かない','ワイパーが時を刻む','交差点の赤信号','傘のない人が走る'],['屋上のフェンス越し','朝焼けが滲んでく','カラスが一羽飛んだ'])
const C=song(['I packed my suitcase in the dark','窓の外は知らない街','Neon signs are calling me','地図のない旅に出よう','Coffee stains on yesterday','切符は片道だけ'],['Fly away, fly away, 風に乗って','We are shining like a star','Hold my hand and never let go','飛行機雲の向こうまで'],['Empty station, silver rain','ベンチで眠る猫','I wrote your name upon the glass','白い息で曇らせて','Every road will lead me home','ギターケースを抱いて'],['Slow down, slow down','時計の針を止めて','Let me stay tonight'])
const D=song(['祖母の庭に柿が実る','縁側で猫があくびする','古い柱に刻んだ背丈','味噌汁の湯気が立ちのぼる','竹とんぼが屋根を越え','遠い山に雪が見える'],['ふるさとの空は高く','赤とんぼがあなたを連れてくる','手紙には書けないことばかり','ただいまと言える場所がある'],['石段をのぼる神社の鈴','焚き火の匂いがする夕暮れ','川の水で冷やした西瓜','蛍を追いかけた夜','父の背中は大きくて','自転車の荷台で眠った'],['駅のホームで振る手が','小さくなってゆく','列車はトンネルへ'])
const E=song(['剣を抜け夜明けの荒野','折れた翼を背負って','竜の咆哮が大地を裂く','血に染まる旗を掲げろ','松明が城壁を照らす','仲間の名を胸に刻め'],['燃え上がれ紅蓮の炎','運命の鎖を断ち切れ','叫べ魂の歌を','この命が尽きるまで'],['廃墟の塔に月が昇る','錆びた鎧を脱ぎ捨てて','少女は祈りを捧げる','氷の湖に影が映る','狼が遠くで吠える','地図にない道を行け'],['静寂の中で','砂時計が落ちる','最後の扉が開く'])
const flat=(s,tag)=>s.map((x,i)=>x.lines.length?(tag?tag[i]+'\n':'')+x.lines.map(l=>l.text).join('\n'):(tag?tag[i]:'')).filter(Boolean).join('\n\n')
const T_EN=['[Intro]','[Verse 1]','[Chorus]','[Interlude]','[Verse 2]','[Chorus]','[Bridge]','[Final Chorus]','[Outro]']
const T_JA=['【イントロ】','【1番Aメロ】','【サビ】','【間奏】','【2番Aメロ】','【サビ】','【Cメロ】','【大サビ】','【アウトロ】']
const p=(n,l=2)=>String(n).padStart(l,'0')
const srtT=(t)=>{const ms=Math.round(t*1000);return p(Math.floor(ms/3600000))+':'+p(Math.floor(ms/60000)%60)+':'+p(Math.floor(ms/1000)%60)+','+p(ms%1000,3)}
const all=s=>s.flatMap(x=>x.lines)
const srt=s=>all(s).map((l,i)=>`${i+1}\n${srtT(l.start)} --> ${srtT(l.end)}\n${l.text}\n`).join('\n')
const lrc=s=>'[ti:test]\n[ar:me]\n'+all(s).map(l=>`[${p(Math.floor(l.start/60))}:${p((l.start%60).toFixed(2),5)}]${l.text}`).join('\n')
export {flat,srt,lrc,A,B,C,D,E,T_JA,T_EN}
