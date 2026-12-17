# Fire Ring

- [x] Fire release ring, ember ejection, rotating solar hold, and blue-white peak.
- [x] Six-point Ice crystals, particle gusts, rotating Ice hold, and viewport-wide charged release.
- [x] Procedural hold audio and SFX mute handling.
- [x] `npx vue-tsc --noEmit` and WebGL smoke at 1440x900, 1366x768, and 390x844.
- [ ] `npm run build` blocked by missing `/assets/spotify-logo.webp` in `SpotifyWorldCard.vue`.

## Touched Files

- `src/webgl/ParticleContinuumEngine.ts`
- `src/webgl/shaders.ts`
- `src/composables/useMasterTicker.ts`
- `src/components/chrome/uiFoley.ts`
- `.orchestration/collab/fire-ring.md`

## Resume Pointer

Both holds peak at 2.4 seconds. The charged Ice ring reaches the farthest viewport corner.
Rerun `npm run build` after the `chrome-and-clip` Spotify asset fix lands in this checkout.
