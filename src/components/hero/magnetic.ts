import type { Directive } from 'vue'
import { registerTickerCallback, setCursor, useContinuumState } from '@/composables/useMasterTicker'

const cleanups = new WeakMap<HTMLElement, () => void>()

/** latest move, applied once per master tick; only one element is hovered at a time */
let target: HTMLElement | null = null
let clientX = 0
let clientY = 0

registerTickerCallback(() => {
  if (!target) return
  const r = target.getBoundingClientRect()
  const x = (clientX - r.left - r.width / 2) * 0.18
  const y = (clientY - r.top - r.height / 2) * 0.28
  target.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`
  target = null
})

/** Pointer-follow pull plus the ring cursor. Easing lives in the element's `translate` transition. */
export const vMagnetic: Directive<HTMLElement> = {
  mounted(el) {
    const state = useContinuumState()
    const enter = () => setCursor('pointer')
    const move = (event: PointerEvent) => {
      if (state.isReducedMotion || state.isCoarsePointer) return
      target = el
      clientX = event.clientX
      clientY = event.clientY
    }
    const leave = () => {
      if (target === el) target = null
      el.style.translate = ''
      setCursor('default')
    }
    el.addEventListener('pointerenter', enter, { passive: true })
    el.addEventListener('pointermove', move, { passive: true })
    el.addEventListener('pointerleave', leave, { passive: true })
    cleanups.set(el, () => {
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    })
  },
  unmounted(el) {
    if (target === el) target = null
    cleanups.get(el)?.()
    cleanups.delete(el)
  },
}
