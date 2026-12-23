import type { Ref } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

const VARS = ['--px', '--py', '--scroll-y', '--scroll-p']

/** feeds the project view's CSS depth: eased pointer position plus its own scroll offset */
export function useChamberParallax(chamber: Ref<HTMLElement | null>) {
  const state = useContinuumState()
  let unregister: (() => void) | null = null
  let px = 0
  let py = 0
  let written = ''

  function frame(_time: number, deltaMs: number) {
    const el = chamber.value
    if (!el) return
    const still = state.isReducedMotion
    const follow = !still && !state.isCoarsePointer && state.pointer.active
    const k = 1 - Math.pow(0.9, deltaMs / (1000 / 60))
    px += ((follow ? state.pointer.nx : 0) - px) * k
    py += ((follow ? state.pointer.ny : 0) - py) * k
    const range = el.scrollHeight - el.clientHeight
    const top = el.scrollTop
    const values = [px.toFixed(3), py.toFixed(3), still ? '0' : top.toFixed(0), (range > 0 ? Math.min(1, top / range) : 0).toFixed(4)]
    const key = values.join()
    if (key === written) return
    written = key
    VARS.forEach((name, i) => el.style.setProperty(name, values[i]))
  }

  return {
    run(on: boolean) {
      unregister?.()
      unregister = on ? registerTickerCallback(frame) : null
      px = py = 0
      written = ''
    },
    /** forces a write on the next frame */
    invalidate() { written = '' },
  }
}
