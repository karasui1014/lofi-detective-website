// 画面の試験：作品が消えないこと、知らせが事実と合うこと。Chrome がないパソコンでは飛ばす。
// 実行：node --test lyric/tests/screen.test.mjs
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { canRun, openTool, toneWav, sleep } from './screen.mjs'
const opt = { skip: canRun ? false : 'Chrome が見つからない', timeout: 90000 }
let p; before(async () => { if (canRun) p = await openTool(fileURLToPath(new URL('../../', import.meta.url))) }); after(async () => { if (p) await p.close() })
const LONG = toneWav(40, 300), SHORT = toneWav(20, 500)
const sizes = () => p.eval(`(async()=>{const o={};for(const k of ['audio','audioPrev'])o[k]=((await idbGet(k))||{blob:{size:0}}).blob.size;return o})()`)
const out = async f => { await p.eval(`window.__o=null;downloadBlob=async b=>{window.__o=await b.text()};${f}`); await sleep(150); return p.eval('__o') }

test('新しい曲で始めたあと作品ファイルを開いても、しまった作品が残る', opt, async () => {
  await p.fresh(); await p.file('#audioInput', 'a.wav', LONG); await p.lyrics('曲Aの一\n曲Aの二'); await p.setTimes([5, 10])
  await p.eval(`window.__w=JSON.stringify({app:'lyric-telop',...workData(),ta:'曲Bの一\\n曲Bの二',lyrics:[{text:'曲Bの一',t:1},{text:'曲Bの二',t:3}],audio:null})`)
  await p.click('#newSongBtn'); await sleep(700); await p.eval(`openWorkFile(new File([__w],'B.json'))`); await sleep(700)
  assert.equal(await p.eval('lyrics[0].text'), '曲Bの一'); await p.click('#prevWorkBtn'); await sleep(900)
  assert.deepEqual(await p.times(), [5, 10]); assert.equal(await p.eval('lyrics[0].text'), '曲Aの一'); assert.equal((await sizes()).audio, LONG.length); assert.match(await p.eval('localStorage.getItem(PREV_KEY)'), /曲Bの一/)
})
test('保存場所がいっぱいのとき、作品を消さずに知らせる', opt, async () => {
  await p.fresh(); await p.lyrics('大事な一\n大事な二'); await p.eval(`saveWork(true);(()=>{let s='x'.repeat(1e6),i=0;while(s.length>0){try{localStorage.setItem('other-tool:'+(i++),s)}catch(e){s=s.slice(0,s.length>>1)}}})()`)
  await p.click('#newSongBtn'); await sleep(500); assert.match(await p.toast(), /しまえませんでした/); assert.equal(await p.eval('lyrics.length'), 2); assert.match(await p.eval('localStorage.getItem(SAVE_KEY)'), /大事な一/)
  await p.lyrics('大事な一\n大事な二\n' + '長い行です。'.repeat(300)); await p.eval('saveWork(false)'); assert.equal(await p.eval(`$('saveWarn').hidden`), false)
  await p.eval(`for(const k of Object.keys(localStorage))if(k.startsWith('other'))localStorage.removeItem(k);saveWork(false)`); assert.equal(await p.eval(`$('saveWarn').hidden`), true)
})
test('同じ名前で中身のちがう音源に替えても、しまった作品の音源はそのまま', opt, async () => {
  await p.fresh(); await p.file('#audioInput', 'same.wav', LONG); await p.lyrics('一\n二'); await p.setTimes([5, 10]); await p.file('#audioInput', 'same.wav', SHORT)
  assert.equal(await p.eval(`$('audioChanged').hidden`), false); await p.click('#audioNewBtn'); await sleep(1000); assert.deepEqual(await sizes(), { audio: SHORT.length, audioPrev: LONG.length })
})
test('SRT・VTT は、何度読んで書き出しても同じ時刻', opt, async () => {
  const S = '1\n00:00:10,000 --> 00:00:12,000\n夜の街を\n歩いて\n\n2\n00:00:30,000 --> 00:00:32,000\nHello world\n\n3\n00:00:33,000 --> 00:00:33,400\nうん\n', cut = s => [...s.matchAll(/(\S+) --> (\S+)/g)].map(m => (m[1] + m[2]).replace(/,/g, '.')); await p.fresh()
  for (const f of ['exportSRT()', 'exportVTT()']) { let s = S; for (let k = 0; k < 3; k++) { await p.eval(`swapWork(null)`); await p.eval(`importTimed(${JSON.stringify(s)})`); s = await out(f) } assert.deepEqual(cut(s), cut(S)) }
})
test('lyrics.json は、読んで書き出すとまったく同じ', opt, async () => {
  await p.fresh(); await p.lyrics('[Verse]\n夜の街を/歩いて\nHold on tight\n\n[サビ]\nWe are young'); await p.eval(`(()=>{let t=10;lyrics.forEach(l=>{if(!l.text)return;const c=[...l.text];Object.assign(l,{t,ct:c.map((_,i)=>+(t+i*.2).toFixed(2)),tEnd:+(t+c.length*.2).toFixed(2),endSure:true,conf:'ok'});t+=6});refreshAfterTimes()})()`)
  const a = await out('exportKit()'); await p.eval(`swapWork(null)`); await p.eval(`importTimed(${JSON.stringify(a)})`); assert.equal(await out('exportKit()'), a)
})
test('▶ や「1つ戻す」をマウスで押したあとでも、スペースでタップできる', opt, async () => {
  for (const b of ['#manPlayBtn', '#playBtn2']) { await p.fresh(); await p.file('#audioInput', 'a.wav', LONG); await p.lyrics('一\n二\n三'); await p.click('#stepNav [data-go="2"]'); await p.click('#manPanel summary'); await p.click(b); await sleep(500); await p.space(); await sleep(250); await p.space(); const t = await p.times(); assert.ok(t[0] != null && t[1] > t[0], b); assert.equal(await p.eval('audio.paused'), false) }
})
test('行を並べ替えても別の行の時刻は付かず、元に戻すと時刻も戻る', opt, async () => {
  const O = '夜の街を歩いて\n君を探してる\n走れ走れ\n星が見える丘で\n歌え歌え\n朝が来るまで', T = [10, 20, 30, 40, 50, 60], o = O.split('\n')
  for (const n of [[0, 2, 1, 3, 4, 5], [4, 5, 0, 1, 2, 3], [5, 4, 3, 2, 1, 0]]) { await p.fresh(); await p.lyrics(O); await p.setTimes(T); await p.lyrics(n.map(i => o[i]).join('\n')); (await p.times()).forEach((t, k) => assert.ok(t == null || t === T[n[k]])); assert.match(await p.toast(), /外しました/); await p.lyrics(O); assert.deepEqual(await p.times(), T) }
})
test('打ちまちがいの時刻には印が付き、直すと消える', opt, async () => {
  await p.fresh(); await p.file('#audioInput', 'a.wav', LONG); await p.lyrics('いち\nに\nさん'); await p.setTimes([2, 6, 10]); await p.click('#stepNav [data-go="3"]'); const put = (i, v) => p.eval(`(()=>{const e=document.querySelectorAll('#linesList .tm')[${i}];e.value='${v}';e.dispatchEvent(new Event('change'))})()`)
  await put(1, '0:36.00'); assert.equal((await p.confs())[1], 'check'); await put(1, '0:06.50'); assert.equal((await p.confs())[1], 'ok'); await put(2, '5:00'); assert.equal((await p.confs())[2], 'check'); assert.match(await p.toast(), /曲の長さ/)
})
test('読めない音源は選ばれた状態にせず、前の音源を残す', opt, async () => {
  await p.fresh(); await p.file('#audioInput', 'bad.mp3', 'これは音ではない'); assert.equal(await p.eval(`$('audioName').textContent`), ''); assert.match(await p.toast(), /読めませんでした/)
  await p.file('#audioInput', 'a.wav', LONG); await p.file('#audioInput', 'bad.mp3', 'これは音ではない'); assert.equal(await p.eval(`$('audioName').textContent`), 'a.wav'); assert.equal((await sizes()).audio, LONG.length)
})
test('「軽い」で聞き取れなかったら、最初に「ていねい」のボタンを出す', opt, async () => {
  await p.fresh(); await p.file('#audioInput', 'a.wav', LONG); await p.lyrics('いち\nに'); await p.eval(`$('whisperModel').value='tiny';askWorker=async m=>m.cmd==='load'?{env:new Float32Array(100),onsets:[]}:{chunks:[],wordLevel:true};alignLyricsToAudio()`)
  assert.match(await p.eval(`$('timeResultActs').querySelector('button').textContent`), /ていねい/)
})
test('画面に例外が出ていない', opt, () => { assert.deepEqual(p.errors, []) })
