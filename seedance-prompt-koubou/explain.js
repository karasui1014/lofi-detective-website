/* ============================================================
   シーダンス2.5 プロンプト工房 ── できたプロンプトの日本語の説明

   貼るための文には英語が混ざり、記号も多い。
   「自分の頼みたいことが、ちゃんと入っているか」を日本語で確かめられるように、
   同じ中身を読みやすい形で出す。貼るための文ではない。
   返すもの：[{ head, rows:[文字] } | { head, cuts:[{ time, text, notes:[文字] }] }]
   ============================================================ */
"use strict";

const Explain = (function () {
  const T = (v, dict) => Builder.term(v, dict, "ja");
  const dot = v => { const t = String(v || "").trim(); return !t ? "" : /[。！？!?」』]$/.test(t) ? t : t + "。"; };
  const list = (values, dict) => (values || []).map(v => T(v, dict)).join("・");
  const has = d => (d.text || "").trim();
  const timed = d => d.at !== "" && d.at !== null && d.at !== undefined && isFinite(Number(d.at));
  const said = d => "せりふ：" + (d.speaker || "").trim() + "「" + d.text.trim() + "」";

  function cutsOf(beats, dialogues) {
    return Builder.timeline(beats).filter(t => (t.beat.event || "").trim()).map(t => {
      const notes = [];
      if (t.beat.move) notes.push("カメラ：" + T(t.beat.move, CAMERA_MOVES));
      if ((t.beat.sfx || "").trim()) notes.push("音：" + t.beat.sfx.trim());
      (dialogues || []).filter(d => has(d) && timed(d) && Number(d.at) >= t.start && Number(d.at) < t.end).forEach(d => notes.push(said(d)));
      return { time: t.start + "〜" + t.end + "秒", text: dot(t.beat.event), notes };
    });
  }

  function refRows(s) {
    const master = s.mode === "edit" || s.mode === "extend" ? Builder.masterOf(s) : null;
    return s.refs.map(r => {
      const name = Builder.refLabel(s.refs, r) + (r.fileName ? "（" + r.fileName + "）" : "") + "：";
      if (r.unused) return name + "今回は使わない";
      if (master && r.id === master.id) return name + (s.mode === "edit" ? "直す" : "伸ばす") + "元の動画";
      const uses = (r.uses || "").trim(), not = (r.notUses || "").trim(), who = (r.boundTo || "").trim();
      const ends = s.frames.mode === "semantic" || s.frames.mode === "strict";
      const frame = ends && r.id === s.frames.first ? "最初の絵" : ends && r.id === s.frames.last ? "最後の絵" : "";
      if (!frame && !uses) return name + (s.frames.mode === "keyframes" && r.kind === "image" ? "順番に通るコマ" : "使いみちが、まだ決まっていません");
      return name + [frame, uses ? (who && who !== "全体" ? who + "の" : "") + uses + "の見本" : "", not ? not + "はまねしない" : ""].filter(Boolean).join("。");
    });
  }

  function editRow(c) {
    const a = (c.a || "").trim(), b = (c.b || "").trim();
    if (!a && !b) return "";
    const f = String(c.from === undefined ? "" : c.from).trim(), t = String(c.to === undefined ? "" : c.to).trim();
    const when = f !== "" && t !== "" ? f + "〜" + t + "秒だけ：" : f !== "" ? f + "秒から：" : t !== "" ? t + "秒まで：" : "";
    if (c.kind === "replace") return when + (b ? a + " を、" + b + " に入れ替える" : a + " を入れ替える（何にするかが未記入）");
    if (c.kind === "change") return when + (b ? a + " を、" + b + " に変える" : a + " を変える（どう変えるかが未記入）");
    if (c.kind === "add") return when + (a ? a + " に、" : "") + (b || "（足すものが未記入）") + " を足す";
    if (c.kind === "remove") return when + a + " を消す";
    return when + a;
  }

  function sections(s) {
    const out = [];
    const put = (head, rows) => { const r = rows.filter(Boolean); if (r.length) out.push({ head, rows: r }); };
    const edit = s.mode === "edit", extend = s.mode === "extend";
    const o = optionsFor(s), st = Builder.styleOf(s);
    const size = edit || extend ? "元の動画と同じ画面比" : s.frames.mode === "strict" ? "最初の絵と同じ画面比" : s.meta.aspect === "auto" ? "画面比はおまかせ" : s.meta.aspect;

    put(edit ? "どう直すか" : extend ? "どう伸ばすか" : "どんな動画か", [
      [o.model.l, edit ? "元の動画と同じ長さ" : s.meta.duration + "秒", size, s.meta.resolution, !edit && s.meta.style ? st.l : ""].filter(Boolean).join("・"),
      extend ? (s.extend.direction === "forward" ? "元の動画が始まる前の " + s.meta.duration + "秒を作る。" : "元の動画の終わりから、続きを " + s.meta.duration + "秒作る。") : "",
      extend && (s.extend.boundary || "").trim() ? "つなぎ目：" + dot(s.extend.boundary) : "",
      edit ? "" : dot(s.meta.summary)
    ]);
    if (edit) {
      put("変えるところ", s.edit.changes.map(editRow));
      put("変えないところ", [(s.edit.keep || "").trim() ? "とくに：" + s.edit.keep.trim() : "", "上に書いていないところは、元のまま残すように頼みます。"]);
    }

    put("人物", s.characters.map(c => {
      const a = [c.build, c.hair, c.face, c.wardrobe, c.props].map(v => (v || "").trim()).filter(Boolean);
      return a.length ? c.label + "：" + a.join("、") : "";
    }));
    put("見本に渡す素材", refRows(s));
    const key = Builder.keyframeRange(s);
    if (key && key.list.length > 1 && !edit && !extend) put("コマの順番", ["@Image " + key.from + " から @Image " + key.to + " までを、順番に通る。"]);

    if (!edit) {
      if ((s.opening || "").trim() && !extend) put("始まりの画", [dot(s.opening)]);
      const cuts = cutsOf(s.beats, s.audio.dialogues);
      if (cuts.length) out.push({ head: extend ? "伸ばした部分で起きること" : "時間の流れ", cuts });
      if ((s.closing || "").trim() && !extend) put("終わりの画", [dot(s.closing)]);

      const L = s.look, a = L.startSize && T(L.startSize, SHOT_SIZES), b = L.endSize && T(L.endSize, SHOT_SIZES);
      put("見た目", [
        L.lighting.length ? "光：" + list(L.lighting, LIGHTING) : "",
        L.colors.length ? "色：" + list(L.colors, COLORS) : "",
        L.textures.length ? "質感：" + list(L.textures, TEXTURES) : "",
        a && b && a !== b ? "映す広さ：" + a + "から" + b + "へ" : a || b ? "映す広さ：" + (a || b) : "",
        L.height ? "カメラの高さ：" + T(L.height, CAMERA_HEIGHTS) : "",
        L.pace ? "テンポ：" + T(L.pace, PACES) : ""
      ]);

      const A = s.audio, caps = (A.captions || "").trim();
      put("音と文字", [
        (A.ambience || "").trim() ? "まわりの音：" + A.ambience.trim() : "",
        (A.music || "").trim() ? "音楽：" + A.music.trim() : ""
      ].concat(A.dialogues.filter(d => has(d) && !timed(d)).map(said), [
        caps ? "画面に出す文字：" + caps.split(/\n/).filter(Boolean).join(" ／ ") : "",
        [A.noBgm ? "BGMは入れない" : "", A.noNarration ? "ナレーションは入れない" : "", A.noSubs ? (caps ? "そのほかの字幕は出さない" : "字幕は出さない") : ""].filter(Boolean).join("・")
      ]));
    } else if (Builder.twoStage(s)) {
      const cuts = cutsOf(s.stage2.beats, []);
      if (cuts.length) out.push({ head: "2本目（続きの " + s.stage2.duration + "秒）で起きること", cuts });
    }
    put("変わらないように頼むこと", s.guards.locks.map(dot).concat(s.guards.avoid.length
      ? ["安定させる言葉：" + s.guards.avoid.map(v => { const t = AVOID_TAGS.find(x => x.en === v); return t ? t.pos.ja : v; }).join("・")] : []));
    return out;
  }

  return { sections };
})();
