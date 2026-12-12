# Aaliyan Amjad / The Moebius Broadsheet (Edition 2026)

Full plan: `.orchestration/MASTER_PLAN.md`. Where the two differ, this file wins. Copy and facts come verbatim from `content.md`.

## Visual World
Revision `D1`. Surface Mode **Experience** (secondary Persuade path: one-click résumé/contact ledger in a persistent press rail).
Visitors (hiring, clients) come to explore six real volumes and inspect their post-mortems, using Aaliyan's real photos, work and words. The first screen shows the `AALIYAN` headline, the seated cutout and the press rail.
Thesis: "I build web pages that stay readable". Tactile cotton-rag editorial typography: real selectable, searchable, translatable DOM text layered in Z-space over subtle GLSL paper relief. Materials: 300gsm paper, espresso ink, vermilion press stamp, 1px registration rules, film grain. Palette is taken from the wardrobe in `pic-1..7`.
References: Aristide Benoist and Cyd Stumpel (WebGL serves print structure); Studio Freight and Dennis Snellenberg (weighted scroll, velocity skew, magnetic buttons with lagged inner label, lagged inspection lens); Lusion (closed camera spline).

## Rejected Clichés
- Dark slate `#0f172a` void with cyan/purple neon and a floating wireframe icosahedron hides the work. Use cotton rag and printed folio plates.
- Three equal rounded glass bento cards flatten six volumes with different evidence. Use an index ledger.
- Fake pulsing "AVAILABLE" dot: use the verbatim line "Not actively looking, but open to work."
- Percentage skill bars are unfalsifiable. Use `learning` / `working in it` / `comfortable` with a live proof each.
- `Inter` / `Space Grotesk` gradient-clip titles, `transition-all`.

## Macro-Layout ID
**M01 Editorial Broadsheet Asymmetric Grid** (Hero, About) → **M05 Specimen & Index Ledger** (Selected Work, Skills) → **M02 Spatial Canvas + Minimal HUD** used as a portal bridge (Colophon back to cover).
DOM order: press rail, Cover (`#cover`), Volumes 01–06 (`#volumes`), Dossier (`#about`), Skills (`#skills`), Overlook, Colophon (`#contact`), Portal Bridge, inert hero clone.

| Width | Tracks and focal region | Behaviour |
| --- | --- | --- |
| 1440 | M01 `"lead lead brief" "lead lead digest" / 2fr 1fr 1fr`; M05 `"index specimen" "index metrics" / 17rem minmax(0,1fr)` | Focal: headline + cutout on plinth |
| 1366×768 | Brief rail 16rem, index 13rem | Headline, face, plinth and rail above the fold |
| 390 | Single column: lead, brief, digest; index, specimen, metrics | Labeled volume selector, compass collapses to a button, no horizontal overflow |

## OKLCH Token Contract
Source `src/styles/tokens.css` (to be generated). Scope `:root` and `[data-theme="dark"]`. Hex is canonical; OKLCH is computed from it. Ratios measured with `token_contrast.py` (WCAG 2.1).

### Light (Cotton Rag & Espresso Ink, default)
| Role | Variable | Hex | OKLCH | Paired ratio |
| --- | --- | --- | --- | --- |
| Canvas | `--ds-surface` | `#F4EFE6` | `oklch(0.954 0.013 82.4)` | see ink rows |
| Raised | `--ds-surface-raised` | `#FAF7F1` | `oklch(0.977 0.009 84.6)` | see ink rows |
| Text | `--ds-text` | `#161412` | `oklch(0.193 0.005 67.5)` | 16.04 surface, 17.18 raised (AAA) |
| Muted | `--ds-text-muted` | `#59524A` | `oklch(0.443 0.016 71.1)` | 6.71 surface (AA), 7.19 raised (AAA) |
| Border | `--ds-border` | `#D8CFC0` | `oklch(0.858 0.023 80.7)` | 1.34 surface, decorative only |
| Action | `--ds-accent` | `#B33619` | `oklch(0.516 0.166 34.1)` | 5.30 surface, 5.67 raised (AA) |
| On action | `--ds-on-accent` | `#FFFDF9` | `oklch(0.994 0.006 84.6)` | 5.97 on accent (AA) |
| Focus | `--ds-focus` | `#B33619` | `oklch(0.516 0.166 34.1)` | 5.30 surface, 5.67 raised |

### Dark (Ink-Room: Overlook, Colophon)
| Role | Variable | Hex | OKLCH | Paired ratio |
| --- | --- | --- | --- | --- |
| Canvas | `--ds-surface` | `#141210` | `oklch(0.184 0.005 67.5)` | see ink rows |
| Raised | `--ds-surface-raised` | `#1E1B18` | `oklch(0.224 0.007 67.4)` | see ink rows |
| Text | `--ds-text` | `#F4EFE6` | `oklch(0.954 0.013 82.4)` | 16.31 surface, 14.96 raised (AAA) |
| Muted | `--ds-text-muted` | `#B9B0A2` | `oklch(0.761 0.022 79.1)` | 8.71 surface, 7.99 raised (AAA) |
| Border | `--ds-border` | `#332E29` | `oklch(0.305 0.011 67.4)` | 1.39 surface, decorative only |
| Action | `--ds-accent` | `#F06443` | `oklch(0.674 0.180 34.6)` | 5.88 surface, 5.39 raised (AA) |
| On action | `--ds-on-accent` | `#141210` | `oklch(0.184 0.005 67.5)` | 5.88 on accent (AA) |
| Focus | `--ds-focus` | `#F06443` | `oklch(0.674 0.180 34.6)` | 5.88 surface, 5.39 raised |

Borders are below 3:1: never the only boundary of a control. Controls use `--ds-text-muted` or a filled surface for their edge.
Spacing unit 4px. Radius: 0 for sheets and plates, 2px for controls. Dividers 1px solid `--ds-border`. Elevation: paper cast shadow only on lifted objects. Theme `::selection`, scrollbars and `:focus-visible` (2px `--ds-focus`, 2px offset).

## Font Pairing & Scale
Display `Fraunces` variable (`opsz 9..144`, `wght 300..800`, `SOFT`, `WONK`), fallback Georgia, serif. Body `Instrument Sans`, fallback system-ui. Data `JetBrains Mono`, fallback ui-monospace.

| Role | Size 390 / 1440 | Line height | Tracking | Measure |
| --- | --- | --- | --- | --- |
| Display `clamp(2.75rem, 7.4vw, 7.25rem)` | 2.75rem / 6.66rem | 0.94 | -0.03em | 12ch |
| Body | 1.0625rem / 1.0625rem | 1.62 | 0 | 62ch max |
| Data (PKT clock, `33.6844° N, 73.0479° E`, `000°–359°`) | 0.78rem | 1.4 | 0.02em | `tabular-nums` |

## Signature Interactive Moment & Motion Budget
**Moebius loop.** Input: wheel, trackpad or keyboard scroll past Colophon. State: a cotton proof sheet unfurls (scroll-scrubbed `clip-path`, `140dvh` bridge) into a `100dvh` inert hero clone; Lenis wraps modulo `limit` to 0. Result: bottom flows into the cover with no visible seam, both directions; `pose(1.0) === pose(0.0)`.
Keyboard: arrows, PageUp/Down, Space scroll; Home returns to cover; compass chapter buttons (`Cover`, `Volumes 01–06`, `Dossier`, `Skills`, `Colophon`) jump. Interrupt: scrub is position-driven, so reversing scroll reverses it.
Budget: scroll-scrubbed travel as above; hover/press 150–250ms `cubic-bezier(0.22, 1, 0.36, 1)`; press `scale(0.97)`; pointer parallax max 24px; at most 3 concurrent effects besides scroll. Animate only `transform`, `opacity`, `clip-path`; `font-variation-settings` ripple is limited to headings.
Target: p95 frame ≤16.7ms at 1366×768 on the user's Windows laptop while scrolling.
Reduced motion: `infinite: false`, clone hidden, parallax and 3D frozen to stills, visible focusable "Return to Cover ↑" at the foot of Colophon.
Failure: no JS or Lenis error leaves a normal finite document with the same return control.
Touch: Lenis documents `infinite` as needing `syncTouch: true` on touch devices, but the plan sets `syncTouch: false`. Until verified on a real device, touch uses the finite fallback.

Supporting hovers: precision reticle cursor (fine pointer only; never hides focus), Fraunces axis ripple, six volume preview micro-specimens (ordered node path; swatch/custom-order card; 5-plane parallax diagram; 10,000-SKU filter matrix; inch-by-inch rug price calculator; programme schedule grid), portrait depth/halftone, skill proofs, email copy stamp. Every hover has a focus and tap equivalent.

## 3D/Canvas Architecture
One `<canvas>` (`pointer-events: none`), vanilla Three.js WebGL2, held in `shallowRef`/`markRaw`, DPR `min(devicePixelRatio, 2)`, paused when hidden. Ticked only by `useMasterTicker` (`gsap.ticker`, `lagSmoothing(0)`, Lenis `autoRaf: false`); no other RAF loops.
Scene: six subdivided paper/brass plates (`VOL. 01–06`) on a closed `CatmullRomCurve3(points, true)` camera and gaze loop. Inputs: loop progress, `uScrollVelocity`, `uPointer`, theme mix, `aaliyan-seated-depth.png`. Shaders: paper flex (vertex), cotton relief and key/rim light (fragment). Wireframe toggle for the Three.js skill proof.
Owner: the controller disposes geometry, material, texture and renderer in `onUnmounted`. On `webglcontextlost`, show the DOM fallback; all content already exists in DOM.

Z-order in hero: plate < WebGL < display headline < seated cutout. Cutout sits `bottom: 0` behind the Press Datum Plinth.

## Project-Specific Banned Tells
- Cut bottom edge or floating torso on any cutout: check all three viewports and parallax extremes.
- Lifted cutout without cast shadow; headline stubs sinking below a horizon.
- Text rendered into canvas or images instead of DOM: check select and find.
- Invented facts, metrics or product text in micro-specimens: diff against `content.md`.
- Bystanders visible in contact frames (`pic-4`, `pic-7`): inspect crops.
- Green availability dot, percentage bars, gradient text, `01 //`, `transition-all`, `h-screen`.

## Implementation Contracts
Shared files, owned by the integrator only: `DESIGN.md`, `src/styles/tokens.css`, `src/styles/main.css`, `src/data/portfolio.ts`, `src/composables/useMasterTicker.ts`, `src/App.vue`, `package.json`, `vercel.json`.

| Worker | Exclusive paths | Contract |
| --- | --- | --- |
| `hero-parallax` | `components/sections/HeroBroadsheet.vue`, `components/chrome/PressCompassHud.vue` | Prop `isLoopClone` (inert, no duplicate IDs, no focusables); HUD emits `jump(chapterId)`, reads loop progress |
| `webgl-monolith` | `src/webgl/**`, `components/webgl/PressStageCanvas.vue` | `mount(host, subscribe)` returns `{ update, setWireframe, dispose }` |
| `volumes-showcase` | `components/volumes/**` | Reka UI disclosure per volume with "What I would do differently"; emits `focus-volume(index)` |
| `dossier-portal` | `AboutDossier`, `SkillsSpecimenLedger`, `IslamabadOverlook`, `ContactColophon`, `SeamlessPortalBridge`, `PrecisionCursor` | Skills emits `toggle-proof(id)`; Bridge renders `HeroBroadsheet isLoopClone` |

Validate at 1440×900, 1366×768, 390×844, with mouse, keyboard, touch and reduced motion. Gate: zero HIGH from `slop_check.py`, zero console errors, `vue-tsc` and build clean.
