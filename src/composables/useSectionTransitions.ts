import { getViewportSize, registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

/** share of the viewport a boundary takes to travel before a transition completes */
const SPAN = 0.85

const clamp = (v: number) => Math.min(1, Math.max(0, v))

let stop: (() => void) | null = null

type Box = { el: HTMLElement; top: number; height: number }

/**
 * Writes --sec-enter, --sec-exit, --sec-p (0..1) and --sec-vel (-1..1) on every [data-act] section.
 * data-fx ("enter" / "exit") is present only away from rest, so CSS adds no transform to a settled section.
 * The sections themselves are never transformed. Offsets are cached and re-read only after a resize.
 */
export function initSectionTransitions(): () => void {
  if (stop) return stop
  const state = useContinuumState()
  let boxes: Box[] = []
  let dirty = true
  let measureRaf = 0
  const written = new Map<HTMLElement, string>()
  const invalidate = () => {
    dirty = true
    if (!measureRaf) {
      measureRaf = requestAnimationFrame(() => {
        measureRaf = 0
        if (dirty) measure()
      })
    }
  }
  const observer = new ResizeObserver(invalidate)
  observer.observe(document.body)
  window.addEventListener('resize', invalidate, { passive: true })

  const rest = (el: HTMLElement) => {
    el.removeAttribute('data-fx')
    for (const name of ['--sec-enter', '--sec-exit', '--sec-p', '--sec-vel']) el.style.removeProperty(name)
    written.delete(el)
  }

  const measure = () => {
    dirty = false
    const y = window.scrollY
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-act]'))
      .filter((el) => !el.closest('[data-loop-clone]'))
    boxes = sections.map((el) => {
      observer.observe(el)
      const rect = el.getBoundingClientRect()
      return { el, top: rect.top + y, height: rect.height }
    })
  }

  let lastScroll = Number.NaN
  let lastVel = Number.NaN
  const unregister = registerTickerCallback(() => {
    if (document.hidden) return
    if (state.isReducedMotion) {
      written.forEach((_, el) => rest(el))
      lastScroll = Number.NaN
      return
    }
    const needsMeasure = dirty || boxes.some((box) => !box.el.isConnected)
    // scroll and velocity unchanged and layout stable: every written value would be identical
    if (!needsMeasure && state.rawScrollY === lastScroll && state.velocity === lastVel) return
    lastScroll = state.rawScrollY
    lastVel = state.velocity
    if (needsMeasure) measure()
    const vh = getViewportSize().height
    for (const { el, top: offset, height } of boxes) {
      const top = offset - state.rawScrollY
      const bottom = top + height
      const enter = clamp((vh - top) / (vh * SPAN)).toFixed(3)
      const exit = clamp((vh - bottom) / (vh * SPAN)).toFixed(3)
      const p = clamp((vh - top) / (vh + height)).toFixed(3)
      const vel = (top < vh && bottom > 0 ? state.velocity : 0).toFixed(2)
      const key = `${enter}|${exit}|${p}|${vel}`
      if (written.get(el) === key) continue
      written.set(el, key)
      el.style.setProperty('--sec-enter', enter)
      el.style.setProperty('--sec-exit', exit)
      el.style.setProperty('--sec-p', p)
      el.style.setProperty('--sec-vel', vel)
      const fx = [Number(enter) < 1 ? 'enter' : '', Number(exit) > 0 ? 'exit' : ''].filter(Boolean).join(' ')
      if (fx) el.setAttribute('data-fx', fx)
      else el.removeAttribute('data-fx')
    }
  })

  stop = () => {
    unregister()
    if (measureRaf) cancelAnimationFrame(measureRaf)
    observer.disconnect()
    window.removeEventListener('resize', invalidate)
    boxes.forEach((box) => rest(box.el))
    stop = null
  }
  return stop
}
