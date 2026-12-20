<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { registerTickerCallback } from '@/composables/useMasterTicker'
import { currentTheme, type Theme } from '@/composables/useTheme'
import { ALL_PROJECTS } from '@/data/portfolio'
import { chamberTransition, endWarp, host, IRIS_AT, WARP_MS, type Warp } from './chamberTransition'

const RINGS = 22
const SEGMENTS = 48
const STREAKS = 150
const MAX_DPR = 1.5
const total = String(ALL_PROJECTS.length).padStart(2, '0')

// every table is built once; the frame loop allocates nothing
const ringX = new Float32Array(SEGMENTS + 1)
const ringY = new Float32Array(SEGMENTS + 1)
for (let n = 0; n <= SEGMENTS; n++) {
  const a = (n / SEGMENTS) * Math.PI * 2
  const r = 1 + 0.065 * Math.sin(3 * a) + 0.03 * Math.sin(5 * a)
  ringX[n] = Math.cos(a) * r
  ringY[n] = Math.sin(a) * r
}
const rayX = new Float32Array(STREAKS)
const rayY = new Float32Array(STREAKS)
const rayOffset = new Float32Array(STREAKS)
const raySpeed = new Float32Array(STREAKS)
const rayTint = new Uint8Array(STREAKS)
// golden-angle spread, so the field is even without a random seed
for (let i = 0; i < STREAKS; i++) {
  const a = i * 2.399963
  rayX[i] = Math.cos(a)
  rayY[i] = Math.sin(a)
  rayOffset[i] = (i * 0.618034) % 1
  raySpeed[i] = 1.2 + ((i * 7) % 11) / 14
  rayTint[i] = i % 9 === 0 ? 2 : i % 3 === 0 ? 1 : 0
}

/** radial gradients are rasterised once, then only scaled */
function sprite(stops: [number, string][]) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  if (g) {
    const fill = g.createRadialGradient(128, 128, 0, 128, 128, 128)
    stops.forEach(([at, colour]) => fill.addColorStop(at, colour))
    g.fillStyle = fill
    g.fillRect(0, 0, 256, 256)
  }
  return c
}
const hole = sprite([[0, '#000'], [0.6, '#000'], [1, 'rgb(0 0 0 / 0)']])

interface Ink { void: string; tints: readonly [string, string, string]; blend: GlobalCompositeOperation; glow: HTMLCanvasElement; rim: HTMLCanvasElement }
/** Fire: DESIGN.md vermilion, particle gold, warm bone, added light on a black void.
 *  Ice: sky, deep cyan, navy ink, painted over a frost void ('lighter' would wash out to white). */
const inks: Partial<Record<Theme, Ink>> = {}
function inkFor(theme: Theme): Ink {
  const cached = inks[theme]
  if (cached) return cached
  const ink: Ink = theme === 'light'
    ? {
        void: '#f4f8fc',
        tints: ['#0284c7', '#0e7490', '#0b1626'],
        blend: 'source-over',
        glow: sprite([[0, 'rgb(56 189 248 / 0.55)'], [0.3, 'rgb(2 132 199 / 0.22)'], [1, 'rgb(2 132 199 / 0)']]),
        rim: sprite([[0.52, 'rgb(2 132 199 / 0)'], [0.66, 'rgb(11 22 38 / 0.35)'], [0.74, 'rgb(56 189 248 / 0.5)'], [0.86, 'rgb(2 132 199 / 0.2)'], [1, 'rgb(2 132 199 / 0)']]),
      }
    : {
        void: '#08080a',
        tints: ['#ff6a45', '#e5c07b', '#f3f1ec'],
        blend: 'lighter',
        glow: sprite([[0, 'rgb(229 192 123 / 0.75)'], [0.3, 'rgb(255 106 69 / 0.32)'], [1, 'rgb(255 106 69 / 0)']]),
        rim: sprite([[0.52, 'rgb(255 106 69 / 0)'], [0.66, 'rgb(243 241 236 / 0.55)'], [0.74, 'rgb(229 192 123 / 0.45)'], [0.86, 'rgb(255 106 69 / 0.2)'], [1, 'rgb(255 106 69 / 0)']]),
      }
  inks[theme] = ink
  return ink
}

const canvas = ref<HTMLCanvasElement | null>(null)
const diver = ref<HTMLElement | null>(null)
const readout = ref<HTMLElement | null>(null)
const warp = computed(() => chamberTransition.warp)

let unregister: (() => void) | null = null
let animations: Animation[] = []
let context: CanvasRenderingContext2D | null = null
let started = 0
let last = 0
// integrated from dt and never reset, so the tunnel cannot jump phase
let depth = 0
let spin = 0
/** opacity of the void, carried into an interrupting warp so nothing flashes */
let veil = 0
let veilFrom = 0

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t) }
const expo = (n: number) => (n <= 0 ? 0 : n >= 1 ? 1 : n < 0.5 ? Math.pow(2, 20 * n - 10) / 2 : (2 - Math.pow(2, 10 - 20 * n)) / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const frac = (n: number) => n - Math.floor(n)

/** mutated in place: everything that differs between the three warps */
const pose = { x: 0, y: 0, veil: 0, alpha: 0, speed: 0, turn: 0, stretch: 0, scale: 1, iris: 0 }

function solve(w: Warp, t: number, width: number, height: number) {
  const mx = width / 2
  const my = height / 2
  if (w.kind === 'enter') {
    const p = clamp(t / WARP_MS.enter)
    // one timeline: speed only ever rises, and holds its peak through the reveal
    const rush = expo(p / 0.65)
    const toCentre = ease(p / 0.36)
    pose.x = lerp(w.cx, mx, toCentre)
    pose.y = lerp(w.cy, my, toCentre)
    pose.veil = ease(p / 0.2) * (1 - ease((p - 0.9) / 0.1))
    pose.alpha = ease(p / 0.13) * (1 - ease((p - 0.82) / 0.18))
    pose.speed = 0.22 + 0.9 * rush
    pose.turn = 0.6 + 3.6 * rush
    pose.stretch = 0.025 + 0.22 * rush
    pose.scale = lerp(0.4, 1, ease(p / 0.3))
    pose.iris = ease((p - IRIS_AT) / (1 - IRIS_AT))
  } else if (w.kind === 'exit') {
    const back = ease(t / 380)
    pose.x = lerp(mx, w.cx, back)
    pose.y = lerp(my, w.cy, back)
    pose.veil = Math.max(veilFrom, ease(t / 160)) * (1 - ease((t - 330) / 190))
    pose.alpha = 1 - ease((t - 360) / 160)
    pose.speed = -(0.5 + 0.6 * ease(t / 300))
    pose.turn = -2.6
    pose.stretch = 0.2 * (1 - ease((t - 250) / 260)) + 0.02
    pose.scale = 1 - 0.85 * ease((t - 200) / 320)
    pose.iris = 0
  } else {
    const envelope = Math.sin(Math.PI * clamp(t / WARP_MS.jump))
    pose.x = mx
    pose.y = my
    pose.veil = Math.max(veilFrom * (1 - ease(t / 150)), 0.9 * envelope)
    pose.alpha = envelope
    pose.speed = w.direction * 1.1
    pose.turn = w.direction * 3
    pose.stretch = 0.16
    pose.scale = 1
    pose.iris = 0
  }
}

function stamp(ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, radius: number, alpha: number) {
  if (radius <= 0 || alpha <= 0) return
  ctx.globalAlpha = alpha
  ctx.drawImage(image, pose.x - radius, pose.y - radius, radius * 2, radius * 2)
}

function draw(w: Warp, t: number, dt: number) {
  const el = canvas.value
  const ctx = (context ??= el?.getContext('2d') ?? null)
  if (!el || !ctx) return
  const width = window.innerWidth
  const height = window.innerHeight
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
  const pw = Math.round(width * dpr)
  const ph = Math.round(height * dpr)
  if (el.width !== pw || el.height !== ph) {
    el.width = pw
    el.height = ph
  }

  solve(w, t, width, height)
  depth += pose.speed * dt
  spin += pose.turn * dt
  veil = pose.veil

  const ink = inkFor(currentTheme())
  const TINTS = ink.tints
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.globalCompositeOperation = 'source-over'
  ctx.clearRect(0, 0, width, height)
  ctx.globalAlpha = pose.veil
  ctx.fillStyle = ink.void
  ctx.fillRect(0, 0, width, height)

  const unit = Math.max(width, height)
  ctx.globalCompositeOperation = ink.blend
  stamp(ctx, ink.glow, unit * 0.24 * pose.scale, pose.alpha)

  // exponential depth: a constant speed reads as a constant zoom; fog hides both ends
  const near = unit * 0.025 * pose.scale
  for (let i = 0; i < RINGS; i++) {
    const z = frac(i / RINGS + depth)
    const fog = ease(z / 0.3) * (1 - ease((z - 0.82) / 0.18))
    const alpha = pose.alpha * fog * (i % 7 === 3 ? 0.3 : 0.7)
    if (alpha < 0.01) continue
    const radius = near * Math.exp(z * 3.9)
    const angle = spin + i * 0.42
    const c = Math.cos(angle) * radius
    const s = Math.sin(angle) * radius
    const bend = (1 - z) * unit * 0.045
    const ox = pose.x + Math.sin(spin * 0.5 + (1 - z) * 4) * bend
    const oy = pose.y + Math.cos(spin * 0.4 + (1 - z) * 3) * bend * 0.7
    ctx.beginPath()
    for (let n = 0; n <= SEGMENTS; n++) {
      const x = ox + ringX[n] * c - ringY[n] * s
      const y = oy + ringX[n] * s + ringY[n] * c
      if (n) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    }
    ctx.globalAlpha = alpha
    ctx.lineWidth = 0.6 + z * 2.2
    ctx.strokeStyle = TINTS[i % 7 === 3 ? 2 : i % 4 === 0 ? 1 : 0]
    ctx.stroke()
  }

  const c = Math.cos(spin * 0.25)
  const s = Math.sin(spin * 0.25)
  const throat = unit * 0.02 * pose.scale
  for (let tint = 0; tint < TINTS.length; tint++) {
    ctx.strokeStyle = TINTS[tint]
    for (let band = 0; band < 3; band++) {
      ctx.beginPath()
      for (let i = 0; i < STREAKS; i++) {
        if (rayTint[i] !== tint) continue
        const z = frac(rayOffset[i] + depth * raySpeed[i])
        if (Math.min(2, Math.floor(z * 3)) !== band) continue
        const head = throat * Math.exp(z * 4.1)
        const tail = throat * Math.exp(Math.max(0, z - pose.stretch) * 4.1)
        const x = rayX[i] * c - rayY[i] * s
        const y = rayX[i] * s + rayY[i] * c
        ctx.moveTo(pose.x + x * tail, pose.y + y * tail)
        ctx.lineTo(pose.x + x * head, pose.y + y * head)
      }
      ctx.globalAlpha = pose.alpha * (0.2 + band * 0.3)
      ctx.lineWidth = 0.7 + band * 0.7
      ctx.stroke()
    }
  }

  if (pose.iris > 0) {
    const r = pose.iris * Math.hypot(width, height) * 1.4
    ctx.globalCompositeOperation = 'destination-out'
    stamp(ctx, hole, r, 1)
    ctx.globalCompositeOperation = ink.blend
    stamp(ctx, ink.rim, r, Math.sin(Math.PI * pose.iris))
  }
  ctx.globalAlpha = 1
}

function frame() {
  const w = warp.value
  if (!w) return
  const now = performance.now()
  // same first frame as the WAAPI animations, however long the chamber took to mount
  started ||= now
  const dt = Math.min(50, last ? now - last : 0) / 1000
  last = now
  const t = now - started
  if (t < WARP_MS[w.kind]) return draw(w, t, dt)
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
    play(diver.value, [{ transform: flat, opacity: 1 }, { transform: lean, opacity: 1, offset: 0.45 }, { transform: gone, opacity: 0 }], { duration: 520, easing: 'cubic-bezier(0.5, 0, 0.75, 0.4)' })
    play(readout.value, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { delay: 180, duration: 660 })
  } else if (w.kind === 'exit') {
    play(diver.value, [{ transform: gone, opacity: 0 }, { transform: flat, opacity: 1 }], { delay: 220, duration: WARP_MS.exit - 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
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
  last = 0
  veilFrom = veil
  window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'whoosh' }))
  unregister = registerTickerCallback(frame)
  draw(w, 0, 0)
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
        WARP // {{ warp.project.number }} / {{ warp.project.title }}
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
          <span class="cue">Inspect project</span>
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

/* ── Ice (light) theme ── */
:root[data-theme='light'] .readout { background: var(--ds-glass-strong); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); box-shadow: var(--ds-shadow-soft); }
:root[data-theme='light'] .diver { box-shadow: var(--ds-shadow-lift); }

:root[data-theme='light'] .readout {
  isolation: isolate;
  background: var(--ds-ice-glass-bg);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] .readout:hover {
  box-shadow: var(--ds-ice-glass-shadow-hover);
}

:root:not([data-theme='light']) .readout:hover {
  border-color: #ffc355 #f06019 #86152b #ffe5a4;
  box-shadow: inset 0 0 0 1px #f06019, 0 0 12px rgb(255 105 33 / 0.58);
}
</style>
