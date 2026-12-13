<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { registerTickerCallback } from '@/composables/useMasterTicker'
import { ALL_PROJECTS } from '@/data/portfolio'
import { chamberTransition, DIVE_MS, EMERGE_MS, endWarp, host, WARP_MS, type Warp } from './chamberTransition'

const RINGS = 32
const SEGMENTS = 48
const STREAKS = 180
const VOID = '8 8 10'
// DESIGN.md: vermilion, particle gold, warm bone
const TINTS = ['255 106 69', '229 192 123', '243 241 236'] as const
const total = String(ALL_PROJECTS.length).padStart(2, '0')

const circle = Array.from({ length: SEGMENTS + 1 }, (_, i) => {
  const a = (i / SEGMENTS) * Math.PI * 2
  return { a, x: Math.cos(a), y: Math.sin(a) }
})
// golden-angle spread, so the field is even without a random seed
const streaks = Array.from({ length: STREAKS }, (_, i) => {
  const a = i * 2.399963
  return { x: Math.cos(a), y: Math.sin(a), offset: (i * 0.618034) % 1, speed: 0.8 + ((i * 7) % 11) / 14, tint: i % 9 === 0 ? 2 : i % 3 === 0 ? 1 : 0 }
})

const canvas = ref<HTMLCanvasElement | null>(null)
const diver = ref<HTMLElement | null>(null)
const readout = ref<HTMLElement | null>(null)
const warp = computed(() => chamberTransition.warp)

let unregister: (() => void) | null = null
let animations: Animation[] = []
let started = 0
/** opacity of the void, carried into an interrupting warp so nothing flashes */
let veil = 0
let veilFrom = 0

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t) }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const frac = (n: number) => ((n % 1) + 1) % 1
const rgb = (c: string, a: number) => `rgb(${c} / ${clamp(a).toFixed(3)})`

/** everything that differs between the three warps */
function pose(w: Warp, t: number, width: number, height: number) {
  const mx = width / 2
  const my = height / 2
  if (w.kind === 'enter') {
    const toCentre = ease((t - 120) / 380)
    // rush accelerates through the dive, then coasts at dive-end speed through the tunnel transit
    const dive = Math.min(t, DIVE_MS)
    const fast = Math.max(0, dive - 200)
    const coast = Math.max(0, t - DIVE_MS)
    const cruise = 0.00035 + 2 * (DIVE_MS - 200) * 0.000006
    return {
      x: lerp(w.cx, mx, toCentre),
      y: lerp(w.cy, my, toCentre),
      veil: t < 240 ? 0.65 * ease(t / 240) : lerp(0.65, 1, ease((t - 240) / 80)),
      alpha: ease(t / 160),
      travel: dive * 0.00035 + fast * fast * 0.000006 + coast * cruise,
      stretch: 0.03 + fast * 0.00045,
      scale: lerp(0.35, 1, ease(t / 320)),
      iris: ease((t - EMERGE_MS) / 240),
    }
  }
  if (w.kind === 'exit') {
    const back = ease(t / 440)
    return {
      x: lerp(mx, w.cx, back),
      y: lerp(my, w.cy, back),
      veil: Math.max(veilFrom, ease(t / 200)) * (1 - ease((t - 400) / 220)),
      alpha: 1 - ease((t - 440) / 180),
      travel: -(t * 0.0009 + t * t * 0.000003),
      stretch: 0.2 * (1 - ease((t - 300) / 300)) + 0.02,
      scale: 1 - 0.85 * ease((t - 240) / 380),
      iris: 0,
    }
  }
  const envelope = Math.sin(Math.PI * clamp(t / WARP_MS.jump))
  return {
    x: mx,
    y: my,
    veil: Math.max(veilFrom * (1 - ease(t / 160)), 0.9 * envelope),
    alpha: envelope,
    travel: w.direction * t * 0.0028,
    stretch: 0.16,
    scale: 1,
    iris: 0,
  }
}

function draw(w: Warp, t: number) {
  const el = canvas.value
  const ctx = el?.getContext('2d')
  if (!el || !ctx) return
  const width = window.innerWidth
  const height = window.innerHeight
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  if (el.width !== Math.round(width * dpr) || el.height !== Math.round(height * dpr)) {
    el.width = Math.round(width * dpr)
    el.height = Math.round(height * dpr)
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.globalCompositeOperation = 'source-over'
  ctx.clearRect(0, 0, width, height)

  const p = pose(w, t, width, height)
  veil = p.veil
  ctx.fillStyle = rgb(VOID, p.veil)
  ctx.fillRect(0, 0, width, height)

  const unit = Math.max(width, height)
  ctx.globalCompositeOperation = 'lighter'

  const core = unit * 0.24 * p.scale
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, core)
  glow.addColorStop(0, rgb(TINTS[1], 0.75 * p.alpha))
  glow.addColorStop(0.3, rgb(TINTS[0], 0.32 * p.alpha))
  glow.addColorStop(1, rgb(TINTS[0], 0))
  ctx.fillStyle = glow
  ctx.fillRect(p.x - core, p.y - core, core * 2, core * 2)

  // far to near
  const order = Array.from({ length: RINGS }, (_, i) => ({ i, z: frac(i / RINGS - p.travel) })).sort((a, b) => b.z - a.z)
  for (const { i, z } of order) {
    const depth = 0.06 + z * 0.94
    const radius = (unit * 0.085 * p.scale) / depth
    const ox = p.x + Math.sin(depth * 4 + t * 0.004) * depth * unit * 0.05
    const oy = p.y + Math.cos(depth * 3 + t * 0.003) * depth * unit * 0.035
    const twist = i * 0.7 + t * 0.003
    const tint = i % 7 === 3 ? 2 : i % 4 === 0 ? 1 : 0
    ctx.beginPath()
    // weight comes from repeated hairlines: wide warped strokes are far slower to rasterise
    const lines = z < 0.15 ? 3 : z < 0.4 ? 2 : 1
    for (let line = 0; line < lines; line++) {
      for (let n = 0; n <= SEGMENTS; n++) {
        const c = circle[n]
        const r = radius * (1 + 0.07 * Math.sin(3 * c.a + twist) + 0.035 * Math.sin(5 * c.a - twist * 1.6)) + line * 1.2
        if (n) ctx.lineTo(ox + c.x * r, oy + c.y * r)
        else ctx.moveTo(ox + c.x * r, oy + c.y * r)
      }
    }
    ctx.lineWidth = 1 / dpr
    // fades in from the throat and out as it passes the camera
    ctx.strokeStyle = rgb(TINTS[tint], p.alpha * (0.08 + 0.6 * (1 - z)) * ease(z / 0.08) * (tint === 2 ? 0.45 : 1))
    ctx.stroke()
  }

  for (let tint = 0; tint < TINTS.length; tint++) {
    for (let band = 0; band < 3; band++) {
      ctx.beginPath()
      for (const s of streaks) {
        if (s.tint !== tint) continue
        const z = frac(s.offset - p.travel * s.speed)
        if (Math.min(2, Math.floor((1 - z) * 3)) !== band) continue
        const near = (unit * 0.07 * p.scale) / (0.06 + z * 0.94)
        const far = (unit * 0.07 * p.scale) / (0.06 + Math.min(1, z + p.stretch) * 0.94)
        ctx.moveTo(p.x + s.x * far, p.y + s.y * far)
        ctx.lineTo(p.x + s.x * near, p.y + s.y * near)
      }
      ctx.lineWidth = 0.7 + band * 0.7
      ctx.strokeStyle = rgb(TINTS[tint], p.alpha * (0.22 + band * 0.3))
      ctx.stroke()
    }
  }

  if (p.iris > 0) {
    const r = p.iris * Math.hypot(width, height) * 1.6
    const hole = ctx.createRadialGradient(p.x, p.y, r * 0.65, p.x, p.y, r)
    hole.addColorStop(0, rgb(VOID, 1))
    hole.addColorStop(1, rgb(VOID, 0))
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = hole
    ctx.fillRect(0, 0, width, height)
  }
}

function frame() {
  const w = warp.value
  if (!w) return
  // same first frame as the WAAPI animations, however long the chamber took to mount
  started ||= performance.now()
  const t = performance.now() - started
  if (t < WARP_MS[w.kind]) return draw(w, t)
  veil = 0
  endWarp()
}

function play(el: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions) {
  if (el) animations.push(el.animate(frames, { fill: 'both', ...options }))
}

/** the clicked card dives into the throat, or climbs back out of it */
function choreograph(w: Warp) {
  const flat = 'perspective(1200px) translateZ(0px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)'
  const lean = 'perspective(1200px) translateZ(150px) rotateX(12deg) rotateY(-14deg) rotateZ(0deg)'
  const gone = 'perspective(1200px) translateZ(-2600px) rotateX(24deg) rotateY(-20deg) rotateZ(22deg)'
  if (w.kind === 'enter') {
    play(diver.value, [{ transform: flat, opacity: 1 }, { transform: lean, opacity: 1, offset: 0.45 }, { transform: gone, opacity: 0 }], { duration: 500, easing: 'cubic-bezier(0.5, 0, 0.75, 0.4)' })
    play(readout.value, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { delay: 240, duration: 340 })
  } else if (w.kind === 'exit') {
    play(diver.value, [{ transform: gone, opacity: 0 }, { transform: flat, opacity: 1 }], { delay: 280, duration: WARP_MS.exit - 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
  } else {
    play(readout.value, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: WARP_MS.jump })
  }
}

function halt() {
  animations.forEach((a) => a.cancel())
  animations = []
  unregister?.()
  unregister = null
}

watch(warp, async (w) => {
  halt()
  if (!w) { veil = 0; return }
  started = 0
  veilFrom = veil
  unregister = registerTickerCallback(frame)
  draw(w, 0)
  await nextTick()
  if (warp.value?.id === w.id) choreograph(w)
})

onUnmounted(() => {
  halt()
  endWarp()
})
</script>

<template>
  <Teleport to="body">
    <div v-show="warp" class="work portal" aria-hidden="true">
      <canvas ref="canvas" />
      <p v-if="warp && warp.kind !== 'exit'" :key="`r${warp.id}`" ref="readout" class="readout data-text">
        WARP // {{ warp.project.number }} — {{ warp.project.title }}
      </p>
      <div
        v-if="warp?.rect && warp.kind !== 'jump'"
        :key="`d${warp.id}`"
        ref="diver"
        class="diver"
        :style="{ left: `${warp.rect.left}px`, top: `${warp.rect.top}px`, width: `${warp.rect.width}px` }"
      >
        <div class="chrome data-text">
          <span class="lights"><i /><i /><i /></span>
          <span class="url">{{ host(warp.project) }}</span>
        </div>
        <img :src="`/projects/${warp.project.slug}.webp`" alt="" width="960" height="600">
        <div class="meta">
          <p class="data-text facts">
            <span class="number">{{ warp.project.number }} / {{ total }}</span>
            <span>{{ warp.project.year }}</span>
            <span>{{ warp.project.kind === 'personal' ? 'Personal' : 'Sideline Technologies' }}</span>
          </p>
          <p class="name">{{ warp.project.title }}</p>
          <span class="cue">Inspect project ↗</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.portal { position: fixed; top: 0; left: 0; z-index: 55; width: 100%; height: 100dvh; overflow: hidden; pointer-events: none; }
canvas { display: block; width: 100%; height: 100%; }
.readout { position: absolute; top: 50%; left: 50%; translate: -50% -50%; width: max-content; max-width: calc(100vw - 2rem); margin: 0; padding: 0.4rem 0.8rem; border: 1px solid var(--ds-border); border-radius: 2px; background: rgb(8 8 10 / 0.92); color: var(--ds-text); text-align: center; text-transform: uppercase; opacity: 0; }
.diver { position: absolute; overflow: hidden; border: 1px solid color-mix(in oklab, var(--ds-accent) 70%, var(--ds-border)); border-radius: 6px; background: var(--ds-surface-elevated); will-change: transform, opacity; }
.diver img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 10; object-fit: cover; }
</style>
