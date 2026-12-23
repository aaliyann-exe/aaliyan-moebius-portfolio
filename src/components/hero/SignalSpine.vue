<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, scrollToAct, useContinuumState } from '@/composables/useMasterTicker'
import { ACTS } from '@/data/portfolio'

const state = useContinuumState()
const bar = ref<HTMLElement | null>(null)
const trail = ref<HTMLElement | null>(null)
const head = ref<HTMLElement | null>(null)
// Discrete flags only: updated at threshold crossings inside paint(), not on every scrollProgress tick.
const converging = ref(false)
const litKey = ref('1' + '0'.repeat(ACTS.length - 1))
const isLit = (i: number) => litKey.value[i] === '1'

// Continuous progress is written straight to the DOM from the master ticker.
let last = -1
let off: (() => void) | null = null
function paint(force = false) {
  const p = state.scrollProgress
  if (!force && Math.abs(p - last) < 0.0005) return
  last = p
  const conv = p > 0.88
  if (conv !== converging.value) converging.value = conv
  const nextLit = ACTS.map(a => (p >= a.scrollStart - 0.001 ? '1' : '0')).join('')
  if (nextLit !== litKey.value) litKey.value = nextLit
  if (bar.value) bar.value.style.transform = `scaleX(${p})`
  if (trail.value) trail.value.style.transform = `scaleY(${p})`
  if (head.value) head.value.style.transform = `translateY(${p * 100}%)`
}
onMounted(() => {
  paint(true)
  off = registerTickerCallback(() => paint())
})
onUnmounted(() => off?.())
</script>

<template>
  <!-- pointer shortcut only; the navigation bar is the accessible route -->
  <!-- small screens get a top hairline so the rail never crosses body text -->
  <div class="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 md:hidden" aria-hidden="true">
    <div ref="bar" class="bar magma-meter h-full" />
  </div>
  <div class="pointer-events-none fixed inset-y-0 left-5 z-20 hidden w-px md:block lg:left-8" aria-hidden="true">
    <div class="absolute inset-0 bg-line" />
    <div ref="trail" class="trail absolute inset-0" />
    <div ref="head" class="absolute inset-0">
      <span class="pulse" />
      <span class="head" />
      <!-- Ice trail head; CSS swaps it in for the Fire dot under data-theme="light" -->
      <svg class="flake" viewBox="-12 -12 24 24" width="18" height="18" focusable="false">
        <defs>
          <g id="spine-flake-arm">
            <path d="M0 0V-10.5M0-4.2L-2.6-6.6M0-4.2L2.6-6.6M0-7.6L-1.8-9.3M0-7.6L1.8-9.3" />
          </g>
        </defs>
        <g class="flake-arms">
          <use v-for="a in [0, 60, 120, 180, 240, 300]" :key="a" href="#spine-flake-arm" :transform="`rotate(${a})`" />
          <circle r="1.6" />
        </g>
      </svg>
    </div>
    <span class="converge" :class="{ 'is-on': converging }"><i /><i /></span>
    <button
      v-for="(act, i) in ACTS"
      :key="act.id"
      type="button"
      tabindex="-1"
      class="stop"
      :class="{ 'is-lit': isLit(i), 'is-active': state.activeActIndex === i }"
      :style="{ top: `calc(${act.scrollStart * 100}% + ${act.scrollStart ? 0 : 8}px)` }"
      @click="scrollToAct(act.id)"
    >
      <span class="tick" />
      <span class="tip proximity-card" data-proximity>
        <RippleHeading tag="span" :text="act.label" :radius="80" />
      </span>
    </button>
  </div>
</template>

<style scoped>
.bar { position: relative; background: var(--ds-accent); transform-origin: left; }

/* rings collapse into the foot of the rail, toward the singularity */
.converge { position: absolute; bottom: 14px; left: 0.5px; opacity: 0; transition: opacity 400ms var(--ease-out-quint); }
.converge.is-on { opacity: 1; }
.converge i {
  position: absolute;
  top: -9px;
  left: -9px;
  width: 18px;
  height: 18px;
  border: 1px solid var(--ds-accent);
  border-radius: 50%;
  scale: 0.45;
  box-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 55%, transparent);
}
.converge.is-on i { animation: converge 1.6s cubic-bezier(0.16, 1, 0.3, 1) infinite; }
.converge.is-on i + i { animation-delay: 0.8s; }
@keyframes converge {
  from { scale: 1.3; opacity: 0; }
  40% { opacity: 1; }
  to { scale: 0.15; opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .converge.is-on i { animation: none; }
}

.trail { background: color-mix(in srgb, var(--ds-accent) 45%, transparent); transform-origin: top; }

.stop {
  position: absolute;
  left: -10px;
  width: 21px;
  height: 20px;
  margin-top: -10px;
  pointer-events: auto;
}
.tick {
  position: absolute;
  top: 10px;
  left: 6px;
  width: 9px;
  height: 1px;
  background: var(--ds-text-muted);
  opacity: 0.45;
  transition: opacity 240ms var(--ease-out-quint), scale 240ms var(--ease-out-quint);
}
.is-lit .tick { background: var(--ds-accent); opacity: 1; scale: 1.6 1; }
.is-active .tick { height: 2px; }
.stop:hover .tick { opacity: 1; scale: 2.4 2; }

.tip {
  position: absolute;
  top: -5px;
  left: 26px;
  padding: 0.25rem 0.6rem;
  white-space: nowrap;
  border-radius: 2px;
  background: var(--ds-surface-elevated);
  font-size: 0.85rem;
  color: var(--ds-text);
  opacity: 0;
  translate: -6px 0;
  pointer-events: none;
  transition: opacity 180ms var(--ease-out-quint), translate 180ms var(--ease-out-quint);
}
.stop:hover .tip { opacity: 1; translate: 0 0; }
/* .proximity-card sets position: relative */
.tip.proximity-card { position: absolute; }

.pulse {
  position: absolute;
  top: -96px;
  left: 0;
  width: 1px;
  height: 96px;
  background: linear-gradient(transparent, var(--ds-accent));
}
/* ── hover pass: Dark Continuum V2 ── */
.stop { transition: scale 160ms var(--ease-out-quint); }
.stop:active { scale: 0.97; }
.stop:focus-visible { outline: 1px solid var(--ds-focus); outline-offset: 2px; }
.stop:is(:hover, :focus-visible) .tick { background: var(--ds-particle-gold); box-shadow: 0 0 8px var(--ds-accent); }
.tick { transition: opacity 240ms var(--ease-out-quint), scale 240ms var(--ease-out-quint), background-color 180ms var(--ease-out-quint), box-shadow 220ms var(--ease-out-quint); }
.stop:is(:hover, :focus-visible) .tip { opacity: 1; translate: 0 0; border-color: var(--ds-accent); box-shadow: inset 2px 0 0 var(--ds-accent), inset 0 0 14px -8px var(--ds-particle-gold); }
.tip { border: 1px solid transparent; transition: opacity 180ms var(--ease-out-quint), translate 180ms var(--ease-out-quint), border-color 180ms var(--ease-out-quint), box-shadow 220ms var(--ease-out-quint); }
.stop:is(:hover, :focus-visible) .tip::before,
.stop:is(:hover, :focus-visible) .tip::after { opacity: 1; }
.subtick { pointer-events: auto; transition: width 200ms var(--ease-out-quint), opacity 200ms var(--ease-out-quint), background-color 180ms var(--ease-out-quint), box-shadow 220ms var(--ease-out-quint); }
.subtick::before { content: ''; position: absolute; left: -2px; top: -5px; width: 14px; height: 11px; }
.subtick:hover { width: 10px; opacity: 1; background: var(--ds-particle-gold); box-shadow: 0 0 6px var(--ds-accent); }
.readout { pointer-events: auto; transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint), scale 160ms var(--ease-out-quint); transform-origin: left center; }
.readout:hover { color: var(--ds-text); text-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 55%, transparent); scale: 1.08; }
.bar { transition: filter 200ms var(--ease-out-quint); }
.bar:hover { filter: brightness(1.2); }
.head { transition: scale 200ms var(--ease-out-quint), box-shadow 220ms var(--ease-out-quint); pointer-events: auto; }
.head:hover { scale: 1.5; box-shadow: 0 0 16px 4px color-mix(in srgb, var(--ds-accent) 70%, transparent); }
@media (prefers-reduced-motion: reduce) {
  .readout:hover, .head:hover { scale: none; }
}

.head {
  position: absolute;
  top: -3px;
  left: -2.5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ds-accent);
  box-shadow: 0 0 12px 3px color-mix(in srgb, var(--ds-accent) 55%, transparent);
}

/* ── Ice (light) theme ── */
.flake { position: absolute; top: -9px; left: -8.5px; display: none; overflow: visible; color: var(--ds-accent); }
.flake-arms { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.flake-arms circle { fill: var(--ds-surface); }
:root[data-theme='light'] .head { display: none; }
:root[data-theme='light'] .flake {
  display: block;
  filter: drop-shadow(0 0 3px color-mix(in srgb, var(--ds-frost-glint) 85%, transparent)) drop-shadow(0 0 1px var(--ds-surface));
}
@media (prefers-reduced-motion: no-preference) {
  :root[data-theme='light'] .flake { animation: flake-spin 14s linear infinite; }
}
@keyframes flake-spin { to { rotate: 360deg; } }
:root[data-theme='light'] .tip { box-shadow: var(--ds-shadow-soft); }
:root[data-theme='light'] .stop:is(:hover, :focus-visible) .tick,
:root[data-theme='light'] .subtick:hover { background: var(--ds-accent); box-shadow: 0 0 8px var(--ds-frost-glint); }
:root[data-theme='light'] .readout:hover { text-shadow: none; }

/* ── Fire: molten lava chrome ── */
:root:not([data-theme='light']) .trail {
  width: 2px;
  left: -0.5px;
  background: linear-gradient(180deg, #86152b 0%, #f06019 28%, #ffc355 50%, #f06019 72%, #b92920 100%);
  background-size: 100% 220%;
  box-shadow: 0 0 8px 1px rgb(255 105 33 / 0.55), 0 0 18px 2px rgb(240 96 25 / 0.28);
}
:root:not([data-theme='light']) .trail::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 0%, rgb(255 229 164 / 0.85) 50%, transparent 100%);
  background-size: 100% 24%;
  background-repeat: no-repeat;
  mix-blend-mode: screen;
}
:root:not([data-theme='light']) .pulse {
  width: 3px;
  left: -1px;
  background: linear-gradient(transparent, #86152b 30%, #f06019 70%, #ffc355);
  filter: drop-shadow(0 0 5px rgb(255 105 33 / 0.8));
  border-radius: 2px;
}
:root:not([data-theme='light']) .head {
  top: -5px;
  left: -4.5px;
  width: 10px;
  height: 10px;
  background: radial-gradient(#ffe5a4, #ffc355 35%, #f06019 72%, #86152b);
  box-shadow: 0 0 10px 3px rgb(255 105 33 / 0.7), 0 0 22px 6px rgb(240 96 25 / 0.35);
}
:root:not([data-theme='light']) .is-lit .tick,
:root:not([data-theme='light']) .stop:hover .tick {
  background: linear-gradient(90deg, #f06019, #ffc355);
  box-shadow: 0 0 8px rgb(255 105 33 / 0.8);
}
:root:not([data-theme='light']) .converge i {
  border-color: #f06019;
  box-shadow: 0 0 10px rgb(255 105 33 / 0.8), inset 0 0 6px rgb(255 195 85 / 0.5);
}
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-theme='light']) .trail { animation: spine-lava 9s linear infinite; }
  :root:not([data-theme='light']) .trail::after { animation: spine-glint 5s linear infinite; }
}
@keyframes spine-lava { to { background-position: 0 -220%; } }
@keyframes spine-glint { from { background-position: 0 -30%; } to { background-position: 0 130%; } }

/* ── Ice: directional-bevel glass tip ── */
:root[data-theme='light'] .tip {
  isolation: isolate;
  background: var(--ds-ice-glass-bg, var(--ds-surface-elevated));
  border: 1px solid var(--ds-ice-border, transparent);
  border-top-color: var(--ds-ice-border-top, var(--ds-ice-border, transparent));
  border-left-color: var(--ds-ice-border-left, var(--ds-ice-border, transparent));
  box-shadow: var(--ds-ice-glass-shadow, var(--ds-shadow-soft));
  backdrop-filter: var(--ds-ice-filter, none);
  -webkit-backdrop-filter: var(--ds-ice-filter, none);
}
:root[data-theme='light'] .stop:is(:hover, :focus-visible) .tip { box-shadow: var(--ds-ice-glass-shadow, var(--ds-shadow-soft)); }
</style>
