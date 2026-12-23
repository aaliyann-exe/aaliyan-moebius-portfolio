# DESIGN.md: Dark Continuum V2

Canonical over `.orchestration/MASTER_PLAN.md` where they differ. Copy facts come only from `content.md`.

## Direction
Dark creative engineering built to hold an employer's attention: one particle continuum and one vermilion signal line connect seven acts into a seamless loop. Two themes: dark (Fire) is the default, light (Ice) is chosen by the visitor and stored in `localStorage` as `aaliyan:theme`.

## Color tokens (`src/styles/tokens.css`)
Hex is authoritative; OKLCH is computed from it.

### Dark (Fire)

| Token | Hex | OKLCH | Contrast on surface / elevated / interactive |
|---|---|---|---|
| `--ds-surface` | `#08080A` | `oklch(0.135 0.005 285.8)` | — |
| `--ds-surface-elevated` | `#111115` | `oklch(0.179 0.008 285.5)` | — |
| `--ds-surface-interactive` | `#18181E` | `oklch(0.212 0.012 285.4)` | — |
| `--ds-text` | `#F3F1EC` | `oklch(0.958 0.007 88.6)` | 17.73 / 16.69 / 15.66 |
| `--ds-text-muted` | `#9A989E` | `oklch(0.683 0.009 301.3)` | 7.01 / 6.60 / 6.19 |
| `--ds-border` | `#26262E` | `oklch(0.272 0.015 285.4)` | decorative hairline only (1.33) |
| `--ds-accent` | `#FF6A45` | `oklch(0.705 0.190 35.1)` | 7.05 / 6.64 / 6.23 |
| `--ds-on-accent` | `#08080A` | = surface | 7.05 on accent |
| `--ds-particle-gold` | `#E5C07B` | `oklch(0.825 0.097 82.3)` | 11.58 / 10.91 / 10.23 |
| `--ds-focus` | `#FF6A45` | = accent | |

### Light (Ice), `:root[data-theme='light']`

| Token | Value |
|---|---|
| `--ds-surface` | `#F4F8FC` |
| `--ds-surface-elevated` | `rgb(232 246 255 / 0.34)` |
| `--ds-surface-interactive` | `rgb(212 238 255 / 0.44)` |
| `--ds-text` | `#0B1626` |
| `--ds-text-muted` | `#334155` |
| `--ds-border` | `rgb(118 176 218 / 0.42)` |
| `--ds-accent` | `#075985` |
| `--ds-on-accent` | `#FFFFFF` |
| `--ds-particle-gold` | `#0E7490` |
| `--ds-frost-glint` | `#38BDF8` (decoration only) |
| `--ds-focus` | `#0284C7` |

Light surfaces are glass (`--ds-ice-*`). A glass rule must leave out the selected or filled state of a control, otherwise its white label lands on white. Theme rules for a component stay in its scoped styles; bare class names in a global block restyle other components.

Rules: control boundaries that must be perceivable use `--ds-text-muted`, not `--ds-border`. No slate-blue darks, no cyan/purple/indigo neon, no gradient text. Theme `::selection`, scrollbars, `:focus-visible`.

## Typography
- Display: Fraunces variable (`opsz 9..144`, `wght 300..800`, `SOFT 0..100`, `WONK 0..1`), per-glyph cursor-proximity axis ripple.
- Body: Instrument Sans, `1.0625rem` / `1.62`, max `62ch`.
- Data: JetBrains Mono, `0.78rem`, `0.02em`, `tabular-nums`.
- Per-glyph splitting keeps the full string as the accessible name and selectable text.

## Motion
- Masked line rises; directional border/line draws with `cubic-bezier(0.16,1,0.3,1)` or `cubic-bezier(0.22,1,0.36,1)`.
- Cursor-tracking spotlight borders, magnetic spring hover, `:active { scale: 0.97 }`.
- Never `transition-all`. Use `dvh`, never `h-screen`.
- One `requestAnimationFrame` loop, `useMasterTicker`, drives Lenis (`infinite: true`, `autoRaf: false`) and every scene. Callbacks run in a read phase, then a write phase. No GSAP.
- Slow machines get `html[data-perf='lite']`: no glass blur and no section wipes.
- `prefers-reduced-motion: reduce` or coarse pointer: finite scroll, static particle pose, no pinning scrub, visible "Return to top" control.

## Layout: 7 acts (1,470dvh; `ACTS` in `src/data/portfolio.ts`)
| Act | Height | Component(s) | Content |
|---|---|---|---|
| I Hero | 115dvh | `HeroStage` | particle field, giant `AALIYAN AMJAD`, `standing-cutout` parallax, pitch, magnetic CTAs; `isLoopClone` prop renders the loop clone |
| II Work | 420dvh | `WorkCarousel` + `ProjectDetailView` + `WormholePortalCanvas` | six projects as ribbon, strip or grid; case study view with a link to `/work/<slug>`; live sandboxes (`RoadmapSandbox`, `CrochetOrderSandbox`, `RugCalculatorSandbox`, `VariantMatrixSandbox`, `PageRouteSandbox`, `SiteTelemetrySandbox`) |
| III Philosophy | 250dvh | `PhilosophyStatement` | two velocity-skewed marquees, pinned word-by-word statement, `HERO_METRICS`: 6 projects shipped (three for clients), 10,000+ products in the Ruggedyann store, programming since Sept 2022, at Sideline Technologies since Dec 2025 |
| IV Stack | 150dvh | `TechStackGrid` | tool tiles filtered by category (Writing, Building, 3D & Motion, Client & QA, Shipping); inspector panel |
| V Off-screen | 100dvh | `PersonalWorlds` + `SpotifyWorldCard` | six personal worlds (Coffee, Minecraft, Blender, Anime, Perfumes, Music); `childhood-cutout`; live Spotify card with offline fallback; `VoxelEasterEgg` block game |
| VI About | 175dvh | `AboutAndTrajectory` + `TrajectoryLoom` + `GitHubActivityField` | cat avatar; bio and principles verbatim from `portfolio.ts`; trajectory loom: Sept 2022 hobby, Dec 2025 intern, Aug 2026 Air University BS CS, Sept 2026 software engineer; GitHub history |
| VII Contact | 260dvh | `EmployerContactPortal` + `VisitorSignalStrip` | `PROFILE.availability`, live Asia/Karachi clock, copy email, GitHub, LinkedIn, résumé (web and PDF); the visitor line, where each visitor sets the height of the next point |
| Loop portal | 220dvh, outside the act sum; overlaps last 100dvh | `ThinkPadLoopPortal` | sticky 100dvh stage; drives the `[data-loop-clone]` `HeroStage` while overlapping |

Act heights are `ACTS.heightDvh`, which drive scroll mapping. Section `min-height` values in components may differ (e.g. `WorkCarousel` ribbon mode 420dvh, `HeroStage` 155dvh); the source value governs scroll mapping.

## Pages outside the app
- `/work/<slug>`: one static, shareable page per project, written at build time by `scripts/static-pages.ts` from `portfolio.ts`.
- `/resume` and `/resume.pdf`: `public/resume.html` is the source; `npm run resume` prints the PDF.
- Without JavaScript the home page shows the same facts as plain HTML.

## Particle continuum (`ParticleContinuumCanvas`)
- ≥8,192 GPU particles, WebGL2, Three.js custom GLSL.
- Cursor: raycast repulsion, curl-noise wake, click shockwave.
- Formations by scroll `0→1`: hero nebula → velocity filaments → project constellations → frequency field → timeline filament → vortex aperture.
- `attractor(1.0) === attractor(0.0)`; `pose(1.0) === pose(0.0)`.
- `shallowRef`/`markRaw`, DPR ≤2, ≤4 contexts, `pointer-events: none`, deterministic `dispose()`, static CSS fallback without WebGL2.
- Signal spine: continuous 1px line with a scroll-linked `#FF6A45` pulse from hero into the loop portal.

## Imagery
Cutouts in `public/portraits/`: transparent, EXIF stripped, defringed for `#08080A`.
- `standing-cutout` (`.webp`, `-color.webp`) ← `originals/pic-6.jpeg`: full body, Hero; red-wall HSV decontamination, 2px halo removal.
- `childhood-cutout.webp` (430×707): Off-screen, lazy-loaded.

Cat avatars in `public/cats/`: `cat-pfp.jpg` crossfades to `cat-github.jpg` on hover/focus (`CAT_AVATARS`). Used in the nav badge, About, and the Contact GitHub row.

No other original is ever copied or rendered. No photo gallery.

## Chrome
- `MusicDeck3D`: bottom-left Lo-Fi deck, choreographed expand/close; accepts a dropped audio file. Header waveform hidden when music is off.
- `NavigationBar`, `SignalSpine`, `MagneticCursor`, `ParticleContinuumCanvas` (WebGL, `pointer-events: none`).

## Language
No print, bookbinding or comics metaphors, and no landscape-zone metaphors, in copy, file names, CSS or components. Banned-word regex lives in the master plan.
