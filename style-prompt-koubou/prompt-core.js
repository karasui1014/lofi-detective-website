/* ============================================================
   組み立ての中身（画面にはさわらない）
   ============================================================
   選んだもの（sel）と data.js の DB を受け取り、次を返す。
     ・スタイル欄の文（タグ版・文章版）　・除外欄　・設定　・ぶつかっている所と直し方
   AI は使わない。同じ選び方なら、いつも同じ答えになる。

   約束：
     1. 辞典から足した英語（extras）は、1文字も変えずに出す。
     2. 「おまかせ」で足す言葉は、利用者が選んだものとぶつかるなら足さない。
     3. 使わなかった言葉は、黙って捨てずに notes で知らせる。 */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const W = node ? require("./prompt-words.js") : root.KOUBOU_WORDS;

  /* ---------- 小さな道具 ---------- */
  const byId = (list, id) => list.find(x => x.id === id);
  const low = s => String(s || "").toLowerCase().trim();
  const uniq = list => [...new Set(list)];
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const shortLabel = s => String(s || "").replace(/\s*[（(].*?[)）]\s*$/, "");
  const joinAnd = l => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
  const upperFirst = s => s.charAt(0).toUpperCase() + s.slice(1);
  /** a / an。綴りではなく音で決まるものだけ、例外にする */
  const article = w => (/^(eu|uni|one\b)/i.test(w) ? "a" : /^(edm|r&b|fm|lp|8|11|18)/i.test(w) || /^[aeiou]/i.test(w) ? "an" : "a");
  /** 文章版で楽器を並べるときの冠詞。「grand piano」のような楽器名には付けず、数えられるものだけに付ける */
  const counted = t => (/\b(trio|sequence|bassline|melody|section|beat|machine|kick|choir|skank|lead|box)$/i.test(t) ? `${article(t)} ${t}` : t);
  /** カンマで分ける。ただし、かっこの中のカンマでは分けない */
  function splitPieces(text) {
    const out = []; let depth = 0, cur = "";
    for (const c of String(text || "")) {
      if (/[(（[［]/.test(c)) depth++;
      if (/[)）\]］]/.test(c)) depth = Math.max(0, depth - 1);
      if (!depth && /[,、，;\n]/.test(c)) { out.push(cur); cur = ""; } else cur += c;
    }
    out.push(cur);
    return out.map(s => s.trim()).filter(Boolean);
  }
  /** 言葉のまとまりとして入っているか（"bass" は "bassoon" に当てない） */
  const hasPhrase = (text, phrase) => new RegExp(`(^|[^a-z0-9])${esc(low(phrase))}($|[^a-z0-9])`).test(low(text));

  const allInst = DB => DB.instrumentGroups.flatMap(g => g.items);

  function createSelection() {
    return {
      genres: [], moods: [], singer: null, tones: [], quality: null, bpm: null, tempoWord: null, key: "none", meter: "44", groove: "none",
      inst: [], prod: "none", era: "none", dyn: "none", extras: [], free: "", autoFill: true,
      sectionFX: {}, sectionNotes: {}, excludeExtra: [], lyricEdits: {}, addBridge: false,
      answers: {} // 相談や歌詞の提案の答え。取り消すときのための控えで、文の組み立てには使わない
    };
  }

  /* ============================================================
     おまかせ補完
     ============================================================ */
  function family(tag) {
    const t = low(tag);
    if (/hand ?claps?|\bclaps?\b|percussion|hi-hats?|vinyl|recordings/.test(t)) return "";
    if (/drums?\b|kick|break ?beats?|backbeat|snare|\bbeat\b|four-on-the-floor|tom fills/.test(t)) return "drums";
    if (/\bbass(line)?\b|808|sub-bass/.test(t)) return "bass";
    if (/guitar|power chords/.test(t)) return "guitar";
    if (/piano|rhodes|organ/.test(t)) return "keys";
    if (/strings|violin|cello/.test(t)) return "strings";
    if (/brass|horns|trumpet/.test(t)) return "brass";
    if (/synth|\bpads?\b|arpeggio|leads?\b/.test(t)) return "synth";
    return "";
  }

  const ERA_WORDS = { "70s": /\b70s\b|showa/, "80s": /\b80s\b|gated reverb/, "90s": /\b90s\b/, "00s": /\b2000s\b/, modern: /\bmodern\b/, future: /futur/ };
  /** 年代の言葉が、選んだ年代と食い違うか */
  function eraMismatch(tag, era) {
    if (!era || era === "none") return false;
    const t = low(tag);
    if (ERA_WORDS[era].test(t)) return false;
    const old = ["70s", "80s", "90s", "00s"];
    if (old.some(e => e !== era && ERA_WORDS[e].test(t))) return true;
    return (old.includes(era) && ERA_WORDS.modern.test(t)) || (era === "modern" && /retro|vintage|classic/.test(t));
  }

  /** おまかせで足す言葉が、利用者の選んだものとぶつかるか */
  function autoClash(tag, sel, bpm) {
    const t = low(tag), m = id => sel.moods.includes(id);
    if (sel.singer === "inst" && /kobushi|choir|vocal|church/.test(t)) return true;
    if (/four-on-the-floor/.test(t) && ["34", "68", "54", "78"].includes(sel.meter)) return true;
    if (eraMismatch(t, sel.era)) return true;
    if (/\bdark\b/.test(t) && (m("uplifting") || m("euphoric") || m("hopeful") || m("cozy"))) return true;
    if (/aggressive|\braw\b|distorted/.test(t) && (m("peaceful") || m("chill") || m("cozy"))) return true;
    if (/high-energy|massive|big room/.test(t) && (m("peaceful") || m("chill") || m("cozy"))) return true;
    if (/wall of sound/.test(t) && !(sel.genres || []).includes("shoegaze") && (m("peaceful") || m("chill") || m("cozy"))) return true;
    if (/\bfast\b|double-time|\bdriving\b/.test(t) && (m("peaceful") || m("chill") || m("cozy"))) return true;
    if (/uplifting|sunny/.test(t) && (m("dark") || m("haunting") || m("melancholic"))) return true;
    if (/\bfast\b|double-time/.test(t) && ((bpm && bpm < 100) || sel.groove === "halftime")) return true;
    if (sel.dyn === "drop" && /\bdrop\b/.test(t)) return true;
    return excludeWords(sel).some(x => hasPhrase(t, x) || (/^drums?$/.test(x) && family(t) === "drums") || (/^guitars?$/.test(x) && family(t) === "guitar") || (/^vocals?$/.test(x) && /choir|kobushi/.test(t)));
  }
  const excludeWords = sel => (sel.excludeExtra || []).map(low).filter(Boolean);

  function autoInst(gs, sel, bpm) {
    const ok = t => !autoClash(t, sel, bpm);
    // 辞典などで、もう頼んである役目（ドラム・ベースなど）は、おまかせで重ねない
    const taken = uniq(sel.extras.concat(splitPieces(sel.free)).map(family).filter(Boolean));
    const main = gs[0].inst.filter(ok).filter(t => !taken.includes(family(t)));
    if (gs.length < 2) return main.slice(0, 3);
    // 2つ混ぜるときは、2つ目の持ち味も1つ入れる。主軸だけの楽器だと、混ぜた意味が出ない
    const guest = gs[1].inst.filter(ok).find(t => !taken.includes(family(t)) && !gs[0].inst.includes(t));
    if (!guest) return main.slice(0, 3);
    return main.filter(t => !family(guest) || family(t) !== family(guest)).slice(0, 2).concat(guest);
  }

  /** ジャンルのおすすめの速さ。2つ混ぜるときは、両方の定番に入る速さがあればそこへ寄せる */
  function autoBpm(gs) {
    if (!gs.length) return null;
    const [lo, hi, best] = gs[0].bpm;
    if (gs[1]) {
      const a = Math.max(lo, gs[1].bpm[0]), b = Math.min(hi, gs[1].bpm[1]);
      if (a <= b) return Math.min(b, Math.max(a, best));
    }
    return best;
  }

  /* ============================================================
     部品にする
     ============================================================
     part = { role, core, tag, ja, auto, s, verbatim }
       tag：タグ版に入る英語　s：文章版での言い方　auto：おまかせで足したもの　verbatim：1文字も変えないもの */
  /** 静かな曲を頼まれているときのムード */
  const CALM = ["peaceful", "chill", "cozy"], FAST = ["upbeat", "fast", "veryfast"];
  const VOICE_DICT = /^(female|male) vocals \(/i;

  /** 選んだムードを、1語ずつに。ジャンルの英語にもう入っている語は、くり返さない */
  function moodWords(gs, ms) {
    const inGenre = gs.map(g => `${g.tag} ${W.GENRE[g.id] ? W.GENRE[g.id].noun : ""}`).join(" ");
    const words = [], covered = [];
    ms.forEach(m => m.tag.split(" and ").forEach(w => {
      if (hasPhrase(inGenre, w)) covered.push(m); else if (!words.includes(w)) words.push(w);
    }));
    return { words, covered };
  }

  function buildParts(DB, sel, ctx) {
    ctx = ctx || {};
    const parts = [], notes = [];
    const add = (role, core, tag, ja, o) => { if (tag) parts.push(Object.assign({ role, core, tag, ja, auto: false }, o)); };
    const gs = sel.genres.map(id => byId(DB.genres, id)).filter(Boolean);
    const ms = sel.moods.map(id => byId(DB.moods, id)).filter(Boolean);

    if (gs.length) add("ジャンル", true, gs.map(g => g.tag).join(" fused with "), gs.map(g => g.label).join(" × "), { id: "genre" });

    const mw = moodWords(gs, ms);
    if (mw.words.length) add("ムード", true, joinAnd(mw.words), ms.filter(m => !mw.covered.includes(m)).map(m => shortLabel(m.label)).join("・"), { id: "mood", words: mw.words });
    mw.covered.forEach(m => notes.push(`「${m.label}」は、ジャンルの言葉（${m.tag}）にもう入っているので、くり返していません。`));

    /* 声 */
    let extras = sel.extras.slice();
    const singer = byId(DB.singers, sel.singer);
    const quality = singer && singer.id !== "inst" ? byId(DB.voiceQualities, sel.quality) : null;
    if (singer) {
      const after = quality && W.QUALITY_AFTER[quality.id];
      // 「少女」の英語には high-pitched が入っているので、「高め」は重ねない
      const tones = singer.id === "inst" ? [] : W.TONES.filter(t => (sel.tones || []).includes(t.id) && !hasPhrase(singer.tag, t.tag)), tone = tones.map(t => t.tag + " ").join("");
      const fromDict = !quality && !tones.length && extras.find(x => { const m = VOICE_DICT.exec(x); return m && low(m[1]) === singer.id; });
      if (fromDict) {
        // 「female vocals」と「female vocals (breathy)」を並べず、くわしい方を声の位置に置く
        add("声", true, fromDict, ctx.extraJa ? ctx.extraJa(fromDict) : singer.label, { id: "voice", verbatim: true, singer: singer.id });
        extras = extras.filter(x => x !== fromDict);
      } else {
        const tag = tone + (!quality ? singer.tag : after ? `${singer.tag} ${after.tag}` : `${quality.tag} ${singer.tag}`), more = tones.map(t => t.label).concat(quality ? quality.label : []);
        add("声", true, tag, shortLabel(singer.label) + (more.length ? `（${more.join("・")}）` : ""), { id: "voice", singer: singer.id, quality: quality ? quality.id : null, tones: tones.map(t => t.tag) });
      }
    }

    /* テンポ */
    let bpm = sel.bpm, bpmAuto = false;
    if (!bpm && sel.autoFill && gs.length) { bpm = autoBpm(gs); bpmAuto = true; }
    if (bpm) {
      const t = !bpmAuto && byId(DB.tempoPresets, sel.tempoWord);
      const g = byId(DB.grooves, sel.groove);
      const word = t && t.word !== "mid-tempo" && !(g && g.tag.includes(t.word)) ? t.word : "";
      add("テンポ", true, `${word ? word + " " : ""}${bpm} BPM`, `1分間に${bpm}拍${word ? `（${t.label}）` : ""}`, { id: "bpm", bpm, auto: bpmAuto, tempo: word ? t.id : "" });
    }

    /* キー・拍子・ノリ */
    const key = byId(DB.keys, sel.key), meter = byId(DB.meters, sel.meter), groove = byId(DB.grooves, sel.groove);
    if (key && key.tag) add("キー", true, key.tag, `${key.label}（${key.hint}）`, { id: "key" });
    if (meter && meter.tag) add("拍子", true, meter.tag, shortLabel(meter.label) + "拍子", { id: "meter", s: W.METER[meter.id] });
    if (groove && groove.tag) {
      if ((sel.meter === "78" && groove.id === "syncopated") || (sel.meter === "128" && groove.id === "shuffle")) notes.push(`ノリの「${groove.label}」は、拍子の言葉にもう入っているので、くり返していません。`);
      else add("ノリ", true, groove.tag, groove.label, { id: "groove", s: W.GROOVE[groove.id] });
    }

    /* 楽器・仕上がり・年代・展開 */
    const mine = sel.inst.map(id => byId(allInst(DB), id)).filter(Boolean);
    if (mine.length) mine.forEach(i => add("楽器", false, i.tag, i.label, { id: "inst", instId: i.id }));
    else if (sel.autoFill && gs.length) autoInst(gs, sel, bpm).forEach(t => add("楽器", false, t, W.AUTO_JA[t] || t, { id: "inst", auto: true }));

    const prod = byId(DB.productions, sel.prod);
    if (prod && prod.tag) add("仕上がり", false, prod.tag, prod.label, { id: "prod", s: W.PROD[prod.id] });
    else if (sel.autoFill && gs.length && !autoClash(gs[0].prod, sel, bpm)) {
      const a = W.AUTO_PROD[gs[0].prod] || {};
      add("仕上がり", false, gs[0].prod, a.ja || gs[0].prod, { id: "prod", auto: true, s: a.s || gs[0].prod });
    }
    const era = byId(DB.eras, sel.era), dyn = byId(DB.dynamicsOpts, sel.dyn);
    if (era && era.tag) add("年代感", false, era.tag, era.label, { id: "era", s: W.ERA[era.id] });
    if (dyn && dyn.tag) add("展開", false, dyn.tag, dyn.label, { id: "dyn", s: W.DYN[dyn.id] });

    /* 歌詞に入れた演出のうち、曲全体の形に関わるものだけ、スタイル欄にもひとこと書く */
    const fx = ctx.activeFx || uniq(Object.values(sel.sectionFX || {}).flat());
    W.FX_SUMMARY.forEach(f => { if (f.ids.some(id => fx.includes(id))) add("展開", false, f.tag, f.ja, { id: "fx", s: f.s }); });

    /* 相談・辞典・自由入力 */
    extras.forEach(x => {
      const c = W.CONSULT[x];
      add("追加", false, x, c ? c.ja : ctx.extraJa ? ctx.extraJa(x) : "辞典から追加", { id: "extra", verbatim: true, s: c ? c.s : "", raw: x });
    });
    splitPieces(sel.free).forEach(x => add("追加", false, x, "自由に書いた言葉", { id: "free", verbatim: true, raw: x }));

    return { parts: dedupe(parts, notes), notes, bpm, gs, ms };
  }

  /** まったく同じ言葉は1回だけ。おまかせの言葉は、選んだ言葉にふくまれるなら引っ込める */
  function dedupe(parts, notes) {
    return parts.filter((p, i) => {
      const same = parts.findIndex(q => low(q.tag) === low(p.tag));
      if (same < i) { if (p.id === "free") notes.push(`「${p.tag}」は、もう入っているので1回だけにしました。`); return false; }
      if (p.auto && p.id !== "bpm" && parts.some(q => !q.auto && q.id !== "genre" && (hasPhrase(q.tag, p.tag) || hasPhrase(p.tag, q.tag)))) return false;
      return true;
    });
  }

  /* ============================================================
     文にする
     ============================================================ */
  function renderTags(built) {
    const text = built.parts.map(p => p.tag).join(", ");
    // 辞典の言葉だけのときは、先頭も大文字にしない（元の表記のまま渡す）
    return built.parts.length && !built.parts[0].verbatim ? upperFirst(text) : text;
  }

  function renderSentence(built) {
    const P = id => built.parts.filter(p => p.id === id), one = id => P(id)[0];
    const out = [], g = built.gs, mood = one("mood"), voice = one("voice"), bpm = one("bpm"), key = one("key");
    const instOnly = !!voice && voice.singer === "inst";

    if (g.length || mood || voice || bpm || key) {
      let noun = g.length ? W.GENRE[g[0].id].noun : voice && !instOnly ? "song" : "track";
      if (instOnly) noun = "instrumental " + noun.replace(/\bsong$/, "track");
      let lead = [mood ? mood.words.join(", ") : "", noun].filter(Boolean).join(" ");
      lead = `${upperFirst(article(lead))} ${lead}`;
      // 「Japanese … blended with Japanese …」と同じ語が並ぶときは、2つ目を省く
      if (g[1]) lead += ` blended with ${/Japanese/.test(noun) ? W.GENRE[g[1].id].blend.replace("Japanese ", "") : W.GENRE[g[1].id].blend}`;
      if (bpm) lead += ` at ${bpm.tempo && W.TEMPO[bpm.tempo] ? W.TEMPO[bpm.tempo] + " " : ""}${bpm.bpm} BPM`;
      if (key) lead += ` ${key.tag}`;
      if (voice) lead += `, ${voiceSentence(voice)}`;
      out.push(lead + ".");
    }
    const meter = one("meter"), groove = one("groove");
    if (meter) out.push(`It moves in ${meter.s}${groove ? (/ with /.test(meter.s) ? " and " : " with ") + groove.s : ""}.`);
    else if (groove) out.push(`It rides on ${groove.s}.`);
    if (P("inst").length) out.push(`The arrangement is built around ${joinAnd(P("inst").map(p => counted(p.tag)))}.`);
    const sound = [one("prod"), one("era")].filter(Boolean).map(p => p.s);
    if (sound.length) out.push(`It has ${sound.join(" and ")}.`);
    P("dyn").concat(P("fx"), P("extra").filter(p => p.s)).forEach(p => out.push(p.s));
    // 辞典と自由入力は、元の書き方のまま並べる（文に溶かすと、言い換えになってしまう）
    const raw = P("extra").filter(p => !p.s).concat(P("free")).map(p => p.tag.replace(/[.。]+$/, ""));
    if (raw.length) out.push(`Key details: ${raw.join(", ")}.`);
    return out.join(" ");
  }

  function voiceSentence(v) {
    if (v.singer === "inst") return "with no vocals";
    if (v.verbatim) return `with ${v.tag}`;
    const after = v.quality && W.QUALITY_AFTER[v.quality], q = (v.tones || []).concat(!after && v.quality ? W.QUALITY[v.quality] : []).join(", ");
    const verb = v.quality === "rap" ? "performed" : "sung", tail = after ? ` ${after.sentence}` : "";
    if (v.singer === "duet") return `${verb} as a duet by ${q ? q + " " : ""}male and female voices${tail}`;
    const who = [q, W.SINGER[v.singer]].filter(Boolean).join(v.singer === "girl" || v.singer === "boy" ? ", " : " ");
    return `${verb} by ${article(who)} ${who}${tail}`;
  }

  /* ============================================================
     除外欄
     ============================================================
     data.js の excl は「そのジャンルでよく外す音」。組み合わせによっては、自分で選んだものを消してしまう。
     そこで、できあがったスタイルの言葉と1つずつ照らし、ぶつかるものは入れない。 */
  const CLASH = {
    "lo-fi": /lo-?fi|dusty|vinyl|tape saturation|muffled|old radio/, "muddy mix": /lo-?fi|dusty|muffled|old radio/,
    /* 「歪ませて」「重たいドラム」「こもらせて」のような、質感の頼みごととぶつかるもの */
    "edm drop": /\bedm\b|\bdrop\b|big room|festival/, "edm synth": /\bedm\b|supersaw|house|techno|electropop|synth/, "edm": /\bedm\b|supersaw|\bhouse\b|techno|festival|massive drop|big room|electropop|drum and bass/,
    "distorted guitar": /distort|metal|punk|j-rock|power chord|raw garage|shredding|howling|heavy.*guitar/, "rock guitar": /rock|metal|punk|guitar/,
    "loud drums": /punchy|loud|hard-hitting|pounding|roaring|heavy.*drums|fat.*drums|crunchy|big reverberant|big room|double bass|driving kick|808|break ?beat|four-on|explosive|massive|fast drums|taiko/,
    "heavy drums": /punchy|loud|hard-hitting|pounding|roaring|fat.*drums|crunchy|big reverberant|big room|double bass|driving kick|808|break ?beat|explosive|massive|fast drums|taiko|timpani|heavy/,
    "autotune": /autotun|vocoder|vocal chops|glitch|robotic/, "hip hop beat": /hip hop|boom bap|\btrap\b|\brap\b|808/, "slow tempo": /\bslow(?:er|ing)?\b|half-time|laid-back|calming down/,
    "dark": /\bdark(?:er)?\b|haunting|ominous|unhinged/, "dark synth": /\bdark(?:er)?\b|haunting|ominous|synth/, "heavy distortion": /distort|metal|punk|power chord|shredding|howling|growling|gritty|aggressive/, "distortion": /distort|metal|punk|power chord|shredding|howling|growling|gritty|crunchy/,
    "acoustic": /acoustic|piano|upright|brush|violin|cello|strings|shamisen|koto|shaku|flute|nylon|organic|sax|trumpet|jazz|folk|bossa|marimba|harp\b|live instruments|live drums|djembe|tabla|sitar|sanshin|erhu|kalimba|handpan|banjo|mandolin|bagpipes|clarinet|oboe|horn|trombone|congas|cajon|ukulele|accordion|harmonica|hand percussion/,
    "organic band sound": /organic|acoustic|band|jazz|brush|upright|funk|j-rock/, "organic drums": /organic|acoustic|brush|live|punchy|soft drums|tight drums/,
    "jazz": /jazz|swing|upright|brush|sax|muted trumpet|bossa/, "ballad": /ballad/, "slow ballad": /ballad/, "pop vocals": /\bpop\b|vocals|electropop/, "western pop": /\bpop\b/,
    "pop": /\bpop\b|anime|electropop/, "polished pop": /\bpop\b|polished/, "polished pop production": /\bpop\b|polished/,
    "rock band": /rock|metal|punk|band/, "rock": /rock|metal|punk|distort|power chord/,
    "synth": /synth|\bpads?\b|arpeggio|808|\bedm\b|techno|house|electro|chip|moog|vocoder/, "electronic drums": /808|drum machine|electronic|\bedm\b|techno|house|trap|four-on|gated/,
    "pop drums": /\bpop\b|punchy|gated/, "rap": /\brap\b|rapid-fire|hip hop|\btrap\b/, "chill": /chill|peaceful|soft|gentle|calming|warm and cozy|laid-back|cozy|lo-?fi/, "metal": /metal|double bass|distort/,
    "drums": /drum|kick|beat|snare|percussion|taiko|timpani|808|claps?|hi-hat|tom fills|djembe|tabla|congas|cajon|full band/, "percussion": /drum|kick|beat|snare|percussion|taiko|timpani|808|claps?|hi-hat|marimba|tom fills|djembe|tabla|congas|cajon|full band/,
    "orchestral": /orchestra|orchestr|strings|violin|cello|horns|timpani|cinematic|brass/, "trap": /\btrap\b|808|hi-hats/, "vocals": /(?:female|male|choir|duet|pop) vocals|\bvocals \(|choir|\brap\b/
  };
  /** 除外の言葉 x が、頼まれている英語 w を消してしまいそうか */
  const clash = (x, w) => { const t = low(x), y = low(w); return hasPhrase(y, t) || hasPhrase(t, y) || !!(CLASH[t] && CLASH[t].test(y)); };
  const STOP = new Set(["mix", "sound", "beat", "tempo", "production", "drums", "drum", "guitar", "synth", "vocals", "band", "slow", "loud", "heavy"]);

  /** from：その語をすすめたジャンル。混ぜる相手のふだんの楽器まで消さないよう、相手の定番も見る */
  function clashesWithStyle(term, built, from) {
    const partner = from ? built.gs.filter(g => g.id !== from).flatMap(g => g.inst.concat(g.prod)) : [];
    const texts = built.parts.filter(p => p.singer !== "inst").map(p => p.tag).concat(built.gs.map(g => g.tag), partner, built.notes2 || []).map(low);
    const t = low(term), rule = CLASH[t];
    if (t === "slow tempo" && ((built.bpm && built.bpm < 110) || built.ms.some(m => CALM.includes(m.id)))) return true; // 静かな曲を頼んだのに、遅いのを断らない
    if (t === "slow ballad" && built.bpm && built.bpm < 90) return true;
    if (texts.some(x => hasPhrase(x, t) || hasPhrase(t, x))) return true;
    if (rule) return texts.some(x => rule.test(x));
    const words = t.split(/[^a-z0-9&-]+/).filter(w => w.length > 1);
    const keyWords = words.length > 1 ? words.filter(w => !STOP.has(w)) : words;
    return keyWords.some(w => texts.some(x => hasPhrase(x, w)));
  }

  function buildExclude(DB, sel, built, limit) {
    // 「サビでピアノ」のような曲の途中の頼みごとも、除外で消さない
    built = Object.assign({}, built, { notes2: Object.values(sel.sectionNotes || {}).flat().filter(x => !/^no\b/i.test(x)) });
    const inst = sel.singer === "inst", keep = [], dropped = [];
    const push = t => { if (t && !keep.some(k => low(k) === low(t))) keep.push(t); };
    if (inst) push("vocals"); // 必ず先頭。以前は、数で切ったときに落ちることがあった
    (sel.excludeExtra || []).forEach(push);
    const usual = built.gs.flatMap(g => g.excl.split(",").map(s => ({ t: s.trim(), from: g.id })));
    if (sel.prod === "lofiTex") usual.push({ t: "polished pop production" });
    usual.forEach(({ t, from }) => {
      if (inst && /vocals|^rap$/.test(low(t))) return;
      if (clashesWithStyle(t, built, from)) { if (!dropped.includes(t)) dropped.push(t); } else push(t);
    });
    // 「EDM」と「EDM synth」のように、広い方が入っていれば、せまい方は要らない
    const terms = keep.filter(t => !keep.some(k => k !== t && low(k) !== low(t) && hasPhrase(t, k)));
    let text = terms.join(", ");
    while (limit && text.length > limit && terms.length > 1) { terms.pop(); text = terms.join(", "); }
    return { text, terms, dropped };
  }

  /* ============================================================
     設定カード
     ============================================================ */
  function buildSettings(facts, sel, opt) {
    const suno = facts && facts.suno, plan = opt.plan || "", explore = opt.goal === "explore";
    const M = suno ? suno.models : null, rows = [];
    const add = (label, value, why) => rows.push({ label, value, why });
    if (M) {
      if (plan === "free") add("モデル", M.free, "無料プランで選べるのは、この版だけです。" + (explore ? "" : `角かっこの指示に従いやすくなったのは ${M.latest} です。${M.free} では、指示を短くして試してください。`));
      else {
        const v = explore ? M.latestWild : M.latest;
        add("モデル", plan === "" ? `${v}（無料プランなら ${M.free}）` : v,
          explore ? "作るたびの違いが大きい版です。パンクや実験的な曲など、くせの強いジャンルにも向くと公式が説明しています。" : "書いた指示に近い曲を作る版だと、公式が説明しています。");
      }
    }
    add("Variety", explore ? "1（物足りなければ 2）" : "0（Off）",
      explore ? "スタイル欄の言葉を、Suno が言い換えて幅を出します。上げるほど、選んだ内容から離れます（0〜4）。" : "スタイル欄の言葉を、書いたとおりに使わせる設定です（0〜4）。0 でないと、Suno が言葉を書き換えます。");
    if (sel.singer === "inst") add("Instrumental", "オン", "歌なしの曲にする切り替えです。");
    else if (["female", "girl"].includes(sel.singer)) add("Vocal Gender", "Female（女性）", "スタイル欄の声の指定とそろえます。欄が無ければ、そのままで大丈夫です。");
    else if (["male", "boy"].includes(sel.singer)) add("Vocal Gender", "Male（男性）", "スタイル欄の声の指定とそろえます。欄が無ければ、そのままで大丈夫です。");
    else if (sel.singer === "duet") add("Vocal Gender", "選ばない", "片方を選ぶと、ふたりの声にならないおそれがあります。");
    add("Max Mode", "まずはオフ", "クレジットを多く使う、ていねいな設定です。2分を超える曲を仕上げるときや、最後まで声とスタイルをそろえたいときに試します。");
    if (opt.excludeText) add("Exclude", "上の「Exclude（除外）」の文を貼る", "入れてほしくない音を書く欄です。Suno では Advanced Options の中にあります。");
    return rows;
  }

  /* ============================================================
     ぶつかっている所をさがす
     ============================================================
     返すもの：{ id, level: "warn" | "tip", text, fixes: [{ label, ops: [[操作, 値…]] }] }
     fixes は「どちらかを外す」の選択肢。片方を勝手に正解と決めない。 */
  const FOUR = /four-on-the-floor/i;
  const VOCALISH = /\bvocals?\b|\bchoir\b|\bchoral\b|\bsing(ing|er)?\b|\bduet\b|\brap\b|diction/i;
  const PLACE = /\b(?:in|on|at|during|for|before|after)\s+(?:the\s+)?(final chorus|last chorus|pre-?chorus|chorus|verse|bridge|intro|outro|ending)s?\b|\b(intro|outro)$/i;
  const PLACE_JA = /(最後のサビ|ラスサビ|サビ|イントロ|[ABC]メロ|アウトロ|間奏)(?:で|の|は|だけ|に)/;
  const PLACE_ID = { "final chorus": "lastchorus", "last chorus": "lastchorus", "pre-chorus": "prechorus", prechorus: "prechorus", chorus: "chorus", verse: "verse", bridge: "bridge", intro: "intro", outro: "outro", ending: "outro" };
  // 「和風」「80年代風」は人の名前ではないので、知らせない
  const STYLE_FU = /(?:和|洋|中華|アジア|ラテン|北欧|民族|民謡|年代|世紀|昭和|平成|レトロ|アニメ|ゲーム|映画|劇伴|童謡|子守唄|カフェ|教会|祭り|海辺|春|夏|秋|冬|ジャズ|ロック|ポップス?|バラード|クラシック|オーケストラ|ボサノバ|演歌|歌謡曲?|テクノ|ハウス|ファンク|ソウル|レゲエ|ゴスペル|メタル|パンク|フォーク|ヒップホップ|EDM|アイドル|ボカロ|シティポップ)$/i;
  const ARTIST = /\b(?:in the style of|style of|sounds? like|inspired by|similar to|reminiscent of|feat\.?)\s+\S+/i;
  /** 「〇〇風」「〇〇みたいな」の 〇〇 が、ジャンルや時代の言葉でなければ、名前かもしれないとみなす */
  const nameLike = t => ARTIST.test(t) || [...t.matchAll(/([^\s、]+?)(?:っぽい|風(?![鈴景味船が])|みたいな|のような)/g)].some(m => !STYLE_FU.test(m[1]));
  const FREE_EN = { "雨の音": "rain ambience", "波の音": "ocean wave sounds", "鈴": "small bells", "風鈴": "wind chimes", "拍手": "applause", "エレキギター": "electric guitar", "ハープ": "harp", "アコーディオン": "accordion", "ハーモニカ": "harmonica", "オルゴール": "music box", "ベル": "bells", "コーラス": "backing harmonies", "ハモり": "vocal harmonies", "ドラム": "drums", "ベース": "bass guitar", "ギター": "guitar", "シンセ": "synth" };

  function jaToEnglish(DB, piece) {
    const p = piece.trim();
    if (FREE_EN[p]) return FREE_EN[p];
    const lists = [allInst(DB), DB.productions, DB.moods, DB.dynamicsOpts, DB.grooves];
    for (const l of lists) { const h = l.find(x => x.tag && (x.label === p || shortLabel(x.label) === p || x.label.split("・").includes(p))); if (h) return h.tag; }
    return "";
  }

  function checkConflicts(DB, sel, built, ctx) {
    ctx = ctx || {};
    const out = [], L = (list, id) => { const x = byId(list, id); return x ? shortLabel(x.label) : id; };
    const add = (id, level, text, fixes) => out.push({ id, level, text, fixes: fixes || [] });
    const mood = id => L(DB.moods, id), I = allInst(DB), nice = p => p.instId ? `「${L(I, p.instId)}」` : `「${p.tag}」`;
    const mine = built.parts.filter(p => !p.auto);
    /** その部品を外す操作 */
    const drop = p => ({
      label: `${nice(p)}を外す`,
      ops: [p.id === "inst" ? ["removeFrom", "inst", p.instId] : p.id === "free" ? ["removeFree", p.raw] : p.id === "voice" ? ["removeFrom", "extras", p.tag] : ["removeFrom", "extras", p.raw]]
    });
    const added = mine.filter(p => p.id === "extra" || p.id === "free");
    const g = built.gs;

    /* ムードどうし */
    DB.moodConflicts.forEach(([a, b]) => {
      if (sel.moods.includes(a) && sel.moods.includes(b)) add(`mood-${a}-${b}`, "warn", `ムードの「${mood(a)}」と「${mood(b)}」は、打ち消し合います。どちらかにすると、伝わりやすくなります。`,
        [a, b].map(x => ({ label: `「${mood(x)}」を外す`, ops: [["removeFrom", "moods", x]] })));
    });

    /* BPM とジャンル */
    if (sel.bpm && g.length) {
      const near = (x, v) => v >= x.bpm[0] - 15 && v <= x.bpm[1] + 15, inside = v => v >= g[0].bpm[0] && v <= g[0].bpm[1];
      // 静かな曲を頼んでいるなら、定番より遅いのは、頼みどおり
      const slowOk = sel.bpm >= 55 && sel.bpm < g[0].bpm[0] && sel.moods.some(x => CALM.includes(x));
      if (!slowOk && !splitPieces(sel.free).some(x => W.OWN_TEMPO[low(x)] && Math.abs(W.OWN_TEMPO[low(x)] - sel.bpm) <= 15) && !g.some(x => near(x, sel.bpm))) {
        const other = [sel.bpm / 2, sel.bpm * 2].map(Math.round).find(inside), best = autoBpm(g);
        add("bpm-genre", "warn", `${g[0].label}でよく使われる速さは、${g[0].bpm[0]}〜${g[0].bpm[1]} BPM です。${sel.bpm} だと、違う曲調になることがあります。` + (other ? `数え方が倍か半分になっているだけなら、${other} BPM です。` : ""),
          uniq([other, best].filter(Boolean)).map(v => ({ label: `${v} BPM にする`, ops: [["setBpm", v]] })));
      }
    }
    added.forEach(p => {
      const m = p.id === "free" && /\b(\d{2,3})\s*BPM\b/i.exec(p.tag);
      if (m && +m[1] !== built.bpm) add(`bpm-free:${p.tag}`, "warn", `自由に書いた「${p.tag}」と、選んだ速さ（${built.bpm || "なし"} BPM）が違います。`, [{ label: `${m[1]} BPM にそろえる`, ops: [["setBpm", +m[1]], ["removeFree", p.raw]] }, drop(p)]);
      else if (m) add(`bpm-free:${p.tag}`, "tip", `速さは、もう ${built.bpm} BPM で入っています。`, [drop(p)]);
    });

    /* 拍子 */
    if (["34", "68", "54", "78"].includes(sel.meter)) {
      const m = L(DB.meters, sel.meter), to44 = { label: "拍子を 4/4 に戻す", ops: [["set", "meter", "44"]] };
      const k = mine.find(p => p.id !== "genre" && FOUR.test(p.tag));
      if (k) add("meter-four", "warn", `四つ打ちは4拍子のリズムです。${m}の拍子とは合いません。`, [drop(k), to44]);
      else if (["54", "78"].includes(sel.meter) && g.some(x => ["edm", "house", "techno", "idol"].includes(x.id))) add("meter-dance", "tip", `${m}の拍子とダンス系の曲は、思いどおりになりにくい組み合わせです。何度か作って選ぶつもりで試してください。`, [to44]);
    }
    if (sel.meter === "128" && sel.groove === "straight") add("meter-straight", "warn", "12/8 ははねるリズム、「ストレート」ははねないリズムです。逆のことを頼んでいます。", [{ label: "「ストレート」を外す", ops: [["set", "groove", "none"]] }, { label: "拍子を 4/4 に戻す", ops: [["set", "meter", "44"]] }]);
    if (sel.groove === "straight") added.filter(p => /\bswung?\b|\bswing\b|\bshuffle\b/i.test(p.tag)).forEach(p => add("groove-swing", "warn", `ノリの「ストレート」（はねない）と「${p.tag}」（はねる）が逆です。`, [{ label: "「ストレート」を外す", ops: [["set", "groove", "none"]] }, drop(p)]));

    /* キーと長調・短調 */
    const key = byId(DB.keys, sel.key), minor = key && / minor$/.test(key.label), major = key && / major$/.test(key.label);
    added.forEach(p => {
      if ((minor && /\bmajor\b/i.test(p.tag)) || (major && /\bminor\b/i.test(p.tag))) add("key-mode", "warn", `キーの「${key.label}」（${minor ? "短調" : "長調"}）と「${p.tag}」（${minor ? "長調" : "短調"}）が逆です。`, [{ label: `キーの「${key.label}」を外す`, ops: [["set", "key", "none"]] }, drop(p)]);
    });

    /* 声 */
    const inst = sel.singer === "inst";
    if (inst) {
      mine.filter(p => p.singer !== "inst" && p.id !== "genre" && p.id !== "mood" && VOCALISH.test(p.tag)).forEach(p => add(`inst-${low(p.tag)}`, "warn", `「歌なし」を選んでいますが、${nice(p)}は声の指示です。`, [drop(p), { label: "「歌なし」をやめる", ops: [["set", "singer", null]] }]));
      if (ctx.hasLyrics) add("inst-lyrics", "warn", "「歌なし」を選んでいるので、入力した歌詞は使っていません。歌わせるなら、「歌なし」をやめてください。", [{ label: "「歌なし」をやめる", ops: [["set", "singer", null]] }]);
    }
    const manly = ["male", "boy"].includes(sel.singer), womanly = ["female", "girl"].includes(sel.singer);
    if (manly || womanly) {
      const re = manly ? /\b(female|woman|women|girl)/i : /(^|[^e])\bmale\b|\bman\b|\bmen\b|\bboy/i;
      added.filter(p => re.test(p.tag)).forEach(p => add(`voice-${low(p.tag)}`, "warn", `「${L(DB.singers, sel.singer)}」と「${p.tag}」で、声が食い違っています。`, [drop(p), { label: `声を「${manly ? "女性" : "男性"}ボーカル」に変える`, ops: [["set", "singer", manly ? "female" : "male"]] }, { label: "男女デュエットにする", ops: [["set", "singer", "duet"], ...drop(p).ops] }]));
      if (ctx.usesWho && ctx.usesWho.some(w => w === "both" || w === (manly ? "female" : "male"))) add("who-singer", "warn", `歌詞で${manly ? "女性" : "男性"}の声も指定していますが、スタイル欄は「${L(DB.singers, sel.singer)}」だけです。`, [{ label: "男女デュエットにする", ops: [["set", "singer", "duet"]] }, { label: "歌詞の声の指定を外す", ops: [["clearWho"]] }]);
    }
    if (sel.singer === "girl" && (sel.tones || []).includes("low")) add("tone-girl", "warn", "声の「少女（ハイトーン）」と「低め」が逆です。", [{ label: "声を「女性ボーカル」に変える", ops: [["set", "singer", "female"]] }, { label: "「低め」を外す", ops: [["removeFrom", "tones", "low"]] }]);
    if (sel.singer === "duet" && ctx.hasLyrics && !(ctx.usesWho || []).length) add("duet-who", "tip", "どちらがどこを歌うかを決めると、デュエットらしくなります。歌詞の区切りごとに選べます。", [{ label: "歌い分けの例を入れる", ops: [["suggestWho"]] }]);
    if (mine.some(p => p.id === "voice") && sel.quality) added.filter(p => VOICE_DICT.test(p.tag)).forEach(p => {
      if (/female/i.test(p.tag) === womanly && (manly || womanly)) add("voice-twice", "tip", `声の説明が2つあります（声質の「${L(DB.voiceQualities, sel.quality)}」と「${p.tag}」）。1つにすると、どちらを効かせたいかはっきりします。`, [{ label: `声質の「${L(DB.voiceQualities, sel.quality)}」を外す`, ops: [["set", "quality", null]] }, drop(p)]);
    });

    /* 仕上がり・年代・展開 */
    const prod = byId(DB.productions, sel.prod), era = byId(DB.eras, sel.era), dyn = byId(DB.dynamicsOpts, sel.dyn);
    const noProd = { label: `「${prod ? shortLabel(prod.label) : ""}」を外す`, ops: [["set", "prod", "none"]] }, noEra = { label: `「${era ? era.label : ""}」を外す`, ops: [["set", "era", "none"]] }, noDyn = { label: `「${dyn ? dyn.label : ""}」を外す`, ops: [["set", "dyn", "none"]] };
    if (prod && prod.tag && era && era.tag && eraMismatch(prod.tag, era.id) && !(era.id === "modern" && prod.id !== "gated80s")) add("prod-era", "warn", `仕上がりの「${prod.label}」と、年代感の「${era.label}」で、時代が違います。`, [noProd, noEra]);
    if (era && ["modern", "future"].includes(era.id) && g.some(x => x.id === "kayoukyoku")) add("genre-era", "tip", `昭和歌謡と、年代感の「${era.label}」が並んでいます。わざと混ぜるのでなければ、外すと昭和らしさが残ります。`, [noEra]);
    if (prod && ["intimate", "minimal"].includes(prod.id)) added.filter(p => /large hall|wall of sound/i.test(p.tag)).forEach(p => add("prod-space", "warn", `仕上がりの「${prod.label}」と「${p.tag}」（大きな会場の響き）が逆です。`, [noProd, drop(p)]));
    if (prod && prod.id === "minimal" && sel.inst.length >= 4) add("prod-many", "tip", `「${prod.label}」を選んでいますが、楽器が${sel.inst.length}つあります。2〜3つに絞るほうが、すき間のある音に近づきます。`, [{ label: "楽器を先に選んだ3つにする", ops: [["keepInst", 3]] }, noProd]);
    const calm = CALM.filter(x => sel.moods.includes(x));
    const speed = sel.bpm && FAST.includes(sel.tempoWord) ? byId(DB.tempoPresets, sel.tempoWord) : null;
    if (calm.length && speed && !(speed.id === "upbeat" && calm[0] === "cozy")) add("tempo-calm", speed.id === "upbeat" ? "tip" : "warn", `ムードの「${mood(calm[0])}」と、速さの「${speed.label}」（${sel.bpm} BPM）が逆の向きです。`, [
      { label: "速さを「ゆったり」にする", ops: [["setBpm", byId(DB.tempoPresets, "slow").bpm], ["set", "tempoWord", "slow"]] },
      { label: `「${speed.label}」の言葉を外して、数字だけにする`, ops: [["set", "tempoWord", null]] },
      { label: `「${mood(calm[0])}」を外す`, ops: calm.map(x => ["removeFrom", "moods", x]) }]);
    if (calm.length && dyn && ["explosive", "drop"].includes(dyn.id)) add("dyn-calm", "warn", `ムードの「${mood(calm[0])}」と、展開の「${dyn.label}」が逆です。`, [{ label: "展開を「じわじわ盛り上がる」にする", ops: [["set", "dyn", "build"]] }, noDyn, { label: `「${mood(calm[0])}」を外す`, ops: calm.map(x => ["removeFrom", "moods", x]) }]);
    if (calm.length && sel.inst.includes("distg")) add("inst-calm", "tip", `「${mood(calm[0])}」と「歪みギター」は、ぶつかりやすい組み合わせです。`, [{ label: "クリーンギターに替える", ops: [["removeFrom", "inst", "distg"], ["addTo", "inst", "cleang"]] }, { label: "「歪みギター」を外す", ops: [["removeFrom", "inst", "distg"]] }]);

    if (calm.length) g.filter(x => ["metal", "punk", "edm", "dubstep"].includes(x.id)).forEach(x => add(`genre-calm-${x.id}`, "tip", `${x.label}は、スタイル欄の言葉（${x.tag}）が激しい曲を指すので、「${mood(calm[0])}」は出にくい組み合わせです。`, [{ label: `「${mood(calm[0])}」を外す`, ops: calm.map(c => ["removeFrom", "moods", c]) }]));
    const wild = ["aggressive", "energetic"].filter(x => sel.moods.includes(x));
    if (wild.length) g.filter(x => x.id === "ambient").forEach(x => add("genre-wild", "tip", `${x.label}は静かに漂う音が持ち味なので、「${mood(wild[0])}」は出にくい組み合わせです。`, [{ label: `「${mood(wild[0])}」を外す`, ops: wild.map(c => ["removeFrom", "moods", c]) }]));

    /* 同じ役目の楽器が多い */
    ["drums", "bass"].forEach(f => {
      const same = sel.inst.map(id => byId(I, id)).filter(x => x && family(x.tag) === f);
      if (same.length >= 3 || (f === "drums" && same.length === 2 && same.some(x => x.id === "brushd"))) add(`many-${f}`, "tip", `${f === "drums" ? "ドラム" : "ベース"}が${same.length}種類あります（${same.map(x => shortLabel(x.label)).join("・")}）。1〜2種類にすると、音の役目がはっきりします。`, same.slice(-2).map(x => ({ label: `「${shortLabel(x.label)}」を外す`, ops: [["removeFrom", "inst", x.id]] })));
    });

    /* ほかの言葉にふくまれている言葉（tape saturation と soft tape saturation など） */
    added.forEach(p => {
      const big = mine.find(q => q !== p && low(q.tag) !== low(p.tag) && q.id !== "genre" && hasPhrase(q.tag, p.tag));
      if (big) add(`inside-${low(p.tag)}`, "tip", `「${p.tag}」は、「${big.tag}」の中にもう入っています。`, [drop(p)]);
    });

    /* 自由に書いた言葉 */
    built.parts.filter(p => p.id === "free").forEach(p => {
      const t = p.tag;
      if (nameLike(t)) { add(`free-artist:${p.tag}`, "warn", `「${t}」が人や作品の名前なら、外してください。アーティスト名を入れると、Suno では曲が作れないことがあります。時代・声・楽器の言葉に置き換えるのがおすすめです。名前でなければ、そのままで大丈夫です。`, [drop(p)]); return; }
      const neg = /^(?:no|without|avoid|don't use)\s+(.+)$/i.exec(t);
      if (neg) { add(`free-no:${p.tag}`, "warn", `「${t}」は、入れない音の指示です。スタイル欄に書くと、かえって入ることがあるので、除外欄に書きます。`, [{ label: "除外欄に移す", ops: [["toExclude", neg[1], p.raw]] }, drop(p)]); return; }
      const at = PLACE.exec(t), atJa = PLACE_JA.exec(t);
      if (at) {
        const sec = PLACE_ID[low(at[1] || at[2])], cue = t.replace(at[0], "").replace(/\s+/g, " ").trim();
        add(`free-place:${p.tag}`, "tip", `「${t}」は、曲の一部だけの指示です。歌詞の角かっこに書くほうが、狙った場所に入りやすくなります。`, cue && sec ? [{ label: "歌詞の指示に移す", ops: [["toSection", sec, cue, p.raw]] }] : [drop(p)]); return;
      }
      if (atJa) { add(`free-place:${p.tag}`, "tip", `「${t}」は、曲の一部だけの指示のようです。「構成・演出」のセクション演出か、歌詞の区切りごとの指示で選んでください。`, [drop(p)]); return; }
      if (/[ぁ-んァ-ヶ一-龠]/.test(t)) {
        const en = jaToEnglish(DB, t);
        add(`free-ja:${p.tag}`, "tip", en ? `「${t}」は、英語にできます。` : `「${t}」が日本語です。スタイル欄は、英語のほうが伝わりやすいといわれています。`, (en ? [{ label: `「${en}」にする`, ops: [["replaceFree", p.raw, en]] }] : []).concat(drop(p)));
      }
    });

    /* 除外欄に足した言葉が、スタイルに残っている */
    (sel.excludeExtra || []).forEach(x => {
      const p = mine.find(q => q.singer !== "inst" && q.id !== "genre" && (hasPhrase(q.tag, x) || (CLASH[low(x)] && CLASH[low(x)].test(low(q.tag)))));
      if (p) add(`ex-${low(x)}`, "warn", `除外欄の「${x}」と、選んでいる${nice(p)}が打ち消し合います。`, [{ label: `除外の「${x}」をやめる`, ops: [["removeFrom", "excludeExtra", x]] }].concat(p.id === "inst" || p.id === "extra" || p.id === "free" ? [drop(p)] : []));
    });

    /* 歌詞の指示（lyrics-core が見つけたもの） */
    (ctx.cueClash || []).forEach(c => add(`cue-${c.where}-${c.a.id}-${c.b.id}`, "warn", `${c.whereLabel}の「${c.a.label}」と「${c.b.label}」は、同時にはできません。`, [c.a, c.b].map(x => ({ label: `「${x.label}」を外す`, ops: [["removeCue", x.from, x.id]] }))));
    (ctx.missing || []).forEach(m => add(`missing-${m.sec}`, "warn", `${m.label}の演出（${m.cues.join("・")}）は、歌詞に${m.label}が見つからないので、まだ入っていません。歌詞の区切りで、${m.label}にあたる所を選んでください。`,
      (m.sec === "bridge" ? [{ label: "歌のない間奏として足す", ops: [["set", "addBridge", true]] }] : []).concat({ label: "この演出を外す", ops: [["clearSection", m.sec]] })));
    if (ctx.needless44) add("meter-back", "tip", "「4/4に戻す」がありますが、その前に拍子を変えている所がありません。", [{ label: "「4/4に戻す」を外す", ops: [["clearFx", "meter44back"]] }]);

    /* 量 */
    const limits = ctx.limits || W.SUNO_NOTES.fallbackLimits;
    if (ctx.styleLength > limits.style) add("long", "warn", `スタイルが${ctx.styleLength}字あります。目安の${limits.style.toLocaleString("en-US")}字を超えているので、終わりのほうの言葉から減らしてください。`, sel.free ? [{ label: "自由に書いた分を外す", ops: [["set", "free", ""]] }] : []);
    if (ctx.lyricsLength > limits.lyrics) add("lyrics-long", "warn", `歌詞欄の文が${ctx.lyricsLength}字あります。目安の${limits.lyrics.toLocaleString("en-US")}字を超えています。`);
    const n = built.parts.length;
    if (!g.length && n) add("no-genre", "tip", "ジャンルが決まっていません。1つ選ぶと、曲の形がはっきりします。");
    if (n > 15) add("many", "tip", `要素が${n}個あります。多いと、どれを効かせたいかが分かりにくくなります。外してもよいものがないか、見直してみてください。`);
    return out;
  }

  /** 「直す」ボタンの中身。元の sel は変えず、新しい sel を返す。画面側でしかできない操作は rest に残す */
  function applyFix(sel, fix) {
    const s = JSON.parse(JSON.stringify(sel)), rest = [];
    const free = f => { s.free = splitPieces(s.free).map(f).filter(Boolean).join(", "); };
    fix.ops.forEach(op => {
      const [name, a, b, c] = op;
      if (name === "set") { s[a] = b; if (a === "singer" && (b === "inst" || !b)) { s.quality = null; s.tones = []; } }
      else if (name === "setBpm") { s.bpm = a; s.tempoWord = null; }
      else if (name === "removeFrom") s[a] = (s[a] || []).filter(x => x !== b);
      else if (name === "addTo") { if (!s[a].includes(b)) s[a].push(b); }
      else if (name === "keepInst") s.inst = s.inst.slice(0, a);
      else if (name === "removeFree") free(x => (x === a ? "" : x));
      else if (name === "replaceFree") free(x => (x === a ? b : x));
      else if (name === "toExclude") { free(x => (x === b ? "" : x)); s.excludeExtra = uniq((s.excludeExtra || []).concat(a)); }
      else if (name === "toSection") { free(x => (x === c ? "" : x)); s.sectionNotes = s.sectionNotes || {}; s.sectionNotes[a] = uniq((s.sectionNotes[a] || []).concat(b)); }
      else if (name === "clearSection") { s.sectionFX[a] = []; if (s.sectionNotes) delete s.sectionNotes[a]; }
      else if (name === "clearFx") {
        Object.keys(s.sectionFX).forEach(k => { s.sectionFX[k] = s.sectionFX[k].filter(x => x !== a); });
        Object.values(s.lyricEdits || {}).forEach(e => { if (e.cues) e.cues = e.cues.filter(x => x !== a); });
      }
      else if (name === "removeCue") {
        const [kind, id] = [a.slice(0, a.indexOf(":")), a.slice(a.indexOf(":") + 1)];
        if (kind === "sec") s.sectionFX[id] = (s.sectionFX[id] || []).filter(x => x !== b);
        else if (s.lyricEdits[id]) s.lyricEdits[id].cues = (s.lyricEdits[id].cues || []).filter(x => x !== b);
      }
      else if (name === "clearWho") Object.values(s.lyricEdits || {}).forEach(e => { delete e.who; });
      else rest.push(op);
    });
    return { sel: s, rest };
  }

  const api = { createSelection, buildParts, renderTags, renderSentence, buildExclude, clashesWithStyle, clash, buildSettings, checkConflicts, applyFix, autoBpm, splitPieces, hasPhrase, family, article, shortLabel, allInst };
  if (node) module.exports = api; else root.KOUBOU_CORE = api;
})(typeof window !== "undefined" ? window : globalThis);
