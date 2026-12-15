<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import CommandPalette from '@/components/chrome/CommandPalette.vue'
import { initCraftInspector, useCraftInspector } from '@/composables/useCraftInspector'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { ACTS } from '@/data/portfolio'
import { attractor, formationNames } from '@/webgl/formations'

const SAMPLES = 40
const SAMPLE_MS = 250

const state = useContinuumState()
const inspector = useCraftInspector()
let stopInspector: (() => void) | null = null
const modes = [
  { key: 'wireframeMode', label: 'Wireframe [X]' },
  { key: 'contrastProbeMode', label: 'Contrast' },
  { key: 'tabOrderMode', label: 'Tab Order' },
] as const

function scrub(event: Event) {
  inspector.formationOverride = Number((event.target as HTMLInputElement).value)
}
const open = ref(false)
const readout = reactive({ fps: 0, spark: '', act: '', formation: '', points: '0', velocity: '0.0', contexts: 0, wght: '-', soft: '-', wonk: '-' })

let stop: (() => void) | null = null
let history: number[] = []
let elapsed = 0
let frames = 0

/** the glyph under the ripple when there is one, else the current act's heading */
function fraunces() {
  const act = ACTS[state.activeActIndex] ?? ACTS[0]!
  const target = document.elementFromPoint(state.pointer.x, state.pointer.y)?.closest('.glyph-char, h1, h2')
    ?? document.querySelector(`[data-act="${act.id}"] :is(h1, h2)`)
  const leaf = target?.querySelector('.glyph-char') ?? target
  const settings = leaf ? getComputedStyle(leaf).fontVariationSettings : ''
  const axis = (name: string) => settings.match(new RegExp(`["']${name}["'] (-?[\\d.]+)`))?.[1]
  const round = (value: string | undefined) => (value === undefined ? '-' : String(Math.round(Number(value) * 100) / 100))
  readout.wght = round(axis('wght'))
  readout.soft = round(axis('SOFT'))
  readout.wonk = round(axis('WONK'))
}

function sample() {
  readout.fps = Math.round((frames * 1000) / elapsed)
  history = [...history.slice(1 - SAMPLES), readout.fps]
  const top = Math.max(60, ...history)
  readout.spark = history.map((fps, i) => `${(i / (SAMPLES - 1)) * 160},${(23 - (fps / top) * 22).toFixed(1)}`).join(' ')
  const act = ACTS[state.activeActIndex] ?? ACTS[0]!
  readout.act = `${act.roman} ${act.label}`
  const mix = attractor(state.scrollProgress)
  readout.formation = state.particleControls.formationOverride ?? formationNames[mix.indexOf(Math.max(...mix))]!
  readout.points = state.particleControls.particleCount.toLocaleString('en-US')
  readout.velocity = state.scrollVelocity.toFixed(1)
  // three.js tags every renderer canvas; probing getContext would create contexts
  readout.contexts = document.querySelectorAll('canvas[data-engine^="three.js"]').length
  fraunces()
}

function frame(_time: number, deltaMs: number) {
  elapsed += deltaMs
  frames += 1
  if (elapsed < SAMPLE_MS) return
  sample()
  elapsed = 0
  frames = 0
}

function toggle() {
  open.value = !open.value
  stop?.()
  stop = null
  if (!open.value) return
  history = []
  elapsed = frames = 0
  stop = registerTickerCallback(frame)
}

function onKey(event: KeyboardEvent) {
  if (!event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.code !== 'KeyD') return
  const target = event.target as HTMLElement | null
  if (target?.isContentEditable || target?.closest?.('input, textarea, select')) return
  event.preventDefault()
  toggle()
}

onMounted(() => {
  stopInspector = initCraftInspector()
  window.addEventListener('keydown', onKey)
  window.addEventListener('continuum:telemetry-toggle', toggle)
})
onUnmounted(() => {
  stop?.()
  stopInspector?.()
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('continuum:telemetry-toggle', toggle)
})
</script>

<template>
  <Transition name="hud">
    <aside v-if="open" class="hud data-text" aria-label="Craft Telemetry" data-no-blackhole>
      <header class="flex items-center justify-between gap-3">
        <span class="accent">Craft Telemetry</span>
        <button type="button" class="close tactile" aria-label="Close Craft Telemetry" @click="toggle">Shift+D</button>
      </header>
      <svg class="spark" viewBox="0 0 160 24" preserveAspectRatio="none" aria-hidden="true">
        <polyline :points="readout.spark" />
      </svg>
      <dl>
        <dt>FPS</dt><dd>{{ readout.fps }}</dd>
        <dt>Act</dt><dd>{{ readout.act }}</dd>
        <dt>Formation</dt><dd>{{ readout.formation }}</dd>
        <dt>Particles</dt><dd>{{ readout.points }} pts</dd>
        <dt>Velocity</dt><dd>{{ readout.velocity }} px/f</dd>
        <dt>WebGL</dt><dd>{{ readout.contexts }}/4</dd>
        <dt>wght</dt><dd>{{ readout.wght }}</dd>
        <dt>SOFT</dt><dd>{{ readout.soft }}</dd>
        <dt>WONK</dt><dd>{{ readout.wonk }}</dd>
      </dl>
      <div class="xray" role="group" aria-label="X-Ray Inspector">
        <button
          v-for="mode in modes" :key="mode.key" type="button" class="close tactile"
          :aria-pressed="inspector[mode.key]" @click="inspector[mode.key] = !inspector[mode.key]"
        >{{ mode.label }}</button>
        <button type="button" class="close tactile" aria-label="Open Command Palette" @click="inspector.paletteOpen = true">Cmd+K</button>
        <label class="scrub">
          <span>Formation {{ inspector.formationOverride ?? 'auto' }}</span>
          <input type="range" min="0" max="5" step="1" :value="inspector.formationOverride ?? 0" @input="scrub">
        </label>
        <button type="button" class="close tactile" :aria-pressed="inspector.formationOverride === null" @click="inspector.formationOverride = null">Auto</button>
      </div>
    </aside>
  </Transition>
  <CommandPalette />
  <Teleport to="body">
    <div v-if="inspector.probe" class="ds-probe" :style="{ left: `${inspector.probe.x}px`, top: `${inspector.probe.y}px` }" aria-hidden="true">
      <strong>{{ inspector.probe.grade }}</strong> {{ inspector.probe.ratio }} {{ inspector.probe.token }}
    </div>
    <span v-for="badge in inspector.tabBadges" :key="badge.label" class="ds-tab-badge" :style="{ left: `${badge.x}px`, top: `${badge.y}px` }" aria-hidden="true">{{ badge.label }}</span>
  </Teleport>
</template>

<style scoped>
.hud {
  position: fixed;
  top: 5rem;
  right: 0.75rem;
  z-index: 45;
  width: 15rem;
  max-height: calc(100dvh - 6rem);
  overflow-y: auto;
  padding: 0.7rem 0.8rem;
  border: 1px solid var(--ds-border);
  border-top-color: var(--ds-accent);
  border-radius: 4px;
  background: color-mix(in srgb, var(--ds-surface) 94%, transparent);
  color: var(--ds-text);
  pointer-events: none;
}
.accent, dd:first-of-type { color: var(--ds-accent); }
.accent { white-space: nowrap; }
.close { pointer-events: auto; padding: 0.15rem 0.35rem; border: 1px solid var(--ds-border); border-radius: 3px; color: var(--ds-text-muted); }
.close:hover { border-color: var(--ds-accent); color: var(--ds-accent); }
.xray { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.6rem; padding-top: 0.6rem; border-top: 1px solid var(--ds-border); }
.close[aria-pressed='true'] { border-color: var(--ds-accent); color: var(--ds-accent); }
.scrub { display: grid; flex: 1; min-width: 8rem; pointer-events: auto; font-variant-numeric: tabular-nums; }
.scrub input { width: 100%; accent-color: var(--ds-accent); }
.spark { display: block; width: 100%; height: 1.5rem; margin-block: 0.45rem; }
.spark polyline { fill: none; stroke: var(--ds-accent); stroke-width: 1; vector-effect: non-scaling-stroke; }
dl { display: grid; grid-template-columns: auto 1fr; gap: 0.15rem 0.75rem; margin: 0; }
dt { color: var(--ds-text-muted); }
dd { margin: 0; text-align: right; }
.hud-enter-active, .hud-leave-active { transition: opacity 220ms var(--ease-out-quint), translate 320ms var(--ease-out-quint); }
.hud-enter-from, .hud-leave-to { opacity: 0; translate: 0.75rem 0; }
</style>
