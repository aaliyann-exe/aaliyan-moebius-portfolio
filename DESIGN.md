# DESIGN.md — Dark Continuum V2

Canonical over `.orchestration/MASTER_PLAN.md` where they differ. Copy facts come only from `content.md`.

## Direction
Dark creative engineering built to hold an employer's attention: one particle continuum and one vermilion signal line connect seven acts into a seamless loop. Dark only; no light theme.

## Color tokens (`src/styles/tokens.css`)
Hex is authoritative; OKLCH is computed from it.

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
- One GSAP master RAF ticker drives Lenis (`infinite: true`, `autoRaf: false`, `lagSmoothing(0)`).
- `prefers-reduced-motion: reduce` or coarse pointer: finite scroll, static particle pose, no pinning scrub, visible "Return to top" control.

## Layout: 7 acts (1,610dvh; `ACTS` in `src/data/portfolio.ts`)
| Act | Height | Component(s) | Content |
|---|---|---|---|
| I Hero | 115dvh | `HeroStage` | particle field, giant `AALIYAN AMJAD`, `standing-cutout` multi-plane parallax, positioning bar, magnetic CTAs; `isLoopClone` prop renders the loop clone |
| II Philosophy | 250dvh | `PhilosophyStatement` | two velocity-skewed marquees, pinned word-by-word statement, metrics: 06 shipped projects, 10,000+ SKU storefront, Sept 2022 programming since, 100% selectable DOM |
| III Work | 420dvh | `WorkCarousel` + `ProjectDetailView` + `WormholePortalCanvas` | project carousel; project detail view; fixed wormhole transit canvas; live sandboxes (`RoadmapSandbox`, `CrochetOrderSandbox`, `RugCalculatorSandbox`, `VariantMatrixSandbox`, `PageRouteSandbox`, `SiteTelemetrySandbox`) |
| IV Stack | 150dvh | `TechStackGrid` | tool tiles filtered by category (Writing, Building, 3D & Motion, Client & QA, Shipping); inspector panel |
| V Off-screen | 240dvh | `PersonalWorlds` + `SpotifyWorldCard` | six personal worlds (Coffee, Minecraft, Blender, Anime, Perfumes, Music); `childhood-cutout`; live Spotify card with offline fallback |
| VI About | 175dvh | `AboutAndTrajectory` + `TrajectoryLoom` + `PrincipleDemo` | cat avatar; 3 bio paragraphs verbatim; 4 principles; trajectory loom: Sept 2022 hobby, Dec 2025 intern, Aug 2026 Air University BS CS, Sept 2026 software engineer; principle demo |
| VII Contact | 260dvh | `EmployerContactPortal` | "Not actively looking, but open to work.", live Asia/Karachi clock, copy email, GitHub (cat avatar hover), LinkedIn, résumé (web/PDF) |
| Loop portal | 220dvh, outside the act sum; overlaps last 100dvh | `ThinkPadLoopPortal` | sticky 100dvh stage; drives the `[data-loop-clone]` `HeroStage` while overlapping |

Act heights are `ACTS.heightDvh`, which drive scroll mapping. Section `min-height` values in components may differ (e.g. `WorkCarousel` ribbon mode 420dvh, `HeroStage` 155dvh); the source value governs scroll mapping.

## Particle continuum (`ParticleContinuumCanvas`)
- ≥8,192 GPU particles, WebGL2, Three.js custom GLSL.
- Cursor: raycast repulsion, curl-noise wake, click shockwave.
- Formations by scroll `0→1`: hero nebula → velocity filaments → project constellations → frequency field → timeline filament → vortex aperture.
- `attractor(1.0) === attractor(0.0)`; `pose(1.0) === pose(0.0)`.
- `shallowRef`/`markRaw`, DPR ≤2, ≤4 contexts, `pointer-events: none`, deterministic `dispose()`, static CSS fallback without WebGL2.
- Signal spine: continuous 1px line with a scroll-linked `#FF6A45` pulse from hero into the loop portal.

## Imagery
Cutouts in `public/portraits/`: transparent, EXIF stripped, defringed for `#08080A`.
- `standing-cutout` (`.png`, `.webp`, `-color.png`) ← `originals/pic-6.jpeg`: full body, Hero; red-wall HSV decontamination, 2px halo removal.
- `childhood-cutout.png` (430×707): Personal Worlds, lazy-loaded. `childhood-placeholder.jpeg` sits in the folder but is not referenced in `src/`.

Cat avatars in `public/cats/`: `cat-pfp.jpg` crossfades to `cat-github.jpg` on hover/focus (`CAT_AVATARS`). Used in the nav badge, About, and the Contact GitHub row.

No other original is ever copied or rendered. No photo gallery.

## Chrome
- `LofiDeck3D`: bottom-left Lo-Fi toggle deck, choreographed expand/close; contains `MusicDeck3D` and `MusicVisualizer`. Header waveform hidden when music is off.
- `NavigationBar`, `LoopProgressRing`, `SignalSpine`, `MagneticCursor`, `IntroPreloader`, `ParticleContinuumCanvas` (WebGL, `pointer-events: none`).

## Language
No print, bookbinding or comics metaphors, and no landscape-zone metaphors, in copy, file names, CSS or components. Banned-word regex lives in the master plan.
