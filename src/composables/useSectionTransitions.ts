import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

/** share of the viewport a boundary takes to travel before a transition completes */
const SPAN = 0.85

const clamp = (v: number) => Math.min(1, Math.max(0, v))

let stop: (() => void) | null = null

/**
 * Writes --sec-enter, --sec-exit and --sec-p (0..1) on every [data-act] section.
 * data-fx ("enter" / "exit") is present only away from rest, so CSS adds no transform to a settled section.
 * The sections themselves are never transformed: the ticker measures them for act offsets.
 */
export function initSectionTransitions(): () => void {
  if (stop) return stop
  const state = useContinuumState()
  let sections: HTMLElement[] = []
  const written = new WeakMap<HTMLElement, string>()

  const rest = (el: HTMLElement) => {
    el.removeAttribute('data-fx')
    el.style.removeProperty('--sec-enter')
    el.style.removeProperty('--sec-exit')
    el.style.removeProperty('--sec-p')
    written.delete(el)
  }

  const unregister = registerTickerCallback(() => {
    if (sections.length < 7 || sections.some((el) => !el.isConnected)) {
      sections = Array.from(document.querySelectorAll<HTMLElement>('[data-act]'))
        .filter((el) => !el.closest('[data-loop-clone]'))
    }
    if (state.isReducedMotion) {
      sections.forEach((el) => { if (written.has(el)) rest(el) })
      return
    }
    const vh = window.innerHeight
    // read every rect before the first write
    const rects = sections.map((el) => el.getBoundingClientRect())
    sections.forEach((el, i) => {
      const { top, bottom, height } = rects[i]!
      const enter = clamp((vh - top) / (vh * SPAN)).toFixed(3)
      const exit = clamp((vh - bottom) / (vh * SPAN)).toFixed(3)
      const p = clamp((vh - top) / (vh + height)).toFixed(3)
      const key = `${enter}|${exit}|${p}`
      if (written.get(el) === key) return
      written.set(el, key)
      el.style.setProperty('--sec-enter', enter)
      el.style.setProperty('--sec-exit', exit)
      el.style.setProperty('--sec-p', p)
      const fx = [Number(enter) < 1 ? 'enter' : '', Number(exit) > 0 ? 'exit' : ''].filter(Boolean).join(' ')
      if (fx) el.setAttribute('data-fx', fx)
      else el.removeAttribute('data-fx')
    })
  })

  stop = () => {
    unregister()
    sections.forEach(rest)
    stop = null
  }
  return stop
}
