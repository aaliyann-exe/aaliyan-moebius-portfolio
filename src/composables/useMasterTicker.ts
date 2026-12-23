import { clamp01 } from '@/lib/math'
import type Lenis from 'lenis'
import { reactive } from 'vue'
import { ACTS, type ActId } from '@/data/portfolio'
import { playShockwaveThump, stopParticleHold, updateParticleHold } from '@/components/chrome/uiFoley'

export type CursorMode = 'default' | 'pointer' | 'lens' | 'hidden'
export type FormationName = 'nebula' | 'filaments' | 'constellations' | 'frequency' | 'timeline' | 'aperture'
export type TickerCallback = (time: number, deltaMs: number) => void
export type TickerPhase = 'read' | 'write'

export interface PointerState {
  /** client px */
  x: number
  y: number
  /** normalised device coords, -1..1, +y up */
  nx: number
  ny: number
  down: boolean
  active: boolean
}

export interface ParticleControls {
  /** 0 = off, 1 = full */
  vortexStrength: number
  /** multiplier, 1 = default */
  repulsionRadius: number
  /** multiplier, 1 = default */
  turbulence: number
  /** null = follow scroll */
  formationOverride: FormationName | null
  paused: boolean
  /** written by the particle canvas */
  particleCount: number
  fps: number
  webglActive: boolean
  /** increments once per shockwave */
  shockwaveSeq: number
  /** normalised device coords */
  shockwaveOrigin: { x: number; y: number }
  /** 1 = click, up to 3.2 after a full hold */
  shockwavePower: number
  blackholeActive: boolean
  /** 0..1, ramps while the primary pointer is held */
  blackholeStrength: number
  /** normalised device coords, follows the held pointer */
  blackholeOrigin: { x: number; y: number }
}

export interface AudioState {
  playing: boolean
  trackIndex: number
  /** 0..1 */
  volume: number
  togglePlay: () => void
}

export interface ContinuumState {
  scrollProgress: number
  rawScrollY: number
  /** signed px per 60fps frame */
  scrollVelocity: number
  /** scrollVelocity normalised to -1..1 */
  velocity: number
  activeActIndex: number
  isReducedMotion: boolean
  isCoarsePointer: boolean
  isInfiniteEnabled: boolean
  pointer: PointerState
  cursorLabel: string
  cursorMode: CursorMode
  cursorSuppressed: boolean
  setCursor: (mode: CursorMode, label?: string) => void
  particleControls: ParticleControls
  triggerShockwave: (nx?: number, ny?: number, power?: number) => void
  audio: AudioState
  selectedProjectSlug: string | null
  selectProject: (slug: string | null) => void
  scrollToAct: (idOrIndex: ActId | number) => void
  scrollToTop: () => void
}

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'
const COARSE_QUERY = '(pointer: coarse)'
const MAX_POWER = 3.2
/** hold this long before the pull starts, so a click stays a click */
const HOLD_DELAY_MS = 180
const FULL_CHARGE_MS = 2400
const TOUCH_SLOP_PX = 10
/** longest frame step handed to Lenis readers and callbacks, so a stalled tab does not jump */
const MAX_DELTA_MS = 50
/** px per 60fps frame that reads as full velocity */
const VELOCITY_RANGE = 60
const INTERACTIVE = 'a, button, input, select, textarea, label, summary, [role="slider"], [data-no-blackhole]'
const matches = (query: string) => typeof window !== 'undefined' && window.matchMedia(query).matches

const state: ContinuumState = reactive<ContinuumState>({
  scrollProgress: 0,
  rawScrollY: 0,
  scrollVelocity: 0,
  velocity: 0,
  activeActIndex: 0,
  isReducedMotion: matches(REDUCED_QUERY),
  isCoarsePointer: matches(COARSE_QUERY),
  isInfiniteEnabled: !matches(REDUCED_QUERY) && !matches(COARSE_QUERY),
  pointer: { x: 0, y: 0, nx: 0, ny: 0, down: false, active: false },
  cursorLabel: '',
  cursorMode: 'default',
  cursorSuppressed: false,
  setCursor,
  particleControls: {
    vortexStrength: 0,
    repulsionRadius: 1,
    turbulence: 1,
    formationOverride: null,
    paused: false,
    particleCount: 0,
    fps: 0,
    webglActive: false,
    shockwaveSeq: 0,
    shockwaveOrigin: { x: 0, y: 0 },
    shockwavePower: 1,
    blackholeActive: false,
    blackholeStrength: 0,
    blackholeOrigin: { x: 0, y: 0 },
  },
  triggerShockwave,
  audio: {
    playing: false,
    trackIndex: 0,
    volume: 0.6,
    togglePlay: () => { state.audio.playing = !state.audio.playing },
  },
  selectedProjectSlug: null,
  selectProject,
  scrollToAct,
  scrollToTop,
})

const readCallbacks = new Set<TickerCallback>()
const callbacks = new Set<TickerCallback>()
let lenis: Lenis | null = null
let teardown: (() => void) | null = null
let loopLength = 0
let actTops: number[] = []
let lastY = 0
let scrollDirty = true
let viewportW = typeof window !== 'undefined' ? window.innerWidth : 1440
let viewportH = typeof window !== 'undefined' ? window.innerHeight : 900

export function getViewportSize(): { width: number; height: number } {
  return { width: viewportW, height: viewportH }
}

/** ref-counted by source, so one overlay closing cannot unlock another */
const scrollLocks = new Set<string>()
const inertLocks = new Set<string>()
const cursorSuppressionLocks = new Set<string>()
let overflowBefore: string | null = null

function applyScrollLock(): void {
  const root = document.documentElement
  if (scrollLocks.size > 0) {
    if (overflowBefore === null) overflowBefore = root.style.overflow
    root.style.overflow = 'hidden'
    lenis?.stop()
  } else if (overflowBefore !== null) {
    root.style.overflow = overflowBefore
    overflowBefore = null
    lenis?.start()
  }
  document.getElementById('app')?.toggleAttribute('inert', inertLocks.size > 0)
}

function onScrollLock(event: Event): void {
  const detail = (event as CustomEvent<{ locked: boolean; source: string; inertApp?: boolean }>).detail
  if (!detail?.source) return
  if (detail.locked) {
    scrollLocks.add(detail.source)
    if (detail.inertApp !== false) inertLocks.add(detail.source)
  } else {
    scrollLocks.delete(detail.source)
    inertLocks.delete(detail.source)
  }
  applyScrollLock()
}

export function useContinuumState(): ContinuumState {
  return state
}

export function registerTickerCallback(fn: TickerCallback, phase: TickerPhase = 'write'): () => void {
  const target = phase === 'read' ? readCallbacks : callbacks
  target.add(fn)
  return () => { target.delete(fn) }
}

export function setCursor(mode: CursorMode, label = ''): void {
  state.cursorMode = mode
  state.cursorLabel = label
}

export function setCursorSuppressed(source: string, suppressed: boolean): void {
  if (suppressed) cursorSuppressionLocks.add(source)
  else cursorSuppressionLocks.delete(source)
  state.cursorSuppressed = cursorSuppressionLocks.size > 0
}

export function triggerShockwave(nx = state.pointer.nx, ny = state.pointer.ny, power = 1): void {
  state.particleControls.shockwavePower = Math.min(MAX_POWER, Math.max(0, power))
  state.particleControls.shockwaveOrigin = { x: nx, y: ny }
  state.particleControls.shockwaveSeq += 1
  playShockwaveThump(state.particleControls.shockwavePower)
}

function actElement(id: ActId): HTMLElement | null {
  // the loop clone repeats the hero, so it is skipped
  return Array.from(document.querySelectorAll<HTMLElement>(`[data-act="${id}"]`))
    .find((el) => !el.closest('[data-loop-clone]')) ?? null
}

export function selectProject(slug: string | null): void {
  state.selectedProjectSlug = slug
}

let held: { id: number; started: number; x: number; y: number } | null = null

function holdStrength(elapsed: number): number {
  return clamp01((elapsed - HOLD_DELAY_MS) / (FULL_CHARGE_MS - HOLD_DELAY_MS))
}

function endHold(release: boolean): void {
  if (held === null) return
  const controls = state.particleControls
  const strength = controls.blackholeActive ? holdStrength(performance.now() - held.started) : 0
  held = null
  stopParticleHold()
  controls.blackholeActive = false
  controls.blackholeStrength = 0
  if (release) triggerShockwave(state.pointer.nx, state.pointer.ny, 1 + (MAX_POWER - 1) * strength)
}

function rampHold(): void {
  if (held === null || state.isReducedMotion) return
  const elapsed = performance.now() - held.started
  if (elapsed < HOLD_DELAY_MS) return
  const controls = state.particleControls
  controls.blackholeActive = true
  controls.blackholeStrength = holdStrength(elapsed)
  if (controls.paused) stopParticleHold()
  else updateParticleHold(controls.blackholeStrength)
  // written every held frame, so mutate instead of allocating
  controls.blackholeOrigin.x = state.pointer.nx
  controls.blackholeOrigin.y = state.pointer.ny
}

/** Re-reads loop length and act offsets. */
export function measure(): void {
  scrollDirty = true
  viewportW = window.innerWidth
  viewportH = window.innerHeight
  const y = window.scrollY
  const clone = document.querySelector<HTMLElement>('[data-loop-clone]')
  const cloneTop = clone && clone.offsetHeight > 0 ? clone.getBoundingClientRect().top + y : 0
  loopLength = cloneTop > 0 ? cloneTop : Math.max(0, document.documentElement.scrollHeight - viewportH)
  actTops = ACTS.map((act) => {
    const el = actElement(act.id)
    return el ? el.getBoundingClientRect().top + y : act.scrollStart * loopLength
  })
}

function readScroll(deltaMs: number): void {
  const y = lenis ? lenis.scroll : window.scrollY
  // nothing moved and velocity already zero: skip the derived-state pass
  if (y === lastY && state.scrollVelocity === 0 && !scrollDirty) return
  scrollDirty = false
  let delta = y - lastY
  // a wrap jumps by a whole loop; keep velocity continuous across it
  if (state.isInfiniteEnabled && loopLength > 0 && Math.abs(delta) > loopLength / 2) {
    delta -= Math.sign(delta) * loopLength
  }
  if (Math.abs(delta) < 0.01) delta = 0
  lastY = y
  state.rawScrollY = y
  state.scrollVelocity = delta !== 0 && deltaMs > 0 ? delta * (1000 / 60 / deltaMs) : 0
  state.velocity = Math.abs(state.scrollVelocity) < 0.05
    ? 0
    : Math.max(-1, Math.min(1, state.scrollVelocity / VELOCITY_RANGE))

  if (loopLength <= 0) {
    state.scrollProgress = 0
    if (state.activeActIndex !== 0) state.activeActIndex = 0
    return
  }
  const position = state.isInfiniteEnabled
    ? ((y % loopLength) + loopLength) % loopLength
    : Math.min(Math.max(y, 0), loopLength)
  state.scrollProgress = position / loopLength

  const probe = position + viewportH * 0.5
  let index = 0
  for (let i = 1; i < actTops.length; i++) if (probe >= actTops[i]) index = i
  if (state.activeActIndex !== index) state.activeActIndex = index
}

function tick(time: number, deltaMs: number): void {
  if (document.hidden) return
  deltaMs = Math.min(deltaMs, MAX_DELTA_MS)
  lenis?.raf(time * 1000)
  readScroll(deltaMs)
  rampHold()
  readCallbacks.forEach((fn) => fn(time, deltaMs))
  callbacks.forEach((fn) => fn(time, deltaMs))
}

/** bumped on every (re)create and on teardown, so a late chunk load cannot resurrect a stale instance */
let lenisToken = 0

function createLenis(): void {
  lenis?.destroy()
  lenis = null
  const token = ++lenisToken
  state.isInfiniteEnabled = !state.isReducedMotion && !state.isCoarsePointer
  if (!state.isInfiniteEnabled) return
  void import('lenis').then(({ default: LenisCtor }) => {
    if (token !== lenisToken) return
    lenis = new LenisCtor({ infinite: true, autoRaf: false, lerp: 0.085, wheelMultiplier: 0.95 })
    if (scrollLocks.size > 0 || document.hidden) lenis.stop()
    lastY = lenis.scroll
    scrollDirty = true
  })
}

/** native frame loop; time in seconds since start, deltaMs between frames (clamped in tick) */
/** Drops costly glass blur for the session once two windows in a row average under ~38 fps. */
const PERF_WINDOW_MS = 2500
let perfMs = 0
let perfFrames = 0
let slowWindows = 0
let isLite = false
function watchFrameRate(deltaMs: number): void {
  // long gaps are loading hitches or a hidden tab, not a slow frame rate
  if (isLite || deltaMs > 250) return
  perfMs += deltaMs
  perfFrames += 1
  if (perfMs < PERF_WINDOW_MS) return
  slowWindows = perfMs / perfFrames > 26 ? slowWindows + 1 : 0
  perfMs = perfFrames = 0
  if (slowWindows < 2) return
  isLite = true
  document.documentElement.dataset.perf = 'lite'
}

let rafId = 0
let tickerStart = 0
let lastFrame = 0

function frame(now: number): void {
  rafId = requestAnimationFrame(frame)
  const deltaMs = now - lastFrame
  lastFrame = now
  watchFrameRate(deltaMs)
  tick((now - tickerStart) / 1000, deltaMs)
}

function wakeLoop(): void {
  if (rafId) return
  lastFrame = performance.now()
  rafId = requestAnimationFrame(frame)
}

function sleepLoop(): void {
  if (rafId) cancelAnimationFrame(rafId)
  rafId = 0
}

export function initMasterTicker(): void {
  if (teardown || typeof window === 'undefined') return
  const reducedQuery = window.matchMedia(REDUCED_QUERY)
  const coarseQuery = window.matchMedia(COARSE_QUERY)
  let pending = 0

  const onPreferenceChange = () => {
    if (state.isReducedMotion !== reducedQuery.matches) endHold(false)
    state.isReducedMotion = reducedQuery.matches
    state.isCoarsePointer = coarseQuery.matches
    createLenis()
    // the loop clone mounts or unmounts after this change
    window.clearTimeout(pending)
    pending = window.setTimeout(measure, 120)
  }
  let hoverButton: HTMLElement | null = null
  let hoverBox: DOMRect | null = null
  const dropHoverBox = () => { hoverBox = null }
  const onPointer = (event: PointerEvent) => {
    if (!event.isPrimary || (held && event.pointerId !== held.id)) return
    if (held && event.pointerType === 'touch'
      && Math.hypot(event.clientX - held.x, event.clientY - held.y) > TOUCH_SLOP_PX) endHold(false)
    const p = state.pointer
    p.x = event.clientX
    p.y = event.clientY
    p.nx = (event.clientX / (viewportW || 1)) * 2 - 1
    p.ny = 1 - (event.clientY / (viewportH || 1)) * 2
    p.active = true
    if (event.type === 'pointerdown') p.down = true
    // sheen position for the kinetic buttons
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>('.btn-kinetic, .btn-pill-kinetic') : null
    if (button) {
      if (button !== hoverButton || !hoverBox) {
        hoverButton = button
        hoverBox = button.getBoundingClientRect()
      }
      const box = hoverBox
      button.style.setProperty('--btn-x', `${(event.clientX - box.left).toFixed(0)}px`)
      button.style.setProperty('--btn-y', `${(event.clientY - box.top).toFixed(0)}px`)
    } else if (hoverButton) {
      hoverButton = null
      hoverBox = null
    }
  }
  const onHoldStart = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0 || held) return
    if (event.composedPath().some((node) => node instanceof Element && node.matches(INTERACTIVE))) return
    if (state.isReducedMotion) {
      triggerShockwave()
      return
    }
    held = { id: event.pointerId, started: performance.now(), x: event.clientX, y: event.clientY }
  }
  const onPointerEnd = (event: PointerEvent) => {
    if (!event.isPrimary || (held && event.pointerId !== held.id)) return
    if (held && event.type === 'pointerup') onPointer(event)
    endHold(event.type === 'pointerup')
    state.pointer.down = false
    if (event.type === 'pointercancel' || event.pointerType === 'touch') state.pointer.active = false
  }
  const onBlur = () => {
    endHold(false)
    state.pointer.active = state.pointer.down = false
  }
  const onVisibility = () => {
    if (document.hidden) {
      onBlur()
      lenis?.stop()
      sleepLoop()
      return
    }
    // resume without a velocity spike from the time spent hidden
    lastY = lenis ? lenis.scroll : window.scrollY
    scrollDirty = true
    if (scrollLocks.size === 0) lenis?.start()
    wakeLoop()
  }
  const onPointerLeave = (event: PointerEvent) => {
    dropHoverBox()
    if (event.isPrimary && (!held || event.pointerId === held.id)) onBlur()
  }
  let resizeRaf = 0
  const resizeObserver = new ResizeObserver(() => {
    dropHoverBox()
    if (resizeRaf) return
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0
      measure()
      lenis?.resize()
    })
  })

  reducedQuery.addEventListener('change', onPreferenceChange)
  coarseQuery.addEventListener('change', onPreferenceChange)
  window.addEventListener('pointermove', onPointer, { passive: true })
  window.addEventListener('pointerdown', onPointer, { passive: true })
  window.addEventListener('pointerdown', onHoldStart, { passive: true })
  window.addEventListener('blur', onBlur)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('continuum:scroll-lock', onScrollLock)
  window.addEventListener('pointerup', onPointerEnd, { passive: true })
  window.addEventListener('pointercancel', onPointerEnd, { passive: true })
  document.documentElement.addEventListener('pointerleave', onPointerLeave)
  window.addEventListener('resize', measure, { passive: true })
  window.addEventListener('resize', dropHoverBox, { passive: true })
  window.addEventListener('scroll', dropHoverBox, { passive: true })
  resizeObserver.observe(document.body)

  state.isReducedMotion = reducedQuery.matches
  state.isCoarsePointer = coarseQuery.matches
  createLenis()
  measure()
  lastY = window.scrollY
  tickerStart = performance.now()
  if (!document.hidden) wakeLoop()

  teardown = () => {
    sleepLoop()
    lenisToken++
    window.clearTimeout(pending)
    if (resizeRaf) cancelAnimationFrame(resizeRaf)
    resizeObserver.disconnect()
    reducedQuery.removeEventListener('change', onPreferenceChange)
    coarseQuery.removeEventListener('change', onPreferenceChange)
    window.removeEventListener('pointermove', onPointer)
    window.removeEventListener('pointerdown', onPointer)
    window.removeEventListener('pointerdown', onHoldStart)
    window.removeEventListener('blur', onBlur)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('continuum:scroll-lock', onScrollLock)
    scrollLocks.clear()
    inertLocks.clear()
    applyScrollLock()
    onBlur()
    window.removeEventListener('pointerup', onPointerEnd)
    window.removeEventListener('pointercancel', onPointerEnd)
    document.documentElement.removeEventListener('pointerleave', onPointerLeave)
    window.removeEventListener('resize', measure)
    window.removeEventListener('resize', dropHoverBox)
    window.removeEventListener('scroll', dropHoverBox)
    lenis?.destroy()
    lenis = null
  }
}

export function destroyMasterTicker(): void {
  stopChase?.()
  teardown?.()
  teardown = null
}

function goTo(y: number): void {
  if (lenis) lenis.scrollTo(y)
  else window.scrollTo({ top: y, behavior: state.isReducedMotion ? 'auto' : 'smooth' })
}

const CHASE_EVERY_MS = 200
const CHASE_SETTLED_MS = 1000
const CHASE_LIMIT_MS = 10_000
const TAKEOVER_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
let stopChase: (() => void) | null = null

/** Sections mount while the page is moving and change its length, so keep aiming until the act has stayed put. */
function chaseAct(index: number): void {
  stopChase?.()
  let aim = actTops[index]
  let arrivedAt = 0
  const startedAt = performance.now()
  goTo(aim)
  const timer = window.setInterval(() => {
    const now = performance.now()
    if (now - startedAt > CHASE_LIMIT_MS) return stopChase?.()
    measure()
    const top = actTops[index]
    if (Math.abs(top - aim) > 2) {
      aim = top
      arrivedAt = 0
      goTo(aim)
    } else if (Math.abs(window.scrollY - aim) > 2) {
      arrivedAt = 0
    } else {
      arrivedAt ||= now
      if (now - arrivedAt > CHASE_SETTLED_MS) stopChase?.()
    }
  }, CHASE_EVERY_MS)
  // the visitor's own input always wins
  const cancel = () => stopChase?.()
  for (const type of TAKEOVER_EVENTS) window.addEventListener(type, cancel, { passive: true })
  stopChase = () => {
    window.clearInterval(timer)
    for (const type of TAKEOVER_EVENTS) window.removeEventListener(type, cancel)
    stopChase = null
  }
}

export function scrollToAct(idOrIndex: ActId | number): void {
  const index = typeof idOrIndex === 'number' ? idOrIndex : ACTS.findIndex((a) => a.id === idOrIndex)
  const act = ACTS[index]
  if (!act) return
  if (!actElement(act.id)) window.dispatchEvent(new CustomEvent('continuum:wake-all'))
  measure()
  chaseAct(index)
}

export function scrollToTop(): void {
  stopChase?.()
  goTo(0)
}

if (import.meta.hot) import.meta.hot.dispose(destroyMasterTicker)
