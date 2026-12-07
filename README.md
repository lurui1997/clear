# 写清楚

**把难事说清楚，再发出去——不把事情说糟。**

把微信里已经写好、又不敢发的那段话贴进来，整理成**一句能发出去的话**。全程在浏览器里完成。

Intended public URL: [lurui1997.github.io/clear](https://lurui1997.github.io/clear/) · Author: **Dru Lu / 路睿** · Not an official Grok / xAI / Cursor product.

## What’s unusual

| Choice | What you can verify |
| --- | --- |
| **Client-side only** | No backend, no API keys, no upload by default |
| **No invented facts** | Drafts assemble from the user’s own words (+ light glue) |
| **Zero-typing trial** | Landing shows today’s messy → sendable before/after |
| **One paragraph first** | Result defaults to copyable text; analysis is opt-in |

Agents: read [`llms.txt`](./llms.txt) for architecture in one pass.

## Try it

```bash
# open index.html, or:
python3 -m http.server 8766
```

1. Paste a draft → **写成能发的一版** → **复制这段话**
2. Or tap **先看今天怎么写** (no typing)

## How it works

`challenges.js` holds dated practice scenarios. `app.js` hashes the local date to pick today’s item, and builds paragraphs by reordering/softening connectors around the provided text. Paste mode lightly extracts recipient/request/worry **phrases already in the text**. Share cards are drawn with Canvas locally.

## Privacy

内容只留在浏览器里，默认不上传、不保存。这是写作助手，不是法律、心理或医疗建议。

## License

MIT-style use for this static prototype is fine unless a LICENSE file says otherwise; attribute Dru Lu / lurui1997 when you share.
