/* ============================================================
   作品の点検 V0〜V37
   level: "error" このままでは生成が通らない・ほぼ確実に崩れる
          "warn"  崩れやすい、または設定が合っていない
          "info"  知っておくとよいこと
   fix:   { label, act, arg }。押すとその場で直せるもの（中身は core.js の FIXES）

   約束：
   ・数字（長さ・解像度・枚数）は data.js の版の表から引く。ここに直接書かない。
   ・ふつうの日本語を止めない。言葉の見つけ方は words.js にまとめてある。
   ・言い切れるのは公式に書かれていることだけ。手元の経験は「〜ことがあります」と書く。
   ============================================================ */
"use strict";

const Validator = (function () {

  const isInt = n => isFinite(n) && Math.floor(n) === n;

  function run(s) {
    const out = [];
    const add = (id, level, msg, hint, fix) => out.push({ id: id, level: level, msg: msg, hint: hint || "", fix: fix || null });

    /* まっさらな画面に赤いエラーを並べない。何をすればいいかだけを出す */
    if (isUntouched(s)) {
      add("V0", "info", s.ui === "simple" ? "「何が起きますか？」に、起きることを1行ずつ書くと、ここに点検の結果が出ます。"
        : s.ui === "ai" ? "AIの返事を読み込むと、ここに点検の結果が出ます。"
        : "動画の内容とカットを書くと、ここに点検の結果が出ます。");
      return out;
    }

    const isEdit = s.mode === "edit";
    const isExtend = s.mode === "extend";
    const frames = framesMode(s);
    const o = optionsFor(s);
    const M = o.model;
    const master = (isEdit || isExtend) ? Builder.masterOf(s) : null;
    const used = s.refs.filter(r => !r.unused);
    const label = r => Builder.refLabel(s.refs, r);
    const dur = Number(s.meta.duration);
    const beats = isEdit ? [] : s.beats;
    const dialogues = isEdit ? [] : s.audio.dialogues.filter(d => (d.text || "").trim());
    const beatText = beats.map(b => b.event).join("\n");

    /* ============ 版と場所 ============ */
    if (!o.placeOk) {
      add("V32", "error", o.place.l + " では " + M.l + " が使えません（または、使えるか確かめられていません）。",
        "上の「版と設定」で、版か場所を選び直してください。", { label: "場所の指定を外す", act: "clearPlace" });
    }
    if (o.res.indexOf(s.meta.resolution) === -1) {
      const near = nearestRes(s.meta.resolution, o.res);
      add("V26", "error", (o.place && o.placeOk ? o.place.l + " の " : "") + M.l + " では、解像度 " + s.meta.resolution + " を選べません。",
        "選べるのは " + o.res.join("・") + " です。", { label: near + " にする", act: "setRes", arg: near });
    }
    if (!isEdit && !isExtend && frames !== "strict" && o.aspects.indexOf(s.meta.aspect) === -1) {
      const near = nearestAspect(s.meta.aspect, o.aspects);
      add("V29", "error", "画面比 " + s.meta.aspect + " は、" + (o.place ? o.place.l : "Seedance") + " では選べません。",
        "いちばん近いのは " + aspectName(near) + " です。", { label: aspectName(near) + " にする", act: "setAspect", arg: near });
    }
    if (!isEdit && (!isInt(dur) || dur < o.min || dur > o.max)) {
      const to = Math.min(o.max, Math.max(o.min, Math.round(dur) || o.min));
      add("V30", "error", "長さ " + s.meta.duration + "秒は作れません（" + o.min + "〜" + o.max + "秒の整数だけ）。",
        dur > o.max ? "長い場面は、2本に分けて作り、編集でつないでください。"
          : dur < o.min ? "短く使いたいときは、" + o.min + "秒で作って編集で切るのが確実です。" : "",
        { label: to + "秒にする", act: "setDuration", arg: to });
    }

    /* ============ 時間割 ============ */
    const checkTimes = (list, need, id, name, fixAct) => {
      const total = Math.round(totalSec(list) * 100) / 100;
      if (!list.length) {
        add(id, "error", name + "が1つもありません。", "「＋ カットを追加」で足してください。");
        return;
      }
      if (total !== need) {
        const can = list.length <= need;
        add(id, "error", name + "の合計が " + total + "秒で、長さ " + need + "秒と合っていません。",
          can ? "比率を保ったまま、秒数を自動で合わせられます。" : "カットの数が秒数より多いので、カットを減らしてください。",
          can ? { label: "合計を " + need + "秒に合わせる", act: fixAct } : null);
      } else if (list.some(b => !isInt(Number(b.sec)))) {
        add("V31", "warn", name + "に小数の秒があります。", "公式の書き方は整数の秒です。",
          { label: "整数の秒にそろえる", act: fixAct });
      }
    };
    if (!isEdit) checkTimes(beats, dur, "V1", "カット", "fitBeats");

    const checkCamera = (list, id, name) => list.forEach((b, i) => {
      const c = cameraMoves(b.event, b.move);
      if (c.moves.length < 2) return;
      const names = c.moves.map(m => m.selected ? "選んだ動き「" + Builder.term(b.move, CAMERA_MOVES, "ja") + "」" : m.label).join(" と ");
      const fix = c.moves[0].selected ? { label: "選んだ動きを外して、本文を使う", act: "clearMove", arg: b.id } : null;
      if (c.sure) {
        add(id, "error", name + (i + 1) + "：カメラの動きが2つ以上あります（" + names + "）。",
          "1つのカットに動きは1つだけ。カットを分けるか、どちらかを消してください。", fix);
      } else {
        add(id, "warn", name + (i + 1) + "：カメラの動きが2つあるように読めます（" + names + "）。",
          "人の動きなら、このままで大丈夫です。カメラの動きなら1つに絞ってください。", fix);
      }
    });
    checkCamera(beats, "V2", "カット");

    /* ============ 必ず書くところ ============ */
    if (!isEdit && !(s.meta.summary || "").trim()) {
      if (s.ui === "simple" && s.source === "simple") add("V17", "error", "「何が起きますか？」が空です。", "起きることを1行ずつ書いてください。");
      else add("V17", "error", "「この動画でやりたいこと」が空です。",
        "主役・場所・起きることを1文で書いてください。ここが空だと、AIが何の映像かを決められません。");
    }
    beats.forEach((b, i) => {
      if (!(b.event || "").trim() && !(s.ui === "simple" && s.source === "simple")) {
        add("V17", "error", "カット" + (i + 1) + " の中身が空です。",
          "この区間で何が起きるかを書いてください。空のままだと、AIが勝手に埋めます。");
      }
    });

    /* ============ 参照の素材 ============ */
    const key = Builder.keyframeRange(s);
    const isFrame = r => (key && key.list.indexOf(r) !== -1) ||
      (frames && frames !== "keyframes" && (r.id === s.frames.first || r.id === s.frames.last));
    used.forEach(r => {
      if (master && r.id === master.id) return;      /* 編集・延長の元になる動画には要らない */
      const uses = (r.uses || "").trim();
      if (!uses && !isFrame(r)) {
        add("V3", "error", label(r) + " を何の参考にするのかが空です。",
          s.ui === "simple" ? "画像の下で役割を選んでください。" : "「使うところ」に「顔立ちと髪型」「上着の色と質感」のように、狭く書いてください。");
      } else if (uses && !(r.notUses || "").trim()) {
        add("V4", "warn", label(r) + " の「使わないところ」が空です。",
          "背景や構図まで写り込みやすくなります。「背景・構図」などと書いておくと安全です。");
      }
    });

    /* 人物と画像 */
    if (s.mode === "lv1" || s.mode === "lv2") {
      const loose = used.filter(r => r.kind === "image" && !(r.boundTo || "").trim() && !r.specialty && !isFrame(r));
      s.characters.forEach(c => {
        if (used.some(r => r.kind === "image" && (r.boundTo || "").trim() === c.label)) return;
        const one = s.characters.length === 1 && loose.length;
        add("V5", "warn", c.label + " と結びついた画像がありません。",
          "どの画像が誰なのかが伝わらないと、人物が入れ替わることがあります。画像の「だれ・何の素材か」で " + c.label + " を選んでください。",
          one ? { label: "残りの画像を " + c.label + " に結びつける", act: "bindRefs", arg: { ids: loose.map(r => r.id), label: c.label } } : null);
      });
    }
    const labels = s.characters.map(c => c.label);
    used.forEach(r => {
      const b = (r.boundTo || "").trim();
      if (b && b !== "全体" && labels.indexOf(b) === -1) {
        add("V5", "error", label(r) + " の結びつけ先「" + b + "」という人物がいません。",
          "人物を消したか、名前を変えた可能性があります。選び直してください。");
      }
    });
    s.characters.forEach((c, i) => {
      if (labels.indexOf(c.label) !== i) add("V5", "error", "「" + c.label + "」という人物が2人います。", "呼び名を変えて、見分けられるようにしてください。");
    });

    /* 同じ物を写した画像 */
    const byUses = {};
    used.filter(r => r.kind === "image" && !isFrame(r)).forEach(r => {
      const k = (r.uses || "").trim();
      if (k) (byUses[k] = byUses[k] || []).push(r);
    });
    Object.keys(byUses).forEach(k => {
      const list = byUses[k];
      /* 別々の人物に結びついているなら、同じ役割でも問題ない */
      const targets = new Set(list.map(r => (r.boundTo || "").trim()));
      if (list.length >= 2 && targets.size < list.length && list.some(r => !(r.groupTag || "").trim())) {
        add("V6", "warn", "「" + k + "」の画像が" + list.length + "枚あります。",
          "同じ物や人を別の角度から写したものなら、「同じ物の名前」に同じ言葉を入れてください（例：青いギター）。同じ物が増えるのを防げます。");
      }
    });

    if (s.characters.length > REF_RULES.people) {
      add("V7", "warn", "登場人物が " + s.characters.length + "人です（公式の目安は " + REF_RULES.people + "人まで）。",
        "人数が増えるほど顔の取り違えが起きます。場面を分けることを考えてみてください。");
    }

    /* 数の上限。「使わない」にした素材も、一覧にある限り番号に入る */
    const count = k => s.refs.filter(r => r.kind === k).length;
    [["image", "images", "画像"], ["video", "videos", "動画"], ["audio", "audios", "音声"]].forEach(a => {
      if (count(a[0]) > o.lim[a[1]]) {
        add("V14", "error", "参照の" + a[2] + "が多すぎます（" + count(a[0]) + "／" + M.l + " は " + o.lim[a[1]] + "まで）。", "一覧から減らしてください。");
      }
    });
    if (s.refs.length > o.lim.total) {
      add("V14", "error", "参照の素材が全部で " + s.refs.length + "あります（" + M.l + " は合計 " + o.lim.total + "まで）。", "一覧から減らしてください。");
    }
    ["video", "audio"].forEach(k => {
      if (!isEdit && used.some(r => r.kind === k && !(master && r.id === master.id))) {
        add("V14", "info", "参照の" + (k === "video" ? "動画" : "音声") + "は、1本" + REF_RULES.clipMin + "〜" + REF_RULES.clipMax +
          "秒、全部合わせて" + REF_RULES.clipTotal + "秒までです。");
      }
    });

    /* 顔写真。実写風のときと、人の顔を参照にしているときだけ出す（アニメのときに毎回出すと邪魔なので） */
    const faceRef = used.some(r => r.kind === "image" && (r.role === "face" || /顔/.test(r.uses || "")));
    if ((faceRef && s.meta.style !== "anime" && s.meta.style !== "3d") || (s.meta.style === "real" && used.some(r => r.kind === "video"))) {
      add("V28", "warn", FACE_RULE.short, "代わりの方法：" + FACE_RULE.ways.join("／"));
    }

    /* ============ 編集 ============ */
    if (isEdit) {
      if (!master) add("V15", "error", "元の動画（@Video）が登録されていません。", "「参照する素材」で動画を1つ足してください。");
      const rows = s.edit.changes.filter(c => (c.a || "").trim() || (c.b || "").trim());
      if (!rows.length) add("V15", "error", "変えたいことが1つも書かれていません。", "「変えるところ」に1つずつ書いてください。");
      rows.forEach((c, i) => {
        const needB = c.kind === "replace" || c.kind === "change" || c.kind === "add";
        if (needB && !(c.b || "").trim()) {
          add("V15", "error", "変えるところ" + (i + 1) + "：「" + EDIT_KINDS.find(k => k.v === c.kind).b + "」が空です。", "何にするのかを書かないと、AIが勝手に決めます。");
        }
        const f = String(c.from === undefined ? "" : c.from).trim(), t = String(c.to === undefined ? "" : c.to).trim();
        if (f !== "" && t !== "" && Number(f) >= Number(t)) add("V15", "error", "変えるところ" + (i + 1) + "：時刻の始まりと終わりが逆です。");
        if (Number(s.edit.srcSec) && Number(t) > Number(s.edit.srcSec)) add("V15", "error", "変えるところ" + (i + 1) + "：時刻が元の動画（" + s.edit.srcSec + "秒）より後ろです。");
      });
      const src = Number(s.edit.srcSec) || 0;
      if (src && (src < REF_RULES.editMin || src > REF_RULES.editMax)) {
        add("V15", "error", "元の動画は " + REF_RULES.editMin + "〜" + REF_RULES.editMax + "秒のものだけ編集できます（いま " + src + "秒）。", "必要な部分だけを切り出してから使ってください。");
      } else if (src > REF_RULES.editStable) {
        add("V15", "warn", "元の動画が " + src + "秒あります。編集は " + REF_RULES.editStable + "秒までが安定しやすいです（公式の案内）。");
      }
      if (rows.length > 3) add("V15", "info", "一度に変えるところが " + rows.length + "つあります。うまくいかないときは、分けて試してください。");
    }

    /* ============ 延長 ============ */
    const twoStage = Builder.twoStage(s);
    if (isExtend) {
      if (!master) add("V21", "error", "元の動画（@Video）が登録されていません。", "「参照する素材」で動画を1つ足してください。");
      if (!(s.extend.boundary || "").trim()) {
        add("V21", "warn", "つなぎ目の状態が空です。", "つなぎ目で人物と物がどこにあるかを書くと、つながりが自然になりやすいです。");
      }
    }
    if (twoStage) {
      const b2 = s.stage2.beats, need = Number(s.stage2.duration);
      if (!isInt(need) || need < o.min || need > o.max) add("V23", "error", "2本目の長さ " + s.stage2.duration + "秒は作れません（" + o.min + "〜" + o.max + "秒の整数だけ）。");
      checkTimes(b2, need, "V23", "2本目のカット", "fitStage2");
      b2.forEach((b, i) => {
        if (!(b.event || "").trim()) add("V23", "error", "2本目のカット" + (i + 1) + " の中身が空です。", "延長した部分で何が起きるかを書いてください。");
      });
      checkCamera(b2, "V23", "2本目のカット");
    }

    /* ============ 最初・最後・途中の絵 ============ */
    if (frames) {
      if (frames === "keyframes") {
        if (!key || key.list.length < 2) add("V34", "error", "順番どおりのコマには、画像が2枚以上要ります。");
        else {
          if (key.list.some(r => r.unused)) add("V34", "error", "コマの範囲に「使わない」画像が入っています。", "範囲を直すか、「使わない」を外してください。");
          if (key.list.length > dur) add("V34", "warn", key.list.length + "枚の画像を " + dur + "秒で通ることになります。", "1枚に1秒もありません。枚数を減らすか、長くしてください。");
        }
      } else {
        [["first", "最初"], ["last", "最後"]].forEach(a => {
          const id = s.frames[a[0]];
          if (!id) return;
          const r = s.refs.find(x => x.id === id);
          if (!r) add("V20", "error", a[1] + "の絵に選んだ素材が見つかりません。", "消した可能性があります。選び直してください。");
          else if (r.unused) add("V20", "error", a[1] + "の絵に「使わない」素材が選ばれています。", "「使わない」を外すか、別の絵を選んでください。");
        });
        if (!s.frames.first && !s.frames.last) add("V20", "error", "最初の絵も最後の絵も選ばれていません。", "どちらかを選ぶか、「使わない」に戻してください。");
      }
      if (frames === "strict") {
        const p = o.place;
        if (p && (!p.strict || p.strict.indexOf(M.v) === -1)) {
          add("V34", "error", p.l + " の " + M.l + " には、最初と最後の絵をそのまま使う機能がありません（または未確認です）。",
            p.strict ? p.strictName + " は " + p.strict.map(v => MODELS.find(m => m.v === v).l).join("・") + " で使えます。「似せる」の方式なら、この版でも使えます。" : "「似せる」の方式なら使えます。",
            { label: "「似せる」に変える", act: "framesSemantic" });
        }
        if (p && p.strictNeedsBoth && !(s.frames.first && s.frames.last)) {
          add("V34", "error", p.l + " の " + p.strictName + " では、最初と最後の絵が両方要ります。", "2枚とも選んでください。");
        } else if (s.frames.last && !s.frames.first) {
          add("V34", "error", "最後の絵だけを、そのまま使うことはできません。", "最初の絵も選ぶか、「似せる」に変えてください。", { label: "「似せる」に変える", act: "framesSemantic" });
        }
        const others = used.filter(r => r.id !== s.frames.first && r.id !== s.frames.last);
        if (others.length) {
          add("V34", "warn", "「ぴったり」の方式では、ほかの参照（" + others.slice(0, 3).map(label).join("・") + (others.length > 3 ? " など" : "") + "）を一緒に渡せません。",
            "ほかの参照も使いたいときは「似せる」にしてください。", { label: "「似せる」に変える", act: "framesSemantic" });
        }
      }
    }

    /* ============ 時刻が動画の外 ============ */
    dialogues.forEach(d => {
      const at = Number(d.at);
      if (d.at !== "" && d.at !== null && isFinite(at) && at >= dur) {
        add("V22", "error", "せりふ「" + d.text.trim().slice(0, 20) + "」の時刻（" + at + "秒）が、長さ " + dur + "秒の外です。", dur + "秒より前にしてください。");
      }
    });
    /* 同じ秒に2つ以上、または全部を読むと動画より長い。どちらも、このまま作ると声が重なるか途中で切れる */
    const times = dialogues.map(d => String(d.at === undefined || d.at === null ? "" : d.at).trim()).filter(Boolean).map(Number);
    if (dialogues.length && (times.some((t, i) => times.indexOf(t) !== i) || dialogues.reduce((a, d) => a + speechSeconds(d), 0) > dur)) {
      add("V37", "warn", "この長さ（" + dur + "秒）に、せりふが入りきらないかもしれません。",
        "声が重なったり、途中で切れたりしやすくなります。長さを延ばすか、せりふを減らしてください。" + (s.ui === "simple" ? "" : "同じ秒に2つ入っているときは、時刻をずらしてください。"));
    }
    used.forEach(r => {
      const at = keyAtOf(s, r);
      if (at !== "" && Number(at) > dur) add("V22", "error", label(r) + " の時刻（" + at + "秒）が、長さ " + dur + "秒の外です。");
    });

    /* ============ 音 ============ */
    if (!isEdit && s.audio.noBgm && (s.audio.music || "").trim()) {
      add("V33", "error", "「BGMなし」なのに、音楽の指定があります。", "曲をあとで載せるなら、音楽の指定を消してください。",
        { label: "音楽の指定を消す", act: "clearMusic" });
    }
    if (!isEdit && used.some(r => r.kind === "audio" && /音楽|曲|BGM|歌/i.test(r.uses || ""))) {
      if (s.audio.noBgm) {
        add("V33", "error", "「BGMなし」なのに、曲を参照に入れています。", "曲を聞かせたいなら「BGMなし」を外してください。",
          { label: "「BGMなし」を外す", act: "bgmOn" });
      }
      add("V33", "info", "参照に入れた曲は、そのまま流れるとは限りません。", "曲を正しく載せたいときは、映像だけを作って、編集で曲を合わせるのが確実です。");
    }
    if (dialogues.length) {
      const langs = Array.from(new Set(dialogues.map(d => d.lang)));
      if (langs.length > 1) {
        add("V8", "warn", "せりふの言語が混ざっています（" + langs.map(l => Builder.term(l, DIALOG_LANGS, "ja")).join("・") + "）。", "1本の中では、1つの言語にそろえるのが安全です。");
      }
      const unknown = langs.filter(l => !DIALOG_LANGS.some(x => x.en === l));
      if (unknown.length) {
        add("V8", "error", "せりふの言語「" + unknown.join("・") + "」は、公式の対応言語に入っていません。", "", { label: "日本語にする", act: "dialogLang" });
      }
    }
    if (mentionsSpeech(beatText) && !dialogues.length) {
      add("V19", "warn", "話している場面がありますが、せりふが決まっていません。",
        "言葉を決めないと、AIが勝手にせりふを作ります。" + (s.ui === "simple" ? "「かぎかっこ」で書き足すか、" : "せりふを足すか、") + "口の動き・間・反応だけで表してください。");
    }
    if (mentionsSinging(beatText + "\n" + s.meta.summary) && !isEdit) {
      add("V27", M.singing === "partial" ? "info" : "warn", "歌うカットがあります。" + M.l + " は、" + M.singingNote + "。", SINGING_ALTERNATIVES);
    }

    /* ============ 言葉 ============ */
    const allText = isEdit ? s.edit.changes.map(c => c.b).join("\n")
      : [s.meta.summary, s.opening, s.closing, beatText].join("\n");
    vagueWords(allText).forEach(v => add("V9", "warn", "「" + v.l + "」は、AIには伝わりにくい言葉です。", v.hint));
    beats.forEach((b, i) => {
      const acts = actionsIn(b.event);
      const sec = Number(b.sec) || 0;
      /* 公式の例文も10秒に動作3つほど。長いカットでは数を多めに許す */
      if (acts.length >= Math.max(3, Math.ceil(sec / 3) + 1)) {
        add("V10", "warn", "カット" + (i + 1) + "：" + sec + "秒に動きが" + acts.length + "つ入っています（" + acts.slice(0, 4).join("・") + (acts.length > 4 ? "…" : "") + "）。",
          "詰め込むと動きが飛びやすくなります。カットを分けるか、動きを減らしてください。");
      }
      if ((b.event || "").length > 200) add("V10", "warn", "カット" + (i + 1) + "：文が長めです（" + b.event.length + "字）。", "大事な動きが埋もれやすくなります。短くするか、カットを分けてください。");
    });
    if (onlyAbstractEmotion(allText)) {
      add("V11", "info", "気持ちの言葉だけで、体の様子が書かれていません。", "目・眉・呼吸・肩・口元など、見える変化に置き換えると、表情が伝わりやすくなります。");
    }
    if (!isEdit) mvPitfalls(allText).forEach(p => add("V35", "info", p.msg, p.hint));

    /* 画風と質感 */
    if (!isEdit && s.meta.style) {
      const odd = s.look.textures.filter(t => {
        const x = TEXTURES.find(y => y.en === t);
        return x && x.for && x.for.indexOf(s.meta.style) === -1;
      });
      if (odd.length) {
        add("V36", "warn", "画風「" + STYLES.find(x => x.v === s.meta.style).l + "」と合わない質感があります（" + odd.map(t => Builder.term(t, TEXTURES, "ja")).join("・") + "）。",
          "画風が途中で混ざることがあります。", { label: "合わない質感を外す", act: "dropTextures", arg: odd });
      }
    }

    /* ============ 変えないもの・分量 ============ */
    if (s.guards.avoid.length > 5) {
      add("V18", "warn", "「崩れを防ぐ言葉」が " + s.guards.avoid.length + "個あります。", "多いほど1つずつの効きが弱くなります。本当に困るもの3〜5個に絞ってください。");
    }
    if (!isEdit && !s.guards.avoid.length && !s.guards.locks.length) {
      add("V12", "info", "変えないものが1つも選ばれていません。", "「顔が途中で変わる」「細かい揺れ・ブレ」などを選んでおくと、崩れにくくなります。");
    }
    if (s.mode === "lv1" || s.mode === "lv2") {
      s.characters.forEach(c => {
        const n = [c.build, c.hair, c.face, c.wardrobe, c.props].filter(v => (v || "").trim()).length;
        if (n < 3) add("V16", "warn", c.label + " の見た目の特徴が " + n + "個だけです。", "3〜5個書いておくと、同じ人物に見えやすくなります。");
      });
    }
    const len = Builder.build(s, Builder.langOf(s)).length;
    if (len > 3500) add("V13", "info", "プロンプトが長めです（" + len + "字）。", "映像に関係のない説明を削ると、大事な指示が伝わりやすくなります。");

    /* ============ ストーリーボード・3Dの下書き ============ */
    used.filter(r => r.specialty === "storyboard").forEach(r => {
      const n = panelCount(r.sbPanels);
      if (!n) add("V24", "error", label(r) + "（ストーリーボード）に、各コマの役割が入っていません。", "1行に1コマずつ、そのコマで起きることを書いてください。");
      else if (n > REF_RULES.storyboardPanels) add("V24", "warn", label(r) + "（ストーリーボード）が " + n + "コマあります。", REF_RULES.storyboardPanels + "コマ以内が目安です（公式）。まとめるか、2枚に分けてください。");
      if (!(r.sbOrder || "").trim()) add("V24", "error", label(r) + "（ストーリーボード）に、読む順番が入っていません。", "「左上から右へ、上の段から下の段へ」のように書いてください。");
    });
    used.filter(r => r.specialty === "blockout-rough" || r.specialty === "blockout-fine").forEach(r => {
      if (!(r.boCarry || "").trim()) add("V25", "error", label(r) + "（3Dの下書き）に、引き継ぐ情報が入っていません。", "配置・動線・カメラの位置など、残したいものを書いてください。");
    });

    /* エラー → 注意 → 情報 の順に。上から直せばよいように */
    const rank = { error: 0, warn: 1, info: 2 };
    return out.map((x, i) => [x, i]).sort((a, b) => rank[a[0].level] - rank[b[0].level] || a[1] - b[1]).map(x => x[0]);
  }

  return { run: run };
})();
