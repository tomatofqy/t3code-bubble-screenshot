# t3code-bubble-screenshot

A lightweight, standalone frontend addon for [T3 Code](https://github.com/pingdotgg/t3code) that lets you **select specific conversation bubbles** and export them as crisp **2× Retina long PNG screenshots** — zero extra runtime dependencies.

为 [T3 Code](https://github.com/pingdotgg/t3code) 打造的轻量独立前端插件：**在长对话中自由勾选具体气泡，一键预览、复制或导出 2× 高清长截图（PNG）**，零额外第三方运行时依赖。

<p align="center">
  <img src="docs/preview-dark.png" width="49%" alt="Dark theme preview" />
  <img src="docs/preview-light.png" width="49%" alt="Light theme preview" />
</p>

## Features / 功能特性

- **Bubble Selection Mode / 气泡多选模式**
  - Toggle from the thread header camera button or Command Palette (`⌘K` → `Export long screenshot` / `导出长截图`).
  - **Click** to toggle individual bubbles (user messages, assistant replies, sent messages, proposed plans); **`Shift + Click`** to select a contiguous range.
  - Tool-call work logs dim automatically while selecting; selection state persists smoothly across virtualized scrolling and always exports in chronological order.
  - **`html_render` cards are selectable too**: the stored page is re-rendered once (scripts included, in a sandboxed frame) and rasterized into the export, instead of being dropped the way a live iframe would be.
- **Live Preview & Customization / 实时预览与排版设置**
  - Width presets: **Compact (600px)** · **Standard (720px)** · **Wide (860px)**.
  - Theme modes: **Current theme** (inherits your active T3 Code palette, e.g. Grove / Ocean / Ember / Iris) · **Light** · **Dark**.
  - Toggleable **Header**, **Timestamps**, and **Footer**.
- **High-DPI Pure Client Capture / 纯前端高清出图**
  - **Copy PNG** straight to clipboard (paste directly into Slack / Lark / WeChat) or **Save PNG** with a sanitized filename.
  - Reuses T3 Code's native `ChatMarkdown`, user bubbles, and image/file attachments; automatically inlines images **and the webfonts actually used by the selected bubbles** as `data:` URIs (so Inter / theme typography never silently falls back to a system font), wraps long code lines, and clamps canvas scale for very tall threads.
  - **Nothing gets clipped horizontally**: chat tables leave their scroll viewport and reflow to the export width, and an HTML render wider than the card is captured at its own width, then scaled down to fit.
- **Clean, Idempotent Installer / 无侵入可逆安装器**
  - Installs via marker-wrapped surgical hooks in only 4 host files — survives upstream line shifts, re-runs idempotently, and uninstalls byte-for-byte cleanly.

## Quick Start / 快速使用

### 1. Apply to an existing local `t3code` checkout / 安装到已有本地 `t3code` 仓库

```bash
git clone https://github.com/tomatofqy/t3code-bubble-screenshot.git
cd t3code-bubble-screenshot

# Apply hooks & build apps/web/dist in one command:
node scripts/apply.mjs /path/to/t3code --build
```

### 2. Or clone upstream `t3code` and build from scratch / 从零拉取上游并一键构建

Match the release tag shown in **About T3 Code** (for example `v0.1.16-nightly.20261209.5967`):

```bash
node scripts/apply.mjs ./t3code-custom --clone --tag v0.1.16-nightly.20261209.5967 --build
```

### 3. Load in T3 Code Desktop / 在 T3 Code 桌面端加载

1. Open T3 Code Desktop → **View → Use Custom Frontend…**
2. Select `<t3code-dir>/apps/web/dist` and click **Trust and Use**.
3. Open any thread and click the **Camera icon** in the top-right header (or run `⌘K` → **Export long screenshot**).

## CLI Commands / 命令一览

```bash
# Install or update plugin files & hooks
node scripts/apply.mjs /path/to/t3code

# Install and immediately build apps/web/dist
node scripts/apply.mjs /path/to/t3code --build

# Check installation status (exit code 0 if up to date)
node scripts/apply.mjs /path/to/t3code --check

# Preview without writing files
node scripts/apply.mjs /path/to/t3code --dry-run

# Cleanly revert all host hooks and remove plugin files
node scripts/remove.mjs /path/to/t3code
```

## Updating When T3 Code Upgrades / 上游升级如何同步

1. In your `t3code` checkout, run `node scripts/remove.mjs /path/to/t3code`.
2. Pull or checkout the new upstream T3 Code release tag.
3. Re-run `node scripts/apply.mjs /path/to/t3code --build`.

## Repository Layout / 仓库结构

```text
t3code-bubble-screenshot/
├── src/                                  # Standalone plugin modules (copied into apps/web/src/components/chat/)
│   ├── screenshotExportStore.ts          # Zustand selection store, Shift+click range logic, scale clamping
│   ├── screenshotExportStore.test.ts     # Unit tests
│   ├── screenshotCapture.ts              # DOM -> SVG foreignObject -> 2x Canvas PNG rasterizer
│   ├── screenshotCapture.browser.test.tsx# Chromium browser capture test
│   ├── ThreadScreenshotCard.tsx          # Exportable card renderer (ChatMarkdown + user bubbles + attachments)
│   └── ThreadScreenshotExport.tsx        # Header button, selectable row wrapper, floating bar & preview modal
├── scripts/
│   ├── patchHooks.mjs                    # Anchor-based idempotent hook patcher & byte-for-byte reverter
│   ├── apply.mjs                         # Installer / builder CLI
│   └── remove.mjs                        # Uninstaller CLI
├── tests/
│   └── patchHooks.test.mjs               # Apply / idempotency / revert roundtrip tests
└── docs/
    ├── preview-dark.png
    └── preview-light.png
```

### Minimal Host Integration Points (4 files)

- `apps/web/src/components/chat/timelineRowContext.ts` — 3 optional selection fields on `TimelineRowSharedState`
- `apps/web/src/components/chat/ChatHeader.tsx` — renders `<ScreenshotExportHeaderButton />`
- `apps/web/src/components/CommandPalette.tsx` — registers the `Export long screenshot` action
- `apps/web/src/components/chat/MessagesTimeline.tsx` — wires `useScreenshotTimelineSelection`, `<ScreenshotSelectableRow>`, and `<ThreadScreenshotExportLayer>`

## Testing / 测试

```bash
# Test hook patching, idempotency, and clean revert
npm test

# After applying to a t3code checkout, run unit tests inside t3code:
cd /path/to/t3code && vp test run apps/web/src/components/chat/screenshotExportStore.test.ts
```

## Compatibility / 兼容性

- Tested against `pingdotgg/t3code` `v0.1.16-nightly.20261209.5967` (`561a03ae`).
- Works in T3 Code Desktop (macOS / Windows / Linux Electron) and Chromium browsers.

## License

[MIT](./LICENSE)
