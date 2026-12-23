/** where the pointer sits inside the element the listener is on; `fx`/`fy` are 0..1 across it */
export function localPoint(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement
  const box = el.getBoundingClientRect()
  const x = event.clientX - box.left
  const y = event.clientY - box.top
  return { el, x, y, width: box.width, height: box.height, fx: x / (box.width || 1), fy: y / (box.height || 1) }
}
