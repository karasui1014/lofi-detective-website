/* ============================================================
   シーダンス2.5 プロンプト工房 ── 中身の計算（画面に触らない部分）
   作品の形・古い保存データの読み替え・版ごとの設定・かんたんモードの読み取り。
   画面（app.js）から切り離してあるのは、node --test で確かめられるようにするため。
   ============================================================ */
"use strict";

let uid = 0;
const nid = () => "i" + (++uid) + "_" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);

/* ============================================================
   作品の形
   既存の項目名は変えない（8月からの保存データと書き出したファイルを読むため）。足すのはよい。
   ============================================================ */
function newBeat(sec) {
  return { id: nid(), sec: sec || 5, event: "", move: "", sfx: "" };
}
function newRef(kind) {
  return {
    id: nid(), kind: kind || "image", uses: "", notUses: "", boundTo: "", groupTag: "",
    unused: false, keyAt: "", thumb: "", fileName: "", role: "",
    specialty: "", sbPanels: "", sbOrder: "", boCarry: "", boDiscard: ""
  };
}
function newCharacter(n) {
  /* 以前は「<人物1>」だったが、< > は効果音の記号と同じ形なので付けない */
  return { id: nid(), label: "人物" + n, build: "", hair: "", face: "", wardrobe: "", props: "" };
}
function newChange(kind) {
  return { id: nid(), kind: kind || "replace", a: "", b: "", from: "", to: "" };
}

function blankState() {
  return {
    version: 2,
    ui: "simple",
    /* いまの中身を何で作ったか。"simple"（かんたんの台本から自動）| "ai" | "pro"。
       ai・pro のときは、かんたんを開いてもカット割りを作り直さない（作ったものを消さないため） */
    source: "simple",
    simple: {
      purpose: "mv", script: "", duration: 15, aspect: "16:9",
      subjectKind: "", subjectName: "", place: "", flow: "", fixes: ["face", "tone"]
    },
    ai: { idea: "", duration: 15, aspect: "16:9", reply: "" },
    /* 貼って点検。作品とは別の文。版と長さも別に持つ（点検のために版を替えても、作りかけの作品は変えない）。
       history は、直す前の文（新しい順ではなく、古い順に10個まで） */
    check: { text: "", sec: "", model: "", history: [] },
    mode: "lv0",
    meta: {
      name: "", purpose: "", summary: "", duration: 15, aspect: "16:9", resolution: "720p",
      model: DEFAULT_MODEL, place: "", style: "anime"
    },
    characters: [],
    refs: [],
    opening: "",
    closing: "",
    beats: [],
    look: { startSize: "", endSize: "", height: "", pace: "", lighting: [], textures: [], colors: [] },
    /* noBgm は「曲はあとで載せる」。MVづくりが中心なので、はじめから入れておく */
    audio: { ambience: "", music: "", silence: false, noBgm: true, noSubs: true, noNarration: true, dialogues: [], captions: "" },
    guards: { avoid: [], locks: [] },
    edit: { keep: "", thenExtend: false, srcSec: "", changes: [] },
    stage2: { duration: 10, beats: [] },
    extend: { direction: "backward", boundary: "" },
    frames: { mode: "", first: "", last: "", keyFrom: "", keyTo: "" },
    output: { symbols: true, timestamps: true, lang: "mix" },   /* lang："mix"（日英）| "ja" | "en"。無い・知らない値は mix */
    savedName: ""      /* この端末で最後に保存・読み込みした名前。別の作品を黙って上書きしないため */
  };
}

/* はじめて開いたとき・「新規」を押したとき */
function freshState() {
  const s = blankState();
  s.beats = templateBeats(s.meta.duration);
  s.guards.avoid = ["jitter", "identity drift", "bent limbs"];
  s.guards.locks = ["顔立ち・髪型は最後まで同一に保つ", "カメラの動きは1ショットにつき1つだけ"];
  return s;
}

const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
/* 知らない文字列や null が入っていても、文字は文字として読む */
const str = v => (v === null || v === undefined || typeof v === "object" ? "" : String(v));

/* この工房の作品ファイルか（別のJSONを読み込んで中身が空になるのを防ぐ） */
function looksLikeProject(obj) {
  return isObj(obj) && (isObj(obj.meta) || Array.isArray(obj.beats) || isObj(obj.simple));
}

/* 古い／欠けたデータを埋める。
   入れ子ごとに「新しい箱に、既定値 → 読んだ値」の順で重ねる。
   （以前は既定値の箱が先に読んだ値で上書きされていて、足りない項目が埋まらなかった） */
function migrate(obj) {
  const src = isObj(obj) ? obj : {};
  const base = blankState();
  const s = Object.assign({}, base, src);

  ["simple", "ai", "check", "meta", "look", "audio", "guards", "edit", "stage2", "extend", "frames", "output"].forEach(k => {
    s[k] = Object.assign({}, base[k], isObj(src[k]) ? src[k] : {});
  });

  /* 版・画風・音の項目が無いのは、2.5 だけだったころのデータ。
     中身を勝手に変えないよう、当時と同じ意味になる値を入れる */
  const m0 = isObj(src.meta) ? src.meta : {};
  const a0 = isObj(src.audio) ? src.audio : {};
  if (m0.model === undefined) s.meta.model = LEGACY_MODEL;
  if (m0.style === undefined) s.meta.style = "";
  if (m0.resolution === undefined) s.meta.resolution = "1080p";
  if (a0.noBgm === undefined) {
    s.audio.noBgm = s.audio.noSubs = s.audio.noNarration = !!a0.silence;
  }
  if (!MODELS.some(m => m.v === s.meta.model)) s.meta.model = DEFAULT_MODEL;
  if (!STYLES.some(x => x.v === s.meta.style)) s.meta.style = "";
  if (s.meta.place && !PLACES.some(p => p.v === s.meta.place)) s.meta.place = "";

  if (!Array.isArray(s.simple.fixes)) s.simple.fixes = [];
  if (!isObj(src.simple)) s.simple.fixes = [];
  if (!isObj(src.simple) || src.simple.purpose === undefined) s.simple.purpose = "cm";   /* 当時の初期値 */
  if (["simple", "pro", "ai", "check"].indexOf(s.ui) === -1) s.ui = "simple";
  if (["lv0", "lv1", "lv2", "edit", "extend"].indexOf(s.mode) === -1) s.mode = "lv1";

  s.meta.duration = Number(s.meta.duration) || 15;
  s.simple.duration = Number(s.simple.duration) || s.meta.duration;
  s.ai.duration = Number(s.ai.duration) || s.meta.duration;
  s.stage2.duration = Number(s.stage2.duration) || 10;
  ["name", "purpose", "summary", "aspect", "resolution"].forEach(k => { s.meta[k] = str(s.meta[k]); });
  ["ambience", "music", "captions"].forEach(k => { s.audio[k] = str(s.audio[k]); });
  ["script", "subjectName", "place", "aspect"].forEach(k => { s.simple[k] = str(s.simple[k]); });
  ["text", "sec", "model"].forEach(k => { s.check[k] = str(s.check[k]); });
  if (!MODELS.some(m => m.v === s.check.model)) s.check.model = "";
  s.check.history = (Array.isArray(s.check.history) ? s.check.history : []).filter(h => isObj(h) && typeof h.text === "string")
    .map(h => ({ text: h.text, sec: str(h.sec), model: str(h.model) })).slice(-10);
  s.opening = str(s.opening);
  s.closing = str(s.closing);

  const listOf = (v, make) => (Array.isArray(v) ? v : []).filter(isObj).map(x => Object.assign(make(), x));
  s.characters = listOf(src.characters, () => newCharacter(1));
  s.refs = listOf(src.refs, () => newRef("image"));
  s.refs.forEach(r => { if (["image", "video", "audio"].indexOf(r.kind) === -1) r.kind = "image"; });
  s.beats = listOf(src.beats, () => newBeat(5));
  s.stage2.beats = listOf(s.stage2.beats, () => newBeat(5));
  s.audio.dialogues = listOf(s.audio.dialogues, () => ({ id: nid(), speaker: "", lang: "Japanese", manner: "", at: "", text: "" }));
  ["lighting", "textures", "colors"].forEach(k => { s.look[k] = (Array.isArray(s.look[k]) ? s.look[k] : []).map(str).filter(Boolean); });
  ["avoid", "locks"].forEach(k => { s.guards[k] = (Array.isArray(s.guards[k]) ? s.guards[k] : []).map(str).filter(Boolean); });

  /* 編集モードの「変更内容」は、以前はビート表に書いていた。いまの欄へ写す（元のビートも残す） */
  if (!Array.isArray(isObj(src.edit) ? src.edit.changes : undefined)) {
    s.edit.changes = [];
    if (s.mode === "edit") {
      let cur = 0;
      s.beats.forEach(b => {
        const from = cur;
        cur += Number(b.sec) || 0;
        const text = str(b.event).trim();
        if (!text || /^変更(?:なし|無し|しない)[。.]?$/.test(text)) return;
        const c = newChange("free");
        c.a = text + (b.move ? "（カメラ：" + b.move + "）" : "") + (str(b.sfx).trim() ? "（音：" + b.sfx + "）" : "");
        c.from = String(from);
        c.to = String(cur);
        s.edit.changes.push(c);
      });
    }
  } else {
    s.edit.changes = listOf(s.edit.changes, () => newChange("free"));
  }

  /* 同じ id が2つあると、片方を直したつもりで別の方が変わる。後ろの方に新しい id を付ける */
  [s.characters, s.refs, s.beats, s.stage2.beats, s.audio.dialogues, s.edit.changes].forEach(list => {
    const seen = {};
    list.forEach(x => {
      if (!x.id || seen[x.id]) x.id = nid();
      seen[x.id] = true;
    });
  });

  if (["simple", "ai", "pro"].indexOf(src.source) === -1) s.source = guessSource(s);
  s.version = 2;
  return s;
}

/* 作り方の印が無い古いデータ：いまのカット割りが、かんたんの台本から作ったものと同じか */
function guessSource(s) {
  const join = list => list.map(x => str(x).trim()).filter(Boolean).join("、");
  /* かんたんには無い欄に何か入っていれば、手で作り込んだもの */
  if (s.characters.length || s.opening || s.closing || s.audio.ambience || s.audio.music || s.audio.captions ||
      s.frames.mode || s.mode === "edit" || s.mode === "extend" || s.mode === "lv2" ||
      s.beats.some(b => str(b.sfx).trim())) return "pro";
  const have = join(s.beats.map(b => b.event));
  if (!have) return s.meta.summary && !s.simple.script ? "pro" : "simple";
  /* 以前の読み取りは「1行ずつ、かぎかっこを抜く」だけだったので、その形とも比べる */
  const old = join(str(s.simple.script).split(/[\n。]+/).map(l =>
    l.replace(/[「『][^」』]{1,80}[」』]/g, "").replace(/^[、,\s]+|[、,\s]+$/g, "")));
  return have === old || have === join(parseScript(s.simple.script).map(x => x.text)) ? "simple" : "pro";
}

/* 何か書いてあるか（まっさらな画面に、いきなり赤いエラーを並べないため） */
function isUntouched(s) {
  return !s.meta.summary.trim() && !s.beats.some(b => str(b.event).trim()) &&
    !s.refs.length && !s.characters.length && !s.edit.changes.length && !s.extend.boundary;
}

/* ============================================================
   版と場所から、選べる設定を出す
   ============================================================ */
function modelOf(s) {
  return MODELS.find(m => m.v === s.meta.model) || MODELS.find(m => m.v === DEFAULT_MODEL);
}
function placeOf(s) {
  return PLACES.find(p => p.v === s.meta.place) || null;
}
function placesFor(modelV) {
  return PLACES.filter(p => p.models[modelV]);
}
function optionsFor(s) {
  const m = modelOf(s);
  const p = placeOf(s);
  const pm = p ? p.models[m.v] : null;
  const pick = (all, some) => (some ? all.filter(x => some.indexOf(x) !== -1) : all.slice());
  return {
    model: m, place: p, placeOk: !p || !!pm,
    placeNote: [p && p.note, pm && pm.note].filter(Boolean).join("。"),
    res: pick(m.res, pm && pm.res),
    aspects: pick(ASPECTS, pm && pm.aspects),
    /* API の場所は版の表そのもの。ほかの場所で値が無いものは「未確認」 */
    unsureRes: !!(p && !p.api && pm && !pm.res),
    unsureAspects: !!(p && !p.api && pm && !pm.aspects),
    min: m.minSec, max: m.maxSec, lim: m.lim
  };
}

/* その版に無い設定を、いちばん近いものへ */
function nearestRes(res, list) {
  if (list.indexOf(res) !== -1) return res;
  const at = RES_ORDER.indexOf(res);
  if (at === -1) return list[0];
  /* 2K は 1080p へ、4K が無ければ 1080p へ、480p が無ければ 720p へ */
  let best = list[0], gap = 99;
  list.forEach(r => {
    const d = Math.abs(RES_ORDER.indexOf(r) - at);
    if (d < gap) { gap = d; best = r; }
  });
  return best;
}
function nearestAspect(a, list) {
  if (list.indexOf(a) !== -1) return a;
  const to = ASPECT_REPLACE[a];
  if (to && list.indexOf(to) !== -1) return to;
  return a === "21:9" || a === "2.39:1" ? "16:9" : "auto";
}

/* 版か場所を、利用者が選び直したとき。合わなくなった設定だけを近いものに替え、何を替えたかを返す */
function chooseModel(s, v) {
  s.meta.model = v;
  return settle(s, "model");
}
function choosePlace(s, v) {
  s.meta.place = v;
  return settle(s, "place");
}
function settle(s, by) {
  const notes = [];
  let o = optionsFor(s);
  if (!o.placeOk) {
    if (by === "model") {
      notes.push(o.place.l + " では " + o.model.l + " が使えない（または未確認の）ため、場所の指定を外しました");
      s.meta.place = "";
    } else {
      const first = MODELS.find(m => o.place.models[m.v]);
      notes.push(o.place.l + " で使えるのを確かめたのは " + first.l + " なので、版を切り替えました");
      s.meta.model = first.v;
    }
    o = optionsFor(s);
  }
  const res = nearestRes(s.meta.resolution, o.res);
  if (res !== s.meta.resolution) {
    notes.push("解像度 " + s.meta.resolution + " は選べないので、" + res + " にしました");
    s.meta.resolution = res;
  }
  const aspect = nearestAspect(s.meta.aspect, o.aspects);
  if (aspect !== s.meta.aspect) {
    notes.push("画面比 " + aspectName(s.meta.aspect) + " は選べないので、" + aspectName(aspect) + " にしました");
    setAspect(s, aspect);
  }
  return notes;
}
function aspectName(a) {
  return a === "auto" ? "自動" : a;
}

/* 長さと画面比は、かんたん・AI・こだわりで別々に持っている（保存データの形を変えないため）。
   画面では1か所で決めるので、決めたら3つとも同じにする */
function setDuration(s, sec) {
  const n = Math.round(Number(sec));
  if (!isFinite(n) || n < 1) return false;
  s.meta.duration = s.simple.duration = s.ai.duration = n;
  return true;
}
function setAspect(s, a) {
  s.meta.aspect = s.simple.aspect = s.ai.aspect = a;
}
function shownDuration(s) {
  return Number(s.ui === "simple" && s.source === "simple" ? s.simple.duration : s.ui === "ai" ? s.ai.duration : s.meta.duration);
}
function shownAspect(s) {
  return s.ui === "simple" && s.source === "simple" ? s.simple.aspect : s.ui === "ai" ? s.ai.aspect : s.meta.aspect;
}

/* いま効いている「最初・最後・途中の絵」の決め方。
   選べるのは「素材あり」「両方」のときだけなので、ほかの作り方では使わない。
   選んだ内容は消さない（作り方を戻したときに、また使えるように）。
   組み立て・点検・説明・画面は、s.frames.mode を直接見ずに必ずここを通す。
   直接見ていたころは、「延長」に替えても前の絵の指示が残り、画面に直す場所も無かった */
function framesMode(s) {
  return s.mode === "lv1" || s.mode === "lv2" ? s.frames.mode : "";
}
/* 「何秒目の画にするか」。編集・延長は元の動画の時間で進むので使わない */
function keyAtOf(s, r) {
  if (s.mode === "edit" || s.mode === "extend") return "";
  return String(r.keyAt === undefined || r.keyAt === null ? "" : r.keyAt).trim();
}
/* 編集・延長のために自動で足した動画を外す。使うところを書いてあるものは残す。
   残すと、頼んでいない「@Video 1 を参考にする」が次の作品に混ざる。
   keepNamed＝ファイルを選んであるものも残す（作り方を行き来しているだけのとき） */
function dropAutoRefs(s, keepNamed) {
  s.refs = s.refs.filter(r => !(r.auto && !(r.uses || "").trim() && !(keepNamed && r.fileName)));
}

/* ============================================================
   費用の目安
   ============================================================ */
/* 費用は「動画を渡さないとき」の数字。動画を渡す作り方かどうか */
function usesVideo(s) {
  return s.ui === "pro" && (s.mode === "edit" || s.mode === "extend") || s.refs.some(r => r.kind === "video" && !r.unused);
}
/* 1秒に話せる文字数の目安。日本語はふつう6〜8字ほど。
   早口でも入らないときだけ知らせたいので、少し多めの9字で数える */
function speechSeconds(d) {
  const t = String(d.text || "").replace(/[\s、。，．,.!?！？…・「」]/g, "");
  return /[ぁ-んァ-ヶ一-龠]/.test(t) ? t.length / 9 : t.length / 18;
}
function estimateCosts(s) {
  const m = modelOf(s);
  const sec = s.mode === "edit" && s.ui === "pro" ? Number(s.edit.srcSec) || 0 : shownDuration(s);
  return COSTS.filter(c => c.model === m.v && c.res === s.meta.resolution && (!s.meta.place || c.place === s.meta.place))
    .map(c => {
      const per = c.perSec !== undefined ? c.perSec : c.from[1] / c.from[0];
      const total = per * sec;
      const p = PLACES.find(x => x.v === c.place);
      return {
        place: c.place, placeName: p.l, sec: sec, perSec: per, total: total, unit: c.unit,
        /* 長さがまだ分からないとき（編集で、元の動画の長さが空）は「約0」ではなく1秒あたりで出す */
        text: (sec > 0 ? "約" + (c.unit === "ドル" ? (Math.round(total * 100) / 100).toFixed(2) : Math.round(total)) + c.unit
          : "1秒あたり約" + Math.round(per * 1000) / 1000 + c.unit).replace(/(\d)([A-Za-z])/, "$1 $2"),
        basis: c.from ? c.from[0] + "秒で" + c.from[1] + c.unit + "からの計算" : ("1秒" + c.perSec + c.unit).replace(/(\d)([A-Za-z])/, "$1 $2"),
        note: c.note || "", checkedAt: c.checkedAt, source: c.source
      };
    });
}

/* ============================================================
   曲から長さを決める
   歌の長さより短いと足りなくなるので、切り上げる。余りは編集で切る。
   ============================================================ */
function barsToSec(bpm, bars, beatsPerBar) {
  const b = Number(bpm), n = Number(bars), k = Number(beatsPerBar) || 4;
  if (!(b >= 30 && b <= 300) || !(n > 0)) return null;
  const exact = n * k * 60 / b;
  const up = Math.ceil(exact - 0.01);
  return {
    exact: Math.round(exact * 100) / 100,
    bar: Math.round(k * 60 / b * 100) / 100,
    sec: Math.min(30, Math.max(4, up)),
    tooShort: up < 4, tooLong: up > 30,
    /* 30秒に入る、いちばん長い小節数 */
    maxBars: Math.floor(30 / (k * 60 / b) + 0.001)
  };
}

/* ============================================================
   ビート（カット）
   ============================================================ */
function evenBeats(n, duration) {
  const base = Math.max(1, Math.floor(duration / n));
  const secs = new Array(n).fill(base);
  let rest = duration - base * n;
  let i = 0;
  while (rest > 0) { secs[i % n]++; rest--; i++; }
  return secs;
}
function templateBeats(duration) {
  const a = Math.max(1, Math.round(duration * 0.2));
  const c = Math.max(1, Math.round(duration * 0.25));
  const b = Math.max(1, duration - a - c);
  const beats = [newBeat(a), newBeat(b), newBeat(c)];
  beats[0].move = "locked-off";
  beats[1].move = "dolly out";
  return beats;
}
function totalSec(beats) {
  return beats.reduce((a, b) => a + (Number(b.sec) || 0), 0);
}

/* 秒数の比率を保ったまま、合計を長さにぴったり合わせる（整数の秒だけを使う） */
function fitSeconds(secs, dur) {
  const raw = secs.map(s => Math.max(0.5, Number(s) || 1));
  const total = raw.reduce((a, b) => a + b, 0);
  const fit = raw.map(s => Math.max(1, Math.round(s * dur / total)));
  let diff = dur - fit.reduce((a, b) => a + b, 0);
  /* 端数は、いちばん長いカットで吸収する（短いカットを削ると動きが入らなくなる） */
  while (diff !== 0) {
    let k = 0;
    fit.forEach((s, i) => { if (s > fit[k]) k = i; });
    if (diff > 0) { fit[k] += 1; diff -= 1; }
    else if (fit[k] > 1) { fit[k] -= 1; diff += 1; }
    else break;   /* 全部1秒でも足りない＝カット数が長さより多い */
  }
  return fit;
}

/* ============================================================
   かんたんモード：台本を読む
   ============================================================ */

/* 行と「。」で分ける。ただし、かぎかっこの中の「。」では切らない
   （「ありがとう。またね」が2つに割れて、せりふでなくなっていた） */
const SCENE_ONLY = /^(?:[^がをはに、。「」『』]{1,14})?[一-龠々ァ-ヶー]$/;
function splitScript(text) {
  const out = [];
  let buf = "", depth = 0;
  for (const ch of String(text || "")) {
    if (ch === "\n") { out.push(buf); buf = ""; depth = 0; continue; }
    if (depth === 0 && /[①-⑳]/.test(ch)) { out.push(buf); buf = ""; continue; }
    if (ch === "「" || ch === "『") depth++;
    if (ch === "」" || ch === "』") depth = Math.max(0, depth - 1);
    if (ch === "。" && depth === 0) {
      /* 「雨のバス停。彼女が傘を閉じる」の「雨のバス停」は、出来事ではなく場面の説明。
         1カットに数えると、何も起きないカットができるので、次の文につなげる */
      if (SCENE_ONLY.test(buf.trim())) { buf += "、"; continue; }
      out.push(buf); buf = ""; continue;
    }
    buf += ch;
  }
  out.push(buf);
  return out.map(l => l.trim().replace(LIST_MARK, "").replace(/、+$/, "").trim()).filter(Boolean);
}
/* 箇条書きの記号や「1.」「カット2：」。そのまま残すと、記号ごとプロンプトに入ってしまう。
   「10:30の駅」「3.5メートル」のように、後ろが数字なら番号ではない */
const LIST_MARK = /^(?:[・•●○■◆▶▪*\-－―]+\s*|[0-9０-９]{1,2}\s*[.．)）:：、](?![0-9０-９])\s*|(?:カット|シーン|場面|cut|scene|shot)\s*[0-9０-９]{1,2}\s*(?:[.．)）:：、]\s*|\s+)|(?:カット|シーン|cut|scene|shot)\s*[0-9０-９]{1,2}\s*$)/i;
/* 「0-5秒：」「3〜8秒 」のように、時間を自分で書いた行 */
const TIME_MARK = /^([0-9]{1,2})\s*(?:秒|s)?\s*[-~〜～ー–—]\s*([0-9]{1,2})\s*(?:秒目?|s|sec)\s*(?:[:：、]|\s|(?=[^\s0-9]))\s*/i;

const SAID_AFTER = /^と(?:、|$|[^。「」]{0,14}?(?:言|話|叫|つぶや|呟|ささや|囁|答|呼|笑|告げ|尋|聞|声|微笑|ほほえ|泣|返|頼|伝え|問|誘|挨拶|手を振))/;

/* 1行からせりふを抜き出す。
   「夜明け」という歌、看板に「営業中」のような、せりふではないかぎかっこはそのまま残す。
   left … 残したかぎかっこ、never … 言わなかった言葉（どちらも画面の読み取りで知らせる） */
const NOT_SAID_AFTER = /^と(?:いう|いった|書|歌|唄|表示|記|刻|描|印|呼ば|名付|名づけ|題|読め|[^。、「」]{0,8}(?:書か|書い|表示|刻ま|描か|印刷))/;
/* 「ねえ、『またね』って言って」のように、中にもう1つかぎかっこがあっても1つのせりふ */
const QUOTE = "[「『]((?:[^「」『』]|[「『][^「」『』]{0,60}[」』]){1,120})[」』]";
function takeSaid(line) {
  const re = new RegExp(QUOTE, "g");
  let m, last = 0, rest = "";
  const said = [], left = [], never = [];
  while ((m = re.exec(line))) {
    const before = rest + line.slice(last, m.index);
    let after = line.slice(m.index + m[0].length);
    const head = before.trim();
    if (unsaid(m[1], after)) {
      never.push(m[1].trim());
      const who = talkerOf(head, m[1]);
      rest = (who.kind === "who" ? who.lead + who.name + "が" : before) + unsaidAction(after);
      last = line.length;
      re.lastIndex = last;
      continue;
    }
    /* 「「おはよう」と母。」 */
    const tail = !head && after.match(/^と、?([一-龠々ァ-ヶー]{1,8}(?:の子|さん|くん|ちゃん)?)$/);
    if (tail && PERSON_END.test(tail[1]) && !SAID_AFTER.test(after)) {
      said.push({ text: m[1].trim(), speaker: stripPlace(tail[1]) });
      rest = tail[1] + "が口を開いて話す";
      last = re.lastIndex = line.length;
      continue;
    }
    const label = before.match(/^(.{1,16}?)\s*[：:]\s*$/);
    const alone = !head && !after.trim();
    /* 「男の子「またな」と手を振る」。かぎかっこのすぐ前が人なら、話すのはその人 */
    const t = talkerOf(label ? label[1] : head, m[1]);
    const goesOn = !after.trim() || /^\s/.test(after) || (/^と/.test(after) && !NOT_SAID_AFTER.test(after)) || /^[「『]/.test(after);
    const direct = (t.kind === "who" || t.kind === "voice") && goesOn;
    /* 「少女が小さな声で「ありがとう」」「店員が言う「お待たせしました」」「魔女が「さあ」と杖を振る」 */
    const byPerson = /(?:が|は)$/.test(head) && PERSON_END.test(stripPlace((head.match(/([^、。「」『』]{1,14})(?:が|は)$/) || [])[1] || "")) &&
      /^と/.test(after) && !NOT_SAID_AFTER.test(after) && !/^と[^。、「」]{0,8}(?:思|考え|感じ|願|祈|信じ|決め|読|見え|聞こえ|打|動)/.test(after);
    const inTalk = !after.trim() && personOf(head) && /(?:言う|話す|叫ぶ|つぶやく|呟く|ささやく|答える|呼ぶ|声で|笑顔で|ながら|静かに|小さく|大きく|一言|突然|そっと|[一-龠々][ぁ-ん]{0,3}[てできりみしいけせめれえ])$/.test(head);
    const isSaid = t.kind !== "thing" && (alone || !!label || direct || !!inTalk || byPerson ||
      (SAID_AFTER.test(after) && !NOT_SAID_AFTER.test(after)) ||
      (!after.trim() && /(?:が|は|、|\s)$/.test(before)) ||
      (!!head && TALK_ADVERB.test(head) && goesOn) ||
      (!head && /^\s/.test(after)));
    if (!isSaid) {
      left.push({ text: m[1].trim(), sign: t.kind === "thing" || NOT_SAID_AFTER.test(after) });
      rest = before + m[0];
      last = m.index + m[0].length;
      continue;
    }
    /* 「居間では母が」の「では」を、話す人の「は」と読まない */
    const flat = before.replace(/(で|に|から)は/g, "$1、");
    const who = direct ? t.name : label ? label[1].trim() : stripPlace((flat.match(/([^、。「」『』\s]{1,14}?)(?:が|は)[^「」]{0,16}$/) || [])[1] || "");
    said.push({ text: m[1].trim(), speaker: who });
    rest = direct ? t.lead.replace(/([一-龠々ァ-ヶー])に$/, "$1で") + t.name + "が" : label ? who + "が" : before;
    last = m.index + m[0].length;
    /* 「少女が振り向き「さよなら」」 */
    if (inTalk && /[きりみしいけせめれえび]$/.test(head)) rest = head + "、口を開いて話す";
    if (/^と/.test(after)) last += 1;
    if (/^と(?:、|だけ(?=言|話|叫|つぶや|呟|ささや|答|告げ))/.test(after)) last += /^と、/.test(after) ? 1 : 2;
    if (direct && t.kind === "voice" && !line.slice(last).trim()) rest += "聞こえる";
  }
  rest += line.slice(last);
  rest = rest.replace(/^[、,\s]+|[、,\s]+$/g, "");
  /* 語り手は、画面に出さない */
  if (said.length && /^(?:ナレーション|ナレーター|語り手?)が/.test(rest)) rest = "";
  /* 「少女が」だけが残ったら、話している絵にする */
  if (said.length && /(?:が|は)$/.test(rest)) rest += "口を開いて話す";
  /* 「少女が小さな声で」で終わったら、話す動きを足す */
  else if (said.length && /(?:声で|笑顔で|ながら|静かに|小さく|大きく|一言|突然|そっと|[てで])$/.test(rest)) rest += "話す";
  /* 「言う」だけが残ったら、絵が浮かぶ形に補う */
  if (said.length && /^(?:言|話|叫|つぶや|呟|ささや|囁|答|告げ)[^。、]{0,4}$/.test(rest)) rest = "口を開いて" + rest;
  /* 「「おはよう」と母が言う」。話す人が後ろに書いてあることもある */
  said.forEach(d => { if (!d.speaker) d.speaker = personOf(rest); });
  return { text: rest, said: said, left: left, never: never };
}

/* 「配達員がお辞儀をする」の次の行に、かぎかっこだけがあれば、話すのは配達員。
   「風が吹く」のように人でないものは話す人にしない（PERSON_END は words.js） */
function personOf(text) {
  const m = String(text).replace(/(で|に|から)は/g, "$1、").match(/^(?:.*、)?([^、。]{1,20}?)(?:が|は)/);
  if (!m) return "";
  const name = stripPlace(m[1]);
  return PERSON_END.test(name) && !/富士$/.test(name) ? name : "";
}

/* 「少女「おはよう」少年「うん」」のような、台本の書き方 */
function takeTalk(line) {
  const said = [], names = [];
  const rest = line.replace(new RegExp("([^\\s「」『』、。：:]{1,10})\\s*" + QUOTE + "\\s*", "g"), (all, who, t) => {
    const w = talkerOf(who, t);
    if (w.kind !== "who" || w.lead) return all;
    said.push({ text: t.trim(), speaker: w.name });
    if (names.indexOf(w.name) === -1 && !/^(?:ナレ|語り)/.test(w.name)) names.push(w.name);
    return "";
  });
  if (!said.length || rest.trim()) return null;
  return { text: !names.length ? "" : names.length === 1 ? names[0] + "が口を開いて話す" : names.join("と") + "が向かい合って話す", said: said, left: [], never: [] };
}

/* 台本を読む。戻り値：
   rows … カットになる行 { text, said, sec, still }
   still … 全部のカットを固定にする／notes … 断りの言葉 [{kind,text}]
   left … せりふとして入れなかったかぎかっこ／never … 言わなかった言葉 */
function readScript(text) {
  const out = [], notes = [], left = [], never = [];
  let still = false, stillLast = false, wait = [];
  /* 断りの行（カメラは動かさない・人は出さない・字幕は入れない）を先に外す */
  let lines = [], stillAt = [];
  splitScript(text).forEach(line => {
    const time = (line.match(TIME_MARK) || [""])[0];
    const t = takeNotes(line.slice(time.length));
    t.notes.forEach(n => {
      notes.push(n);
      /* 途中の行に「固定カメラで、少年が座る」とあれば、そのカットだけ。ほかは全部のカット */
      if (n.kind === "still") { if (n.part && lines.length) stillAt.push(lines.length); else still = true; }
      if (n.kind === "stillLast") stillLast = true;
    });
    if (t.text) lines.push(time + t.text);
  });
  /* 全部の行に時間が書いてあるときだけ、その時間を使う */
  const times = lines.map(l => l.match(TIME_MARK));
  const timed = lines.length > 0 && times.every(m => m && Number(m[2]) > Number(m[1]));
  if (timed) lines = lines.map((l, i) => l.slice(times[i][0].length).trim());
  let who = "";      /* 直前までに出てきた人。「風が吹く」の行をはさんでも覚えておく */
  lines.forEach((line, i) => {
    const r = takeTalk(line) || takeSaid(line);
    left.push(...r.left); never.push(...r.never);
    delete r.left; delete r.never;
    /* 「女の子が坂を下りる」の次の行が「「行こう」と言う」なら、言うのは女の子。
       だれの口か書かないと、画面にいるほかの人が話すことがある */
    if (r.said.length && who && r.text && !/[^、。](?:が|は)/.test(r.text)) {
      r.text = who + "が" + r.text;
      r.said.forEach(d => { if (!d.speaker) d.speaker = who; });
    }
    const talker = r.said.map(d => d.speaker).filter(n => n && !/^(?:ナレ|語り)/.test(n) && !VOICE_THING.test(n)).pop() || "";
    who = talker || personOf(r.text) || who;
    if (timed && r.text) r.sec = Number(times[i][2]) - Number(times[i][1]);
    if (stillAt.indexOf(i) !== -1) r.still = true;
    if (r.text) { r.said.unshift(...wait); wait = []; out.push(r); }
    /* 語りから始まる台本は、次のカットに重ねる（だれも口を開かない） */
    else if (!out.length && r.said.length && r.said.every(d => /^(?:ナレ|語り)/.test(d.speaker))) wait.push(...r.said);
    else if (r.said.length && out.length) {
      const prev = out[out.length - 1];
      r.said.forEach(d => { if (!d.speaker) d.speaker = personOf(prev.text) || who; });
      prev.said.push(...r.said);
    }
    else if (r.said.length) out.push({ text: "口を開いて話しはじめる", said: r.said });
  });
  if (wait.length) out.push({ text: "口を開いて話しはじめる", said: wait });
  if (stillLast && out.length) out[out.length - 1].still = true;
  return { rows: out, still: still, notes: notes, left: left, never: never };
}
function parseScript(text) { return readScript(text).rows; }

/* 断りの言葉・入れなかったかぎかっこを、どう扱ったかの説明（画面の読み取りに出す） */
function scriptNotes(read) {
  const of = k => read.notes.filter(n => n.kind === k).map(n => "「" + n.text + "」").join("");
  const out = [], add = (k, t) => { const v = of(k); if (v) out.push(v + t); };
  add("still", read.still ? "と読んだので、カメラは全部のカットを固定にしました。" : "と読んだので、そのカットのカメラを固定にしました。");
  add("stillLast", "と読んだので、最後のカットのカメラを固定にしました。");
  add("oneTake", "は、カットに数えず、「ひと続きの映像」として固定の欄に入れました。");
  add("subs", "は、カットに数えず、音の欄の「字幕なし」で伝えます。");
  add("bgm", "は、カットに数えず、音の欄の「BGMなし」で伝えます。");
  add("talk", "は、カットに数えていません。せりふは「かぎかっこ」で書いたものだけが入ります。");
  add("nobody", "は、カットに数えていません。" + (read.nobody ? "「画面に映るのは、書いたものだけ」と言いかえて入れ、人の顔の固定も外しました。" : "台本に人が出てくるので、そのままにしてあります。"));
  add("steady", "は、カットに数えず、「なめらかで安定した映像」として入れてあります。");
  add("other", "は、カットにも文にも入れていません。「〜しない」が効くと公式に書かれているのは字幕と音だけなので、代わりに見せたいものを書いてください（「血は出さない」なら「火花だけが散る」のように）。");
  const q = list => list.filter((t, i) => list.indexOf(t) === i).map(t => "「" + t + "」").join("");
  if (read.never.length) out.push(q(read.never) + "は、口に出さなかった言葉と読んだので、せりふに入れていません。");
  const signs = read.left.filter(x => x.sign).map(x => x.text), odd = read.left.filter(x => !x.sign).map(x => x.text);
  if (signs.length) out.push(q(signs) + "は、看板や題名などの言葉と読んだので、せりふには入れていません（文には残しています）。");
  if (odd.length) out.push(q(odd) + "は、せりふとして入れていません（文には残しています）。話す言葉なら、「少女「行こう」」のように、すぐ前に話す人を書いてください。");
  return out;
}

/* 文が多すぎると1カットに動きが詰まるので、長さに見合う数へまとめる */
function groupInto(arr, n) {
  if (arr.length <= n) return arr.map(x => [x]);
  const out = [];
  for (let i = 0; i < n; i++) out.push([]);
  arr.forEach((x, i) => out[Math.floor(i * n / arr.length)].push(x));
  return out.filter(g => g.length);
}
const MAX_BEATS = 10;
function maxBeatsFor(dur) {
  return Math.max(1, Math.min(MAX_BEATS, Math.floor(dur / 3) || 1));
}

/* せりふを抜いたあと、「口を開いて言う」「小さく言う」だけが残ったカットかどうか */
function talkOnly(x) {
  return x.said.length > 0 && /^(?:[^、。]{1,20}(?:が|は))?(?:口を開いて)?[^、。]{0,6}(?:言|話|叫|つぶや|呟|ささや|囁|答え|告げ)[^、。]{0,6}$/.test(x.text);
}

/* 全体の説明：公式の「主役＋場所＋出来事」の順に、人が読んで分かる文にする */
function simpleSummary(sp, parsed, lang) {
  if (!parsed.length) return "";
  const parts = [], en = lang === "en";
  /* 呼び名が空なら、台本に出てくる人の名前を使う。「主役は人物」と書いても、だれのことか伝わらない */
  const people = sp.subjectKind === "person" || sp.subjectKind === "chara";
  const name = sp.subjectName.trim() || (people ? parsed.map(x => personOf(x.text)).find(Boolean) || "" : "");
  const place = sp.place.trim();
  if (en) { if (name) parts.push("Main subject: " + name); if (place) parts.push("Location: " + (JA_EN[place] || place)); }
  else if (name && place) parts.push("主役は" + name + "、場所は" + place);
  else if (name) parts.push("主役は" + name);
  else if (place) parts.push("場所は" + place);
  /* 全体の説明に「最後は、口を開いて言う」と書いても、どんな動画か伝わらない。
     見て分かる出来事の行だけで書く（全部がせりふの行なら、そのまま使う） */
  const seen = parsed.filter(x => !talkOnly(x));
  const use = seen.length ? seen : parsed;
  parts.push(use[0].text);
  if (use.length > 1) { const t = use[use.length - 1].text; parts.push((/^(?:最後|ラスト)/.test(t) ? "" : en ? "At the end: " : "最後は、") + t); }
  return en ? parts.map(p => p.replace(/[。.]+$/, "") + (/[ぁ-んァ-ヶ一-龠]$/.test(p.replace(/[。.]+$/, "")) ? "。" : ".")).join(" ")
    : parts.map(p => p.replace(/[。.]+$/, "")).join("。") + "。";
}

/* 光と色は、台本に書いてある時間や天気に合わせる。
   以前は用途だけで決めていたので、夕焼けの海を書いてもMVなら「ネオン」が入っていた。
   書いてあった順に、先に見つかったもの1つだけを使う（朝と夜が両方あるときは最初の場面に合わせる） */
const SCENE_LIGHTS = [
  { id: "dusk",  time: "夕方", re: /夕焼け|夕日|夕陽|夕方|夕暮れ|黄昏|たそがれ|日が(?:沈|暮)/, lighting: ["golden hour"], colors: ["warm tone"] },
  { id: "dawn",  time: "朝", re: /朝焼け|朝日|朝陽|夜明け|夜が明け|早朝|朝(?!食|礼|顔|ごはん|ご飯)/, lighting: ["soft window light"], outdoor: ["golden hour"], colors: ["pastel"] },
  { id: "neon",  detail: true, re: /ネオン(?!テトラ)|繁華街|夜の街|ライブ(?!ラリ|カメラ)|ステージ|ナイトクラブ/, lighting: ["neon", "rim light"], colors: ["low key"] },
  { id: "moon",  detail: true, time: "夜", re: /月明かり|月夜|満月|星空|夜空/, lighting: ["moonlight"], colors: ["cool palette"] },
  { id: "fire",  detail: true, re: /焚き火|たき火|花火|炎(?!天|症|上)/, lighting: ["firelight"], colors: ["warm tone", "low key"] },
  { id: "night", time: "夜", re: /夜(?!明|が明)|真夜中|深夜/, lighting: ["practical light"], colors: ["cool palette", "low key"] },
  { id: "rain",  re: /雨(?!具)|曇|(?:^|[^ぬ])くもり|霧(?:の|が(?!広|ひろ|飛|舞|吹)|雨|に包|に煙)|朝霧|夜霧|濃霧|雪(?!だるま)/, lighting: ["overcast diffused light"], colors: ["cool palette"] },
  { id: "room",  re: /窓辺|窓際|カフェ|部屋|室内|教室/, lighting: ["soft window light"], colors: ["warm tone"] },
  { id: "day",   time: "昼", re: /青空|真昼|昼(?!寝)|日差し|炎天下|晴れ(?!着|やか)/, lighting: ["natural light"], colors: ["high key"] }
];
/* 返すもの：{ lighting, colors, change }。change は「昼→夜」のように途中で時間が変わる台本。
   そのときは全体の光を1つに決めない（決めると、後ろのカットが書いたとおりの時間にならない） */
function sceneLight(text) {
  const t = String(text || "");
  const found = SCENE_LIGHTS.map(r => ({ r: r, at: t.search(r.re) })).filter(x => x.at !== -1).sort((a, b) => a.at - b.at).map(x => x.r);
  if (!found.length) return null;
  const times = found.filter(r => r.time).map(r => r.time).filter((x, i, all) => all.indexOf(x) === i);
  if (times.length > 1) return { lighting: [], colors: [], change: times.join("→") };
  let best = found[0];
  /* 「夜のライブ会場」はライブの光。夜とだけ読むより詳しい言葉があれば、そちらを使う */
  if (best.id === "night") best = found.find(r => r.detail) || best;
  const inside = /窓|部屋|室内|カフェ|教室/.test(t);
  return { lighting: (best.outdoor && !inside ? best.outdoor : best.lighting).slice(), colors: best.colors.slice(), change: "" };
}

/* かんたんモードの入力を、こだわりモードと同じ内部データへ書き出す。
   source が simple のときだけ呼ぶこと（AI・手作業の内容を上書きしないため）。
   戻り値：{ lines, beats } */
const HAS_PERSON = /人|忍者|剣士|騎士|戦士|武士|侍|兵士|敵(?!地)|王(?!冠|国|道)|姫|娘|息子|店主|店員|飼い主|選手|歌手|騎手|運転手|医者|ライダー|ダンサー|ヒーロー|ヒロイン|探偵|刑事|魔法使い|子(?!猫|犬|鹿|馬)|女|男|少年|彼|僕|私|俺|さん|くん|ちゃん|君|先生|生徒|友だち|友達|父|母|兄|弟|姉|妹|キャラ|主役|ロボット|妖精|エルフ|魔女|幽霊|おばけ|口を|顔|目を|笑|歩|座|見つめ|手を|猫|犬|\b(?:he|she|girl|boy|man|woman|they)\b/i;
function applySimple(s) {
  const sp = s.simple;
  const p = SIMPLE_PURPOSES.find(x => x.id === sp.purpose) || SIMPLE_PURPOSES[0];
  const dur = Number(sp.duration) || p.duration;

  s.source = "simple";
  s.mode = s.refs.some(r => !r.unused) ? "lv1" : "lv0";
  s.meta.purpose = p.use || p.name;
  s.meta.duration = dur;
  s.meta.aspect = sp.aspect || p.aspect;

  /* せりふの中の「夜」や「朝」は、画面の時間ではないので、光を決めるときは見ない */
  const read = readScript(sp.script), parsed = read.rows;
  const scene = sceneLight(parsed.map(x => x.text).join("\n") + "\n" + sp.place);
  s.look.lighting = scene ? scene.lighting : p.lighting.slice();
  s.look.textures = texturesFor(p.id, s.meta.style, p.textures);
  s.look.colors = scene ? scene.colors : p.colors.slice();
  s.look.startSize = p.startSize;
  s.look.endSize = p.endSize;
  s.look.height = p.height;
  s.look.pace = p.pace;

  /* かんたんの画面に出ていないものは、出力にも出さない（前の作品の音楽や字幕が混ざるのを防ぐ） */
  s.audio.ambience = "";
  s.audio.music = "";
  s.audio.captions = "";
  s.opening = "";
  s.closing = "";
  s.characters = [];
  s.refs.forEach(r => { if (r.boundTo && r.boundTo !== "全体") r.boundTo = ""; });
  s.frames = Object.assign(blankState().frames);

  /* 人（や動物）が1人も出てこない台本。「同じ顔のまま」と書くと、いない人を出してしまうことがある */
  const talks = parsed.some(x => x.said.some(d => d.speaker && !/^(?:ナレ|語り)/.test(d.speaker) && !VOICE_THING.test(d.speaker)));
  const empty = !talks && !HAS_PERSON.test(parsed.map(x => x.text).join(" ") + " " + sp.subjectName);
  /* 「人は出さない」と書いてあれば、選んだ主役の種類より台本を優先する */
  read.nobody = empty && read.notes.some(n => n.kind === "nobody");
  const nobody = empty && (read.nobody || (sp.subjectKind !== "person" && sp.subjectKind !== "chara"));
  const noFace = nobody && parsed.length > 0 && !s.refs.some(r => !r.unused && r.role === "face");
  const fixes = FIX_TARGETS.filter(f => sp.fixes.indexOf(f.v) !== -1 && !(noFace && (f.v === "face" || f.v === "wardrobe")));
  /* 途中で時間が変わる台本に「色味と明るさを変えない」を付けると、書いたことと反対の指示になる */
  s.guards.locks = fixes.filter(f => !(scene && scene.change && f.v === "tone")).map(f => f.lock);
  if (read.nobody) s.guards.locks.push("画面に映るのは、上に書いたものだけ");
  const oneTake = read.notes.some(n => n.kind === "oneTake");
  if (oneTake) s.guards.locks.push("最初から最後まで、ひと続きの映像");
  if (read.notes.some(n => n.kind === "subs")) s.audio.noSubs = true;
  if (read.notes.some(n => n.kind === "bgm")) s.audio.noBgm = true;
  let avoid = p.avoid.filter(a => !(noFace && (/identity|faces/.test(a) || (/limbs|fingers/.test(a) && !/手|指|腕/.test(sp.script)))));
  fixes.forEach(f => f.avoid.forEach(a => { if (avoid.indexOf(a) === -1) avoid.push(a); }));
  /* 多いほど1つずつの効きが弱くなるので5個まで。選んだ「固定」に効くものを先に残す */
  if (avoid.length > 5) {
    const need = fixes.reduce((all, f) => all.concat(f.avoid), []);
    avoid = avoid.filter(a => need.indexOf(a) !== -1).concat(avoid.filter(a => need.indexOf(a) === -1)).slice(0, 5);
  }
  s.guards.avoid = oneTake ? avoid.filter(a => a !== "sudden cuts") : avoid;

  /* 台本 → カット */
  const groups = groupInto(parsed, maxBeatsFor(dur));
  /* 台本に時間が書いてあれば、その割合で分ける。無ければ均等に */
  const own = groups.length > 0 && parsed.every(x => x.sec > 0) ? groups.map(g => g.reduce((a, x) => a + x.sec, 0)) : null;
  const secs = !groups.length ? [] : own ? fitSeconds(own, dur) : evenBeats(groups.length, dur);
  const flow = FLOW_PATTERNS.find(f => f.v === sp.flow);
  const cams = (flow && flow.cameras.length) ? flow.cameras : p.cameras;

  s.beats = groups.map((g, i) => {
    const b = newBeat(secs[i]);
    /* 同じ人が続けて話すときは「少女が座る、少女が口を開いて言う」とくり返さない */
    b.event = g.map((x, j) => {
      const who = j && x.said.length ? personOf(x.text) : "";
      return who && x.text.indexOf(who + "が") === 0 && who === personOf(g[j - 1].text) ? x.text.slice(who.length + 1) : x.text;
    }).filter(Boolean).join("、");
    /* 台本に「カメラが寄る」のように書いてあれば、そちらを使う（動きが2つにならないように） */
    b.move = cameraMoves(b.event, "").moves.length ? "" : read.still || g.some(x => x.still) ? "locked-off" : cams[i % cams.length] || "";
    return b;
  });
  if (!s.beats.length) s.beats = [newBeat(dur)];
  /* 最後が広い景色で終わるなら、寄って終わる指定とぶつからないようにする */
  /* 戦い・ダンス・疾走を「ゆっくり」と頼まない */
  if (s.look.pace === "slow" && /振り下ろ|斬|戦[うっい]|闘|ぶつか|跳[ぶんび]|走り(?!去)|駆け|疾走|踊|爆発|猛スピード|全速力|スポーツカー|レース(?!の)|カーチェイス|殴|蹴|追いかけ/.test(sp.script)) s.look.pace = "brisk";
  if (parsed.length > 1 && /(?:海|空|街|町|景色|草原|野原|花畑|世界|夜景|山|大地|砂漠|雲|一面|画面)[^。]{0,12}広がる|見渡|遠ざか|引きで|全景|小さくなって/.test(parsed[parsed.length - 1].text)) {
    s.look.endSize = "wide shot";
    if (!sp.flow && s.beats[s.beats.length - 1].move && !read.still && !parsed[parsed.length - 1].still) s.beats[s.beats.length - 1].move = "dolly out";
  }
  /* 固定カメラなのに「ロングからクローズへ」と書くと、寄る動きを頼むことになる */
  if (read.still && s.beats.every(b => b.move === "locked-off")) s.look.endSize = s.look.startSize;
  s.meta.summary = simpleSummary(sp, parsed);

  /* せりふ */
  const dialogues = [];
  /* 人が1人も出てこない台本の「言葉」は、画面の外の声（商品紹介のひとことなど）として扱う */
  const things = sp.subjectKind === "product" || sp.subjectKind === "place";   /* 商品や風景は、しゃべらない */
  let cursor = 0;
  groups.forEach((g, i) => {
    const end = cursor + secs[i];
    /* ふつうは1秒おいてから2秒おき。入りきらなければ詰める。
       それでも同じ秒に重なるときは、点検（V37）で知らせる */
    const n = g.reduce((a, x) => a + x.said.length, 0);
    const lead = secs[i] > 2 && n < secs[i] ? 1 : 0;
    const step = lead + 2 * (n - 1) <= secs[i] - 1 ? 2 : 1;
    let at = cursor + lead;
    g.forEach(x => x.said.forEach(d => {
      dialogues.push({
        id: nid(), speaker: d.speaker || (nobody || things ? "ナレーション" : sp.subjectName.trim()), lang: "Japanese", manner: "",
        at: Math.min(end - 1, at), text: d.text
      });
      at += step;
    }));
    cursor = end;
  });
  s.audio.dialogues = dialogues;

  return { purpose: p, lines: parsed.length, beats: groups.length, ownTimes: own ? own.reduce((a, b) => a + b, 0) : 0, fromScene: !!scene, timeChange: scene ? scene.change : "", notes: scriptNotes(read), noFace: noFace && sp.fixes.some(f => f === "face" || f === "wardrobe") };
}

/* ============================================================
   点検の結果に付ける「直すボタン」の中身
   画面側は applyFix(state, fix) を呼ぶだけ。何が起きるかはラベルに書いてあること。
   ============================================================ */
const FIXES = {
  setRes: (s, v) => { s.meta.resolution = v; },
  setAspect: (s, v) => { setAspect(s, v); },
  setDuration: (s, v) => { setDuration(s, v); },
  fitBeats: s => {
    const secs = fitSeconds(s.beats.map(b => b.sec), Number(s.meta.duration));
    s.beats.forEach((b, i) => { b.sec = secs[i]; });
  },
  fitStage2: s => {
    const secs = fitSeconds(s.stage2.beats.map(b => b.sec), Number(s.stage2.duration));
    s.stage2.beats.forEach((b, i) => { b.sec = secs[i]; });
  },
  bgmOn: s => { s.audio.noBgm = false; s.audio.silence = false; },
  clearMusic: s => { s.audio.music = ""; },
  dropTextures: (s, list) => { s.look.textures = s.look.textures.filter(t => list.indexOf(t) === -1); },
  clearPlace: s => { s.meta.place = ""; },
  framesSemantic: s => { s.frames.mode = "semantic"; },
  bindRefs: (s, arg) => {
    s.refs.forEach(r => { if (arg.ids.indexOf(r.id) !== -1) r.boundTo = arg.label; });
  },
  clearMove: (s, id) => {
    s.beats.concat(s.stage2.beats).forEach(b => { if (b.id === id) b.move = ""; });
  },
  dialogLang: s => { s.audio.dialogues.forEach(d => { if (!DIALOG_LANGS.some(l => l.en === d.lang)) d.lang = "Japanese"; }); }
};
function applyFix(s, fix) {
  if (!fix || !FIXES[fix.act]) return false;
  FIXES[fix.act](s, fix.arg);
  return true;
}
