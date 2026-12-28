// 画面の試験の土台：このパソコンの Chrome を、画面なし・一時フォルダのプロファイルで動かす。外の道具は使わない。
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, existsSync, statSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, extname, resolve } from 'node:path'
import http from 'node:http'

const CHROME = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
export const canRun = !!CHROME && !process.env.NO_SCREEN
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' }
export const sleep = ms => new Promise(r => setTimeout(r, ms))

/** 決まった高さの音の WAV を作る（試験用の音源。リポジトリには音を入れない） */
export function toneWav(seconds, hz) {
  const sr = 8000, n = seconds * sr, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin(2 * Math.PI * hz * i / sr)), 44 + i * 2); return b
}

export async function openTool(root) {
  const dir = mkdtempSync(join(tmpdir(), 'lyric-test-')), base = resolve(root)
  const srv = http.createServer((q, r) => { let f = join(base, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.startsWith(base) && existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!f.startsWith(base) || !existsSync(f)) { r.writeHead(404).end(); return } r.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream' }).end(readFileSync(f)) })
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/lyric/`
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(dir, 'p')}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--disable-background-networking', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const ws = new WebSocket(await new Promise((ok, ng) => { let s = ''; const t = setTimeout(() => ng(new Error('Chrome が起動しない')), 20000); proc.stderr.on('data', d => { s += d; const m = s.match(/listening on (ws:\S+)/); if (m) { clearTimeout(t); ok(m[1]) } }) }))
  await new Promise(r => ws.addEventListener('open', r, { once: true }))
  let id = 0, sid; const wait = new Map(), errors = [], dialogs = [], loads = []
  const send = (method, params = {}, s = sid) => new Promise((ok, ng) => { const n = ++id; wait.set(n, [ok, ng]); ws.send(JSON.stringify({ id: n, method, params, sessionId: s })) })
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id) { const [ok, ng] = wait.get(m.id); wait.delete(m.id); m.error ? ng(new Error(m.error.message)) : ok(m.result); return }
    if (m.method === 'Page.loadEventFired') loads.splice(0).forEach(f => f()); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); if (m.method === 'Page.javascriptDialogOpening') { dialogs.push(m.params.message); send('Page.handleJavaScriptDialog', { accept: true }) } })
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }, undefined); sid = (await send('Target.attachToTarget', { targetId, flatten: true }, undefined)).sessionId
  await send('Page.enable'); await send('Runtime.enable'); await send('DOM.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
  const p = {
    errors, dialogs,
    async open() { const l = new Promise(r => loads.push(r)); await send('Page.navigate', { url }); await l; await sleep(500) },
    /** 保存データを空にして開き直す */
    async fresh() { await p.open(); await p.eval(`saveWork=()=>true;localStorage.clear();new Promise(r=>{const q=indexedDB.deleteDatabase('lyricTelopFiles');q.onsuccess=q.onerror=q.onblocked=()=>r(1)})`); await p.eval('localStorage.clear()'); await p.open(); dialogs.length = 0 },
    async eval(expression) { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value },
    async click(sel) { const b = await p.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width}})()`); if (!b.w) throw new Error('見えていない：' + sel); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: b.x, y: b.y, button: 'left', clickCount: 1 }); await sleep(150) },
    async space() { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32, ...(type === 'keyDown' ? { text: ' ' } : {}) }); await sleep(100) },
    async lyrics(t) { await p.eval(`$('lyricsInput').value=${JSON.stringify(t)};$('lyricsInput').dispatchEvent(new Event('input',{bubbles:true}))`); await sleep(450) },
    async file(sel, name, data) { const f = join(mkdtempSync(join(dir, 'f-')), name); writeFileSync(f, data); const { root: r } = await send('DOM.getDocument'); const { nodeId } = await send('DOM.querySelector', { nodeId: r.nodeId, selector: sel }); await send('DOM.setFileInputFiles', { nodeId, files: [f] }); await sleep(900) },
    times: () => p.eval(`lyrics.filter(l=>l.text.trim()).map(l=>l.t)`), confs: () => p.eval(`lyrics.filter(l=>l.text.trim()).map(l=>l.conf)`), toast: () => p.eval(`$('toast').textContent`),
    setTimes: a => p.eval(`(()=>{const a=${JSON.stringify(a)};let k=0;lyrics.forEach((l,i)=>{if(l.text.trim())setLineTime(i,a[k++],'hand')});noteAudio();refreshAfterTimes();saveWork(true)})()`),
    async close() { try { await send('Browser.close', {}, undefined) } catch { /* もう閉じている */ } ws.close(); srv.close(); await sleep(300); proc.kill('SIGKILL'); try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } catch { /* 一時フォルダなので残っても害はない */ } },
  }
  return p
}
