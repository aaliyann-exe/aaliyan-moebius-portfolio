import { getViewportSize, registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

/** share of the viewport a boundary takes to travel before a transition completes */
const SPAN = 0.85

const clamp = (v: number) => Math.min(1, Math.max(0, v))

let stop: (() => void) | null = null

type Box = { el: HTMLElement; top: number; height: number }

/**
 * Writes --sec-enter and --sec-exit (0..1) on every [data-act] section. Both are registered as non-inheriting
 * in main.css, so a write restyles the section and its direct children, never the whole subtree.
 * data-fx ("enter" / "exit") is present only while a section on screen is away from rest, so settled and
 * off-screen sections hold no transform, clip or GPU layer.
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
    for (const name of ['--sec-enter', '--sec-exit']) el.style.removeProperty(name)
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
  const unregister = registerTickerCallback(() => {
    if (document.hidden) return
    if (state.isReducedMotion) {
      written.forEach((_, el) => rest(el))
      lastScroll = Number.NaN
      return
    }
    const needsMeasure = dirty || boxes.some((box) => !box.el.isConnected)
    if (!needsMeasure && state.rawScrollY === lastScroll) return
    lastScroll = state.rawScrollY
    if (needsMeasure) measure()
    const vh = getViewportSize().height
    for (const { el, top: offset, height } of boxes) {
      const top = offset - state.rawScrollY
      const bottom = top + height
      const enter = clamp((vh - top) / (vh * SPAN)).toFixed(3)
      const exit = clamp((vh - bottom) / (vh * SPAN)).toFixed(3)
      if (top >= vh || bottom <= 0) {
        if (written.has(el)) rest(el)
        continue
      }
      const key = `${enter}|${exit}`
      if (written.get(el) === key) continue
      written.set(el, key)
      el.style.setProperty('--sec-enter', enter)
      el.style.setProperty('--sec-exit', exit)
      const fx = [Number(enter) < 1 ? 'enter' : '', Number(exit) > 0 ? 'exit' : ''].filter(Boolean).join(' ')
      // a rewrite of the same value still invalidates the subtree
      if (fx === (el.getAttribute('data-fx') ?? '')) continue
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
