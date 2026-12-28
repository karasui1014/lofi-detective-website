# スタイルプロンプト工房

どんな曲にしたいかを書くか選ぶだけで、Suno に貼る一式（スタイル・除外・歌詞の指示・設定）ができる無料の Web ツール。
※非公式のファン制作ツールです。「Suno」は Suno, Inc. の商標です。

## できること

- **一言から下書きを作る** ── 「雨の夜に聴く、切ないけど前向きな女性ボーカルのポップ」のように書くと、ジャンル・ムード・声・速さ・楽器を選ぶ。読み取ったこと、仮に決めたこと、使わなかった言葉を分けて見せる。AI は使わず、同じ文なら同じ答え
- **続きから・履歴・共有** ── 選んだ内容を端末に自動で残す。タブを2つ開いても、何も変えていないタブが、もう1つの下書きを消すことはない。履歴は50件まで、選択と歌詞ごと開ける。共有リンクには、歌詞と自由に書いた文を入れない
- **見比べる** ── 書いたスタイルと、Suno の曲ページのスタイルを貼って、同じ言葉・変わった言葉・見当たらない言葉を並べる
- **スタイルを2つの書き方で出す** ── 単語を並べる「タグ版」と、文で伝える「文章版」。文章版は「参考（v6.1 では未確認）」と画面に出している
- **除外（Exclude）** ── ジャンルごとのおすすめから、選んだ楽器やムードを打ち消す語を外して出す。外した語も画面に出す
- **歌詞の区切り** ── くり返しと順番から、Aメロ・サビなどを見当で決める。書いてある見出し（「1番」「サビ×2」「【サビ（力強く）】」なども）は読み取り、二重に付けない。手で選び直せて、1つの区切りを空行の所で分けられる
- **角かっこの指示** ── `[Verse 1: soft female vocal]` のように、区切りごとの歌い方・伴奏・転調・デュエットの歌い分けを付ける
- **Suno の設定** ── モデル・Variety・Vocal Gender・Max Mode を、目的とプランに合わせて出す
- **直したほうがよい所を見つけて、その場で直す** ── 逆の意味のムード、ジャンルに合わない速さ、場所違いの指示など
- ジャンル46種 / ムード20種 / 楽器53種 / レシピ12種 / 質問に答えて選ぶ / スタイル辞典
- **すべて端末の中で処理** ── 入力した内容は外へ送らない（PWA・オフライン対応）

## 手元で見る

作業フォルダの1つ上（`style-prompt-koubou` と `shared` が並ぶ所）で `python3 -m http.server 8944` を動かし、
`http://localhost:8944/style-prompt-koubou/` を開きます。1つ上から配らないと、共通の `shared/ai-facts.js` が読めません（読めなくても画面は動きますが、モデルの名前が出ません）。

## ファイル構成

| ファイル | 役割 |
| --- | --- |
| `index.html` / `style.css` | 画面とデザイン（黒に近い地に、金と青緑） |
| `data.js` | ジャンル・ムード・楽器・レシピなどのデータ。作曲スキルも読むので、`const DB = {...}` の形を変えない |
| `wish-words.js` / `wish-sound.js` / `wish-core.js` | 一言を読む言葉の表と、読み取り・下書き（画面を使わない） |
| `picks-core.js` | 答えの出し入れ、保存データの確認、共有リンク（画面を使わない） |
| `compare-core.js` | スタイルの見比べ（画面を使わない） |
| `prompt-words.js` | `data.js` に足すジャンル・楽器と見出し、文章版の言い回し、日本語の意味、角かっこの指示の一覧 |
| `prompt-core.js` | スタイル・除外・設定・矛盾の確認（画面を使わない） |
| `lyrics-core.js` | 歌詞の区切りと、目印つきの歌詞（画面を使わない） |
| `app.js` | 選択と出力の画面の動き |
| `start.js` | 入口（書く・レシピ・質問）、自動の下書き、履歴、共有、見比べ |
| `techniques.js` | タブの切り替えと、スタイル辞典 |
| `style-dictionary.js` / `instrument-techniques.js` | 辞典のデータ（Suno の元の英語は変えない） |
| `../shared/ai-facts.js` | Suno の版・文字数の目安・確認日（Studio で共通） |
| `provenance.js` | 制作者証明 |
| `og.png` | リンクを貼ったときに出る絵 |
| `manifest.webmanifest` / `sw.js` | ホーム画面への追加とオフライン |
| `tests/` | `node --test style-prompt-koubou/tests/*.test.mjs` |

ファイルを変えたら、`sw.js` の `CACHE` の版と、`index.html` の `?v=` を上げてください。

## スタイルプロンプト辞典のデータを足す

辞典は2つのファイルに分かれています。**出どころが違うので混ぜません。**

| ファイル | sourceType | 中身 |
| --- | --- | --- |
| `style-dictionary.js` | `style-dictionary` | 01〜05のスタイル用語 |
| `instrument-techniques.js` | `v6-instrument-expression` | Suno V6が出力した楽器・奏法表現 |

**大原則: `englishPrompt` / `originalPrompt` は元データそのまま。言い換えない。**
改善版を作る場合は元を残したまま `verifiedPrompt` に入れます。

### カテゴリーを足す(06〜09)

`style-dictionary.js` の `STYLE_DICT_CATEGORIES` に1行足すだけです。画面側は触りません。

```js
{ id: "arrangement", no: "06", ja: "アレンジ", en: "Arrangement", desc: "構成・展開" }
```

### 用語を足す

`STYLE_DICT_ENTRIES` に追記します。

```js
{
  id: "bittersweet-longing",          // ユニークな英小文字ID
  category: "rhythm-mood",            // STYLE_DICT_CATEGORIES の id
  englishPrompt: "bittersweet longing",  // ← 元データ。変更しない
  japaneseName: "ビタースイート・ロンギング",
  meaning: "明るさの中に残る切ない憧れ・恋しさ。",
  recommendations: ["bright major key と好相性"],   // 本文中の登録済み用語は自動でリンクになる
  cautions: ["切なさが強すぎると暗い印象になるので注意"],
  relatedPrompts: ["bright major key"],             // 本文に出てこない関連はここへ
  tags: ["切ない","明るい","エモい","j-pop"],        // 擬音・雰囲気・ジャンル・楽器なんでも
  sourceType: "style-dictionary",
  verificationStatus: "reference",    // 検証したら "verified"
  verifiedPrompt: "", verificationNote: "", recommendedModifiers: [], testedModel: "", testedDate: ""
}
```

**同じ用語を2カテゴリーに登録しないでください。** 1カテゴリーに置き、関係は `tags` で表します。
検索はカテゴリーをまたいで当たるので、それで拾えます。
(例: `brushed snare backbeat` は `rhythm-mood` に置き、tags に `drums` / `snare` / `groove`)

`relatedPrompts` や本文に書いた用語は、**登録済みなら自動でリンク**になり、未登録なら普通の文字のまま残ります。あとからデータを足せば自動でリンクに変わります。

## 楽器・奏法のデータを足す

データは `instrument-techniques.js` の1ファイルに集約しています。画面側のコードは触らなくて構いません。

**大原則: `originalPrompt` は Suno V6 が使った英語表現そのまま。読みやすく言い換えない。**
ここを直すと「Sunoが実際にどう言語化しているか見る」というこの機能の意味が無くなります。

奏法を1件足すときは、`TECHNIQUE_ENTRIES` に追記します。

```js
{
  instrumentId: "trombone",              // TECHNIQUE_INSTRUMENTS の id
  technique: "Glissando",                // 見出し(表示用・追加してよい)
  techniqueJa: "グリッサンド",             // 同上
  originalPrompt: "breath-supported glissando between two neighboring pitches",  // ← 元データ。変更禁止
  descriptionJa: "…",                    // 説明(表示用・追加してよい)
  soundDescriptionJa: "…",               // どんな音か(表示用・追加してよい)
  searchTags: ["うにょ","滑る","glissando","トロンボーン"],  // 擬音検索用(表示用・追加してよい)
  source: "Suno V6 expression",
  verificationStatus: "unverified",      // 検証したら "verified"
  verifiedPrompt: "", verificationNote: "", recommendedModifiers: [],
  testedModel: "", testedDate: "", rating: null, exampleAudio: "",
  premium: false
}
```

楽器が一覧に無ければ `TECHNIQUE_INSTRUMENTS` に足します(`category` は `TECHNIQUE_CATEGORIES` の id)。

**検証済みにするとき**は `verificationStatus` を `"verified"` にし、`verifiedPrompt` / `verificationNote` / `testedModel` を埋めます。
`originalPrompt` と `verifiedPrompt` は画面上でも別枠で並べます。**片方をもう片方に寄せて上書きしないでください。**

データを更新したら `sw.js` の `CACHE` の版数を上げてください(上げないと閲覧者に反映されません)。

## 組み立て方の根拠

**公式の説明で確かめたこと（2026-12-28 確認）**

- v6.1 は、くわしい文と、角かっこの指示（production cues）への従い方が良くなった。角かっこの書き方の決まりは公開されていない
- Variety が 0 でないと、Suno がスタイルの言葉を書き換える
- 除外は Advanced Options の中の Exclude に書く
- アーティスト名は、スタイル欄に入れない
- 文字数の目安（スタイル 1,000字・歌詞 5,000字）は、Suno の公式 MCP の定義。サイトの入力欄が同じかは確かめていない

**AI音楽部の経験によること（公式の根拠は無い）**

- 前のほうに書いた言葉がよく効く。ジャンル→ムード→声→速さ→キー→拍子→楽器→仕上がりの順に並べる
- 要素を増やしすぎると、狙いがぼやける
- 変わった拍子には、ノリの言葉も添える
