import type { Directive } from 'vue'
import { setCursor, useContinuumState } from '@/composables/useMasterTicker'

const cleanups = new WeakMap<HTMLElement, () => void>()

/** Pointer-follow pull plus the ring cursor. Easing lives in the element's `translate` transition. */
export const vMagnetic: Directive<HTMLElement> = {
  mounted(el) {
    const state = useContinuumState()
    const enter = () => setCursor('pointer')
    const move = (event: PointerEvent) => {
      if (state.isReducedMotion || state.isCoarsePointer) return
      const r = el.getBoundingClientRect()
      const x = (event.clientX - r.left - r.width / 2) * 0.18
      const y = (event.clientY - r.top - r.height / 2) * 0.28
      el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`
    }
    const leave = () => {
      el.style.translate = ''
      setCursor('default')
    }
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    cleanups.set(el, () => {
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    })
  },
  unmounted(el) {
    cleanups.get(el)?.()
    cleanups.delete(el)
  },
}
