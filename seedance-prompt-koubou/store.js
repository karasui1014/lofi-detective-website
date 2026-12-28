/* ============================================================
   シーダンス2.5 プロンプト工房 ── 保存（localStorage）

   約束：
   ・保存できたかどうかを必ず返す。できなかったのに「保存しました」と言わない。
   ・読めない保存データを、空のデータで上書きしない（別の名前で控えを取る）。
   ・まるごと入れ替わる操作の前には、前の中身を控える（backups）。
   ・2つのタブで開いていて、もう片方が書いた中身を消してしまうときは、先に控える。
   ・「戻す」を押したときも、押す直前の中身を必ず控える（やり直す分）。
     次に別の操作をしたら、やり直す分は「戻す」の側へ移す。どこかで捨てることはしない。
   ・控えが端末に入らなかったときは、それが分かるようにする（kept）。

   形：{ projects:{名前:state}, current:state, backups:[…], currentBy:{tab,n} }
   控え1つ：{ id, at, label, state, light?, tab?, redo?, blank?, project?, gone? }
     redo＝「やり直す」の分。project＝保存した作品の控え（いまの画面ではない）。
     gone＝その控えを取ったのが、作品を消したとき。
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
  let used = {};        /* もう出した控え。端末に書き直せなかったとき、同じ控えをくり返し出さないため */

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
    d.backups = d.backups.filter(b => b && (b.state || (b.redo && b.project !== undefined)));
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

  /* 控えのせいで本体が保存できないことがないように、足りなければ控えの方を軽くする。
     先に絵を外し、それでも入らなければ古い控えから減らす（いちばん新しいものを最後まで残す） */
  function write(d) {
    if (put(d)) return true;
    let list = d.backups.map(b => (b.state ? Object.assign({}, b, { state: noThumbs(b.state), light: true }) : b)).sort((a, b) => a.at - b.at);
    while (list.length) {
      if (put(Object.assign({}, d, { backups: list }))) { d.backups = list; return true; }
      list = list.slice(1);
    }
    if (!d.backups.length || !put(Object.assign({}, d, { backups: [] }))) return false;
    d.backups = [];
    return true;
  }

  /* 「戻す」の分と「やり直す」の分を、それぞれ新しい方から5つまで */
  function trim(list) {
    const undo = list.filter(b => !b.redo), redo = list.filter(b => b.redo);
    return undo.slice(-MAX_BACKUPS).concat(redo.slice(-MAX_BACKUPS));
  }
  function addBackup(d, entry) {
    /* 別のタブの控えは、同じタブの分を1つだけ持つ（交互に書くと、それだけで埋まってしまう） */
    d.backups = trim(d.backups.filter(b => !(entry.tab && b.tab === entry.tab)).concat([entry]));
  }
  const copy = v => JSON.parse(JSON.stringify(v));
  function entryOf(label, st, more) {
    return Object.assign({ id: tabId + "-" + Date.now().toString(36) + "-" + (++count), at: Date.now(), label: label, state: st ? copy(st) : null }, more || {});
  }

  /* いまの作業を保存する。{ ok, other, kept }
     other＝別のタブの中身を控えに回した。kept＝控えも端末に入っている */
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
    return { ok: ok, other: ok && other, kept: ok && kept(d) };
  }

  /* 開いたとき。以後、ここで見た中身より新しいものを別のタブが書いたかどうかを見分ける */
  function open() {
    const d = read();
    seenBy = sig(d.currentBy);
    lastJson = d.current ? JSON.stringify(d.current) : "";
    return d;
  }

  /* 保存されている控えと、開いている間だけ持っている控えを合わせる。
     両方にあるものは、絵の付いている手元の方を使う */
  function all(redo, d) {
    const saved = (d || read()).backups;
    return saved.filter(b => !used[b.id] && !memory.some(m => m.id === b.id)).concat(memory)
      .filter(b => !!b.redo === !!redo).sort((a, b) => a.at - b.at);
  }
  function backups() { return all(false); }
  function redos() { return all(true); }
  const lastOf = list => list[list.length - 1] || null;

  /* 控えをまとめて出し入れする。drop＝外すもの（id）、add＝入れるもの。
     戻り値：書けたか（控えが入ったかは kept() で見る） */
  function change(d, drop, add) {
    drop.forEach(id => { used[id] = true; });   /* 端末に書けなかったときも、同じ控えを二度出さない */
    memory = memory.filter(m => drop.indexOf(m.id) === -1).concat(add).slice(-20);
    d.backups = trim(d.backups.filter(b => drop.indexOf(b.id) === -1).concat(add));
    return write(d);
  }

  /* 次に「戻す」「やり直す」で出すものが、端末にも入っているか。
     false なら、戻せるのは画面を閉じるまで */
  function kept(d) {
    const now = d || read(), ids = now.backups.map(b => b.id);
    return [lastOf(all(false, now)), lastOf(all(true, now))].every(e => !e || ids.indexOf(e.id) !== -1);
  }

  /* まるごと入れ替わる操作の前に呼ぶ。more に project を入れると、保存した作品の控えになる。
     「やり直す」の分が残っていたら、「戻す」の側へ移す。
     （以前はここで捨てていて、間違えて「戻す」を押したあとに何か1つ消すと、長く書いた内容が無くなっていた） */
  function remember(st, label, more) {
    const entry = entryOf(label, st, more);
    const json = JSON.stringify(entry.state);
    const old = redos();
    /* いちばん先まで進んでいた内容を、いちばん上に置く */
    const moved = old.slice().reverse().filter(e => e.state && !e.blank && JSON.stringify(e.state) !== json)
      .map(e => Object.assign({}, e, { at: entry.at, redo: false }));
    return change(read(), old.map(e => e.id), moved.concat([entry]));
  }

  /* ひとつ戻す。押す直前の中身は「やり直す」の分として残す。
     戻り値：null（控えなし）｜{ label, light, state } 画面を入れ替える
       ｜{ label, project } 保存した作品を戻した（画面は変えない）｜{ failed, project } 戻せなかった */
  function undo(now, blank) {
    const e = lastOf(backups());
    if (!e) return null;
    if (e.project !== undefined) return swapProject(e, true);
    change(read(), [e.id], [entryOf("「戻す」を押す前", now, { redo: true, blank: !!blank })]);
    return { label: e.label, light: !!e.light, state: e.state };
  }
  /* 「戻す」を取り消す。残りの「やり直す」の分はそのまま */
  function redo(now) {
    const e = lastOf(redos());
    if (!e) return null;
    if (e.project !== undefined) return swapProject(e, false);
    change(read(), [e.id], [entryOf("やり直す前", now)]);
    return { label: e.label, light: !!e.light, state: e.state };
  }
  /* 保存した作品と、控えの中身を入れ替える。作品の一覧だけを変える */
  function swapProject(e, isUndo) {
    const d = read();
    const there = has(d.projects, e.project);
    let name = e.project;
    /* 消したあとに同じ名前で新しく保存していたら、そちらを残して別の名前で戻す */
    if (isUndo && e.gone && there) { let n = 1; do { name = e.project + "（戻した分" + (n > 1 ? n : "") + "）"; n++; } while (has(d.projects, name)); }
    const was = has(d.projects, name) ? d.projects[name] : null;
    if (e.state) d.projects[name] = e.state; else delete d.projects[name];
    const gone = !isUndo && !e.state;
    const other = entryOf((gone ? "消した「" : "上書きした「") + name + "」", was, { project: name, gone: gone, redo: isUndo });
    const before = memory;
    if (!change(d, [e.id], [other])) { memory = before; delete used[e.id]; return { failed: true, project: name }; }
    return { label: e.label, light: !!e.light, project: name, removed: !e.state, swapped: !!was };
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

  return { read, open, saveCurrent, remember, undo, redo, backups, redos, kept, names, hasProject, getProject, saveProject, deleteProject };
}
