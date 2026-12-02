# Design Rehearsal Notes

Rehearsal and frame inspection log for the Material Seeds UI redesign across the catalog explorer, growing guide, and Windows Deployment Assistant.

## Stageshow guidance and provenance

- Baseline guidance: Stageshow (`benjitaylor/skills`, folder `stageshow`, commit `299140fafd08df55a9c234e610c3f64af3f45531`), verified byte-for-byte across all 372 files.
- Closest gold patterns consulted: `hero-demo` (layered hero framing beside copy with a spotlight satellite card), `static-card` (quiet hierarchy and crisp spec tiles), `dark-hero` (tonal surface elevation in dark mode), `form-error` (clear inline validation and status callouts), and `device-pair` (desktop paired with narrow 360 px mobile design rather than squeezing).
- Adaptation note: Stageshow rules written specifically for animated marketing mockups (cursor choreography and loop seams) are marked not applicable to the live shippable web and Electron UI; restraint, framing, alignment, contrast, reduced-motion, and narrow-width redesign rules apply directly.

## Frames rendered and inspected

All 8 `.dc.html` boards in `design/` and live built surfaces (`site/index.html`, `site/docs.html`, `deployment-assistant/ui/index.html`) were rendered in headless Chromium and visually inspected:

- `design/frames/CatalogHome.png`, `CatalogHome-dark.png`, `CatalogHome-reduced-motion.png`
- `design/frames/CatalogOverlays.png`, `CatalogStates.png`
- `design/frames/GrowingGuide.png`
- `design/frames/DeploymentAssistant.png`, `DeploymentAssistant-dark.png`, `DeploymentStates.png`
- `design/frames/PhoneCatalog.png`, `PhoneCatalog-dark.png`, `PhoneGuide.png`

## Defects found during visual inspection and resolved

1. **Mobile 360 px header collision (caught on first `site-mobile-360` capture):** At 360 px width, the top app bar's navigation pill strip wrapped into two rows and crowded the brand mark. Fixed in `site/style.css` (`@media (max-width: 640px)`) by stacking `.top-actions` cleanly beneath `.brand`, keeping primary nav pills on a single scrollable row with 36 px touch height and placing the quick theme pill cleanly alongside.
2. **Mobile 360 px hero heading and spotlight clipping (caught via `getBoundingClientRect()` probe + capture):** `.hero-copy` and `.hero-art` lacked `min-width: 0` inside `.hero`, and `.spotlight` used `white-space: nowrap` with `flex: none`, pushing `h1` width to 432 px inside a 360 px viewport. Fixed by switching `.hero` and `.layout` mobile columns to `minmax(0, 1fr)`, adding `min-width: 0` on hero grid children, allowing `.spotlight` to wrap cleanly on narrow screens, and tightening mobile `h1` to `2.15rem`. Re-verified at 360 px: `overflowPx: 0`, `h1RightOverflow: 0`, `spotRightOverflow: 0`, `navOverlapBrand: false`.
3. **Compare dialog capture harness re-query fix:** Clicking `[data-compare]` triggers `updateCount()`, replacing card DOM nodes; re-querying `[data-compare]` after each toggle confirmed multi-item selection, floating compare dock activation, and modal table rendering.
