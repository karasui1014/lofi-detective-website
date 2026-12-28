# 絵コンテツールの確かめ方と直し方

リポジトリの一番上のフォルダで `node --test` を動かします（追加のパッケージはいりません）。

## ファイルの役わり

| ファイル | 中身 |
|---|---|
| storyboard.html | 画面、スタイルの一覧、音の分析、スタンプ、ZIP、隠し DomoAI パネル |
| storyboard-words.js | 言葉の辞書（MVアイデアからの写し。直接直さない） |
| storyboard-timing.js | 時刻データの読み取りと、曲へのカットの割りつけ |
| storyboard-engine.js | カットの中身、画像・動き・背景のプロンプト、要望欄の読み取り、台本 |
| storyboard-send.js | 動画AIに渡す文、回数と費用のめやす、ZIPの中身 |
| storyboard-sketch.js | 下絵（SVG） |
| storyboard-edit.js | カットの長さ・順番・追加・削除、MVのコツでの確認、保存の形、時刻表（計算だけ） |
| storyboard-board.js | 画面の動き（読みこみ・生成・作り直し・カード・動画AIに渡す） |
| storyboard-desk.js | 画面の動き（自動保存・時間軸の一覧・直す欄・画像の書き出し・印刷） |
| shared/ai-facts.js | Suno と動画AIの版・秒数・確認日（studio-next から書き出したもの。直接直さない） |

試験は `tests/storyboard.test.mjs`（割りつけとプロンプト）、`storyboard-edit.test.mjs`（直す・保存）、`storyboard-review.test.mjs`（公開前の見直しで見つかったもの）です。`storyboard-songs.mjs` は、試験に使う自作の歌詞5曲と、その時刻データです。

どれか1つでも変えたら、`sw.js` の `CACHE` の数字を1つ上げます。

## 保存の形を変えるとき

この端末の保存（IndexedDB の `storyboard-tool`）と、書き出した .json は、どちらも `storyboard-edit.js` の `pack` で作り、`unpack` で読みます。項目は増やすだけにします。名前を変えたり消したりすると、前に保存した絵コンテが開けなくなります。

## 料金を直すとき

`storyboard-send.js` の `RATES` に、値・確認日・出典の URL をいっしょに書きます。版や秒数は studio-next の `src/core/facts/` を直して書き出し直します。

## スタイルの中身を直すとき

`storyboard-engine.js` の `KITS` に、スタイルごとの絵を書きます。`share` は、サビとそのほかで、スタイルの絵を何割にするかです。`hall` は会場の中だけ、`anyStill`・`anyHuman` はどこでも使える絵です。文の頭の `i:` は屋内だけ、`o:` は屋外だけ、`n:` は夜だけの印です。辞書に無い場所（練習部屋など）は `OWN_PLACES` に足します。画面の説明（`storyboard.html` の `MV_STYLES` の `desc`）も、中身と合わせます。

## 言葉の辞書を書き出し直すとき

辞書のもとは studio-next の「MVアイデア」です。studio-next のフォルダで、次の中身の `entry.ts` を一時フォルダに作り、

```ts
export { MOTIFS, matchMotifs, motifById } from '<studio-next>/src/features/tools/mv-idea/lib/motifs'
export { parseStory } from '<studio-next>/src/features/tools/mv-idea/lib/story/parse'
export { nounEn } from '<studio-next>/src/features/tools/mv-idea/lib/story/story'
export { THINGS_EN, ADJECTIVES } from '<studio-next>/src/features/tools/mv-idea/lib/story/lexicon'
export { verbOf } from '<studio-next>/src/features/tools/mv-idea/lib/story/verbs'
export { MOODS } from '<studio-next>/src/features/tools/mv-idea/lib/moods'
export { TIMES } from '<studio-next>/src/features/tools/mv-idea/lib/extract'
export { COMPOSITIONS, CAMERA_MOVES } from '<studio-next>/src/features/tools/mv-idea/lib/phrases'
export { suits, offHours, isIndoor, crowded } from '<studio-next>/src/features/tools/mv-idea/lib/songKit'
export { TIME_MOTIFS, endsFor, cautionsFor } from '<studio-next>/src/features/tools/mv-idea/lib/cutting'
export { neutralizeStyleText, removeNames } from '<studio-next>/src/features/tools/mv-idea/lib/names'
```

次のコマンドで1つのファイルにします。先頭の説明のコメントは、いまのファイルから写します。

```
npx --no-install rolldown <一時フォルダ>/entry.ts --format umd --name SB_WORDS -o <一時フォルダ>/words.js
```

書き出したら `node --test` を通します。絵コンテだけに足したい言葉は、`storyboard-engine.js` の `EXTRA_WORDS` に書きます。
