/*
 * 重い計算を、画面とは別の場所（Web Worker）で動かす係。画面が止まらないようにするため。
 * 曲の全体はここに持たず、必要な分だけ画面側から少しずつ受け取る（長い曲でメモリを使いすぎないように）。
 */
'use strict';
const V = self.location.search; // 画面と同じ版の計算ファイルを読む（古い版と混ざらないように）
importScripts('tuning.js' + V, 'dsp.js' + V);

let current = 0;                 // いま有効な仕事。新しい仕事が来たら、古い方は自分でやめる
const waiting = new Map();       // 画面側へ頼んだ「音のかけら」の待ち
const ch = new MessageChannel(); let resume = null;
ch.port1.onmessage = () => { const r = resume; resume = null; if (r) r(); };

function ioFor(job) {
  let shown = -1;
  return {
    cancelled: () => job !== current,
    tick: () => new Promise(r => { const prev = resume; resume = prev ? () => { prev(); r(); } : r; ch.port2.postMessage(0); }),
    progress: p => { const v = Math.floor(p * 100); if (v !== shown) { shown = v; postMessage({ type: 'progress', job, p }); } },
    read: (start, length) => new Promise((ok, ng) => { waiting.set(job + ':' + start, { ok, ng, job }); postMessage({ type: 'read', job, start, length }); }),
    write: (start, chs) => postMessage({ type: 'write', job, start, chs }, chs.map(c => c.buffer)),
  };
}
function dropOld() { for (const [k, w] of waiting) if (w.job !== current) { waiting.delete(k); w.ng(new MASTER_DSP.Cancelled()); } }

self.onmessage = async e => {
  const m = e.data;
  if (m.type === 'chunk') { const k = m.job + ':' + m.start, w = waiting.get(k); if (w) { waiting.delete(k); w.ok(m.chs); } return; }
  if (m.type === 'cancel') { current = -1; dropOld(); return; }
  current = m.job; dropOld();
  try {
    const result = m.type === 'analyze' ? await MASTER_DSP.analyze(ioFor(m.job), m.args) : await MASTER_DSP.master(ioFor(m.job), m.args);
    postMessage({ type: 'done', job: m.job, result });
  } catch (err) {
    if (err && err.name === 'Cancelled') postMessage({ type: 'cancelled', job: m.job });
    else postMessage({ type: 'error', job: m.job, message: String(err && err.message || err) });
  }
};
