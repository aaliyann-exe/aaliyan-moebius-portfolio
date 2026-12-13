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

## Layout: 7 acts (~1,550dvh)
| Act | Height | Component | Content |
|---|---|---|---|
| I Hero | 115dvh | `HeroStage` | particle field, giant `AALIYAN AMJAD`, `hero-cutout` multi-plane parallax, positioning bar, magnetic CTAs; `isLoopClone` prop |
| II Philosophy | 160dvh | `PhilosophyStatement` | two velocity-skewed marquees, pinned word-by-word statement, metrics: 06 shipped projects, 10,000+ SKU storefront, since Sept 2022, 100% selectable DOM |
| III Flagship | 390dvh | `FlagshipShowcasePinned` | pinned 3D-depth showcase of projects 01–03, live UI previews, 3-part narrative, "What I would do differently" card |
| IV Client | 280dvh | `ClientArchitectureTrack` | Sideline Technologies 04–06: Ruggedyann variable matrix, Alluring Rugs shape + inch price calculator (demo rates labelled illustrative), World Life multi-page preview, "Visit live site ↗" cursor lens |
| V Craft lab | 210dvh | `InteractiveCraftLab` | 6 rated skills verbatim + stack; Fraunces axis scrubber, grid/contrast inspector, ticker + vortex/shockwave controls |
| VI About | 210dvh | `AboutAndTrajectory` | split-pinned; `standing-cutout` parallax, 3 bio paragraphs verbatim, 4 principles, timeline Sept 2022 → Air University BS CS → Sideline Technologies intern |
| VII Contact | 220dvh + 100dvh clone | `EmployerContactPortal`, `SeamlessWarpBridge` | "Not actively looking, but open to work.", live Asia/Karachi clock, copy email, GitHub, LinkedIn, résumé (web/PDF); converging particles into `[data-loop-clone]` |

## Particle continuum (`ParticleContinuumCanvas`)
- ≥8,192 GPU particles, WebGL2, Three.js custom GLSL.
- Cursor: raycast repulsion, curl-noise wake, click shockwave.
- Formations by scroll `0→1`: hero nebula → velocity filaments → project constellations → frequency field → timeline filament → vortex aperture.
- `attractor(1.0) === attractor(0.0)`; `pose(1.0) === pose(0.0)`.
- `shallowRef`/`markRaw`, DPR ≤2, ≤4 contexts, `pointer-events: none`, deterministic `dispose()`, static CSS fallback without WebGL2.
- Signal spine: continuous 1px line with a scroll-linked `#FF6A45` pulse from hero into the loop portal.

## Imagery
Exactly two cutouts in `public/portraits/` (PNG + WebP, transparent, EXIF stripped, defringed for `#08080A`):
- `hero-cutout` ← `originals/pic-1.jpg`: seated; chair-gap cleanup, halo erosion, bottom melt into surface.
- `standing-cutout` ← `originals/pic-6.jpeg`: full body; red-wall HSV decontamination, 2px halo removal.

No other original is ever copied or rendered. No photo gallery.

## Language
No print, bookbinding or comics metaphors, and no landscape-zone metaphors, in copy, file names, CSS or components. Banned-word regex lives in the master plan.
