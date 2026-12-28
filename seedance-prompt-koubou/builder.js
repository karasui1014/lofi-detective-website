/* ============================================================
   プロンプト組み立て
   state → Seedance（2.6・2.6 Flash・2.5・2.5 Flash）向けのプロンプト文字列

   節の順番は公式ガイドの「素材の役割 → 全体を一文で → 時刻ごとの中身 → 補足」。
   4つの版で書き方は同じ。版で変わるのは設定と上限だけなので、それは settings() と点検に任せる。

   長さ・比率・解像度・最初/最後のコマの渡し方などの「設定値」は
   本文に混ぜず、settings() で別に返す。
   ============================================================ */
"use strict";

const Builder = (function () {

  /* 節の見出し。かんたんモードは普段の言葉にする（中身は同じ） */
  const HEADS = {
    pro:    { refs: "素材参照", unused: "未使用素材", summary: "一文要約", chars: "登場人物", events: "ショット／時系列", look: "映像", audio: "音声", guards: "一貫性" },
    simple: { refs: "参考", unused: "使わない素材", summary: "内容", chars: "登場人物", events: "展開", look: "映像", audio: "音", guards: "固定" }
  };

  const HEADS_EN = { refs: "References", unused: "Unused assets", summary: "Summary", chars: "Characters", events: "Shots", look: "Visuals", audio: "Audio", guards: "Consistency" };
  const isEn = lang => lang === "en";
  const JA_CHAR = /[ぁ-んァ-ヶ一-龠々]/;
  /* このツールが用意した決まり文句は英語に、あなたが書いた文はそのまま */
  const tr = (v, lang) => { const t = bare(v); return isEn(lang) && Object.prototype.hasOwnProperty.call(JA_EN, t) ? JA_EN[t] : t; };
  /* 英語の文の終わり。日本語のまま残った文は「。」で終える */
  const stop = v => { const t = String(v || "").trim(); return !t ? "" : /[。．.！!？?」』]$/.test(t) ? t : t + (JA_CHAR.test(t.slice(-1)) ? "。" : "."); };
  const cap = v => v.charAt(0).toUpperCase() + v.slice(1);

  /* 語彙タグ（en値で保持）を表示用に変換 */
  function term(enValue, dict, lang) {
    const hit = dict.find(d => d.en === enValue);
    if (!hit) return enValue;
    return lang === "ja" ? hit.ja : hit.en;
  }
  function terms(list, dict, lang) {
    return (list || []).map(v => term(v, dict, lang)).join(isEn(lang) ? ", " : "、");
  }

  /* 参照素材のラベル（@Image 1 など）を種別ごとに採番 */
  function refLabel(refs, ref) {
    const idx = refs.filter(r => r.kind === ref.kind).indexOf(ref) + 1;
    const head = ref.kind === "image" ? "Image" : ref.kind === "video" ? "Video" : "Audio";
    return "@" + head + " " + idx;
  }
  function labelsOf(refs) {
    const map = new Map();
    refs.forEach(r => map.set(r.id, refLabel(refs, r)));
    return map;
  }
  function labelById(s, id) {
    const r = s.refs.find(x => x.id === id);
    return r ? refLabel(s.refs, r) : "";
  }

  /* ビートの開始・終了秒を計算 */
  function timeline(beats) {
    let cur = 0;
    return beats.map(b => {
      const start = cur;
      cur = Math.round((cur + (Number(b.sec) || 0)) * 100) / 100;
      return { beat: b, start: start, end: cur };
    });
  }

  function sentence(v) {
    const t = (v || "").trim();
    if (!t) return "";
    return /[。.！!？?」』]$/.test(t) ? t : t + "。";
  }
  const bare = v => String(v === undefined || v === null ? "" : v).trim().replace(/[。.]+$/, "");

  function styleOf(s) {
    return STYLES.find(x => x.v === s.meta.style) || STYLES[STYLES.length - 1];
  }

  /* 編集・延長の元になる動画。「使わない」にしたものは選ばない */
  function masterOf(s) {
    return s.refs.find(r => r.kind === "video" && !r.unused) || s.refs.find(r => r.kind === "video") || null;
  }

  /* 順番どおりのコマとして使う画像の範囲。from / to は @Image の番号 */
  function keyframeRange(s) {
    if (framesMode(s) !== "keyframes") return null;
    const imgs = s.refs.filter(r => r.kind === "image");
    if (!imgs.length) return { list: [], from: 0, to: 0 };
    const at = (id, dflt) => { const i = imgs.findIndex(r => r.id === id); return i === -1 ? dflt : i; };
    let a = at(s.frames.keyFrom, 0), b = at(s.frames.keyTo, imgs.length - 1);
    if (a > b) { const t = a; a = b; b = t; }
    return { list: imgs.slice(a, b + 1), from: a + 1, to: b + 1 };
  }

  /* ---------- 順番どおりのコマ（公式：プロンプトの最初の一文に書く） ---------- */
  function secKeyframes(s, lang) {
    const k = keyframeRange(s);
    if (!k || k.list.length < 2) return "";
    return "Use Images " + k.from + " to " + k.to + " in order as keyframes." + (isEn(lang) ? "" : "\n" +
      "@Image " + k.from + " から @Image " + k.to + " を、並べた順にコマとして通る。");
  }

  /* ---------- 素材参照 ----------
     skipId: 編集元・延長元など、別の節で書いた素材を除く。
     番号は常に全素材から数える（除いたせいで番号がずれないように）。 */
  function secRefs(s, skipId, H, lang) {
    const en = isEn(lang);
    const map = labelsOf(s.refs);
    const key = keyframeRange(s);
    const isKey = r => !!key && key.list.indexOf(r) !== -1;
    const mode = framesMode(s);
    const isFrame = r => mode !== "" && mode !== "keyframes" && (r.id === s.frames.first || r.id === s.frames.last);
    const used = s.refs.filter(r => r.id !== skipId && !r.unused);
    const unused = s.refs.filter(r => r.id !== skipId && r.unused);
    const rows = [];

    used.forEach(r => {
      const uses = bare(r.uses), not = bare(r.notUses);
      /* コマとして使う画像は、役目がほかの行で伝わっている */
      if ((isKey(r) || isFrame(r)) && !uses) return;
      const target = (r.boundTo || "").trim();
      if (en) {
        const who = target && target !== "全体" ? target + ": " : "", no = tr(r.notUses, lang);
        rows.push("Use " + map.get(r.id) + (uses ? " only as a reference for " + who + tr(r.uses, lang) : " as a reference" + (who ? " for " + target : "")) + "." + (no ? " Do not take its " + no + "." : ""));
        return;
      }
      let t = map.get(r.id) + " は、" + (target && target !== "全体" ? target + "の" : "");
      /* 役割が空でも、貼り付ける文に「未記入」のような作業用の言葉は入れない（空なのは点検で知らせる） */
      t = uses ? t + uses + "だけの参考。" : t.replace(/ は、$/, " を参考にする。");
      if (not) t += not + "は使わない。";
      rows.push(t);
    });

    /* 同一物グループ → 「1個だけ」宣言 */
    const groups = {};
    used.forEach(r => {
      const g = (r.groupTag || "").trim();
      if (g) (groups[g] = groups[g] || []).push(map.get(r.id));
    });
    Object.keys(groups).forEach(g => {
      if (groups[g].length < 2) return;
      if (en) { rows.push(groups[g].join(" and ") + " show the same single object (" + g + "). Only one " + g + " appears in the video."); return; }
      rows.push(groups[g].join(" と ") + " はどれも同じ「" + g + "」1個を写したもの。映像の中に " + g + " は1個だけ。");
    });

    /* 似せる方式の最初・最後のコマ */
    if (mode === "semantic") {
      const f = labelById(s, s.frames.first);
      const l = labelById(s, s.frames.last);
      if (f && l) rows.push(f + " is the first frame, and " + l + " is the last frame." + (en ? "" : " 最初と最後の構図をこの絵に合わせる。"));
      else if (f) rows.push(f + " is the first frame." + (en ? "" : " 最初の構図をこの絵に合わせる。"));
      else if (l) rows.push(l + " is the last frame." + (en ? "" : " 最後の構図をこの絵に合わせる。"));
    }
    used.forEach(r => {
      const at = bare(keyAtOf(s, r));
      if (at !== "") rows.push(en ? "Use " + map.get(r.id) + " as the reference image at " + at + "s." : map.get(r.id) + " を " + at + "秒の時点の画として参照する。");
    });

    /* ストーリーボード：読み順＋各コマの役割を列挙する */
    used.filter(r => r.specialty === "storyboard").forEach(r => {
      const order = (r.sbOrder || "").trim();
      const panels = String(r.sbPanels || "").split("\n").map(x => x.trim()).filter(Boolean);
      if (en) {
        rows.push(map.get(r.id) + " is a storyboard." + (order ? " Reading order: " + stop(order) : ""));
        if (panels.length) rows.push("Panels: " + panels.map((p, i) => (i + 1) + ") " + p).join(", "));
        return;
      }
      rows.push(map.get(r.id) + " はストーリーボード。" + (order ? "読み順: " + order + "。" : ""));
      if (panels.length) rows.push("各コマの役割: " + panels.map((p, i) => (i + 1) + ") " + p).join("、"));
    });

    /* 3Dブロックアウト：引き継ぐ情報と捨てる見た目を分けて明示する */
    used.filter(r => r.specialty === "blockout-rough" || r.specialty === "blockout-fine").forEach(r => {
      const kindName = r.specialty === "blockout-rough" ? "粗い3Dブロックアウト" : "精細な3Dブロックアウト";
      const carry = bare(r.boCarry);
      if (en) {
        rows.push(map.get(r.id) + " is a " + (r.specialty === "blockout-rough" ? "rough" : "detailed") + " 3D blockout." + (carry ? " Keep: " + stop(tr(carry, lang)) : "") +
          " Replace its appearance (" + tr(bare(r.boDiscard) || "白模型の質感・色・素材", lang) + ") with " + styleOf(s).skinEn + ".");
        return;
      }
      let t = map.get(r.id) + " は" + kindName + "。";
      if (carry) t += "引き継ぐ情報: " + carry + "。";
      t += "見た目（" + (bare(r.boDiscard) || "白模型の質感・色・素材") + "）は捨てて、" + styleOf(s).skin + "に置き換える。";
      rows.push(t);
    });

    let out = rows.length ? "[" + H.refs + "]\n" + rows.join("\n") : "";
    if (unused.length) {
      const line = "[" + H.unused + "]\n" + (en ? "Do not use " + unused.map(r => map.get(r.id)).join(", ") + "." : unused.map(r => map.get(r.id)).join("、") + " は今回使わない。");
      out = out ? out + "\n\n" + line : line;
    }
    return out;
  }

  /* ---------- 一文要約（画風 → 主役・場所・出来事 → 質感 → カメラ） ---------- */
  function secSummary(s, lang, H) {
    const rows = [];
    const st = styleOf(s);
    if (st.lead) rows.push(lang === "ja" ? st.lead.ja + "。" : st.lead.en + ".");
    const en = isEn(lang);
    const body = en && s.source === "simple" ? simpleSummary(s.simple, parseScript(s.simple.script), "en") : en ? stop(s.meta.summary) : sentence(s.meta.summary);
    if (body) rows.push(body);

    const purpose = (s.meta.purpose || "").trim();
    const tex = terms(s.look.textures, TEXTURES, lang);
    const look = [];
    /* 「MV」と書くと音楽まで作ろうとすることがあるので、BGMなしのときは書かない */
    if (purpose && !(s.audio.noBgm && /MV|ＭＶ|音楽|ミュージック/i.test(purpose))) look.push(en ? "Made for a " + tr(purpose, lang) : /(?:映像|動画)$/.test(purpose) ? purpose : purpose + "向けの映像");
    if (tex) look.push((en ? "Texture: " : "質感は ") + tex);
    if (look.length) rows.push(en ? look.map(stop).join(" ") : look.join("。") + "。");

    const cam = [];
    const a = s.look.startSize && term(s.look.startSize, SHOT_SIZES, lang);
    const b = s.look.endSize && term(s.look.endSize, SHOT_SIZES, lang);
    if (en) {
      if (a || b) cam.push(a && b && a !== b ? "from a " + a + " to a " + b : a || b);
      if (s.look.height) cam.push(term(s.look.height, CAMERA_HEIGHTS, lang));
      if (s.look.pace) cam.push(term(s.look.pace, PACES, lang) + " pace");
      if (cam.length) rows.push("Framing: " + cam.join(", ") + ".");
      return rows.length ? "[" + H.summary + "]\n" + rows.join("\n") : "";
    }
    if (a && b && a !== b) cam.push("画角は " + a + " から " + b + " へ");
    else if (a || b) cam.push("画角は " + (a || b));
    if (s.look.height) cam.push("カメラの高さは " + term(s.look.height, CAMERA_HEIGHTS, lang));
    if (s.look.pace) cam.push("テンポは " + term(s.look.pace, PACES, lang));
    if (cam.length) rows.push(cam.join("、") + "。");

    return rows.length ? "[" + H.summary + "]\n" + rows.join("\n") : "";
  }

  function secCharacters(s, H, lang) {
    const rows = s.characters.map(c => {
      const anchors = [c.build, c.hair, c.face, c.wardrobe, c.props].map(bare).filter(Boolean);
      return !anchors.length ? null : isEn(lang) ? c.label + " = " + stop(anchors.join(", ")) : c.label + " ＝ " + anchors.join("、") + "。";
    }).filter(Boolean);
    if (!rows.length) return "";
    return "[" + H.chars + "]\n" + rows.join("\n") + (isEn(lang) ? "\nThey look exactly like this in every shot." : "\nどのカットでも、この見た目のまま。");
  }

  /* ---------- ショット／時系列 ---------- */
  function secEvents(s, lang, title, beats) {
    const useTime = !!s.output.timestamps;
    const rows = timeline(beats).map((t, i) => {
      const head = useTime ? t.start + "-" + t.end + "s: " : "Shot " + (i + 1) + ": ";
      let body = isEn(lang) ? stop(t.beat.event) : sentence(t.beat.event);
      if (isEn(lang)) { if (t.beat.move) body += (body ? " " : "") + "Camera: " + term(t.beat.move, CAMERA_MOVES, lang) + "."; }
      else if (t.beat.move) body += "カメラは " + term(t.beat.move, CAMERA_MOVES, lang) + "。";
      return body ? head + body : "";
    }).filter(Boolean);
    return rows.length ? "[" + title + "]\n" + rows.join("\n") : "";
  }

  /* ---------- 映像 ---------- */
  function secLook(s, lang, H) {
    const rows = [];
    const en = isEn(lang);
    if (s.look.lighting.length) rows.push((en ? "Lighting: " : "光は ") + terms(s.look.lighting, LIGHTING, lang));
    if (s.look.colors.length) rows.push((en ? "Colors: " : "色は ") + terms(s.look.colors, COLORS, lang));
    const one = "カメラの動きは1ショットにつき1つだけ";
    if (s.beats.length > 1 && s.beats.some(b => b.move && b.move !== "locked-off") && s.guards.locks.indexOf(one) === -1) rows.push(tr(one, lang));
    return rows.length ? "[" + H.look + "]\n" + (en ? rows.map(stop).join(" ") : rows.join("。") + "。") : "";
  }

  /* ---------- 音声 ---------- */
  function sfxRows(beats, sym, lang) {
    return timeline(beats).filter(t => (t.beat.sfx || "").trim()).map(t => {
      const sfx = t.beat.sfx.trim();
      return sym ? "<" + sfx + "> at " + t.start + "s" : isEn(lang) ? "Sound effect at " + t.start + "s: " + sfx : "効果音: " + sfx + "（" + t.start + "秒）";
    });
  }

  /* 画面の外の声。口を動かす人がいないことを、はっきり伝える */
  const offScreen = d => /^(?:ナレーション|ナレーター|語り|語り手|声だけ|narrat)/i.test(String(d.speaker || "").trim());
  function dialogueRow(d, sym, outLang) {
    const lg = d.lang || "Japanese";
    const text = d.text.trim();
    const who = offScreen(d) ? ((sym && outLang !== "ja") || isEn(outLang) ? "an off-screen narrator" : "画面の外の語り手") : (d.speaker || "").trim();
    const has = d.at !== "" && d.at !== null && d.at !== undefined;
    if (!sym && isEn(outLang)) return "Dialogue (" + [has ? "at " + d.at + "s" : "", "in " + lg, who, d.manner || ""].filter(Boolean).join(", ") + "): 「" + text + "」";
    if (!sym) {
      const mn = d.manner ? term(d.manner, DIALOG_MANNERS, "ja") : "";
      const lang = term(lg, DIALOG_LANGS, "ja");
      return "せりふ（" + [has ? d.at + "秒" : "", lang, who, mn].filter(Boolean).join("・") + "）「" + text + "」";
    }
    /* 公式：中国語以外のせりふは、言葉の前に言語を書く。{ } の中が読み上げる文 */
    if (outLang === "ja") {
      return (has ? d.at + "秒、" : "") + (who ? who + "が" : "") + term(lg, DIALOG_LANGS, "ja") + "で" + (d.manner ? term(d.manner, DIALOG_MANNERS, "ja") : "") + "話す: {" + text + "}";
    }
    let verb = "says";
    if (d.manner === "shouting") verb = "shouts";
    else if (d.manner === "whispering") verb = "whispers";
    else if (d.manner) verb = "says " + d.manner;
    return "In " + lg + (has ? ", at " + d.at + "s" : "") + ", " + (who || "the character") + " " + verb + ": {" + text + "}";
  }

  /* 「BGMなし」など。打ち消しが効くと公式に書かれているのは、字幕と音だけ */
  function quietRow(s, lang, hasDialogue) {
    const A = s.audio;
    const caps = (A.captions || "").trim();
    const ja = [], en = [];
    if (A.noBgm) {
      en.push(hasDialogue ? "No BGM; generate only dialogue, environmental sounds and action sounds."
                          : "No BGM; generate only environmental sounds and action sounds.");
      ja.push("BGMなし。入れる音は" + (hasDialogue ? "せりふと" : "") + "環境音と動作の音だけ。");
    }
    if (A.noNarration && !A.dialogues.some(d => (d.text || "").trim() && offScreen(d))) { en.push("No narration."); ja.push("ナレーションなし。"); }
    if (A.noSubs) {
      en.push(caps ? "No subtitles except the text specified above." : "No subtitles.");
      ja.push(caps ? "上に書いた文字のほかに字幕を出さない。" : "字幕なし。");
    }
    return lang === "ja" ? ja.join("") : en.join(" ");
  }

  function secAudio(s, lang, H) {
    const A = s.audio;
    const sym = !!s.output.symbols;
    const rows = [];

    const amb = (A.ambience || "").split(/[、,\n]/).map(v => v.trim()).filter(Boolean);
    if (amb.length) rows.push(sym ? amb.map(v => "<" + v + ">").join(" ") : (isEn(lang) ? "Ambient sound: " : "環境音: ") + amb.join(isEn(lang) ? ", " : "、"));
    rows.push(...sfxRows(s.beats, sym, lang));
    if ((A.music || "").trim()) rows.push(sym ? "(" + A.music.trim() + ")" : (isEn(lang) ? "Music: " : "音楽: ") + A.music.trim());

    const dlg = A.dialogues.filter(d => (d.text || "").trim());
    dlg.forEach(d => rows.push(dialogueRow(d, sym, lang)));
    (A.captions || "").split(/\n/).map(v => v.trim()).filter(Boolean)
      .forEach(c => rows.push(sym ? "【" + c + "】" : (isEn(lang) ? "On-screen text: " : "字幕: ") + c));

    const quiet = quietRow(s, lang, dlg.length > 0);
    if (quiet) rows.push(quiet);
    return rows.length ? "[" + H.audio + "]\n" + rows.join("\n") : "";
  }

  /* ---------- 変えないもの・崩れを防ぐ言葉（こうあってほしい姿で書く） ---------- */
  const LOCK_CLASH = [
    { lock: /色味|明るさ/, ask: /時間帯|光|明る|暗|色味|背景|場所|空|昼|夜|夕|朝|天気|天候|雨|雪/ },
    { lock: /時間帯|天候/, ask: /時間帯|昼|夜|夕|朝|天気|天候|雨|雪|晴/ },
    { lock: /背景|場所/,   ask: /背景|場所|舞台|景色/ },
    { lock: /衣装/,       ask: /衣装|服|上着|シャツ|スカート|ドレス|コート|制服|着物/ },
    { lock: /小道具/,     ask: /小道具|消す|足す|ギター|帽子|傘|本|花/ }
  ];
  function secGuards(s, lang, H, noStyle) {
    /* 「時間帯を変える」と「色味と明るさを変えない」のように、頼む変更とぶつかる固定は外す */
    const asked = s.mode === "edit" ? s.edit.changes.map(c => c.a + " " + c.b).join(" ") : "";
    const clash = l => asked && LOCK_CLASH.some(x => x.lock.test(l) && x.ask.test(asked));
    const rows = s.guards.locks.filter(l => !clash(l)).map(l => isEn(lang) ? stop(tr(l, lang)) : sentence(l));
    const st = styleOf(s);
    if (st.keep && !noStyle) rows.push(lang === "ja" ? st.keep.ja + "。" : st.keep.en + ".");
    const pos = s.guards.avoid.map(v => {
      const t = AVOID_TAGS.find(a => a.en === v);
      return t ? t.pos[lang === "ja" ? "ja" : "en"] : v;
    });
    if (pos.length) {
      const line = pos.join(lang === "ja" ? "、" : ", ");
      rows.push(lang === "ja" ? line + "。" : line.charAt(0).toUpperCase() + line.slice(1) + ".");
    }
    return rows.length ? "[" + H.guards + "]\n" + rows.join("\n") : "";
  }

  /* ============================================================
     編集
     公式の条件：編集だと分かる言葉（edit the video / add / remove / replace / change）を入れる。
     変え方は「A を B に」。書いていない部分は変えない、と言い切る。
     ============================================================ */
  function changeRow(c, lang) {
    const en = isEn(lang), a = tr(c.a, lang), b = tr(c.b, lang);
    if (!a && !b) return "";
    const from = bare(c.from), to = bare(c.to);
    const head = from !== "" && to !== "" ? from + "-" + to + "s: " : from !== "" ? "From " + from + "s: " : to !== "" ? "0-" + to + "s: " : "";
    if (en) {
      if (c.kind === "replace") return head + stop("Replace " + a + (b ? " with " + b : ""));
      if (c.kind === "change") return head + stop("Change " + a + (b ? " to: " + b : ""));
      if (c.kind === "add") return head + stop("Add " + (b || "(not specified)") + (a ? " to " + a : ""));
      if (c.kind === "remove") return head + stop("Remove " + a);
      return head + "Modify: " + stop(a);
    }
    if (c.kind === "replace") return head + "Replace: " + a + (b ? " を、" + b + " に入れ替える。" : " を入れ替える。");
    if (c.kind === "change") return head + "Change: " + a + (b ? " を、" + b + " に変える。" : " を変える。");
    if (c.kind === "add") return head + "Add: " + (a ? a + " に、" : "") + (b || "（足すもの未記入）") + " を足す。";
    if (c.kind === "remove") return head + "Remove: " + a + " を消す。";
    return head + "Modify: " + sentence(a);
  }

  function buildEdit(s, lang, H) {
    const src = masterOf(s);
    const label = src ? refLabel(s.refs, src) : "@Video 1";
    const parts = [];
    const en = isEn(lang);
    parts.push((en ? "[Edit task]" : "[編集指示]") + "\nThis is a video editing task. Edit the video " + label +
      " and change only what is listed below. Keep everything else unchanged." + (en ? "" : "\n" +
      label + " の、下に書いた所だけを変える。書いていない部分（構図・タイミング・画風）はそのまま。"));
    const keep = bare(s.edit.keep);
    if (keep) parts.push(en ? "Keep as is: " + stop(keep) : "そのまま維持するもの: " + keep + "。");
    parts.push(secRefs(s, src ? src.id : null, H, lang));
    const rows = s.edit.changes.map(c => changeRow(c, lang)).filter(Boolean);
    if (rows.length) parts.push((en ? "[Changes]" : "[変更内容]") + "\n" + rows.join("\n"));
    /* 映像を足す・替えるときだけ。音や字幕を消すだけの編集には要らない */
    if (s.edit.changes.some(c => c.kind !== "remove" && (bare(c.a) || bare(c.b)))) {
      parts.push(en ? "Blend the changed parts into the original lighting, lens and style." : "変えた部分も、元の動画の光・レンズ・画風になじませる。");
    }
    /* 画風の言い切りは入れない（元の動画の絵柄を変えてしまうため） */
    parts.push(secGuards(s, lang, H, true));
    return parts.filter(Boolean).join("\n\n");
  }

  /* ============================================================
     延長
     公式の条件：extend / continue などの言葉を入れる。
     「前方・後方」や forward / backward は読み手によって向きが割れるので、
     「終わりから続ける」「始まりより前の N 秒」と言い切る。
     保存データの値は backward＝続き、forward＝前の場面（8月から同じ）。
     ============================================================ */
  function extendHead(s, label, sec, onlyAfter, lang) {
    const before = !onlyAfter && s.extend.direction === "forward";
    const b = sentence(s.extend.boundary);
    if (isEn(lang)) return ["[Extend task]",
      before ? "Extend the video backward: generate the " + sec + " seconds that come right before the start of " + label + ". The last frame must connect to the first frame of " + label + "."
             : "Extend the video: continue from the end of " + label + ", starting from its last frame.",
      "Keep the same people, location, style and lighting as " + label + "."].concat(b && !onlyAfter ? ["State at the join: " + stop(s.extend.boundary)] : []).join("\n");
    const rows = [
      "[延長指示]",
      before ? "Extend the video backward: generate the " + sec + " seconds that come right before the start of " + label + "."
             : "Extend the video: continue from the end of " + label + ".",
      before ? label + " の始まりより前の場面を作り、最後のコマが " + label + " の最初のコマにつながるようにする。"
             : label + " の最後のコマから、そのまま続きを作る。",
      "人物・場所・画風・光は " + label + " と同じ。"
    ];
    if (b && !onlyAfter) rows.push("つなぎ目の状態: " + b);
    return rows.join("\n");
  }

  /* ---------- 2段階（編集 → 延長）の2本目。必ず「続き」になる ---------- */
  function twoStage(s) {
    return s.mode === "edit" && !!s.edit.thenExtend;
  }
  function buildStage2(s, lang) {
    lang = lang || "mix";
    const en = isEn(lang), H = en ? HEADS_EN : HEADS.pro;
    const src = masterOf(s);
    const label = src ? refLabel(s.refs, src) : "@Video 1";
    return [
      extendHead(s, label, s.stage2.duration, true, lang),
      secRefs(s, src ? src.id : null, H, lang),
      secEvents(s, lang, en ? "Shots of the extended part" : "延長部分のショット／時系列", s.stage2.beats),
      (en ? "[Audio]\n" : "[音声]\n") + sfxRows(s.stage2.beats, !!s.output.symbols, lang)
        .concat([quietRow(s, lang, false), en ? "Match the ambient sound and voices of the original video." : "環境音・声の質感は元の動画に合わせる。"]).filter(Boolean).join("\n"),
      secGuards(s, lang, H, true)
    ].filter(p => p && p.trim()).join("\n\n");
  }

  /* ============================================================
     本体
     ============================================================ */
  function build(s, lang) {
    lang = lang || "mix";
    const simple = s.ui === "simple" && s.source === "simple";
    const en = isEn(lang), H = en ? HEADS_EN : simple ? HEADS.simple : HEADS.pro;
    if (s.mode === "edit") return buildEdit(s, lang, H);

    const extend = s.mode === "extend";
    const src = extend ? masterOf(s) : null;
    const opening = extend ? "" : (s.opening || "").trim();
    const closing = extend ? "" : (s.closing || "").trim();

    return [
      secKeyframes(s, lang),
      extend ? extendHead(s, src ? refLabel(s.refs, src) : "@Video 1", s.meta.duration, false, lang) : "",
      secRefs(s, src ? src.id : null, H, lang),
      secSummary(s, lang, H),
      secCharacters(s, H, lang),
      opening ? (en ? "[Opening state]\n" + stop(opening) : "[最初の状態]\n" + sentence(opening)) : "",
      secEvents(s, lang, extend ? (en ? "Shots of the extended part" : "延長部分のショット／時系列") : H.events, s.beats),
      closing ? (en ? "[Closing state]\n" + stop(closing) : "[最後の状態]\n" + sentence(closing)) : "",
      secLook(s, lang, H),
      secAudio(s, lang, H),
      secGuards(s, lang, H)
    ].filter(p => p && p.trim()).join("\n\n");
  }

  /* 選んだことば。前の作品には項目が無いので、これまでの形にする */
  const langOf = s => (PROMPT_LANGS.some(x => x.v === (s.output || {}).lang) ? s.output.lang : "mix");
  /* せりふ { } 「 」と画面の文字【 】のほかに、日本語が残っているか */
  const hasJapanese = text => JA_CHAR.test(String(text).replace(/\{[^{}]*\}|【[^】]*】|「[^」]*」/g, ""));
  /* 書いた文を英語にしてもらうための頼む文。このツールからは送らず、コピーして貼ってもらう */
  function askEnglish(text) {
    return ["次は、動画を作るAIに渡すプロンプトです。日本語の部分だけを、自然な英語に直してください。",
      "- { } と「 」の中（せりふ）、【 】の中（画面に出す文字）は、1文字も変えない",
      "- @Image 1 などの番号、0-5s: などの時刻、[ ] の見出し、行の並びは変えない",
      "- 人の呼び名は、同じ人にはいつも同じ英語を使う",
      "- 中身を足したり、減らしたりしない",
      "- 直した全文だけを、``` で囲んで返す", "", text].join("\n");
  }

  /* ============================================================
     生成する画面での設定（本文とは分けて出す）
     ============================================================ */
  function settings(s) {
    const o = optionsFor(s);
    const p = o.place;
    const edit = s.mode === "edit", extend = s.mode === "extend";
    const strict = framesMode(s) === "strict";
    const rows = ["版: " + o.model.l];
    if (p) rows.push("場所: " + p.l);

    rows.push(edit ? "長さ: 自動（元の動画と同じになる）" : "長さ: " + s.meta.duration + "秒");
    if (edit || extend) rows.push("比率: 自動（元の動画と同じになる）");
    else if (strict) rows.push("比率: 自動（最初の絵と同じになる）");
    else rows.push("比率: " + (s.meta.aspect === "auto" ? "自動（素材に合わせる）" : s.meta.aspect));
    rows.push("解像度: " + s.meta.resolution);

    if (strict) {
      const f = labelById(s, s.frames.first), l = labelById(s, s.frames.last);
      const how = p && p.api ? [" を content.role=first_frame で渡す", " を content.role=last_frame で渡す"]
        : [" を「最初のフレーム」の欄に入れる", " を「最後のフレーム」の欄に入れる"];
      if (p && p.strictName && !p.api) rows.push("使う機能: " + p.strictName);
      if (f) rows.push("最初の絵: " + f + how[0]);
      if (l) rows.push("最後の絵: " + l + how[1]);
      if (f && l) rows.push("※ 最初と最後の絵は、縦横の比率をそろえる（違うと引き伸ばされる）");
    }
    if (p && p.api && edit) rows.push("API: omni_reference_task_type=edit／ratio=adaptive／duration=-1");
    if (p && p.api && extend) rows.push("API: omni_reference_task_type=extend／ratio=adaptive");
    if (edit || extend) rows.push("書き出し形式: 選べるなら mov（色と音のつながりが保たれやすい）");
    if (p && p.audioToggle && s.audio.noBgm && !edit && !s.audio.dialogues.some(d => (d.text || "").trim())) {
      rows.push("音: 曲だけを載せるなら、音声の生成をオフにしてもよい");
    }
    if (o.placeNote) rows.push("※ " + o.placeNote);

    /* どのファイルを何番に入れるか。順番を間違えると別の絵が参照されてしまう */
    if (s.refs.length) {
      rows.push("", "素材を入れる順番");
      s.refs.forEach(r => {
        const what = [r.fileName, (r.uses || "").trim() || (r.specialty === "storyboard" ? "ストーリーボード" : "")].filter(Boolean).join("／");
        rows.push(refLabel(s.refs, r) + (what ? ": " + what : "") + (r.unused ? "（今回は使わない）" : ""));
      });
    }

    if (twoStage(s)) {
      rows.push("", "プロンプト2（延長）の設定");
      rows.push("元の動画: プロンプト1でできた動画を " + (masterOf(s) ? refLabel(s.refs, masterOf(s)) : "@Video 1") + " に入れる");
      rows.push("長さ: " + s.stage2.duration + "秒");
      rows.push("比率: 自動（元の動画と同じになる）");
    }
    return "生成する画面での設定\n" + rows.join("\n");
  }

  return { build, buildStage2, twoStage, settings, timeline, labelsOf, refLabel, labelById, masterOf, keyframeRange, styleOf, term, langOf, hasJapanese, askEnglish };
})();
