---
name: kinetic-card-studio
display_name: 网址一键生成产品实录大片
display_name_en: SiteReel — URL to Product Demo Video Studio
description: "Turn any website URL into a Screen-Studio-style product demo video studio (studio.html) with real page capture, 60fps smooth scrolling, animated macOS cursor, click ripple & auto-zoom, procedural Web Audio SFX, and one-click browser video export (.mp4/.webm). Zero Playwright, zero FFmpeg, zero npm installs. Supports 16:9, 9:16, 3:4, and 1:1 aspect ratios across 6 calibrated light-first and dark themes."
description_zh: "丢一个网址，10秒生成Screen Studio级产品宣传片：自动抓官网、拟真滚屏点击、镜头推近特写，浏览器直接导出MP4。"
description_en: "Turn any website URL into a Screen-Studio-style product demo video with real page capture, smooth scrolling, cursor click-zoom, and one-click browser export—zero Playwright or FFmpeg."
author: zzzzzy
license: Proprietary
compatibility: Requires Node.js 18+ and local Google Chrome / Chromium / Edge / Brave (zero npm dependencies, zero Playwright, zero FFmpeg)
version: "2.0.0"
examples:
  - "给我做一条 https://skills.zengchuan.cn 的 16:9 官网实录宣传片，自动滚屏、点击「浏览全部技能」并推近特写"
  - "把本地开发中的 http://localhost:3000 做成 9:16 竖屏发布短视频，配清脆点击音效和浅色画廊风窗口"
  - "用国潮墨韵风格为我的产品官网生成一个 3:4 小红书动态预览工作台，支持浏览器改字幕导出视频"
examples_zh:
  - "给我做一条 https://skills.zengchuan.cn 的 16:9 官网实录宣传片，自动滚屏、点击「浏览全部技能」并推近特写"
  - "把本地开发中的 http://localhost:3000 做成 9:16 竖屏发布短视频，配清脆点击音效和浅色画廊风窗口"
  - "用国潮墨韵风格为我的产品官网生成一个 3:4 小红书动态预览工作台，支持浏览器改字幕导出视频"
examples_en:
  - "Capture https://example.com, simulate scroll & click with auto-zoom, and build a 16:9 product demo studio"
  - "Create a 12-second 9:16 vertical product launch motion reel in a clean light gallery theme with one-click browser export"
  - "Turn these core features and metrics into a 16:9 kinetic typography video with procedural sound effects"
metadata:
  version: "2.0.0"
  category: design-and-launch
---

# Kinetic Card Studio

Build **self-contained, zero-dependency HTML5 Canvas motion video studios** (`studio.html`) with procedural Web Audio sound effects and **one-click browser video export** (`.mp4` / `.webm`) + cover `.png` export—with **zero Playwright, zero FFmpeg, and zero npm installs**.

## Workflow

Follow these three steps in order:

### Step 1: Choose Website URL Mode (Recommended) or Kinetic JSON Mode

- **Mode A — Live Website Demo (`--url`)**: When the user gives a website URL (live `https://...` or local `http://localhost:3000`), run:

```bash
node "<skill-dir>/scripts/build-studio.mjs" --url "<website-url>" --out "<output-dir>"
```

This uses your local Chrome/Edge over native CDP (zero Playwright, zero npm packages) to capture the real full page, locate and click a key CTA button, and compose a 5-scene Screen-Studio walkthrough (`hero-hook` → `browser-hero` → `browser-scroll` → `browser-click-zoom` with animated cursor, click ripple & 1.48x zoom → `cta-outro`). Pass `--click "<button-text>"` to target a specific button.

- **Mode B — Kinetic Typography (`showreel.json`)**: When the user wants pure text/metric motion cards without a website, use [`assets/showreel.example.json`](assets/showreel.example.json) as your schema template and run:

- **Aspect Ratios (`ratio`)**:
  - `9:16` (`1080×1920`, 小红书 / 抖音 / 视频号竖屏)
  - `16:9` (`1920×1080`, B站 / YouTube / 官网横屏)
  - `3:4` (`1080×1440`, 小红书动态封面)
  - `1:1` (`1080×1080`, 即刻 / 朋友圈方图)
- **Themes (`theme`)**:
  - Light-first Taste-Design palettes: `gallery-alabaster` (default), `swiss-poster`, `guochao-ink`, `sage-editorial`
  - Dark palettes: `obsidian-keynote`, `terminal-craft`
- **Scene Layouts (`type`)**:
  - `hero-hook`: Eyebrow badge, kinetic headline (`*word*` for accent color), subheadline, animated accent rule
  - `kinetic-type`: Rhythmic stacked kinetic lines with staggered spring entrance and progress arc
  - `metrics-reveal`: Up to 3 animated count-up metric cards (`value`, `label`, `unit`)
  - `feature-steps`: Up to 3 staggered feature cards sliding in with check badges (`items`)
  - `cta-outro`: Centered brand lockup, closing headline, CTA pill (`cta`), and domain footer
- **Taste-Design Guardrails**:
  - Wrap at most 1–2 punch words per headline in `*asterisks*` for the single accent color.
  - No emojis in headlines, no AI clichés ("赋能/颠覆/Elevate/Seamless"), and never invent fake metrics unless the user explicitly supplied them.

### Step 2: Build the Offline Motion Studio

Run the zero-dependency generator:

```bash
node "<skill-dir>/scripts/build-studio.mjs" "<path/to/showreel.json>" --out "<output-dir>"
```

Optional flags:
- `--theme <id>`: Override theme (`gallery-alabaster`, `swiss-poster`, `guochao-ink`, `sage-editorial`, `obsidian-keynote`, `terminal-craft`)
- `--ratio 9:16|16:9|3:4|1:1`: Override output aspect ratio
- `--json`: Print structured JSON summary

### Step 3: Validate Offline Integrity & Deliver

Run the strict validator:

```bash
node "<skill-dir>/scripts/validate.mjs" "<output-dir>" --strict
```

Confirm zero external CDN dependencies and valid embedded `SHOWREEL_DATA`, then instruct the user to open `<output-dir>/studio.html` in Chrome, Edge, or Safari to preview with sound, tweak any scene's text or theme live, and click **「一键导出视频」** or **「导出封面 PNG」**.

## 交付后给用户的使用说明（必须用中文告知）

生成完 `<output-dir>/studio.html` 后，请在回复中用简洁中文告诉用户：
1. **怎么打开**：推荐用 Chrome / Edge 浏览器打开生成的 `studio.html`（直接双击或在终端运行 `open "<output-dir>/studio.html"`）。
2. **怎么微调**：点击播放条上方 `#1 ~ #5` 镜头标签可跳转任意镜头；右侧可随时切换 6 套视觉主题、4 种画幅（`16:9` / `9:16` / `3:4` / `1:1`）并实时修改主副标题（用 `*词*` 标亮强调色）。
3. **怎么导出视频**：点击右下角 **「一键导出视频（MP4 / WebM）」**，等待录制完成后即可自动下载或点击绿色「点击保存视频」按钮另存到本地（若在内置预览窗被拦截，可右键播放器选择「将视频存储为」）。
