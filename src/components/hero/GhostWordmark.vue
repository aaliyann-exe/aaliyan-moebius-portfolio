<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { getViewportSize, registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

const props = withDefaults(defineProps<{ isLoopClone?: boolean }>(), { isLoopClone: false })

const WORD = 'AALIYAN'
const canvas = ref<HTMLCanvasElement | null>(null)
const state = useContinuumState()

const fillCanvas = document.createElement('canvas')
const strokeCanvas = document.createElement('canvas')
const fxCanvas = document.createElement('canvas')
const fillCtx = fillCanvas.getContext('2d')
const strokeCtx = strokeCanvas.getContext('2d')
const fxCtx = fxCanvas.getContext('2d')

let width = 0
let height = 0
let dpr = 1
let glyphH = 0
let isLight = false
let dirty = true
let px = 0
let py = 0
let hot = 0
let box: DOMRect | null = null
let boxScroll = Number.NaN
let unregister: (() => void) | null = null
let resizeObserver: ResizeObserver | null = null
let themeObserver: MutationObserver | null = null

function rebuild() {
  const el = canvas.value
  if (!el || !fillCtx || !strokeCtx || !fxCtx) return
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  width = rect.width
  height = rect.height
  dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  isLight = document.documentElement.dataset.theme === 'light'
  const bw = Math.round(width * dpr)
  const bh = Math.round(height * dpr)
  for (const c of [el, fillCanvas, strokeCanvas, fxCanvas]) {
    c.width = bw
    c.height = bh
  }
  for (const c of [fillCtx, strokeCtx, fxCtx, el.getContext('2d')!]) c.setTransform(dpr, 0, 0, dpr, 0, 0)

  const family = getComputedStyle(document.documentElement).getPropertyValue('--ds-font-display').trim() || "'Fraunces', Georgia, serif"
  const weight = 700
  let fontSize = width >= 1024 ? width * 0.21 : width * 0.23
  fillCtx.font = `${weight} ${fontSize}px ${family}`
  const measured = fillCtx.measureText(WORD).width
  const maxW = width * 0.94
  if (measured > maxW) fontSize *= maxW / measured
  const font = `${weight} ${fontSize}px ${family}`
  fillCtx.font = font
  fillCtx.textAlign = 'center'
  fillCtx.textBaseline = 'middle'
  const m = fillCtx.measureText(WORD)
  glyphH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || fontSize * 0.72
  const cx = width / 2
  const cy = height / 2

  fillCtx.clearRect(0, 0, width, height)
  const g = fillCtx.createLinearGradient(0, cy - glyphH * 0.52, 0, cy + glyphH * 0.48)
  if (isLight) {
    g.addColorStop(0, 'rgba(14, 89, 133, 0.17)')
    g.addColorStop(0.45, 'rgba(30, 82, 116, 0.095)')
    g.addColorStop(0.78, 'rgba(56, 136, 176, 0.035)')
    g.addColorStop(1, 'rgba(56, 189, 248, 0.008)')
  } else {
    g.addColorStop(0, 'rgba(186, 178, 172, 0.24)')
    g.addColorStop(0.45, 'rgba(128, 118, 114, 0.13)')
    g.addColorStop(0.78, 'rgba(82, 72, 70, 0.045)')
    g.addColorStop(1, 'rgba(48, 40, 40, 0.01)')
  }
  fillCtx.fillStyle = g
  fillCtx.fillText(WORD, cx, cy)

  strokeCtx.clearRect(0, 0, width, height)
  strokeCtx.font = font
  strokeCtx.textAlign = 'center'
  strokeCtx.textBaseline = 'middle'
  strokeCtx.lineCap = 'round'
  strokeCtx.lineJoin = 'round'
  strokeCtx.lineWidth = Math.max(1.3, glyphH * (4 / 440))
  strokeCtx.setLineDash([0, Math.max(3.0, glyphH * (12 / 440))])
  strokeCtx.strokeStyle = '#ffffff'
  strokeCtx.strokeText(WORD, cx, cy)
  dirty = true
}

function stops(grad: CanvasGradient, list: Array<[number, string]>) {
  for (const [o, c] of list) grad.addColorStop(o, c)
}

function draw(withFx: boolean, r: number) {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx || !fxCtx) return
  ctx.save()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  ctx.filter = 'none'
  ctx.drawImage(fillCanvas, 0, 0, width, height)
  if (!withFx) {
    ctx.restore()
    return
  }

  // dissolve fill near cursor
  ctx.globalCompositeOperation = 'destination-out'
  const cut = ctx.createRadialGradient(px, py, 0, px, py, r)
  stops(cut, [
    [0, `rgba(0,0,0,${hot})`],
    [0.28, `rgba(0,0,0,${hot * 0.99})`],
    [0.52, `rgba(0,0,0,${hot * 0.85})`],
    [0.72, `rgba(0,0,0,${hot * 0.48})`],
    [0.88, `rgba(0,0,0,${hot * 0.14})`],
    [1, 'rgba(0,0,0,0)'],
  ])
  ctx.fillStyle = cut
  ctx.fillRect(0, 0, width, height)

  // melt/frost rim
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
  fxCtx.globalCompositeOperation = 'source-over'
  fxCtx.clearRect(0, 0, width, height)
  fxCtx.drawImage(fillCanvas, 0, 0, width, height)
  fxCtx.globalCompositeOperation = 'source-in'
  const rim = fxCtx.createRadialGradient(px, py, 0, px, py, r)
  const rimColor = isLight ? `rgba(56,189,248,${0.28 * hot})` : `rgba(255,106,69,${0.28 * hot})`
  stops(rim, [[0, 'rgba(0,0,0,0)'], [0.5, 'rgba(0,0,0,0)'], [0.72, rimColor], [0.95, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0)']])
  fxCtx.fillStyle = rim
  fxCtx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter'
  ctx.drawImage(fxCanvas, 0, 0, width, height)

  // glowing dotted strokes
  fxCtx.globalCompositeOperation = 'source-over'
  fxCtx.clearRect(0, 0, width, height)
  fxCtx.drawImage(strokeCanvas, 0, 0, width, height)
  fxCtx.globalCompositeOperation = 'source-in'
  const beads = fxCtx.createRadialGradient(px, py, 0, px, py, r)
  if (isLight) {
    stops(beads, [
      [0, `rgba(2,132,199,${hot})`],
      [0.22, `rgba(56,189,248,${hot * 0.98})`],
      [0.48, `rgba(7,89,133,${hot * 0.88})`],
      [0.74, `rgba(12,74,110,${hot * 0.5})`],
      [0.9, `rgba(14,116,144,${hot * 0.15})`],
      [1, 'rgba(14,116,144,0)'],
    ])
  } else {
    stops(beads, [
      [0, `rgba(255,246,209,${hot})`],
      [0.22, `rgba(255,195,85,${hot * 0.98})`],
      [0.48, `rgba(255,106,69,${hot * 0.88})`],
      [0.72, `rgba(217,56,30,${hot * 0.52})`],
      [0.9, `rgba(122,17,34,${hot * 0.16})`],
      [1, 'rgba(122,17,34,0)'],
    ])
  }
  fxCtx.fillStyle = beads
  fxCtx.fillRect(0, 0, width, height)

  ctx.filter = 'blur(6px)'
  ctx.globalAlpha = isLight ? 0.42 : 0.65
  ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter'
  ctx.drawImage(fxCanvas, 0, 0, width, height)
  ctx.filter = 'none'
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.drawImage(fxCanvas, 0, 0, width, height)
  ctx.restore()
}

function frame(_time: number, deltaMs: number) {
  const el = canvas.value
  if (!el || width <= 0 || height <= 0) return
  if (props.isLoopClone || state.isReducedMotion) {
    if (dirty) {
      draw(false, 0)
      dirty = false
    }
    return
  }
  // the box only moves with scroll or layout, so idle frames never read it
  if (dirty || state.rawScrollY !== boxScroll) {
    boxScroll = state.rawScrollY
    if (boxScroll > getViewportSize().height * 2) box = null
    else {
      const r = el.getBoundingClientRect()
      box = r.bottom <= 0 || r.top >= getViewportSize().height ? null : r
    }
  }
  if (!box) return
  const rect = box
  const cy = height / 2
  const active = !state.isCoarsePointer && state.pointer.active
  const tx = state.pointer.x - rect.left
  const ty = state.pointer.y - rect.top
  const reach = Math.max(220, Math.min(340, width * 0.25))
  const near = active && tx >= -reach && tx <= width + reach &&
    ty >= cy - glyphH * 0.65 - reach && ty <= cy + glyphH * 0.65 + reach
  if (near && hot < 0.01) {
    px = tx
    py = ty
  } else if (near) {
    const k = 1 - Math.exp(-deltaMs / 55)
    px += (tx - px) * k
    py += (ty - py) * k
  }
  const target = near ? 1 : 0
  hot += (target - hot) * (1 - Math.exp(-deltaMs / 110))
  if (!near && hot < 0.002) hot = 0
  if (!dirty && Math.abs(target - hot) < 0.002 && (!near || (Math.abs(tx - px) < 0.15 && Math.abs(ty - py) < 0.15))) return
  dirty = false
  draw(hot > 0.002, reach * (0.45 + 0.55 * hot))
}

onMounted(() => {
  rebuild()
  unregister = registerTickerCallback(frame)
  const el = canvas.value
  if (el && 'ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(rebuild)
    resizeObserver.observe(el)
  }
  themeObserver = new MutationObserver(rebuild)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  void document.fonts?.ready.then(rebuild)
})

onUnmounted(() => {
  unregister?.()
  resizeObserver?.disconnect()
  themeObserver?.disconnect()
})
</script>

<template>
  <canvas ref="canvas" class="ghost-canvas pointer-events-none select-none" aria-hidden="true" />
</template>

<style scoped>
.ghost-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}
</style>
