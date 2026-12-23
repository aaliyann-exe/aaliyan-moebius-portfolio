<script setup lang="ts">
import { computed, markRaw, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { registerTickerCallback, setCursor, triggerShockwave, useContinuumState } from '@/composables/useMasterTicker'
import { PROFILE } from '@/data/portfolio'
import type { TerminalEffect, ThinkPadT16Scene } from '@/webgl/ThinkPadT16Scene'

const state = useContinuumState()
const portalRef = shallowRef<HTMLElement | null>(null)
const stage = shallowRef<HTMLElement | null>(null)
const canvas = shallowRef<HTMLCanvasElement | null>(null)
const scene = shallowRef<ThinkPadT16Scene | null>(null)
const unavailable = shallowRef(false)
const conduit = shallowRef<SVGSVGElement | null>(null)
const announcement = shallowRef('')
const still = computed(() => state.isReducedMotion || state.isCoarsePointer || unavailable.value)
const overlapActive = computed(() => state.isInfiniteEnabled && !still.value)
let near = false
let preload: IntersectionObserver | undefined
let visible = false
let loading = false
let mounted = false
let clone: HTMLElement | null = null
let surfaceWithContext: HTMLCanvasElement | null = null
let intersection: IntersectionObserver | undefined
let size: ResizeObserver | undefined
let off: (() => void) | undefined

let portalDocTop = 0
let portalHeight = 0
let stageHeight = 0
let cloneDocTop = 0
let portalMeasured = false

function measurePortal() {
  const host = portalRef.value, view = stage.value
  if (!host || !view) return
  const sy = window.scrollY
  const rect = host.getBoundingClientRect()
  portalDocTop = rect.top + sy
  portalHeight = rect.height
  stageHeight = view.clientHeight
  if (!clone?.isConnected) clone = document.querySelector<HTMLElement>('[data-loop-clone]')
  if (clone) cloneDocTop = clone.getBoundingClientRect().top + sy
  portalMeasured = true
}

function clearHandoff() {
  stage.value?.style.removeProperty('--scene-alpha')
  if (!clone) return
  clone.classList.remove('thinkpad-overlap')
  clone.style.removeProperty('--loop-rise')
  clone.style.removeProperty('--loop-blend')
  clone = null
}

// Returns portal progress and drives the clone while it overlaps the last 100dvh.
function handoff() {
  const host = portalRef.value, view = stage.value
  if (!host || !view) return -1
  if (!portalMeasured) measurePortal()
  const rectTop = portalDocTop - state.rawScrollY
  const p = Math.min(1, Math.max(0, -rectTop / Math.max(1, portalHeight - stageHeight)))
  const t = Math.min(1, Math.max(0, (p - 0.92) / 0.08))
  const blend = t * t * (3 - 2*t)
  if (!overlapActive.value) return p
  if (!clone?.isConnected) {
    clone = document.querySelector<HTMLElement>('[data-loop-clone]')
    if (clone) cloneDocTop = clone.getBoundingClientRect().top + window.scrollY
  }
  if (clone) {
    clone.classList.add('thinkpad-overlap')
    const cloneTop = cloneDocTop - state.rawScrollY
    clone.style.setProperty('--loop-rise', `${-Math.max(0, cloneTop)}px`)
    // Fade through the active theme surface: the screen texture and the live hero never overlap, so no double image
    clone.style.setProperty('--loop-blend', String(Math.max(0, blend * 2 - 1)))
    view.style.setProperty('--surface-alpha', String(blend))
    view.style.setProperty('--scene-alpha', String(Math.max(0, 1 - blend * 2)))
  }
  return p
}

let hovered: number | null = null
let stickerHovered = false
let audio: AudioContext | null = null

function setHover(key: number | null) {
  if (key === hovered && key === null) return
  const label = scene.value?.hover(key) ?? ''
  hovered = key
  // keeps the particle field's hold gesture off the keycaps
  portalRef.value?.toggleAttribute('data-no-blackhole', key !== null || stickerHovered)
  setCursor(key === null && !stickerHovered ? 'default' : 'pointer', label)
}

// Stickers lift and scale under the pointer; no label, the cursor alone marks them.
function setSticker(index: number) {
  const on = index >= 0
  scene.value?.hoverSticker(index)
  if (on === stickerHovered) return
  stickerHovered = on
  portalRef.value?.toggleAttribute('data-no-blackhole', on || hovered !== null)
  if (hovered === null) setCursor(on ? 'pointer' : 'default', '')
}

function stickerUnder(event: PointerEvent): number {
  const surface = canvas.value
  if (!visible || still.value || !scene.value || !surface) return -1
  if (!(event.target instanceof Node) || !portalRef.value?.contains(event.target)) return -1
  const box = surface.getBoundingClientRect()
  return scene.value.stickerAt(
    ((event.clientX - box.left) / box.width) * 2 - 1,
    1 - ((event.clientY - box.top) / box.height) * 2,
  )
}

/** physical key `code` -> caps currently held by it */
const down = new Map<string, number[]>()
let terminalFocus = false

const PUNCTUATION: Record<string, string> = {
  Backquote: '~', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: '\u2019', Comma: ',', Period: '.', Slash: '/',
}
const NAMED: Record<string, string> = {
  Space: 'Space', Enter: 'Enter', NumpadEnter: 'Ent', Backspace: 'Back', Tab: 'Tab', Escape: 'Esc',
  CapsLock: 'Caps', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
  AltLeft: 'Alt', AltRight: 'Alt', MetaLeft: '\u2756', ArrowUp: '\u2191', ArrowDown: '\u2193',
  ArrowLeft: '\u2190', ArrowRight: '\u2192', Home: 'Home', End: 'End', Insert: 'Ins', Delete: 'Del',
  NumLock: 'Num', NumpadDivide: '/', NumpadMultiply: '*', NumpadSubtract: '-', NumpadAdd: '+', NumpadDecimal: '.',
}

function legendFor(event: KeyboardEvent): string {
  const { code, key } = event
  if (/^[a-z0-9]$/i.test(key)) return key.toUpperCase()
  if (NAMED[code]) return NAMED[code]
  if (PUNCTUATION[code]) return PUNCTUATION[code]
  return /^F\d+$/.test(code) ? code : ''
}

function occupied(target: EventTarget | null): boolean {
  if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="slider"], [role="tablist"]'))) return true
  return !!document.querySelector('dialog[open], [role="dialog"], .chamber-open') || !!portalRef.value?.closest('[inert]')
}

/** The deck listens only while it is on screen and the lid is usefully open. */
function listening() {
  return visible && !still.value && !!scene.value && scene.value.openProgress > 0.35 && scene.value.interactive
}

function announce(effect: TerminalEffect) {
  if (effect === 'loop') {
    triggerShockwave(0, 0, 2)
    blurTerminal()
    state.scrollToTop()
  } else if (effect === 'hire') {
    foley('chime')
    triggerShockwave(0.5, 0.5)
    const done = (copied: boolean) => {
      scene.value?.note(copied ? '(copied!)' : '(copy blocked)')
      announcement.value = `${PROFILE.email} ${copied ? 'copied' : 'not copied'}`
    }
    if (navigator.clipboard) navigator.clipboard.writeText(PROFILE.email).then(() => done(true), () => done(false))
    else done(false)
  }
}

const foley = (detail: 'key' | 'chime') => window.dispatchEvent(new CustomEvent('continuum:foley', { detail }))

function strike(key: number, hold: boolean) {
  const result = scene.value!.press(key, hold)
  click()
  foley('key')
  announce(result.effect)
  return result.label
}

function focusTerminal() {
  terminalFocus = true
  scene.value?.focusTerminal(true)
}

function blurTerminal() {
  terminalFocus = false
  scene.value?.focusTerminal(false)
}

function keyDown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
  if ((event.shiftKey && event.code === 'KeyD') || !listening() || occupied(event.target)) return
  const legend = legendFor(event)
  if (!legend) return
  const onControl = event.target instanceof Element && !!event.target.closest('a, button, summary')
  // Enter and Space keep activating a focused control; Tab, arrows and paging always keep their job
  if (onControl && (event.code === 'Space' || event.key === 'Enter')) return
  const prompting = terminalFocus || !scene.value!.promptEmpty
  const space = event.code === 'Space'
  const types = event.key.length === 1 && !space
  if (types || event.key === 'Backspace' || event.key === 'Enter' || (space && prompting)) event.preventDefault()
  if (types) focusTerminal()
  // an idle Space still scrolls the page; the cap just travels with it
  const passive = space && !prompting
  const caps = scene.value!.keysFor(legend)
  if (!caps.length) return
  // left/right and number-pad twins: pick the one that was actually struck
  const twin = event.code.endsWith('Right') || event.code.startsWith('Numpad') ? caps.length - 1 : 0
  const cap = caps[twin]!
  if (event.repeat) {
    if (types || event.key === 'Backspace') scene.value!.press(cap, true)
    return
  }
  down.set(event.code, [cap])
  if (event.code === 'Escape') blurTerminal()
  if (space && !passive && scene.value!.promptEmpty) triggerShockwave(0, -0.3)
  if (passive) { scene.value!.press(cap, true); click(); foley('key') }
  else strike(cap, true)
}

function keyUp(event: KeyboardEvent) {
  for (const cap of down.get(event.code) ?? []) scene.value?.release(cap)
  down.delete(event.code)
}

function releaseKeys() {
  down.clear()
  scene.value?.releaseAll()
}

// Conduit from the signal spine into the TrackPoint, drawn while the lid opens.
function drawConduit(p: number, time: number) {
  const svg = conduit.value, current = scene.value
  if (!svg || !current) return
  // opening 0.15..0.85 of lid travel, gone before the camera reaches the LCD
  const grow = Math.min(1, Math.max(0, (p / 0.32 - 0.15) / 0.45))
  const alpha = Math.min(1, Math.max(0, (p - 0.048) / 0.05)) * (1 - Math.min(1, Math.max(0, (p - 0.55) / 0.13)))
  svg.style.opacity = String(current.nub.visible ? alpha : 0)
  if (alpha <= 0) { current.ignite(0); return }
  const { x, y } = current.nub
  const start = window.innerWidth >= 1024 ? 32 : window.innerWidth >= 768 ? 20 : 12
  const c1y = y * 0.72, c2x = x - (x - start) * 0.55, c2y = y + 46
  const path = `M ${start} 0 C ${start} ${c1y}, ${c2x} ${c2y}, ${x} ${y}`
  const [halo, core, pulse] = svg.children as unknown as [SVGPathElement, SVGPathElement, SVGCircleElement]
  halo.setAttribute('d', path)
  core.setAttribute('d', path)
  halo.style.strokeDashoffset = core.style.strokeDashoffset = String(1 - grow)
  const travel = (time * 0.55) % 1
  // evaluated on the curve itself; getPointAtLength forces layout every frame
  const t = travel * grow, u = 1 - t
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t
  pulse.setAttribute('cx', String((a + b) * start + c * c2x + d * x))
  pulse.setAttribute('cy', String(b * c1y + c * c2y + d * y))
  current.ignite(grow === 1 ? alpha * Math.max(0, (travel - 0.8) / 0.2) : 0)
}

function keyUnder(event: PointerEvent): number | null {
  const surface = canvas.value
  if (!visible || still.value || !scene.value || !surface) return null
  // the header and other overlays sit above the deck
  if (!(event.target instanceof Node) || !portalRef.value?.contains(event.target)) return null
  const box = surface.getBoundingClientRect()
  return scene.value.pick(
    ((event.clientX - box.left) / box.width) * 2 - 1,
    1 - ((event.clientY - box.top) / box.height) * 2,
  )
}

// Synthesised tactile click: a filtered noise snap with a short body underneath.
function click() {
  try {
    audio ??= new AudioContext()
    void audio.resume().catch(() => {})
    const at = audio.currentTime
    const samples = Math.ceil(audio.sampleRate * 0.018)
    const buffer = audio.createBuffer(1, samples, audio.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < samples; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / samples) ** 3
    const snap = audio.createBufferSource()
    snap.buffer = buffer
    const filter = audio.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 2600 + Math.random() * 500
    const gain = audio.createGain()
    gain.gain.value = 0.16
    snap.connect(filter).connect(gain).connect(audio.destination)
    snap.start(at)
    const body = audio.createOscillator()
    const thock = audio.createGain()
    body.frequency.setValueAtTime(190, at)
    body.frequency.exponentialRampToValueAtTime(90, at + 0.04)
    thock.gain.setValueAtTime(0.07, at)
    thock.gain.exponentialRampToValueAtTime(0.001, at + 0.045)
    body.connect(thock).connect(audio.destination)
    body.start(at)
    body.stop(at + 0.05)
  } catch {
    // audio unavailable or blocked: the key still travels
  }
}

function pointerMove(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  const key = keyUnder(event)
  setHover(key)
  setSticker(key === null ? stickerUnder(event) : -1)
}

function pointerLeave() {
  setHover(null)
  setSticker(-1)
}

function pointerDown(event: PointerEvent) {
  if (event.button !== 0 || !event.isPrimary) return
  const key = keyUnder(event)
  if (key === null || !scene.value) {
    // a click on the open laptop arms the prompt; a click anywhere else lets it go
    if (listening() && event.target instanceof Node && portalRef.value?.contains(event.target)) focusTerminal()
    else blurTerminal()
    return
  }
  setHover(key)
  focusTerminal()
  const idle = scene.value.promptEmpty
  if (strike(key, false) === 'Space' && idle) {
    triggerShockwave((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2)
  }
}

function loseContext(event: Event) {
  event.preventDefault()
  unavailable.value = true
}

async function activate() {
  if (loading || scene.value || !near || still.value) return
  loading = true
  try {
    const { ThinkPadT16Scene, isWeakGpu } = await import('@/webgl/ThinkPadT16Scene')
    const surface = canvas.value
    if (!mounted || !near || still.value || !surface) return
    const gl = surface.getContext('webgl2', { alpha: true, antialias: !isWeakGpu(), stencil: false })
    if (!gl) { unavailable.value = true; return }
    surfaceWithContext = surface
    surface.addEventListener('webglcontextlost', loseContext)
    const next = markRaw(new ThinkPadT16Scene(surface, gl))
    scene.value = next
    await next.prepare()
  } catch {
    unavailable.value = true
  } finally {
    loading = false
  }
}

function releaseScene() {
  setHover(null)
  setSticker(-1)
  releaseKeys()
  terminalFocus = false
  clearHandoff()
  // Remove the loss handler before releasing our own context.
  surfaceWithContext?.removeEventListener('webglcontextlost', loseContext)
  surfaceWithContext = null
  scene.value?.dispose()
  scene.value = null
}

function frame(time: number, dt: number) {
  // runs before the scene guard: a backward wrap must show the hero on the same tick
  if (document.hidden) return
  const p = handoff()
  if (p < 0 || !scene.value || still.value || (clone && p >= 1)) return
  const point = state.pointer
  scene.value.render(p, time, dt, point.active ? point.nx : 0, point.active ? point.ny : 0)
  drawConduit(p, time)
  if (hovered !== null && !scene.value.interactive) setHover(null)
}

watch(still, fixed => {
  if (fixed) releaseScene()
  else void activate()
}, { flush: 'post' })

watch(overlapActive, active => {
  if (active && visible) handoff()
  else clearHandoff()
  // the ticker's ResizeObserver on <body> re-measures the loop when the margin changes
}, { immediate: true, flush: 'post' })

onMounted(() => {
  mounted = true
  preload = new IntersectionObserver(entries => {
    near = entries[entries.length - 1].isIntersecting
    if (near) void activate()
  }, { rootMargin: '100% 0px' })
  preload.observe(portalRef.value!)
  intersection = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting
    if (visible) {
      off ??= registerTickerCallback(frame)
    } else {
      off?.()
      off = undefined
      clearHandoff()
      setHover(null)
      setSticker(-1)
      releaseKeys()
      blurTerminal()
    }
  })
  intersection.observe(portalRef.value!)
  size = new ResizeObserver(() => {
    measurePortal()
    scene.value?.resize()
  })
  size.observe(stage.value!)
  size.observe(portalRef.value!)
  window.addEventListener('resize', measurePortal, { passive: true })
  // passive window listeners: the stage never captures wheel or scroll
  window.addEventListener('pointermove', pointerMove, { passive: true })
  window.addEventListener('pointerdown', pointerDown, { passive: true })
  document.documentElement.addEventListener('pointerleave', pointerLeave)
  window.addEventListener('keydown', keyDown)
  window.addEventListener('keyup', keyUp)
  window.addEventListener('blur', releaseKeys)
})

onUnmounted(() => {
  mounted = false
  off?.()
  preload?.disconnect()
  intersection?.disconnect()
  size?.disconnect()
  window.removeEventListener('resize', measurePortal)
  window.removeEventListener('pointermove', pointerMove)
  window.removeEventListener('pointerdown', pointerDown)
  document.documentElement.removeEventListener('pointerleave', pointerLeave)
  window.removeEventListener('keydown', keyDown)
  window.removeEventListener('keyup', keyUp)
  window.removeEventListener('blur', releaseKeys)
  void audio?.close().catch(() => {})
  releaseScene()
})
</script>

<template>
  <div ref="portalRef" class="relative z-10" :class="{ 'infinite-overlap': overlapActive }" style="min-height: 220dvh" data-thinkpad-loop>
    <div ref="stage" class="portal-stage">
      <template v-if="!still">
        <div class="studio" aria-hidden="true"><canvas ref="canvas" /></div>
        <svg ref="conduit" class="conduit" aria-hidden="true">
          <path class="halo" pathLength="1" />
          <path class="core" pathLength="1" />
          <circle r="4" />
        </svg>
        <p class="sr-only" aria-live="polite">{{ announcement }}</p>
      </template>
      <div v-else class="still-portal">
        <div class="still-panel">
          <button type="button" class="return" @click="state.scrollToTop()">Return to opening ↑</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.infinite-overlap { margin-bottom: -100dvh; }
.portal-stage { position: sticky; top: 0; height: 100dvh; overflow: hidden; }
.infinite-overlap .portal-stage { background: rgb(var(--portal-surface, 8 7 13) / var(--surface-alpha, 0)); }
.studio, .studio canvas, .still-portal { width: 100%; height: 100%; }
.studio {
  pointer-events: none;
  opacity: var(--scene-alpha, 1);
}
.studio canvas { display: block; background: transparent; }
.conduit { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; opacity: 0; }
.conduit path { fill: none; stroke: var(--portal-accent, var(--ds-accent)); stroke-linecap: round; stroke-dasharray: 1 1; stroke-dashoffset: 1; }
.conduit .halo { stroke-width: 7; opacity: 0.18; }
.conduit .core { stroke-width: 1.5; }
.conduit circle { fill: var(--portal-accent, var(--ds-accent)); filter: drop-shadow(0 0 6px var(--portal-accent, var(--ds-accent))); }
.still-portal { display: grid; place-items: center; padding: 1.25rem; }
.still-panel {
  width: min(100%, 38rem);
  aspect-ratio: 16 / 10;
  display: grid;
  align-content: end;
  justify-items: start;
  gap: 1.5rem;
  padding: clamp(1.5rem, 5vw, 3.25rem);
  border: 1px solid var(--ds-line);
  border-top-color: var(--ds-text-muted);
  background: var(--ds-surface);
}
.return { min-height: 44px; color: var(--ds-text); border-bottom: 1px solid var(--portal-accent, var(--ds-accent)); }
html[data-theme='light'] .portal-stage { --portal-accent: #0284c7; --portal-surface: 244 248 252; }
html[data-theme='light'] .still-panel { background: #f4f8fc; border-color: #c8dbee; }
html[data-theme='light'] .return { color: #0b1626; }
:global([data-loop-clone].thinkpad-overlap) { overflow: visible; pointer-events: none; }
:global([data-loop-clone].thinkpad-overlap > :first-child) {
  transform: translateY(var(--loop-rise, 0px));
  opacity: var(--loop-blend, 0);
}
</style>
