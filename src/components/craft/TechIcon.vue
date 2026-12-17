<script setup lang="ts">
withDefaults(defineProps<{
  name: string
  /** plays the hover loop */
  live?: boolean
  /** bump to replay the click impulse */
  burst?: number
}>(), { live: false, burst: 0 })
</script>

<template>
  <span class="ti" :class="[`ti--${name}`, { 'is-live': live }]" aria-hidden="true">
    <!-- keyed so every burst gets fresh nodes and the animation restarts -->
    <span :key="burst" class="ti-body" :class="{ go: burst > 0 }">
      <!-- three.js: a real CSS 3D cube -->
      <span v-if="name === 'threejs'" class="cube-wrap">
        <span class="cube"><i v-for="face in 6" :key="face" /></span>
      </span>

      <!-- vue: two chevrons on separate Z planes -->
      <span v-else-if="name === 'vue'" class="prism">
        <svg viewBox="0 0 24 24" class="layer back"><path d="M2 4h4.5L12 13.5 17.5 4H22L12 21Z" /></svg>
        <svg viewBox="0 0 24 24" class="layer front"><path d="M6.500 4h3.300L12 8l2.200-4h3.300L12 13.500Z" /></svg>
        <span class="sheen" />
      </span>

      <svg v-else viewBox="0 0 24 24">
        <template v-if="name === 'html'">
          <g class="c1"><path class="a" d="M7.500 6 2 12l5.500 6" /></g>
          <g class="c2"><path class="b" d="M16.500 6 22 12l-5.500 6" /></g>
          <path class="d" d="M14 5 10 19" />
        </template>

        <template v-else-if="name === 'css'">
          <g class="c1"><rect class="a" x="3" y="3" width="18" height="6" rx="1" /></g>
          <g class="c2"><rect class="b" x="3" y="12" width="7.500" height="9" rx="1" /></g>
          <g class="c3"><rect class="d" x="13.500" y="12" width="7.500" height="9" rx="1" /></g>
        </template>

        <template v-else-if="name === 'javascript'">
          <circle class="fx r1" cx="12" cy="12" r="10" />
          <circle class="fx r2" cx="12" cy="12" r="10" />
          <g class="c1"><path class="a" d="M13.500 2 5 13.500h6L10 22l9-12h-6.200Z" /></g>
          <path class="b" d="M19 3.500v3M17.500 5h3M4 18v3M2.500 19.500h3" />
        </template>

        <template v-else-if="name === 'typescript'">
          <g class="c1">
            <path class="a" d="M12 2.500 20.500 6v5.500c0 5-3.500 8.500-8.500 10-5-1.500-8.500-5-8.500-10V6Z" />
          </g>
          <g class="c2"><path class="b" d="M8 9.500h8M12 9.500V17" /></g>
          <path class="d" d="M2 19 19 2" />
        </template>

        <template v-else-if="name === 'python'">
          <g class="c1">
            <g class="a"><path d="M5 12V8c0-3.500 3-5 7-5s6 1.500 6 4.500-2 4.500-6 4.500" /><path d="M9 6.500h.1" /></g>
          </g>
          <g class="c2">
            <g class="b"><path d="M19 12v4c0 3.500-3 5-7 5s-6-1.500-6-4.500 2-4.500 6-4.500" /><path d="M15 17.500h.1" /></g>
          </g>
        </template>

        <template v-else-if="name === 'vite'">
          <path class="d" d="M2.500 5.500 12 22l9.500-16.500M2.500 5.500 8 6.500M21.500 5.500 16 6.500" />
          <g class="c1"><path class="a" d="M15.500 2 9 3.300l-.4 8 3-.7-.8 5.200 5.400-8.300-3.200.6Z" /></g>
          <path class="fx dash" d="M1 10h5M0 14h7M18 14h5" />
        </template>

        <template v-else-if="name === 'tailwind'">
          <g class="c1"><path class="a" pathLength="100" d="M3 9.500C5 4.500 8 4 11 6.500s5 4 10-1.500" /></g>
          <g class="c2"><path class="b" pathLength="100" d="M3 18.500C5 13.500 8 13 11 15.500s5 4 10-1.500" /></g>
        </template>

        <template v-else-if="name === 'gsap'">
          <path class="d" d="M3 20h18M3 20v-2M21 20v-2" />
          <g class="c1"><path class="a" d="M3 17C7 17 8 3 12 4s2 6 5 5 2-3 4-3" /></g>
          <g class="c2"><circle class="b" cx="3" cy="20" r="2" /></g>
        </template>

        <template v-else-if="name === 'blender'">
          <circle class="fx rim" cx="12" cy="12" r="10.500" />
          <g class="c1">
            <g class="a">
              <path d="M12 2v6M20.700 17 15.500 14M3.300 17 8.500 14" />
              <circle cx="12" cy="2.500" r="1" /><circle cx="20.500" cy="17" r="1" /><circle cx="3.500" cy="17" r="1" />
            </g>
          </g>
          <circle class="b" cx="12" cy="12" r="4" />
        </template>

        <template v-else-if="name === 'wordpress'">
          <circle class="d" cx="12" cy="12" r="10" />
          <g class="c1"><g class="a"><circle cx="12" cy="12" r="7.500" /><path d="m7 9 2.500 7.500L12 10l2.500 6.500L17 9" /></g></g>
        </template>

        <template v-else-if="name === 'woocommerce'">
          <g class="c1">
            <g class="a">
              <path d="M4 5h16a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-6l2 4-6-4H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
              <path d="M8.500 11V9.500a3.500 3 0 0 1 7 0V11M7 10h10l-1 4H8Z" />
            </g>
          </g>
          <g class="c2"><circle class="b" cx="20" cy="4" r="2.500" /></g>
        </template>

        <template v-else-if="name === 'elementor'">
          <g class="c1"><rect class="a" x="3" y="3" width="4" height="18" rx="1" /></g>
          <g class="c2"><rect class="b" x="10" y="3" width="11" height="4.500" rx="1" /></g>
          <g class="c3"><rect class="d" x="10" y="9.750" width="11" height="4.500" rx="1" /></g>
          <g class="c4"><rect class="e" x="10" y="16.500" width="11" height="4.500" rx="1" /></g>
        </template>

        <template v-else-if="name === 'playwright'">
          <g class="c1"><g class="a"><path d="M2 4c3 1.200 6.500 1.200 9.500 0v6c0 3.500-2.300 6-4.750 6S2 13.500 2 10Z" /><path d="M4.500 8.500h.1M9 8.500h.1M4.800 11.500c1 1.200 2.900 1.200 3.900 0" /></g></g>
          <g class="c2"><g class="b"><path d="M12.500 9c3 1.200 6.500 1.200 9.500 0v6c0 3.500-2.300 6-4.750 6s-4.750-2.500-4.750-6Z" /><path d="M15 13.500h.1M19.500 13.500h.1M15.300 18c1-1.200 2.900-1.200 3.900 0" /></g></g>
          <path class="fx beam" d="M1 2v20" />
        </template>

        <template v-else-if="name === 'vercel'">
          <path class="fx trail" d="M9 20v3M12 19v4M15 20v3" />
          <path class="fx boost" d="M7 20v3M12 19v5M17 20v3" />
          <g class="c1"><path class="a" d="M12 4 21 19H3Z" /></g>
        </template>

        <template v-else-if="name === 'cpp'">
          <g class="c1"><path class="a" d="M7 3h10l5 9-5 9H7l-5-9Z" /></g>
          <g class="c2"><path class="b" d="M8 12h4M10 10v4M14 12h4M16 10v4" /></g>
        </template>

        <template v-else-if="name === 'sql'">
          <g class="c1"><ellipse class="a" cx="12" cy="6" rx="8" ry="3" /></g>
          <g class="c2"><path class="b" d="M4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3" /></g>
        </template>

        <template v-else-if="name === 'php'">
          <g class="c1"><ellipse class="a" cx="12" cy="12" rx="10" ry="6.500" /></g>
          <g class="c2"><path class="b" d="M6 9v6M6 9h1.500a1.500 1.500 0 0 1 0 3H6M13 9v6M13 9h1.500a1.500 1.500 0 0 1 0 3H13" /></g>
        </template>

        <template v-else-if="name === 'nextjs'">
          <circle class="d" cx="12" cy="12" r="10" />
          <g class="c1"><path class="a" pathLength="100" d="M9 16V8l6.500 9" /></g>
          <g class="c2"><path class="b" d="M15.500 8v4" /></g>
        </template>

        <template v-else-if="name === 'nodejs'">
          <g class="c1"><path class="a" d="M12 2l8.500 5v10L12 22l-8.500-5V7Z" /></g>
          <g class="c2"><circle class="b" cx="12" cy="12" r="2.500" /></g>
        </template>

        <template v-else-if="name === 'rest'">
          <g class="c1"><path class="a" d="M3 8h16m-4-4 4 4-4 4" /></g>
          <g class="c2"><path class="b" d="M21 16H5m4-4-4 4 4 4" /></g>
        </template>

        <template v-else-if="name === 'git'">
          <path class="d" pathLength="100" d="M6 7v10M18 11c0 3-3 4-6 4s-6 0-6 2" />
          <g class="c1"><g class="a"><circle cx="6" cy="5" r="2" /><circle cx="6" cy="19" r="2" /><circle cx="18" cy="9" r="2" /></g></g>
        </template>

        <template v-else-if="name === 'glsl'">
          <g class="c1"><rect class="b" x="3" y="4" width="18" height="16" rx="2" /></g>
          <g class="c2"><path class="a" pathLength="100" d="M5 14c2-6 4-6 7 0s5 6 7 0" /></g>
        </template>

        <template v-else-if="name === 'figma'">
          <g class="c1"><g class="a"><path d="M8 3h4v6H8a3 3 0 0 1 0-6ZM12 3h4a3 3 0 0 1 0 6h-4Z" /></g></g>
          <g class="c2"><g class="b"><path d="M8 9h4v6H8a3 3 0 0 1 0-6Z" /><circle cx="15" cy="12" r="3" /></g></g>
          <g class="c3"><path class="d" d="M8 15h4v3a3 3 0 1 1-4-2.800Z" /></g>
        </template>

        <template v-else-if="name === 'devtools'">
          <g class="c1"><rect class="b" x="3" y="4" width="18" height="16" rx="2" /></g>
          <path class="d" d="M3 9h18" />
          <g class="c2"><path class="a" d="M10 12l7 3-3 1-1 3Z" /></g>
        </template>

        <template v-else-if="name === 'seo'">
          <path class="d" d="M3.500 16a9 9 0 1 1 17 0" />
          <g class="c1"><path class="a" d="M12 12l5-5" /></g>
          <g class="c2"><circle class="b" cx="12" cy="12" r="1.500" /></g>
          <path class="fx" d="M7 20h10" />
        </template>

        <template v-else-if="name === 'docker'">
          <g class="c1"><g class="a"><rect x="5" y="8" width="3.500" height="3.500" /><rect x="9.500" y="8" width="3.500" height="3.500" /><rect x="14" y="8" width="3.500" height="3.500" /><rect x="9.500" y="4" width="3.500" height="3.500" /></g></g>
          <g class="c2"><path class="b" d="M2 12.500h19c0 5-4 8-9 8s-10-3-10-8Z" /></g>
        </template>

        <template v-else-if="name === 'linux'">
          <g class="c1"><rect class="d" x="2" y="4" width="20" height="16" rx="2" /></g>
          <g class="c2"><path class="a" d="M6 9l3 3-3 3" /></g>
          <path class="b" d="M12 15h5" />
        </template>

        <template v-else-if="name === 'github'">
          <circle class="d" pathLength="100" cx="12" cy="12" r="10" />
          <g class="c1"><path class="a" d="M10 8l6 4-6 4Z" /></g>
        </template>

        <template v-else-if="name === 'cloudflare'">
          <g class="c1"><path class="a" d="M7 18a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 10a4 4 0 0 1-.5 8Z" /></g>
          <g class="c2"><path class="b" d="M9 21h6" /></g>
        </template>
      </svg>
    </span>
  </span>
</template>

<style scoped>
.ti { --size: var(--ti-size, 2.5rem); display: inline-block; width: var(--size); height: var(--size); flex: none; }
.ti-body { display: block; width: 100%; height: 100%; }
/* hover/focus/pinned bloom: halo in the icon's own colour */
.ti { transition: filter 240ms var(--ease-out-quint), scale 200ms var(--ease-out-quint); }
.ti.is-live { filter: drop-shadow(0 0 6px color-mix(in srgb, currentColor 55%, transparent)); }
@media (prefers-reduced-motion: no-preference) { .ti.is-live { scale: 1.06; } }
svg { display: block; width: 100%; height: 100%; overflow: visible; fill: none; stroke: currentcolor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
svg g, svg path, svg circle, svg rect { transform-box: view-box; transform-origin: 12px 12px; }
.fx { opacity: 0; }
.ti--typescript .d { opacity: 0; stroke: var(--ds-text); stroke-dasharray: 6 40; }
.ti--blender .rim, .ti--vite .dash { stroke: var(--ds-accent); }
.ti--playwright .beam { stroke: #6fdc97; stroke-width: 2.5; }
.ti--woocommerce .b { fill: var(--ds-surface-elevated); }

.prism { position: relative; display: block; width: 100%; height: 100%; perspective: 120px; transform-style: preserve-3d; }
.layer { position: absolute; inset: 0; }
.sheen { position: absolute; inset: 0; opacity: 0; background: linear-gradient(105deg, transparent 40%, color-mix(in oklab, var(--ds-text) 55%, transparent) 50%, transparent 60%); }

.cube-wrap { display: grid; place-items: center; width: 100%; height: 100%; perspective: calc(var(--size) * 5); }
.cube { --edge: calc(var(--size) * 0.56); position: relative; width: var(--edge); height: var(--edge); transform-style: preserve-3d; transform: rotateX(-30deg) rotateY(45deg); }
.cube i { position: absolute; inset: 0; border: 1.5px solid currentcolor; }
.cube i:nth-child(1) { transform: translateZ(calc(var(--edge) / 2)); }
.cube i:nth-child(2) { transform: rotateY(180deg) translateZ(calc(var(--edge) / 2)); }
.cube i:nth-child(3) { transform: rotateY(90deg) translateZ(calc(var(--edge) / 2)); }
.cube i:nth-child(4) { transform: rotateY(-90deg) translateZ(calc(var(--edge) / 2)); }
.cube i:nth-child(5) { transform: rotateX(90deg) translateZ(calc(var(--edge) / 2)); }
.cube i:nth-child(6) { transform: rotateX(-90deg) translateZ(calc(var(--edge) / 2)); }

/* hover loops sit on inner parts (.a .b .d .e); click impulses sit on wrappers (.c1-.c4, .fx) so both can run */
@media (prefers-reduced-motion: no-preference) {
  /* html: brackets snap outward, slash pulses */
  .ti--html.is-live .a { animation: html-l 1.4s var(--ease-out-expo) infinite; }
  .ti--html.is-live .b { animation: html-r 1.4s var(--ease-out-expo) infinite; }
  .ti--html.is-live .d { animation: pulse 0.7s ease-in-out infinite alternate; }
  .ti--html .go .c1 { animation: html-lx 600ms var(--ease-out-expo); }
  .ti--html .go .c2 { animation: html-rx 600ms var(--ease-out-expo); }

  /* css: blocks swap places like a re-flowing layout */
  .ti--css.is-live .a { animation: css-a 2.4s var(--ease-out-quint) infinite; }
  .ti--css.is-live .b { animation: css-b 2.4s var(--ease-out-quint) infinite; }
  .ti--css.is-live .d { animation: css-d 2.4s var(--ease-out-quint) infinite; }
  .ti--css .go .c1 { animation: drop 450ms var(--ease-out-expo) both; }
  .ti--css .go .c2 { animation: drop 450ms var(--ease-out-expo) 90ms both; }
  .ti--css .go .c3 { animation: drop 450ms var(--ease-out-expo) 180ms both; }

  /* javascript: spark pop, then two ripples out of step */
  .ti--javascript.is-live .a { animation: spark 1.1s steps(1) infinite; }
  .ti--javascript.is-live .b { animation: pulse 0.45s steps(2) infinite alternate; }
  .ti--javascript .go .c1 { animation: pop 380ms var(--ease-out-expo); }
  .ti--javascript .go .r1 { animation: ripple 700ms var(--ease-out-quint); }
  .ti--javascript .go .r2 { animation: ripple 700ms var(--ease-out-quint) 220ms; }

  /* typescript: shield locks, glint sweeps */
  .ti--typescript.is-live .b { animation: lock 1.6s var(--ease-out-expo) infinite; }
  .ti--typescript.is-live .d { animation: glint 1.6s var(--ease-out-quint) infinite; }
  .ti--typescript .go .c1 { animation: snap 500ms var(--ease-out-expo); }
  .ti--typescript .go .c2 { animation: slam 500ms var(--ease-out-expo); }

  /* vue: chevrons part along Z */
  .layer, .sheen, .prism { transition: transform 450ms var(--ease-out-expo); }
  .ti--vue.is-live .prism { animation: sway 2.6s ease-in-out infinite; }
  .ti--vue.is-live .front { transform: translateZ(18px); }
  .ti--vue.is-live .back { transform: translateZ(-14px); }
  .ti--vue.is-live .sheen { animation: sheen 1.8s ease-in-out infinite; }
  .ti--vue .ti-body.go { animation: flip 700ms var(--ease-out-expo); }

  /* python: arcs counter-orbit and interlock */
  .ti--python.is-live .a { animation: orbit-a 2s ease-in-out infinite; }
  .ti--python.is-live .b { animation: orbit-b 2s ease-in-out infinite; }
  .ti--python .go .c1 { animation: spin 750ms var(--ease-out-quint); }
  .ti--python .go .c2 { animation: spin 750ms var(--ease-out-quint) reverse; }

  /* vite: bolt flickers, then shears through */
  .ti--vite.is-live .a { animation: volt 0.9s steps(1) infinite; }
  .ti--vite .go .c1 { animation: shear 420ms var(--ease-out-expo); }
  .ti--vite .go .dash { animation: dash 420ms linear; }

  /* tailwind: wind sweeps across */
  .ti--tailwind.is-live .a { stroke-dasharray: 70 30; animation: wind 1.2s linear infinite; }
  .ti--tailwind.is-live .b { stroke-dasharray: 70 30; animation: wind 1.2s linear -0.6s infinite; }
  .ti--tailwind .go .c1 { animation: gust 600ms var(--ease-out-quint); }
  .ti--tailwind .go .c2 { animation: gust 600ms var(--ease-out-quint) 100ms; }

  /* three.js: continuous 3D turn */
  .ti--threejs.is-live .cube { animation: cube 3.2s linear infinite; }
  .ti--threejs .go .cube-wrap { animation: tumble 800ms var(--ease-out-expo); }

  /* gsap: spring curve and playhead */
  .ti--gsap.is-live .a { animation: spring 1.6s cubic-bezier(0.34, 1.56, 0.64, 1) infinite; }
  .ti--gsap.is-live .b { animation: playhead 1.6s cubic-bezier(0.65, 0, 0.35, 1) infinite alternate; }
  .ti--gsap .go .c1 { animation: boing 700ms linear; }
  .ti--gsap .go .c2 { animation: hop 700ms var(--ease-out-quint); }

  /* blender: reticle spins, vermilion rim */
  .ti--blender.is-live .a { animation: spin 2.4s linear infinite; }
  .ti--blender.is-live .rim { animation: glow 1.2s ease-in-out infinite alternate; }
  .ti--blender.is-live .b { animation: pulse 1.2s ease-in-out infinite alternate; }
  .ti--blender .go .c1 { animation: focus-in 600ms var(--ease-out-expo); }

  /* wordpress: medallion turns in its ring */
  .ti--wordpress.is-live .a { animation: spin 3s var(--ease-out-quint) infinite; }
  .ti--wordpress .go .c1 { animation: coin 700ms var(--ease-out-quint); }

  /* woocommerce: bubble hops, tag blips */
  .ti--woocommerce.is-live .a { animation: hop 0.9s var(--ease-out-quint) infinite; }
  .ti--woocommerce.is-live .b { animation: blip 0.9s var(--ease-out-quint) infinite; }
  .ti--woocommerce .go .c1 { animation: squash 500ms var(--ease-out-quint); }
  .ti--woocommerce .go .c2 { animation: fling 600ms var(--ease-out-expo); }

  /* elementor: sidebar and blocks stagger into line */
  .ti--elementor.is-live .b { animation: slide 1.8s var(--ease-out-expo) infinite; }
  .ti--elementor.is-live .d { animation: slide 1.8s var(--ease-out-expo) 0.15s infinite; }
  .ti--elementor.is-live .e { animation: slide 1.8s var(--ease-out-expo) 0.3s infinite; }
  .ti--elementor .go .c1 { animation: grow 450ms var(--ease-out-expo); }
  .ti--elementor .go .c2 { animation: fly 500ms var(--ease-out-expo) 60ms both; }
  .ti--elementor .go .c3 { animation: fly 500ms var(--ease-out-expo) 140ms both; }
  .ti--elementor .go .c4 { animation: fly 500ms var(--ease-out-expo) 220ms both; }

  /* playwright: masks tilt apart, green beam verifies */
  .ti--playwright.is-live .a { animation: mask-l 1.8s ease-in-out infinite; }
  .ti--playwright.is-live .b { animation: mask-r 1.8s ease-in-out infinite; }
  .ti--playwright.is-live .beam { animation: beam 1.8s ease-in-out infinite; }
  .ti--playwright .go .c1 { animation: bow-l 650ms var(--ease-out-expo); }
  .ti--playwright .go .c2 { animation: bow-r 650ms var(--ease-out-expo); }

  /* vercel: triangle lifts off over a launch trace */
  .ti--vercel.is-live .a { animation: hover-lift 1.3s ease-in-out infinite; }
  .ti--vercel.is-live .trail { animation: pulse 0.3s linear infinite alternate; }
  .ti--vercel .go .c1 { animation: launch 800ms var(--ease-out-quint); }
  .ti--vercel .go .boost { animation: dash 800ms linear; }

  /* cpp: hex turns, plus marks pulse */
  .ti--cpp.is-live .a { animation: spin 3.2s linear infinite; }
  .ti--cpp.is-live .b { animation: pulse 0.6s ease-in-out infinite alternate; }
  .ti--cpp .go .c1 { animation: snap 500ms var(--ease-out-expo); }
  .ti--cpp .go .c2 { animation: slam 500ms var(--ease-out-expo); }

  /* sql: row set bobs, bands blip */
  .ti--sql.is-live .a { animation: hop 0.9s var(--ease-out-quint) infinite; }
  .ti--sql.is-live .b { animation: pulse 0.9s ease-in-out infinite alternate; }
  .ti--sql .go .c1 { animation: squash 500ms var(--ease-out-quint); }
  .ti--sql .go .c2 { animation: grow 450ms var(--ease-out-expo); }

  /* php: oval tilts, glyphs blink */
  .ti--php.is-live .a { animation: mask-l 1.8s ease-in-out infinite; }
  .ti--php.is-live .b { animation: pulse 0.7s ease-in-out infinite alternate; }
  .ti--php .go .c1 { animation: coin 700ms var(--ease-out-quint); }
  .ti--php .go .c2 { animation: pop 380ms var(--ease-out-expo); }

  /* nextjs: ring pulses, N draws through */
  .ti--nextjs.is-live .d { animation: pulse 1s ease-in-out infinite alternate; }
  .ti--nextjs.is-live .a { stroke-dasharray: 70 30; animation: wind 1.2s linear infinite; }
  .ti--nextjs .go .c1 { animation: gust 600ms var(--ease-out-quint); }
  .ti--nextjs .go .c2 { animation: pop 380ms var(--ease-out-expo); }

  /* nodejs: hex turns, core beats */
  .ti--nodejs.is-live .a { animation: spin 3.6s linear infinite; }
  .ti--nodejs.is-live .b { animation: pulse 0.6s ease-in-out infinite alternate; }
  .ti--nodejs .go .c1 { animation: tumble 800ms var(--ease-out-expo); }
  .ti--nodejs .go .c2 { animation: pop 380ms var(--ease-out-expo); }

  /* rest: request out, response back */
  .ti--rest.is-live .a { animation: ship-r 1s ease-in-out infinite; }
  .ti--rest.is-live .b { animation: ship-l 1s ease-in-out 0.5s infinite; }
  .ti--rest .go .c1 { animation: fly 500ms var(--ease-out-expo) both; }
  .ti--rest .go .c2 { animation: gust 600ms var(--ease-out-quint); }

  /* git: branch traces, commits pulse */
  .ti--git.is-live .d { stroke-dasharray: 70 30; animation: wind 1.2s linear infinite; }
  .ti--git.is-live .a { animation: pulse 0.7s ease-in-out infinite alternate; }
  .ti--git .go .c1 { animation: pop 380ms var(--ease-out-expo); }

  /* glsl: wave runs, frame breathes */
  .ti--glsl.is-live .a { stroke-dasharray: 70 30; animation: wind 1.2s linear infinite; }
  .ti--glsl.is-live .b { animation: pulse 1.2s ease-in-out infinite alternate; }
  .ti--glsl .go .c1 { animation: snap 500ms var(--ease-out-expo); }
  .ti--glsl .go .c2 { animation: boing 700ms linear; }

  /* figma: shapes stagger into place */
  .ti--figma.is-live .a { animation: slide 1.8s var(--ease-out-expo) infinite; }
  .ti--figma.is-live .b { animation: slide 1.8s var(--ease-out-expo) 0.15s infinite; }
  .ti--figma.is-live .d { animation: slide 1.8s var(--ease-out-expo) 0.3s infinite; }
  .ti--figma .go .c1 { animation: fly 500ms var(--ease-out-expo) both; }
  .ti--figma .go .c2 { animation: fly 500ms var(--ease-out-expo) 80ms both; }
  .ti--figma .go .c3 { animation: fly 500ms var(--ease-out-expo) 160ms both; }

  /* devtools: cursor inspects, header lights */
  .ti--devtools.is-live .a { animation: probe 1.6s ease-in-out infinite; }
  .ti--devtools.is-live .d { animation: pulse 0.8s ease-in-out infinite alternate; }
  .ti--devtools .go .c1 { animation: snap 500ms var(--ease-out-expo); }
  .ti--devtools .go .c2 { animation: pop 380ms var(--ease-out-expo); }

  /* seo: needle sweeps to green */
  .ti--seo.is-live .a { animation: needle 1.8s var(--ease-out-expo) infinite; }
  .ti--seo.is-live .b { animation: pulse 0.9s ease-in-out infinite alternate; }
  .ti--seo .go .c1 { animation: needle 700ms var(--ease-out-expo); }
  .ti--seo .go .c2 { animation: pop 380ms var(--ease-out-expo); }

  /* docker: containers hop, hull floats */
  .ti--docker.is-live .a { animation: hop 0.9s var(--ease-out-quint) infinite; }
  .ti--docker.is-live .b { animation: hover-lift 1.3s ease-in-out infinite; }
  .ti--docker .go .c1 { animation: drop 450ms var(--ease-out-expo) both; }
  .ti--docker .go .c2 { animation: squash 500ms var(--ease-out-quint); }

  /* linux: prompt nudges, cursor blinks */
  .ti--linux.is-live .a { animation: slide 1s var(--ease-out-expo) infinite; }
  .ti--linux.is-live .b { animation: pulse 0.45s steps(2) infinite alternate; }
  .ti--linux .go .c1 { animation: snap 500ms var(--ease-out-expo); }
  .ti--linux .go .c2 { animation: pop 380ms var(--ease-out-expo); }

  /* github: pipeline ring runs, play nudges */
  .ti--github.is-live .d { stroke-dasharray: 70 30; animation: wind 1.2s linear infinite; }
  .ti--github.is-live .a { animation: slide 1.2s var(--ease-out-expo) infinite; }
  .ti--github .go .c1 { animation: launch 800ms var(--ease-out-quint); }

  /* cloudflare: cloud lifts, shadow line pulses */
  .ti--cloudflare.is-live .a { animation: hover-lift 1.3s ease-in-out infinite; }
  .ti--cloudflare.is-live .b { animation: pulse 0.65s ease-in-out infinite alternate; }
  .ti--cloudflare .go .c1 { animation: squash 500ms var(--ease-out-quint); }
  .ti--cloudflare .go .c2 { animation: fling 600ms var(--ease-out-expo); }
}

@keyframes pulse { from { opacity: 0.3; } to { opacity: 1; } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes pop { 40% { transform: scale(1.35) rotate(-8deg); } }
@keyframes hop { 40% { transform: translateY(-3px); } }
@keyframes html-l { 35%, 65% { transform: translateX(-2.5px); } }
@keyframes html-r { 35%, 65% { transform: translateX(2.5px); } }
@keyframes html-lx { 30% { transform: translateX(-6px) scale(1.15); } }
@keyframes html-rx { 30% { transform: translateX(6px) scale(1.15); } }
@keyframes css-a { 30%, 70% { transform: translateY(12px) scaleY(1.5); } }
@keyframes css-b { 30%, 70% { transform: translate(10.5px, -9px); } }
@keyframes css-d { 30%, 70% { transform: translate(-10.5px, -9px); } }
@keyframes drop { from { opacity: 0; transform: translateY(-9px); } }
@keyframes spark { 0% { transform: none; } 70% { transform: translate(1px, -1px) scale(1.12); } 78% { transform: translate(-1px, 0); } 86% { transform: scale(1.08); } }
@keyframes ripple { from { opacity: 1; transform: scale(0.25); } to { opacity: 0; transform: scale(1.5); } }
@keyframes lock { 0%, 20% { transform: translateY(-3px); } 40%, 100% { transform: none; } }
@keyframes glint { 0% { opacity: 1; stroke-dashoffset: 6; } 60%, 100% { opacity: 1; stroke-dashoffset: -34; } }
@keyframes snap { 30% { transform: scale(1.25); } 55% { transform: scale(0.88); } }
@keyframes slam { 0% { opacity: 0; transform: scale(2); } 60% { opacity: 1; transform: scale(0.9); } }
@keyframes sway { 0%, 100% { transform: rotateY(-28deg); } 50% { transform: rotateY(28deg); } }
@keyframes sheen { from { opacity: 0.8; transform: translateX(-60%); } to { opacity: 0.8; transform: translateX(60%); } }
@keyframes flip { from { transform: perspective(120px) rotateY(0deg); } to { transform: perspective(120px) rotateY(360deg); } }
@keyframes orbit-a { 50% { transform: rotate(-24deg) translate(1px, 1.5px); } }
@keyframes orbit-b { 50% { transform: rotate(-24deg) translate(-1px, -1.5px); } }
@keyframes volt { 0% { fill: none; } 55% { fill: var(--ds-accent); } 63% { fill: none; } 72% { fill: var(--ds-accent); } 82% { fill: none; } }
@keyframes shear { 35% { transform: translate(-4px, 6px) skewX(-18deg) scale(1.2); fill: var(--ds-particle-gold); } }
@keyframes dash { 0% { opacity: 1; transform: translateX(6px); } 100% { opacity: 0; transform: translateX(-6px); } }
@keyframes wind { to { stroke-dashoffset: -100; } }
@keyframes gust { 0% { transform: none; opacity: 1; } 45% { transform: translateX(9px) scaleX(1.2); opacity: 0; } 46% { transform: translateX(-9px); opacity: 0; } }
@keyframes cube { to { transform: rotateX(-30deg) rotateY(405deg); } }
@keyframes tumble { 40% { transform: rotate(180deg) scale(1.3); } 100% { transform: rotate(360deg); } }
@keyframes spring { 0% { transform: scaleY(0.4); } 45%, 100% { transform: none; } }
@keyframes playhead { to { transform: translateX(18px); } }
@keyframes boing { 20% { transform: scaleY(0.45); } 45% { transform: scaleY(1.25); } 65% { transform: scaleY(0.85); } 82% { transform: scaleY(1.08); } }
@keyframes glow { from { opacity: 0.2; } to { opacity: 0.9; filter: drop-shadow(0 0 3px var(--ds-accent)); } }
@keyframes focus-in { 0% { transform: scale(1.5) rotate(-120deg); opacity: 0.2; } 100% { transform: none; } }
@keyframes coin { 50% { transform: scaleX(-1) scale(1.15); } }
@keyframes blip { 0%, 30% { transform: none; } 45% { transform: scale(1.5); fill: var(--ds-accent); } 70%, 100% { transform: none; } }
@keyframes squash { 30% { transform: translateY(2px) scale(1.15, 0.8); } 60% { transform: translateY(-4px) scale(0.92, 1.1); } }
@keyframes fling { 40% { transform: translate(3px, -6px) scale(1.4); fill: var(--ds-particle-gold); } }
@keyframes slide { 0% { transform: translateX(5px); opacity: 0.35; } 35%, 100% { transform: none; opacity: 1; } }
@keyframes grow { 0% { transform: scaleY(0.2); } }
@keyframes fly { from { opacity: 0; transform: translateX(12px); } }
@keyframes mask-l { 50% { transform: translate(-1.5px, -0.5px) rotate(-10deg); } }
@keyframes mask-r { 50% { transform: translate(1.5px, 0.5px) rotate(10deg); } }
@keyframes beam { 0% { opacity: 0; transform: none; } 25%, 75% { opacity: 1; } 100% { opacity: 0; transform: translateX(22px); } }
@keyframes bow-l { 40% { transform: translate(-3px, 2px) rotate(-28deg); stroke: #6fdc97; } }
@keyframes bow-r { 40% { transform: translate(3px, -2px) rotate(28deg); stroke: #6fdc97; } }
@keyframes hover-lift { 50% { transform: translateY(-3px); } }
@keyframes launch { 0% { transform: none; } 15% { transform: translateY(2px) scaleY(0.85); } 50% { transform: translateY(-16px) scaleY(1.2); opacity: 0; } 51% { transform: translateY(10px); opacity: 0; } }
@keyframes ship-r { 50% { transform: translateX(3px); } }
@keyframes ship-l { 50% { transform: translateX(-3px); } }
@keyframes probe { 0%, 100% { transform: none; } 35% { transform: translate(4px, -4px); } 70% { transform: translate(-2px, 3px); } }
@keyframes needle { 0% { transform: rotate(-80deg); } 60% { transform: rotate(20deg); } 100% { transform: none; } }
</style>
