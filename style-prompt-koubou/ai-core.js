/* ほかのAI（ChatGPT・Claude・Gemini など）に相談するための文を作る。
   ここでは文を作るだけで、どこにも送らない。外へ出るのは、本人がコピーして貼ったときだけ。 */
(function (root) {
  "use strict";
  const STYLE_MAX = 1000;

  /** style：いまのスタイル、exclude：除外、wish：相談したいこと（空でもよい） */
  function consultText({ style, exclude, wish }) {
    const t = v => String(v == null ? "" : v).trim();
    return [
      "Suno（AIで曲を作るサービス）のスタイル欄に貼る文を、一緒に良くしてください。",
      "",
      "■ いまのスタイル",
      t(style),
      ...(t(exclude) ? ["", "■ 入れたくない音（Exclude 欄）", t(exclude)] : []),
      "",
      "■ 相談したいこと",
      t(wish) || "（まだ決めていません。どんな曲にしたいかを、先に1つずつ質問してください）",
      "",
      "■ お願い",
      "1. いまの言葉が、それぞれどんな音に効きそうかを、短い日本語で教えてください",
      "2. 良くした案を、方向の違う3つ、そのまま貼れる英語で出してください。変えた言葉と理由も書いてください",
      "3. 私が選んだら、その案を仕上げてください",
      "",
      "■ 守ってほしいこと",
      "・実在のアーティスト名や曲名は使わず、音の特徴を言葉で書く",
      "・ジャンル、速さ（BPM）、声、主な楽器、雰囲気を入れる。反対の意味の言葉を一緒に入れない",
      `・スタイルは${STYLE_MAX.toLocaleString("en-US")}字以内`,
      "・Suno の機能について、確かでないことは「分からない」と書く",
    ].join("\n");
  }

  root.KoubouAI = { consultText };
  if (typeof module !== "undefined" && module.exports) module.exports = root.KoubouAI;
})(typeof window !== "undefined" ? window : globalThis);
