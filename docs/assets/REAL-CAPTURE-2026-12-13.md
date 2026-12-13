# Real DSH Web UI capture — 2026-12-13

This repository's README hero is a **real screenshot** of the DeepSeek Harness Web GUI
running this plugin, and the README demo animation is a **real UI capture** of the same
surface. The earlier dual-theme hero webp files and the previous synthetic demo GIF are
retained and remain labelled as illustrative mockups.

## The asset

| Field | Value |
|---|---|
| File | `docs/assets/dsh-mcp-panel-hero-real.png` |
| Size | 1440 × 900, 133,066 bytes |
| Host | DeepSeek Harness `0.3.0-rc.1` (`bb6cdc3826`, DSH Local Build) |
| Plugin under test | `dsh-mcp-panel@0.6.43` from this repository checkout (pnpm link) |
| Route | Sidebar **Plugins** → **MCP** tab (the plugin's `settings.plugins.tab` slot) |
| Server shown | `c2-demo` (stdio, `node /tmp/mcp-c2-server.mjs`, 2 tools) supplied by the official MCP manager |

## What the image shows

The Plugins → MCP tab of the running plugin. The `c2-demo` server card is expanded:
`Connected` badge, `2 Tools`, `Source: MCP manager`, the status/attempt/reconnects
fields, the `stdio node /tmp/mcp-c2-server.mjs` target, the read-only notice
"Managed by @deepseek-ai/dsh-mcp-manager: listed read-only here; edit it in the host
MCP settings.", and the sanitized tool inventory (`mcp__c2-demo__echo`,
`mcp__c2-demo__now`).

## The animated demo

| Field | Value |
|---|---|
| File | `docs/assets/dsh-mcp-panel-demo-real.gif` |
| Size | 960 × 540, 248,752 bytes, 7.7 s, 10 fps, 25 frames, 256-colour global palette |
| SHA-256 | `61ee80a9fbb882dc1569842d7911e24ae169e969eea5217d2bf4ae425b5be173` |
| Captured | 2026-12-13, DeepSeek Harness `0.3.0-rc.1`, same isolated web profile and `c2-demo` manager server as the hero |
| Capture | Playwright 1.61.1 headless Chromium at 1024×576, 12 fps, 93 PNG frames (`Page.captureScreenshot`), downscaled to 960×540 |
| Encoding | `gifenc` with one global 256-colour palette and per-frame diff bounding boxes; GIF frames carry only the changed rectangle, so the 7.7 s animation is 249 KB |

The animation shows the interaction end to end: sidebar **Plugins** click → settings
opens on the **MCP** tab → the panel loads the manager-owned `c2-demo` server
(`Connected`, `2 Tools`) → the card expands to `Source: MCP manager`, the read-only
notice and the tool inventory → the body scrolls the inventory into view → the
`Filter tools` input narrows the inventory to `mcp__c2-demo__echo` and is cleared again.
No frame is drawn or synthesized: every GIF frame is a screenshot of the running UI.

The GIF was decoded back after encoding and compared against the captured source frames:
25/25 frames at 960×540, mean per-channel error 2.67/255 and at most 0.0002% of
pixels (1 px) above a 48/255 difference (palette quantisation only).

## Environment and commands

```sh
# isolated DSH_HOME under /tmp; profile web; plugin installed from this checkout
DSH_HOME=<tmp> dsh plugin --profile web add /mnt/d/Projects/dsh/plugins/dsh-mcp-panel
# profile patch layer declares the demo manager server under the manager row
DSH_HOME=<tmp> dsh web --no-open --port 3131
# Playwright Chromium (private browser path), 1440x900, DPR 1:
#   dismiss Preview Notice -> click sidebar Plugins -> click MCP tab -> expand c2-demo
```

The token-authenticated URL is never stored in this repository or in any artifact.

## Assertions recorded at capture time

- `[role=tab]:has-text('MCP')` is selected; `[data-dsh-mcp-panel]` renders.
- Summary reads `1 servers: 1 connected, 0 with errors`.
- `[data-mcp-server="c2-demo"]` has `data-open=true`; badge `Connected`; tool count `2 Tools`.
- Details: `Source` → `MCP manager`, `Status` → `Connected`, `Attempt` → `0/—`.
- Target: `stdio node /tmp/mcp-c2-server.mjs`.
- The manager-owned row renders **no** Edit/Remove action — it is listed read-only.

The full machine-readable record (selectors, assertions, asset list) is in
[`capture.json`](../../capture.json) and [`screenshots.json`](../../screenshots.json)
(`"real": true`).

## Re-capturing

Run the same three commands against a fresh isolated `DSH_HOME` and repeat the click
sequence in `capture.json#storyboard`; no synthetic rendering is involved.

For the animated demo, repeat the click sequence over a 1024×576 viewport while taking
`Page.captureScreenshot` at 12 fps (the token URL stays out of every artifact), store the
frames outside the repository, then encode them with `gifenc` (global palette + per-frame
diff box) to 960×540 / 10 fps. The full step list and selectors are in
[`capture.json#demo`](../../capture.json); the README animation is exactly the frames
captured this way, never redrawn.
