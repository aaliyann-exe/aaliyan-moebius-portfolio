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
        <defs>
          <linearGradient id="hud-lava" gradientUnits="userSpaceOnUse" x2="160">
            <stop offset="0" stop-color="#86152b" /><stop offset=".4" stop-color="#f06019" />
            <stop offset=".75" stop-color="#ffc355" /><stop offset="1" stop-color="#ffe5a4" />
          </linearGradient>
        </defs>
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
          <input type="range" :style="{ '--lava-fill': ((inspector.formationOverride ?? 0) * 20) + '%' }" min="0" max="5" step="1" :value="inspector.formationOverride ?? 0" @input="scrub">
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
/* ── hover pass: Dark Continuum V2 (hud is pointer-events:none; opt readout cells in) ── */
.hud { transition: border-color 220ms var(--ease-out-quint), box-shadow 260ms var(--ease-out-quint); }
.accent, .spark, dt, dd { pointer-events: auto; }
.accent { transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.accent:hover { color: var(--ds-particle-gold); text-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 55%, transparent); }
dt, dd { position: relative; transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint), background-color 180ms var(--ease-out-quint); }
dd { padding-inline: 0.25rem; margin-inline: -0.25rem; border-radius: 2px; }
dt:hover, dd:hover { color: var(--ds-text); background: color-mix(in srgb, var(--ds-surface-interactive) 80%, transparent); }
dd:hover { text-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 60%, transparent); color: var(--ds-particle-gold); }
dt:hover { box-shadow: inset 2px 0 0 var(--ds-accent); }
/* hover a label and its value lights together */
dt:hover + dd { color: var(--ds-particle-gold); text-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 60%, transparent); background: color-mix(in srgb, var(--ds-surface-interactive) 80%, transparent); }
.spark polyline { transition: stroke 180ms var(--ease-out-quint), filter 220ms var(--ease-out-quint); }
.spark:hover polyline { stroke: var(--ds-particle-gold); filter: drop-shadow(0 0 3px var(--ds-accent)); }
.close { transition: border-color 180ms var(--ease-out-quint), color 180ms var(--ease-out-quint), translate 180ms var(--ease-out-quint), scale 160ms var(--ease-out-quint), box-shadow 220ms var(--ease-out-quint); }
.close:is(:hover, :focus-visible) { border-color: var(--ds-accent); color: var(--ds-accent); box-shadow: inset 0 -2px 0 var(--ds-accent), 0 0 10px -4px var(--ds-particle-gold); }
.close:focus-visible { outline: 1px solid var(--ds-focus); outline-offset: 2px; }
.scrub { transition: color 180ms var(--ease-out-quint); }
.scrub:hover { color: var(--ds-particle-gold); }
.scrub input { cursor: pointer; transition: filter 200ms var(--ease-out-quint); }
.scrub input:is(:hover, :focus-visible) { filter: drop-shadow(0 0 4px var(--ds-accent)); }
.scrub input:focus-visible { outline: 1px solid var(--ds-focus); outline-offset: 2px; }
.hud-enter-active, .hud-leave-active { transition: opacity 220ms var(--ease-out-quint), translate 320ms var(--ease-out-quint); }
.hud-enter-from, .hud-leave-to { opacity: 0; translate: 0.75rem 0; }

/* ── Ice (light) theme ── */
:root[data-theme='light'] .hud {
  background: var(--ds-glass-strong);
  -webkit-backdrop-filter: blur(16px) saturate(170%);
  backdrop-filter: blur(16px) saturate(170%);
  box-shadow: var(--ds-shadow-lift), inset 0 1px 0 var(--ds-sheen);
}
:root[data-theme='light'] :is(.accent, dd, dt + dd):hover,
:root[data-theme='light'] dt:hover + dd { text-shadow: none; color: var(--ds-accent); }
:root[data-theme='light'] .spark:hover polyline { stroke: var(--ds-accent); filter: drop-shadow(0 0 3px var(--ds-frost-glint)); }
:root[data-theme='light'] .close:is(:hover, :focus-visible) { box-shadow: inset 0 -2px 0 var(--ds-accent), 0 0 10px -4px var(--ds-frost-glint); }
:root[data-theme='light'] .scrub input:is(:hover, :focus-visible) { filter: drop-shadow(0 0 4px var(--ds-frost-glint)); }

:root[data-theme='light'] .hud {
  isolation: isolate;
  background: var(--ds-ice-glass-bg);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] .hud:hover {
  box-shadow: var(--ds-ice-glass-shadow-hover);
}

:root:not([data-theme='light']) .hud:hover,
:root:not([data-theme='light']) .close:hover {
  border-color: #ffc355 #f06019 #86152b #ffe5a4;
  box-shadow: inset 0 0 0 1px #f06019, 0 0 12px rgb(255 105 33 / 0.58);
}

:root:not([data-theme='light']) .scrub input {
  appearance: none;
  height: 1.25rem;
  accent-color: #ffc355;
  background: linear-gradient(90deg, #86152b, #f06019, #ffc355, #ffe5a4) left center / var(--lava-fill) 4px no-repeat, linear-gradient(#621424, #621424) center / 100% 4px no-repeat;
  filter: drop-shadow(0 0 3px rgb(255 105 33 / 0.58));
}

:root:not([data-theme='light']) .spark polyline {
  stroke: url(#hud-lava);
  filter: drop-shadow(0 0 3px rgb(255 105 33 / 0.58));
}

/* touch GPUs: cheaper blur over the live WebGL layer; desktop unchanged */
@media (pointer: coarse) {
  :root[data-theme='light'] .hud {
    background: color-mix(in srgb, var(--ds-glass-strong) 90%, var(--ds-surface-elevated));
    -webkit-backdrop-filter: blur(6px) saturate(140%);
    backdrop-filter: blur(6px) saturate(140%);
  }
}
</style>
