/*
 * AI音楽部 Studio の各ツールで共通に使う「いまの事実」（Suno と動画AIの版・上限・確認日）。
 * もとは studio-next の src/core/facts/ 。ここを直接直さず、あちらを直して書き出し直すこと。
 */
(function (root) {
  'use strict'
  var facts = {
    "suno": {
      "checkedAt": "2026-12-28",
      "models": {
        "latest": "v6.1",
        "latestWild": "v6.1-wild",
        "paid": [
          "v6.1",
          "v6.1-wild",
          "v6",
          "v6-wild",
          "v6-mini"
        ],
        "free": "v6-mini"
      },
      "limits": {
        "style": 1000,
        "lyrics": 5000,
        "exclude": 1000,
        "title": 256,
        "songMinutes": 8
      },
      "credits": {
        "song": 10,
        "stems2": 10,
        "stems12": 50,
        "midi": 10
      },
      "downloads": {
        "pro": 20,
        "premier": 60,
        "platinum": 120
      },
      "sources": {
        "releaseNotes": "https://suno.com/release-notes",
        "v61": "https://suno.com/blog/v6-1-and-v6-1-wild-crisper-vocals-more-control-and-bigger-exploration",
        "pricing": "https://suno.com/pricing",
        "downloads": "https://help.suno.com/en/articles/13926209",
        "terms": "https://suno.com/terms",
        "mcp": "https://suno.com/mcp",
        "visuals": "https://suno.com/visuals",
        "studio": "https://suno.com/blog/studio-2-1"
      }
    },
    "video": {
      "checkedAt": "2026-12-28",
      "singingLabel": {
        "good": "合う",
        "partial": "条件つきで合う",
        "no": "合わない",
        "unknown": "未確認"
      },
      "models": [
        {
          "id": "seedance-2.6",
          "name": "Seedance 2.6",
          "minSec": 4,
          "maxSec": 30,
          "singing": "partial",
          "singingNote": "Suno の Visuals で使うとき、口パクの設定を入れると合わせられます",
          "refs": 50,
          "where": "Dreamina・DomoAI（Omni Reference）・Suno Visuals",
          "note": "時刻（0–5s:）で区切って書くと、1回の中でカットを割れます。実在の人の顔は参照に使えません",
          "sourceUrl": "https://docs.byteplus.com/docs/en/modelark/seedance-2-6.md"
        },
        {
          "id": "seedance-2.6-flash",
          "name": "Seedance 2.6 Flash",
          "minSec": 4,
          "maxSec": 30,
          "singing": "unknown",
          "singingNote": "",
          "refs": 20,
          "where": "Dreamina・DomoAI（Omni Reference）",
          "note": "2.6 より安く試せる版。書き方は 2.6 と同じです",
          "sourceUrl": "https://docs.byteplus.com/docs/en/modelark/model-release-announcement.md"
        },
        {
          "id": "kling-4.5-preview",
          "name": "Kling 4.5 Preview",
          "minSec": 3,
          "maxSec": 45,
          "singing": "no",
          "singingNote": "曲を聞かないので、歌うカットには向きません",
          "refs": null,
          "where": "Kling・DomoAI・Suno Visuals",
          "note": "1回がいちばん長い。480p で試して 1080p で仕上げられます",
          "sourceUrl": "https://runway.com/changelog"
        },
        {
          "id": "happywan",
          "name": "HappyWan",
          "minSec": 2,
          "maxSec": 45,
          "singing": "partial",
          "singingNote": "歌に合いますが、少し遅れます",
          "refs": 70,
          "where": "Alibaba Cloud・Suno Visuals",
          "note": "Suno Visuals では、720p 以上は1回15秒までです",
          "sourceUrl": "https://www.alibabacloud.com/blog/603855"
        },
        {
          "id": "muse-video-2",
          "name": "Muse Video 2",
          "minSec": 4,
          "maxSec": 30,
          "singing": "good",
          "singingNote": "歌にほぼ時間どおりに合います",
          "refs": null,
          "where": "Meta・DomoAI（Omni Reference）・Suno Visuals",
          "note": "歌うカットの第一候補。画質は 720p です",
          "sourceUrl": "https://about.fb.com/news/2026/12/introducing-muse-image-2-muse-video-2-new-ai-features/"
        },
        {
          "id": "minimax-h3",
          "name": "MiniMax H3（Hailuo 3.0）",
          "minSec": 4,
          "maxSec": 15,
          "singing": "unknown",
          "singingNote": "",
          "refs": null,
          "where": "MiniMax・DomoAI（Omni Reference）",
          "note": "カメラの動きは [static] [pan] のように、文の中に書いて指示できます",
          "sourceUrl": "https://www.minimax.io/blog/minimax-h3"
        },
        {
          "id": "magi-2",
          "name": "MAGI-2",
          "minSec": 4,
          "maxSec": 30,
          "singing": "no",
          "singingNote": "渡した曲の音を作り直してしまいます（手元の検証）",
          "refs": 20,
          "where": "Sand.ai・DomoAI（サイトだけ）",
          "note": "1080p・音つき。長めの1カットを通しで見せたいときに",
          "sourceUrl": "https://sand.ai/blog/magi-2/"
        },
        {
          "id": "domoai-2.6",
          "name": "DomoAI 2.6",
          "minSec": 4,
          "maxSec": 15,
          "singing": "unknown",
          "singingNote": "歌わせるなら DomoAI の Talking Avatar（最長60秒）が合います",
          "refs": null,
          "where": "DomoAI（Image to Video）",
          "note": "1枚の絵を動かすときの標準。音もつきます",
          "sourceUrl": "https://www.domoai.app/"
        },
        {
          "id": "gemini-omni-1.2-flash",
          "name": "Gemini Omni 1.2 Flash",
          "minSec": 3,
          "maxSec": 15,
          "singing": "unknown",
          "singingNote": "",
          "refs": 6,
          "where": "Google Flow・Gemini API",
          "note": "延長すると合計30秒まで伸ばせます",
          "sourceUrl": "https://blog.google/innovation-and-ai/technology/developers-tools/introducing-gemini-omni-1-2-flash/"
        }
      ]
    }
  }

  function parseDay(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '')
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
  }
  /** 2026年12月28日 */
  facts.formatChecked = function (iso) {
    var d = parseDay(iso)
    return d ? d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日' : ''
  }
  /** 確認から90日を過ぎたら古いとみなす。読めない日付も古い扱い */
  facts.isStale = function (iso, now) {
    var d = parseDay(iso)
    if (!d) return true
    var n = now || new Date()
    return (new Date(n.getFullYear(), n.getMonth(), n.getDate()) - d) / 86400000 > 90
  }
  root.STUDIO_FACTS = facts
})(typeof window !== 'undefined' ? window : globalThis)
