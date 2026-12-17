<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { currentTheme, onThemeChange } from '@/composables/useTheme'

const props = withDefaults(defineProps<{
  /** fills `target` with FFT bins; false when nothing is playing */
  readSpectrum: (target: Uint8Array) => boolean
  mode?: 'compact' | 'full'
}>(), { mode: 'compact' })

/** canvas cannot resolve CSS variables; Fire (dark) and Ice (light) inks */
const PALETTES = {
  dark: { accent: '#FF6A45', gold: '#E5C07B', text: '#F3F1EC', muted: '#9A989E' },
  light: { accent: '#0284C7', gold: '#38BDF8', text: '#0B1626', muted: '#8DA3BC' },
} as const
let ink: (typeof PALETTES)['dark' | 'light'] = PALETTES[currentTheme()]
const TOP_BIN = 46
const HOLD_MS = 320

const state = useContinuumState()
const canvas = ref<HTMLCanvasElement | null>(null)
const bins = new Uint8Array(64)
const count = props.mode === 'full' ? 40 : 14
const levels = new Float32Array(count)
const peaks = new Float32Array(count)
const holds = new Float32Array(count)

let ctx: CanvasRenderingContext2D | null = null
let fill: CanvasGradient | null = null
let width = 0
let height = 0
let dirty = true
let drawn = ''
let stop: (() => void) | null = null
let observer: ResizeObserver | null = null
let stopTheme: (() => void) | null = null

function resize() {
  const el = canvas.value
  if (!el || !ctx) return
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  width = el.clientWidth
  height = el.clientHeight
  el.width = Math.max(1, Math.round(width * ratio))
  el.height = Math.max(1, Math.round(height * ratio))
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  fill = ctx.createLinearGradient(0, height, 0, 0)
  fill.addColorStop(0, ink.accent)
  fill.addColorStop(0.45, ink.accent)
  fill.addColorStop(1, ink.gold)
  dirty = true
}

function draw() {
  if (!ctx || !fill) return
  ctx.clearRect(0, 0, width, height)
  const gap = 2
  const bar = Math.max(1, (width - gap * (count - 1)) / count)
  for (let i = 0; i < count; i++) {
    const x = i * (bar + gap)
    const h = levels[i]! * (height - 4)
    ctx.fillStyle = h < 1 ? ink.muted : fill
    ctx.fillRect(x, height - Math.max(2, h), bar, Math.max(2, h))
    if (peaks[i]! > 0.04) {
      ctx.fillStyle = ink.gold
      ctx.fillRect(x, height - peaks[i]! * (height - 4) - 3, bar, 1.5)
    }
  }
  if (props.mode !== 'full') return
  // horizon trace: swings around the middle with the bar levels
  ctx.beginPath()
  ctx.moveTo(0, height / 2)
  for (let i = 0; i < count; i++) {
    const swing = levels[i]! * height * 0.22 * (i % 2 ? 1 : -1)
    ctx.lineTo(i * (bar + gap) + bar / 2, height / 2 + swing)
  }
  ctx.lineTo(width, height / 2)
  ctx.strokeStyle = ink.text
  ctx.globalAlpha = 0.28
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.globalAlpha = 1
}

function frame(_time: number, deltaMs: number) {
  const live = props.readSpectrum(bins)
  if (state.isReducedMotion) {
    // a fixed silhouette says "playing" without moving
    const pose = live ? 'on' : 'off'
    if (!dirty && pose === drawn) return
    for (let i = 0; i < count; i++) levels[i] = live ? 0.25 + 0.2 * ((i * 7) % 5) / 4 : 0
    peaks.fill(0)
    drawn = pose
    dirty = false
    draw()
    return
  }
  const frames = Math.min(4, deltaMs / (1000 / 60))
  const rise = 1 - Math.pow(0.45, frames)
  const fall = 1 - Math.pow(0.86, frames)
  let moving = false
  for (let i = 0; i < count; i++) {
    const at = Math.pow(i / (count - 1), 1.45) * TOP_BIN
    const low = Math.floor(at)
    const value = live ? (bins[low]! + (bins[low + 1]! - bins[low]!) * (at - low)) / 255 : 0
    let level = levels[i]! + (value - levels[i]!) * (value > levels[i]! ? rise : fall)
    if (level < 0.004) level = 0
    levels[i] = level
    if (level >= peaks[i]!) {
      peaks[i] = level
      holds[i] = HOLD_MS
    } else if (holds[i]! > 0) holds[i] = holds[i]! - deltaMs
    else peaks[i] = Math.max(level, peaks[i]! - 0.012 * frames)
    if (level > 0 || peaks[i]! > 0) moving = true
  }
  // once settled, the baseline is drawn once and left alone
  if (!moving && !dirty && drawn === 'idle') return
  drawn = moving ? 'live' : 'idle'
  dirty = false
  draw()
}

onMounted(() => {
  const el = canvas.value
  ctx = el?.getContext('2d') ?? null
  if (!el || !ctx) return
  observer = new ResizeObserver(resize)
  observer.observe(el)
  resize()
  stop = registerTickerCallback(frame)
  stopTheme = onThemeChange((theme) => {
    ink = PALETTES[theme]
    resize()
    draw()
  })
})
onUnmounted(() => {
  stop?.()
  stopTheme?.()
  observer?.disconnect()
})
</script>

<template>
  <canvas ref="canvas" class="visualizer" :class="mode" aria-hidden="true" />
</template>

<style scoped>
.visualizer { display: block; width: 100%; min-width: 0; }
.compact { height: 1.75rem; }
.full { height: 4rem; }

/* ── hover pass: Dark Continuum V2 ── */
.visualizer {
  transition: filter 220ms var(--ease-out-quint), box-shadow 240ms var(--ease-out-quint), background-color 200ms var(--ease-out-quint);
}
.visualizer:hover { filter: brightness(1.35) drop-shadow(0 0 6px color-mix(in srgb, var(--ds-accent) 55%, transparent)); }
.full { border-radius: 2px; }
.full:hover {
  background: color-mix(in srgb, var(--ds-surface-interactive) 55%, transparent);
  box-shadow: inset 0 -2px 0 var(--ds-accent), inset 0 0 18px -8px var(--ds-particle-gold);
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .visualizer:hover { filter: saturate(1.2) drop-shadow(0 0 6px color-mix(in srgb, var(--ds-frost-glint) 60%, transparent)); }
:root[data-theme='light'] .full:hover { box-shadow: inset 0 -2px 0 var(--ds-accent), inset 0 0 18px -8px var(--ds-frost-glint); }
</style>
