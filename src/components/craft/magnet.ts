import { useContinuumState } from '@/composables/useMasterTicker'

/** pulls the element a few px toward the pointer; uses `translate`, so tilt keeps `transform` */
export function magnet(event: PointerEvent): void {
  const state = useContinuumState()
  if (state.isReducedMotion || state.isCoarsePointer) return
  const el = event.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  const clamp = (v: number) => Math.max(-6, Math.min(6, v))
  el.style.translate = `${clamp((event.clientX - r.left - r.width / 2) * 0.05)}px ${clamp((event.clientY - r.top - r.height / 2) * 0.12)}px`
}

export function release(event: Event): void {
  (event.currentTarget as HTMLElement).style.translate = ''
}
