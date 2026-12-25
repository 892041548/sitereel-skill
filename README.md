<p align="center">
  <img src="./docs/logo.png" width="96" alt="SiteReel Logo" />
</p>

<h1 align="center">SiteReel (`kinetic-card-studio`)</h1>

<p align="center">
  <strong>Give it one URL → get a Screen-Studio-style product demo video studio in 10 seconds.</strong><br/>
  Zero Playwright · Zero FFmpeg · Zero <code>npm install</code> · 100% local
</p>

---

## Why SiteReel?

Recording and editing product demos for Product Hunt, X, or launch pages usually means installing heavy browser automation, fighting FFmpeg pipelines, or paying $29/mo for screen-studio tools.

**SiteReel** is a zero-dependency Agent Skill (for **Claude Code, Cursor, Codex CLI, Gemini CLI, Antigravity, and WorkBuddy**) that:
1. Connects directly to your local Chrome/Edge via native Node.js CDP (no Playwright download).
2. Captures your live website (`https://...` or `http://localhost:3000`), locates a key CTA button, and clicks it to record before/after states.
3. Packages everything into a single self-contained `studio.html` with:
   - **60fps smooth vertical scroll** inside a macOS browser frame
   - **Animated macOS cursor + click ripple + procedural click SFX**
   - **1.48x Screen-Studio auto-zoom** onto the clicked interaction
   - **6 Taste-Design themes** (`gallery-alabaster`, `swiss-poster`, `guochao-ink`, `sage-editorial`, `obsidian-keynote`, `terminal-craft`)
   - **4 aspect ratios** (`16:9`, `9:16`, `3:4`, `1:1`) & **live caption editing**
   - **One-click browser MP4 / WebM & PNG export** (no FFmpeg required)

| Live Website Capture | Auto Cursor Click & 1.48x Zoom |
| :---: | :---: |
| ![Live Website Capture](./docs/shot-1-hero.png) | ![Auto Cursor Click & Zoom](./docs/shot-3-click-zoom.png) |

---

## Quick Start

Requires only **Node.js 18+** and a local **Chrome / Edge / Brave** browser.

```bash
# 1. Clone into your agent skills directory
git clone https://github.com/892041548/sitereel-skill.git ~/.claude/skills/kinetic-card-studio

# 2. Or run directly from the CLI on any URL
node scripts/build-studio.mjs --url "https://skills.zengchuan.cn" --out ./demo-out --theme gallery-alabaster --ratio 16:9

# 3. Validate offline integrity (zero CDN links)
node scripts/validate.mjs ./demo-out --strict
```

Then open `./demo-out/studio.html` in Chrome/Edge, tweak any scene's captions or theme, and click **Export Video (MP4 / WebM)**.

---

## More Deterministic Agent Skills

Looking for zero-dependency skills for **App Store / Chrome Web Store screenshots**, **SaaS Pre-Launch Security Audits**, or **Offline Repo Architecture Maps**?
- [skills.zengchuan.cn](https://skills.zengchuan.cn)
- [Codebase Architecture Map & Dependency Graph Generator on Agensi](https://www.agensi.io/skills/codebase-architecture-map-dependency-graph-generator)
