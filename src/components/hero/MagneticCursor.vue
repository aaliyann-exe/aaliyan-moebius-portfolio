<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

const HOVER = 'a, button, [role="button"], input, label, summary, [data-tilt], [data-proximity], [data-hover], .proximity-card, .spotlight-surface, .interactive-chip, .hover-rim, .hover-bracket, .hover-rail, .hover-sheen, .hover-mono-pop, .hover-underline'
const HEADING = 'h1, h2, h3, h4, [data-hover="heading"]'
const PILL = '.interactive-chip, [data-hover="pill"], .btn-pill-kinetic, .hover-rim, kbd'
const CARD = '[data-hover="card"], .proximity-card, .spotlight-surface, .hover-bracket, .hover-sheen, [data-tilt]'
type Kind = 'none' | 'control' | 'pill' | 'card' | 'heading'
const RADIUS: Record<Kind, number> = { none: 15, control: 25, pill: 21, card: 31, heading: 36 }

const state = useContinuumState()
const dot = ref<HTMLElement | null>(null)
const halo = ref<HTMLElement | null>(null)
const spinner = ref<SVGGElement | null>(null)
const orbit = ref<SVGCircleElement | null>(null)
const accretion = ref<SVGGElement | null>(null)
const hovering = ref(false)
const kind = ref<Kind>('none')

const active = computed(() => !state.isCoarsePointer && !state.isReducedMotion && state.cursorMode !== 'hidden' && !state.cursorSuppressed)
const visible = computed(() => active.value && state.pointer.active)
const mode = computed(() => {
  if (state.particleControls.blackholeActive) return 'hole'
  if (state.cursorMode === 'lens' && state.cursorLabel) return 'lens'
  return hovering.value || state.cursorMode !== 'default' ? 'pointer' : 'default'
})

let x = 0
let y = 0
let vx = 0
let vy = 0
let radius = 15
let angle = 0
let placed = false
let unregister: (() => void) | null = null

const place = (el: HTMLElement | null, px: number, py: number) => {
  if (el) el.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`
}
// Last values written to the DOM; frames that land on the same rounded value skip the write.
let haloX = NaN
let haloY = NaN
let drawnRadius = ''
let drawnSpin = ''
let drawnAccretion = ''
let drawnOpacity = ''

function move(event: PointerEvent) {
  const el = event.target instanceof Element ? event.target : null
  const hit = el?.closest(HOVER) ?? null
  hovering.value = hit !== null || el?.closest(HEADING) != null
  kind.value = !el || !hovering.value ? 'none'
    : el.closest(HEADING) ? 'heading'
    : el.closest(CARD) ? 'card'
    : el.closest(PILL) ? 'pill'
    : 'control'
  // written straight from the event so the dot never trails the pointer
  place(dot.value, event.clientX, event.clientY)
}

function frame(_time: number, deltaMs: number) {
  if (!visible.value) {
    placed = false
    haloX = haloY = NaN
    return
  }
  const { pointer, particleControls } = state
  if (!placed) {
    x = pointer.x
    y = pointer.y
    vx = vy = 0
    placed = true
    place(dot.value, x, y)
  }
  const frames = Math.max(1, Math.min(4, Math.round(deltaMs / (1000 / 60))))
  for (let i = 0; i < frames; i++) {
    vx = (vx + (pointer.x - x) * 0.24) * 0.58
    vy = (vy + (pointer.y - y) * 0.24) * 0.58
    x += vx
    y += vy
  }
  if (Math.abs(x - haloX) >= 0.005 || Math.abs(y - haloY) >= 0.005) {
    haloX = x
    haloY = y
    place(halo.value, x, y)
  }

  const pull = particleControls.blackholeActive ? particleControls.blackholeStrength : 0
  let target = mode.value === 'pointer' ? RADIUS[kind.value === 'none' ? 'control' : kind.value] : 15
  if (mode.value === 'hole') target = 13 - 5 * pull
  else if (pointer.down) target *= 0.82
  radius += (target - radius) * (1 - Math.pow(0.78, frames))
  const speed = mode.value === 'hole' ? 220 + 620 * pull : mode.value === 'pointer' ? (kind.value === 'heading' ? 30 : 48) : 24
  angle = (angle + (speed * deltaMs) / 1000) % 360

  const r = radius.toFixed(2)
  if (r !== drawnRadius) { drawnRadius = r; orbit.value?.setAttribute('r', r) }
  const spin = `rotate(${angle.toFixed(1)})`
  if (spin !== drawnSpin) { drawnSpin = spin; spinner.value?.setAttribute('transform', spin) }
  if (accretion.value) {
    const opacity = mode.value === 'hole' ? (0.3 + pull * 0.7).toFixed(2) : '0'
    if (opacity !== '0') {
      const ring = `rotate(${((angle * 1.7) % 360).toFixed(1)}) scale(${(0.7 + pull * 0.6).toFixed(3)})`
      if (ring !== drawnAccretion) { drawnAccretion = ring; accretion.value.setAttribute('transform', ring) }
    }
    if (opacity !== drawnOpacity) { drawnOpacity = opacity; accretion.value.style.opacity = opacity }
  }
}

watch(active, (on) => document.documentElement.classList.toggle('has-custom-cursor', on), { immediate: true })

onMounted(() => {
  window.addEventListener('pointermove', move, { passive: true })
  unregister = registerTickerCallback(frame)
})
onUnmounted(() => {
  window.removeEventListener('pointermove', move)
  unregister?.()
  document.documentElement.classList.remove('has-custom-cursor')
})
</script>

<template>
  <div
    class="cursor pointer-events-none fixed top-0 left-0 z-60"
    :class="[`is-${mode}`, `kind-${kind}`, { 'is-visible': visible, 'is-down': state.pointer.down }]"
    aria-hidden="true"
  >
    <div ref="halo" class="anchor">
      <svg class="orbit" width="80" height="80" viewBox="-40 -40 80 80">
        <g ref="spinner"><circle ref="orbit" class="dotted" r="15" /></g>
        <g ref="accretion" class="accretion">
          <circle r="17" stroke-dasharray="34 12 16 8" />
          <circle r="21" stroke-dasharray="3 9" />
        </g>
      </svg>
      <span class="lens data-text">{{ state.cursorLabel }}</span>
    </div>
    <div ref="dot" class="anchor"><span class="dot" /></div>
  </div>
</template>

<style scoped>
.cursor { opacity: 0; transition: opacity 180ms var(--ease-out-quint); }
.cursor.is-visible { opacity: 1; }
.anchor { position: absolute; top: 0; left: 0; }

.dot {
  position: absolute;
  width: 5px;
  height: 5px;
  margin: -2.5px 0 0 -2.5px;
  border-radius: 50%;
  background: var(--ds-text);
  box-shadow: 0 0 8px 1px color-mix(in srgb, var(--ds-text) 55%, transparent);
}
.is-pointer .dot,
.is-hole .dot,
.is-down .dot { background: var(--ds-accent); box-shadow: 0 0 10px 2px color-mix(in srgb, var(--ds-accent) 60%, transparent); }
.is-lens .dot { opacity: 0; }
/* kind-aware: headings go gold and soft, cards/pills keep the vermilion ring */
.dot { transition: background-color 180ms var(--ease-out-quint), box-shadow 220ms var(--ease-out-quint), scale 200ms var(--ease-out-quint); }
.is-pointer.kind-heading .dot { background: var(--ds-particle-gold); box-shadow: 0 0 12px 2px color-mix(in srgb, var(--ds-particle-gold) 60%, transparent); }
.is-pointer.kind-heading .dotted { stroke: var(--ds-particle-gold); }
.is-pointer.kind-card .dot { scale: 1.5; }
.is-pointer.kind-pill .dot { scale: 0.8; }
.is-pointer.kind-heading .dot { scale: 0.7; }
.is-pointer.kind-heading .dotted { stroke-dasharray: 1 6; }
.is-pointer.kind-card .dotted { stroke-dasharray: 8 6; }

.orbit {
  position: absolute;
  top: -40px;
  left: -40px;
  overflow: visible;
  fill: none;
  transition: opacity 180ms var(--ease-out-quint);
}
.is-lens .orbit { opacity: 0; }
.dotted {
  stroke: var(--ds-text);
  stroke-width: 1.4;
  stroke-dasharray: 2 4.5;
  transition: stroke 180ms var(--ease-out-quint);
}
.is-pointer .dotted,
.is-hole .dotted { stroke: var(--ds-accent); }
.accretion {
  stroke: var(--ds-accent);
  stroke-width: 1.6;
  opacity: 0;
  filter: drop-shadow(0 0 5px var(--ds-accent));
}

.lens {
  position: absolute;
  translate: -50% -50%;
  padding: 0.5rem 0.95rem;
  white-space: nowrap;
  border: 1px solid var(--ds-accent);
  border-radius: 999px;
  background: var(--ds-surface);
  color: var(--ds-text);
  font-weight: 700;
  opacity: 0;
  scale: 0.6;
  transition: opacity 180ms var(--ease-out-quint), scale 240ms var(--ease-out-quint);
}
.is-lens .lens { opacity: 1; scale: 1; }

/* ── Ice (light) theme ── */
:root[data-theme='light'] .dot { box-shadow: 0 0 0 1.5px var(--ds-surface-elevated), 0 2px 6px rgb(11 22 38 / 0.25); }
:root[data-theme='light'] :is(.is-pointer, .is-hole, .is-down) .dot { box-shadow: 0 0 0 1.5px var(--ds-surface-elevated), 0 0 10px 2px color-mix(in srgb, var(--ds-frost-glint) 60%, transparent); }
:root[data-theme='light'] .is-pointer.kind-heading .dot { box-shadow: 0 0 0 1.5px var(--ds-surface-elevated), 0 0 12px 2px color-mix(in srgb, var(--ds-frost-glint) 55%, transparent); }
:root[data-theme='light'] .accretion { filter: drop-shadow(0 0 5px var(--ds-frost-glint)); }
:root[data-theme='light'] .lens { background: var(--ds-glass-strong); box-shadow: var(--ds-shadow-soft); }
</style>
