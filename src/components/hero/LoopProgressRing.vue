<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, scrollToAct, scrollToTop, useContinuumState } from '@/composables/useMasterTicker'
import { ACTS } from '@/data/portfolio'

const state = useContinuumState()
const hovered = ref<number | null>(null)
const act = computed(() => ACTS[state.activeActIndex] ?? ACTS[0])
const next = computed(() => ACTS[state.activeActIndex + 1])
const percent = computed(() => String(Math.min(99, Math.floor(state.scrollProgress * 100))).padStart(2, '0'))
const label = computed(() =>
  `${act.value?.label}, ${percent.value}% scrolled. ${next.value ? `Go to ${next.value.label}` : 'Return to start'}`,
)

const ring = ref<SVGCircleElement | null>(null)
const litKey = computed(() => ACTS.map(a => (state.scrollProgress >= a.scrollStart - 0.001 ? '1' : '0')).join(''))
const isLit = (i: number) => litKey.value[i] === '1'
// The ring offset is written from the master ticker instead of re-rendering per frame.
let last = -1
let off: (() => void) | null = null
function paint(force = false) {
  const p = state.scrollProgress
  if (!force && Math.abs(p - last) < 0.0005) return
  last = p
  ring.value?.setAttribute('stroke-dashoffset', String(100 - p * 100))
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
          <circle cx="28" cy="28" r="23" fill="none" stroke="var(--ds-border)" stroke-width="1.5" />
          <circle
            ref="ring"
            cx="28" cy="28" r="23" fill="none" stroke="var(--ds-accent)" stroke-width="1.5"
            pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"
          />
          <line
            v-for="(item, i) in ACTS"
            :key="item.id"
            x1="52" y1="28" :x2="hovered === i ? 58 : 55" y2="28"
            :transform="`rotate(${item.scrollStart * 360} 28 28)`"
            :stroke="hovered === i || isLit(i) ? 'var(--ds-accent)' : 'var(--ds-text-muted)'"
            :stroke-width="hovered === i ? 2.5 : 1.25"
          />
        </svg>
        <span class="data-text text-ink" aria-hidden="true">{{ percent }}%</span>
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

/* Ice glass pass */
:root[data-theme='light'] .menu {
  background: var(--ds-ice-glass-bg, linear-gradient(135deg, rgb(255 255 255 / 0.50) 0%, rgb(216 240 255 / 0.20) 52%, rgb(186 226 252 / 0.30) 100%));
  -webkit-backdrop-filter: blur(14px) saturate(175%);
  backdrop-filter: blur(14px) saturate(175%);
  border-color: var(--ds-ice-border, rgb(255 255 255 / 0.72));
  box-shadow: var(--ds-ice-glass-shadow, 0 12px 32px -12px rgb(11 32 58 / 0.18), inset 0 1px 0 rgb(255 255 255 / 0.92));
}
</style>
