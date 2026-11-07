# AISUM tools: our working notes

Our short summary of AISUM's product-search MCP server (version 1.0, Oct 30, 2026). The
official page is the source of truth: <https://aisum-agent-bowl.web.app/api>. If the two
disagree, trust the official page and fix this file.

## Connection

- Remote MCP over HTTPS (streamable HTTP) at `https://acts.aedi.ai/mcp`.
- Header `Authorization: Bearer <MCP key>`. That is the MCP key, not an LLM key.
- The key is valid until Dec 3, 1:00 PM PT.
- Six tools; `tools/list` returns their descriptions and argument schemas.
- A tool result is one text block holding JSON: parse `content[0].text`.
  `src/mcp_client.py` already does this.
- A call that reaches the server answers HTTP 200, failed or not; a bad key gets 401. If
  the server restarted, it answers 404 for our old session: connect again and repeat
  (`src/mcp_client.py` does this too).
- No call is held longer than about 30 s, so keep client timeouts above that (the kit uses 60 s).

## Limits (per team, shared by everyone and the live app)

Check the current values with `GET https://acts.aedi.ai/status` (same header). On Nov 6:

| Tool | Limit |
|---|---|
| `search_products_by_text` | 8 calls at once |
| `search_products_by_image` | 3 at once |
| `start_scene_match` | 3 can start now; one more every 10 s, banking up to 3 |
| `get_scene_match_result` | 8 at once |
| `start_video_match` | 3 can start now; one more every 100 s, banking up to 3 |
| `get_video_match_result` | 8 at once |

A start can still be refused when all teams together keep the service busy.

## The four capabilities

### Text → products: `search_products_by_text`

The fastest tool (well under a second).

- `query` (required): a phrase, or a passage of up to 10,000 characters. Pass the
  paragraph that carries the meaning, not a whole page.
- `top_k`: 10 by default, 50 at most.
- `min_price`, `max_price`: USD.
- `domain`: one value or a list.
- `gender`: `F`, `M`, `KIDS` or `UNISEX`.

It returns `{results: [product…], applied_filters, ignored_filters}`.

### Photo → lookalike fashion items: `search_products_by_image`

Takes a few seconds.

- `image_url` (required): a direct, public JPEG or PNG link. Keep it web-sized, about
  1000 px; large originals fail.
- `top_k`: 15 per detected item by default, 50 at most.
- `min_score`: 0.35 by default; results below it are dropped.
- `min_price`, `max_price`, `gender`.
- `category`: one item type from the list below. This tool takes no `domain`.

It covers **fashion only**: clothing, shoes, bags, jewelry, hats. Each item it detects is
searched separately, and comes back as `detections: [{item, item_detail, box, products: [product…]}]`.
`box` is `[x1, y1, x2, y2]` as fractions of the image (0–1, origin top-left). When the
photo isn't fashion, `detections` is empty and `note` says why. A slow search can return
`UPSTREAM_TIMEOUT`; repeat the same call.

### Photo + text → products that fit the situation: `start_scene_match` → `get_scene_match_result`

Matches meaning rather than looks, so it covers the whole catalog (kitchen, office,
outdoor…). Use it for non-fashion photos.

- `title` (required): the text drives the match, so make it specific. A few sentences
  are fine; a full article belongs in text search.
- `image_url` (required): JPEG or PNG; the long side at most 8× the short side.
- `top_k`: 10 per suggested product type, 50 at most. The response holds several times
  this many, sorted by score.
- `min_price`, `max_price`, `domain`, `gender`.

`start_scene_match` returns `{task_id}`. Then call `get_scene_match_result(task_id)`
until it's done: it gives `{status: "complete", scene, results: [product…], applied_filters, ignored_filters}`.

### YouTube video → products per moment: `start_video_match` → `get_video_match_result`

- `video_url` (required): a YouTube URL. It takes no filters; filter `product_price`
  yourself. Gender can't be filtered.
- `start_video_match` returns `{task_id, cached}`. When it's done, the result is
  `{status: "complete", title, duration, segments: [{sec, products: [product…]}]}`,
  sorted by `sec`, top matches only.
- A new video takes a minute or more, about the same for a 1-minute or a 10-minute
  video. Analysed videos (see [videos.md](videos.md)) come back in seconds and don't
  count against our video limit.
- Unusable videos (live, deleted, age- or region-restricted) are accepted at start and
  fail later with `DOWNLOAD_ERROR`.
- For the live demo, use a video from the list, or run your own once beforehand.

## Polling (scene and video)

- `get_*_result` waits up to about 30 s, then answers either
  `{status: "pending", task_id, retry_after}` or the finished result.
- On `pending`, call again with the **same** `task_id`. Never start the job again: a
  resubmitted video returns the same `task_id` anyway.
- `{status: "failed", error: {code, message}}` means the job failed.
- The starter also treats `NOT_FOUND` right after a start as pending.

## The product object (identical in every tool)

| Field | Notes |
|---|---|
| `p_key` | Product id |
| `product_name` | Sometimes contains size or material details; no other field has them |
| `brand` | Often `null` |
| `product_price` | USD; can be `null` |
| `img_url` | Image |
| `click_url` | Purchase link. **Pass it through unchanged** (affiliate tracking) |
| `score` | 0–1, higher is better. Only comparable within one tool (and within one video); pick cutoffs per tool. Small accessories score lower in image search |

There are no stock levels, sizes, compatibility details, sorting, paging or outfit
pairing. Don't let the model claim facts the response doesn't contain.

## Filters

- An unknown value doesn't fail the search. That one condition is skipped and listed in
  `ignored_filters` (reason `unsupported_value` or `temporarily_unavailable`).
- `applied_filters` shows what was used. On zero results, check both.
- `top_k` is silently clamped to 1–50.
- `domain` (text and scene only): `beauty`, `electronics`, `fashion`, `health`,
  `home_living`, `jewelry_bags`, `kitchen`, `office`, `sports`, `tools`, `toys`. Several
  values match any of them.
- `category` (image search only):
  - Clothing: `t-shirt`, `shirt`, `blouse`, `top`, `tank top`, `dress`, `skirt`, `pants`,
    `shorts`, `leggings`, `tights`, `jumpsuit`, `jacket`, `coat`, `cape`, `cardigan`,
    `sweater`, `sweatshirt`, `vest`, `tracksuit`, `swimsuit`, `rashguard`, `sports bra`.
  - Footwear and bags: `shoe`, `sock`, `bag`, `wallet`.
  - Jewelry: `necklace`, `earring`, `bracelet`, `ring`, `anklet`, `pendant`, `brooch`,
    `watch`, `cufflink`.
  - Other: `hat`, `headband`, `hair accessory`, `glasses`, `scarf`, `belt`, `glove`,
    `tie`, `keyring`.
- `gender`: set it only when the wearer is clear; products without a gender get dropped.
- A specific item that isn't a filter value goes in the text (`query` or `title`), not in a filter.

## Errors

A failed call sets `isError: true` and returns `{error: {code, message, retry_after_s?}}`.
`src/mcp_client.py` raises these as `McpError` with `.code`.

| Code | Meaning | What to do |
|---|---|---|
| `VALIDATION_ERROR` | Bad input: empty or over-long query, not a YouTube URL, unknown or missing argument, wrong type | Fix the input |
| `NOT_FOUND` | Unknown `task_id` | Use the id `start_*` returned (right after a start, treat as pending) |
| `RATE_LIMITED` | Our team hit a limit, or the service is busy | Wait `retry_after_s` (a few seconds if it's missing) and try **once** more; if limited again, tell the user. For a new video, suggest an analysed one instead |
| `UPSTREAM_TIMEOUT` | Image search took over 30 s | Repeat the call |
| `DOWNLOAD_ERROR` | The image or video couldn't be fetched | Use another URL |
| `INTERNAL_ERROR` | Anything else (for images, often an unreachable URL) | Change the image URL, or report it |

Show `error.message` to the user as it is. Maintenance and incident notices are posted in
`#tech-help` on the hackathon Slack.
