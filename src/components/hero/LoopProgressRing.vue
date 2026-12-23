<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, scrollToAct, scrollToTop, useContinuumState } from '@/composables/useMasterTicker'
import { ACTS } from '@/data/portfolio'

const state = useContinuumState()
const hovered = ref<number | null>(null)
const act = computed(() => ACTS[state.activeActIndex] ?? ACTS[0])
const next = computed(() => ACTS[state.activeActIndex + 1])
const percentNum = ref(0)
const percent = computed(() => String(percentNum.value).padStart(2, '0'))
const label = computed(() =>
  `${act.value?.label}, ${percent.value}% scrolled. ${next.value ? `Go to ${next.value.label}` : 'Return to start'}`,
)

const ringEl = ref<SVGCircleElement | null>(null)
const pctEl = ref<HTMLElement | null>(null)
const tickEls = ref<SVGLineElement[]>([])
let lastOffset = ''
let lastPct = -1
let litMask = ''
let off: (() => void) | null = null

function paint(force = false) {
  const p = state.scrollProgress
  const offset = (100 - p * 100).toFixed(2)
  if (force || offset !== lastOffset) {
    lastOffset = offset
    ringEl.value?.setAttribute('stroke-dashoffset', offset)
  }
  const pct = Math.min(99, Math.floor(p * 100))
  if (force || pct !== lastPct) {
    lastPct = pct
    percentNum.value = pct
    if (pctEl.value) pctEl.value.textContent = `${String(pct).padStart(2, '0')}%`
  }
  const mask = ACTS.map((a, i) => (hovered.value === i || p >= a.scrollStart - 0.001 ? '1' : '0')).join('')
  if (force || mask !== litMask) {
    litMask = mask
    tickEls.value.forEach((line, i) => {
      line?.setAttribute('stroke', mask[i] === '1' ? 'var(--ds-accent)' : 'var(--ds-text-muted)')
    })
  }
}

onMounted(() => {
  paint(true)
  off = registerTickerCallback(() => paint())
})
onUnmounted(() => off?.())

function advance() {
  if (next.value) scrollToAct(next.value.id)
  else scrollToTop()
}
</script>

<template>
  <div class="dock fixed right-3 bottom-3 z-40 flex flex-col items-end max-md:hidden" :class="{ 'is-quiet': state.activeActIndex === 0 }" data-no-blackhole>
    <ul class="menu">
      <li v-for="(item, i) in ACTS" :key="item.id">
        <button
          type="button"
          class="entry tactile"
          :class="{ 'is-active': state.activeActIndex === i }"
          :aria-current="state.activeActIndex === i ? 'location' : undefined"
          @pointerenter="hovered = i"
          @pointerleave="hovered = null"
          @focus="hovered = i"
          @blur="hovered = null"
          @click="scrollToAct(item.id)"
        >
          <span>{{ item.label }}</span>
          <span class="data-text text-muted">{{ item.roman }}</span>
        </button>
      </li>
    </ul>
    <button
      type="button"
      class="dial proximity-card flex items-center p-1"
      data-proximity
      :aria-label="label"
      @click="advance"
    >
      <span class="caption text-right leading-tight">
        <span class="data-text block text-muted">{{ act?.roman }}</span>
        <RippleHeading tag="span" :text="act?.label ?? ''" :radius="80" class="block text-sm text-ink" />
      </span>
      <span class="relative grid size-12 place-items-center">
        <svg class="absolute inset-0 size-full -rotate-90 overflow-visible" viewBox="0 0 56 56" aria-hidden="true">
          <defs>
              <linearGradient :id="'loop-lava-ring'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="56" y2="56">
                <stop offset="0" stop-color="#86152b" />
                <stop offset="0.3" stop-color="#f06019" />
                <stop offset="0.55" stop-color="#ffc355" />
                <stop offset="0.75" stop-color="#ffe5a4" />
                <stop offset="1" stop-color="#b92920" />
              </linearGradient>
            </defs>
          <circle cx="28" cy="28" r="23" fill="none" stroke="var(--ds-border)" stroke-width="1.5" />
          <circle
            ref="ringEl"
            class="lava-ring" cx="28" cy="28" r="23" fill="none" stroke="var(--ds-accent)" stroke-width="1.5"
            pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"
          />
          <line
            v-for="(item, i) in ACTS"
            :key="item.id"
            :ref="(el) => { if (el) tickEls[i] = el as SVGLineElement }"
            x1="52" y1="28" :x2="hovered === i ? 58 : 55" y2="28"
            :transform="`rotate(${item.scrollStart * 360} 28 28)`"
            stroke="var(--ds-text-muted)"
            :stroke-width="hovered === i ? 2.5 : 1.25"
          />
        </svg>
        <span ref="pctEl" class="data-text text-ink" aria-hidden="true">00%</span>
      </span>
    </button>
  </div>
</template>

<style scoped>
.dial,
.menu {
  background: color-mix(in srgb, var(--ds-surface) 92%, transparent);
  border-radius: 2px;
}
.dial {
  transition: translate 180ms var(--ease-out-quint), scale 160ms var(--ease-out-quint), border-color 180ms var(--ease-out-quint);
}
.dial:hover { translate: 0 -2px; border-color: var(--ds-accent); }
.dial:active { scale: 0.97; }
.caption { padding-inline: 0.5rem 0.75rem; }
/* on the hero only the ring shows, clear of the aperture bar */
.is-quiet:not(:hover, :focus-within) .caption { display: none; }
.menu {
  position: relative;
  width: 11rem;
  margin-bottom: 0.4rem;
  padding: 0.25rem;
  border: 1px solid var(--ds-border);
  visibility: hidden;
  opacity: 0;
  translate: 0 8px;
  transition: opacity 180ms var(--ease-out-quint), translate 180ms var(--ease-out-quint), visibility 0s 180ms;
}
/* bridges the gap so the list stays open while the pointer travels up */
.menu::after { content: ''; position: absolute; top: 100%; right: 0; width: 100%; height: 0.5rem; }
.dock:hover .menu,
.dock:focus-within .menu {
  visibility: visible;
  opacity: 1;
  translate: 0 0;
  transition-delay: 0s;
}
.entry {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  min-height: 1.9rem;
  padding: 0 0.6rem;
  font-size: 0.85rem;
  color: var(--ds-text-muted);
}
.entry:hover { color: var(--ds-text); background: var(--ds-surface-interactive); }
.entry.is-active { color: var(--ds-accent); }

/* ── hover pass: Dark Continuum V2 ── */
.dial { transition-property: translate, scale, border-color, box-shadow; border: 1px solid transparent; }
.dial:is(:hover, :focus-visible) {
  border-color: var(--ds-accent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-accent) 40%, transparent), inset 0 0 18px -8px var(--ds-particle-gold);
}
.dial:focus-visible { translate: 0 -2px; }
.dial .data-text { transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.dial:is(:hover, :focus-visible) .data-text { color: var(--ds-text); text-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 55%, transparent); }
.dial:is(:hover, :focus-visible) .caption .data-text { color: var(--ds-particle-gold); }
.menu { transition-property: opacity, translate, visibility, border-color, box-shadow; }
.menu:hover { border-color: color-mix(in srgb, var(--ds-accent) 45%, var(--ds-border)); }
.entry { position: relative; transition: color 180ms var(--ease-out-quint), background-color 180ms var(--ease-out-quint), scale 160ms var(--ease-out-quint), translate 180ms var(--ease-out-quint), filter 180ms var(--ease-out-quint); }
.entry::before {
  content: '';
  position: absolute;
  top: 0.4rem;
  bottom: 0.4rem;
  left: 0;
  width: 2px;
  background: linear-gradient(var(--ds-accent), var(--ds-particle-gold));
  transform: scaleY(0);
  transform-origin: bottom;
  transition: transform 300ms var(--ease-out-expo);
}
.entry:is(:hover, :focus-visible)::before,
.entry.is-active::before { transform: scaleY(1); }
.entry > .data-text { transition: color 180ms var(--ease-out-quint); }
.entry:is(:hover, :focus-visible) > .data-text { color: var(--ds-particle-gold); }
@media (prefers-reduced-motion: reduce) {
  .entry::before { transition: none; }
  .dial:focus-visible { translate: none; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .menu {
  background: var(--ds-glass-strong);
  -webkit-backdrop-filter: blur(16px) saturate(170%);
  backdrop-filter: blur(16px) saturate(170%);
  box-shadow: var(--ds-shadow-lift);
}
:root[data-theme='light'] .dial:is(:hover, :focus-visible) { box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-accent) 40%, transparent), inset 0 0 18px -8px var(--ds-frost-glint); }
:root[data-theme='light'] .dial:is(:hover, :focus-visible) .data-text { text-shadow: none; }

/* ── Fire: molten lava ring ── */
:root:not([data-theme='light']) .lava-ring {
  stroke: url(#loop-lava-ring);
  filter: drop-shadow(0 0 4px rgb(255 105 33 / 0.8));
}

:root:not([data-theme='light']) .dial:is(:hover, :focus-visible) {
  border-color: #f06019;
  box-shadow: 0 0 0 1px rgb(255 195 85 / 0.45), 0 0 14px rgb(255 105 33 / 0.55), inset 0 0 18px -8px #ffc355;
}
:root:not([data-theme='light']) .menu:hover {
  border-color: #f06019;
  box-shadow: 0 0 12px rgb(255 105 33 / 0.45), inset 0 0 14px -8px #ffc355;
}
:root:not([data-theme='light']) .entry::before {
  background: linear-gradient(#86152b, #f06019 40%, #ffc355);
  box-shadow: 0 0 8px rgb(255 105 33 / 0.9);
}
:root:not([data-theme='light']) .entry:is(:hover, :focus-visible) { background: linear-gradient(90deg, rgb(240 96 25 / 0.18), transparent); }

/* Ice: directional-bevel glass */
:root[data-theme='light'] :is(.dial, .menu) {
  isolation: isolate;
  background: var(--ds-ice-glass-bg, var(--ds-glass-strong));
  border: 1px solid var(--ds-ice-border, var(--ds-border));
  border-top-color: var(--ds-ice-border-top, var(--ds-ice-border, var(--ds-border)));
  border-left-color: var(--ds-ice-border-left, var(--ds-ice-border, var(--ds-border)));
  box-shadow: var(--ds-ice-glass-shadow, var(--ds-shadow-lift));
  backdrop-filter: var(--ds-ice-filter, blur(16px) saturate(170%));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(16px) saturate(170%));
}
:root[data-theme='light'] .dial:is(:hover, :focus-visible),
:root[data-theme='light'] .menu:hover { box-shadow: var(--ds-ice-glass-shadow-hover, var(--ds-ice-glass-shadow, var(--ds-shadow-lift))); border-color: var(--ds-accent); }
</style>
