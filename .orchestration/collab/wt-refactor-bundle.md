# wt-refactor-bundle — done (code commit a9f23a4)
- vite.config.ts manualChunks; 7 below-fold sections async in App.vue (placeholders hold height; telemetry + ScrollTrigger.refresh run after all load); motion-v, lucide-vue-next removed.
- Entry index 95.30 kB (was 1,134.88). Initial JS total 947 kB: index 95 + three 586 + vue-vendor 128 + gsap 115 + lenis 23.
- Verified: build OK; headless Edge 1440x900 preview: section order + loop clone OK, 0 console errors (API routes not served by preview).
- Unverified: 1366x768/390px visuals, CLS measurement, loop wrap, scroll restore.
- Open: three still loads upfront (ParticleContinuumEngine is above fold); deck toggle before its chunk arrives is ignored.
- Note: COLLAB.md not found.
