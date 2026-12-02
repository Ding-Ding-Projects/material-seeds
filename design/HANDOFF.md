# Material Seeds UI Redesign Handoff

This folder holds the checked-in design record (`canvas.json`, 8 `.dc.html` artboards, rendered `frames/`, and `REHEARSAL.md`) alongside the existing [deployment assistant design contract](./deployment-assistant.md), which is preserved untouched.

## Design tooling note

Because hosted `claude.ai/design` / `claude_design` MCP and Claude Opus subagent dispatch were unavailable in this environment, the design pass used Antigravity's native interactive design canvas paired with the full checked-in `design/` artifact set below. Every surface was then implemented directly in the real production files (`site/` and `deployment-assistant/ui/`), tested, and visually verified in headless Chromium.

## Canvas pages and boards

| Page | Board | Viewport | Shows | Sticky note summary |
| --- | --- | --- | --- | --- |
| `catalog-home` | `CatalogHome.dc.html` | 1440 × 1180 | Glass top bar, botanical hero + Seed Spotlight, 4 KPI tiles, collection pills, Regex search bar, sticky filter rail, product grid | `sticky-catalog-home` |
| `catalog-tools` | `CatalogOverlays.dc.html` | 1440 × 1100 | Regex Workbench (presets, flag pills, live match count), side-by-side Comparison modal, floating Compare dock | `sticky-catalog-overlays` |
| `catalog-tools` | `CatalogStates.dc.html` | 1440 × 960 | Product Details sheet, Display Settings modal (Theme, Accent, Per-page, Compact, Reduce motion), empty & offline states | `sticky-catalog-states` |
| `growing-guide` | `GrowingGuide.dc.html` | 1440 × 1080 | Editorial guide hero with quick-jump pills, 4-card Cabinet Suitability Reference Matrix, animated accordions | `sticky-growing-guide` |
| `deployment-assistant` | `DeploymentAssistant.dc.html` | 1280 × 980 | Windows Deployment Assistant studio: 3-step stepper, Docker target status, setup form with LAN switch, managed instance cards | `sticky-deployment-assistant` |
| `deployment-assistant` | `DeploymentStates.dc.html` | 1280 × 900 | 5-minute approval plan receipt, verified catalog URL banner, dark monospace container logs | `sticky-deployment-states` |
| `mobile` | `PhoneCatalog.dc.html` | 360 × 1520 | Narrow phone catalog explorer with single-row scrollable nav, collapsible Filters pill, and touch-sized cards | `sticky-phone-catalog` |
| `mobile` | `PhoneGuide.dc.html` | 360 × 1200 | Narrow phone Growing Guide with single-column suitability cards | `sticky-phone-guide` |

## Synchronized Tweaks

Every `.dc.html` artboard exposes identical Tweak properties and defaults:

- `accent` (color, default `#1f5c3e`; options `#1f5c3e`, `#386636`, `#35589a`, `#8b4a14`)
- `motion` (boolean, default `true`; setting `false` applies `.still` and stops all animations and transitions)
- `dark` (boolean, default `false`; switches tonal surface elevation to dark mode)
- `density` (enum, default `comfortable`; `comfortable` or `compact`)

## Motion inventory

- **Expressive / Ambient:** Soft radial glow drift in the catalog hero (`heroGlow`), live status dot pulse in the hero eyebrow and Deployment Assistant activity indicator (`pulseDot` / `pulseRing`), smooth slide-up entrance for the floating Compare dock (`dockIn`), and modal entrance scale/fade (`dialogIn`).
- **Standard UI transitions:** Staggered card and stat entrance (`riseIn`), card hover elevation and thumbnail zoom, toggle switch thumb glide, and accordion chevron rotation.
- **Reduced motion:** Honored everywhere via `@media (prefers-reduced-motion: reduce)` and the explicit `Reduce animations` / `Motion: Off` setting (`data-motion="reduced"` in production, `.still` on artboards).

## Production surfaces updated and security boundaries preserved

- **Catalog explorer & Portable Desktop (`site/index.html`, `site/style.css`, `site/app.js`, `site/sprout.svg`, `site/botanical.svg`):** Kept inside the exact 9-file allowlist of `desktop/policy.cjs`, with zero inline `<script>`, zero inline `<style>` attributes, zero remote fonts or CDNs, and all existing DOM IDs, data attributes, `.card a` merchant URLs, and bounded `regex-worker.js` execution preserved.
- **Growing guide (`site/docs.html`):** Updated to share `./style.css`, `./sprout.svg`, quick-jump links, and the 4-card Cabinet Suitability Matrix.
- **Windows Deployment Assistant (`deployment-assistant/ui/index.html`, `deployment-assistant/ui/style.css`, `deployment-assistant/ui/ui.js`):** Kept inside the strict 3-file allowlist and `default-src 'none'` CSP of `deployment-assistant/main.cjs`, preserving `<h1>Deployment Assistant</h1>`, all IPC element IDs, and honest target exclusions.

## Verification summary

- Automated tests: `npm test` (14/14 passed), `desktop` policy suite (3/3 passed), `deployment-assistant` model suite (3/3 passed), `node --check` on all JS files, and `py_compile` on `scripts/catalog.py`.
- Layout & viewport verification in headless Chromium: `0` px horizontal overflow and `0` px heading/spotlight right-edge clipping across `1440×900` (light & dark), `768×900`, `360×800` (catalog & guide), `1000×800` (deployment assistant light & dark), and `610×520` (deployment assistant minimum client size).
- Deployment Assistant live Docker actions were verified visually using a scratch-only mock `window.deploy` harness; real Docker Desktop deployment requires Windows with Docker Desktop running in Linux-container mode.
