/* ============================================================
   シーダンス2.5 プロンプト工房 ── 保存（localStorage）

   約束：
   ・保存できたかどうかを必ず返す。できなかったのに「保存しました」と言わない。
   ・読めない保存データを、空のデータで上書きしない（別の名前で控えを取る）。
   ・まるごと入れ替わる操作の前には、前の中身を控える（backups）。
   ・2つのタブで開いていて、もう片方が書いた中身を消してしまうときは、先に控える。

   形：{ projects:{名前:state}, current:state, backups:[…], currentBy:{tab,n} }
   projects と current は 2026年8月から同じ形。残りの2つは 2026年12月に足した。
   ============================================================ */
"use strict";

const STORE_KEY = "seedance_koubou_v1";
const BROKEN_KEY = "seedance_koubou_v1_broken";
const MAX_BACKUPS = 5;

function createStore(storage, tabId) {
  let seenBy = "";      /* 最後に確かめた currentBy。別のタブが書いたら変わる */
  let count = 0;
  let lastJson = "";    /* 同じ中身なら書かない（開いただけのタブが、相手の作業を上書きしないように） */
  let memory = [];      /* 容量が足りなくて控えを保存できないときも、開いている間は戻せるように */

  const sig = by => (by && by.tab ? by.tab + ":" + by.n : "");
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  function read() {
    let raw = null;
    try { raw = storage.getItem(STORE_KEY); } catch (e) { return { projects: {}, current: null, backups: [], blocked: true }; }
    if (!raw) return { projects: {}, current: null, backups: [] };
    let d = null;
    try { d = JSON.parse(raw); } catch (e) { d = null; }
    if (!d || typeof d !== "object" || Array.isArray(d)) {
      let kept = false;
      try { storage.setItem(BROKEN_KEY, raw); kept = true; } catch (e) { /* 控えも取れない */ }
      return { projects: {}, current: null, backups: [], broken: true, kept: kept };
    }
    if (!d.projects || typeof d.projects !== "object" || Array.isArray(d.projects)) d.projects = {};
    if (!Array.isArray(d.backups)) d.backups = [];
    d.backups = d.backups.filter(b => b && b.state);
    return d;
  }

  function put(d) {
    delete d.broken; delete d.kept; delete d.blocked;
    try {
      storage.setItem(STORE_KEY, JSON.stringify(d));
      return true;
    } catch (e) {
      return false;
    }
  }

  const noThumbs = st => Object.assign({}, st, { refs: (st.refs || []).map(r => Object.assign({}, r, { thumb: "" })) });

  /* 控えのせいで本体が保存できないことがないように、足りなければ控えの方を軽くする */
  function write(d) {
    if (put(d)) return true;
    if (d.backups.length) {
      if (put(Object.assign({}, d, { backups: d.backups.map(b => Object.assign({}, b, { state: noThumbs(b.state), light: true })) }))) return true;
      if (put(Object.assign({}, d, { backups: [] }))) return true;
    }
    return false;
  }

  function addBackup(d, entry) {
    /* 別のタブの控えは、同じタブの分を1つだけ持つ（交互に書くと、それだけで埋まってしまう） */
    d.backups = d.backups.filter(b => !(entry.tab && b.tab === entry.tab)).concat([entry]).slice(-MAX_BACKUPS);
  }

  /* いまの作業を保存する。{ ok, other } other＝別のタブの中身を控えに回した */
  function saveCurrent(state) {
    const json = JSON.stringify(state);
    if (json === lastJson) return { ok: true, same: true };
    const d = read();
    let other = false;
    const by = sig(d.currentBy);
    if (by && by !== seenBy && d.currentBy.tab !== tabId && d.current && JSON.stringify(d.current) !== json) {
      addBackup(d, { id: by, at: Date.now(), label: "別のタブで作っていた内容", tab: d.currentBy.tab, state: d.current });
      other = true;
    }
    d.current = state;
    d.currentBy = { tab: tabId, n: ++count + "-" + Date.now().toString(36) };
    const ok = write(d);
    if (ok) { lastJson = json; seenBy = sig(d.currentBy); }
    return { ok: ok, other: ok && other };
  }

  /* 開いたとき。以後、ここで見た中身より新しいものを別のタブが書いたかどうかを見分ける */
  function open() {
    const d = read();
    seenBy = sig(d.currentBy);
    lastJson = d.current ? JSON.stringify(d.current) : "";
    return d;
  }

  /* まるごと入れ替わる操作の前に呼ぶ */
  function remember(state, label) {
    const entry = { id: tabId + "-" + Date.now().toString(36) + "-" + (++count), at: Date.now(), label: label, state: JSON.parse(JSON.stringify(state)) };
    memory = memory.concat([entry]).slice(-20);
    const d = read();
    addBackup(d, entry);
    return write(d);
  }

  function backups() {
    const saved = read().backups;
    const all = saved.filter(b => !memory.some(m => m.id === b.id)).concat(memory);
    return all.sort((a, b) => a.at - b.at);
  }

  /* いちばん新しい控えを取り出す */
  function takeBack() {
    const list = backups();
    if (!list.length) return null;
    const e = list[list.length - 1];
    memory = memory.filter(m => m.id !== e.id);
    const d = read();
    d.backups = d.backups.filter(b => b.id !== e.id);
    write(d);
    return e;
  }

  function names() { return Object.keys(read().projects).sort(); }
  function hasProject(name) { return has(read().projects, name); }
  function getProject(name) { const p = read().projects; return has(p, name) ? p[name] : null; }

  /* 保存したあと、本当に入ったかを読み直して確かめる */
  function saveProject(name, state) {
    const d = read();
    const json = JSON.stringify(state);
    d.projects[name] = JSON.parse(json);
    if (!write(d)) return false;
    const got = getProject(name);
    return !!got && JSON.stringify(got) === json;
  }
  function deleteProject(name) {
    const d = read();
    if (!has(d.projects, name)) return false;
    delete d.projects[name];
    return write(d);
  }

  return { read, open, saveCurrent, remember, backups, takeBack, names, hasProject, getProject, saveProject, deleteProject };
}
