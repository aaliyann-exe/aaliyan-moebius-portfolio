import { useContinuumState } from '@/composables/useMasterTicker'

export const LENS_LABEL = 'Visit live site ↗'

/** Cursor lens and spotlight handlers shared by both work acts. */
export function useWorkPointer() {
  const state = useContinuumState()
  return {
    lensOn: () => state.setCursor('lens', LENS_LABEL),
    lensOff: () => state.setCursor('default'),
    spot(event: PointerEvent) {
      const el = event.currentTarget as HTMLElement
      const r = el.getBoundingClientRect()
      el.style.setProperty('--spot-x', `${event.clientX - r.left}px`)
      el.style.setProperty('--spot-y', `${event.clientY - r.top}px`)
    },
  }
}
