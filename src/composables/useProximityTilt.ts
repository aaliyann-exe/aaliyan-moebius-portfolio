import { registerTickerCallback, useContinuumState } from './useMasterTicker'

const REACH = 180
const SCAN_MS = 400
const DEFAULT_TILT = 9
const LIFT = 18
const STIFFNESS = 0.14
const DAMPING = 0.72
// extra hit area once tilted, so the edge of a rotating card does not flicker
const HYSTERESIS = 8

interface Spring { value: number; velocity: number }

interface Item {
  el: HTMLElement
  proximity: boolean
  maxTilt: number | null
  alpha: number
  hovered: boolean
  rx: Spring
  ry: Spring
  z: Spring
}

const items = new Map<HTMLElement, Item>()
let unregister: (() => void) | null = null
let observer: MutationObserver | null = null
let dirty = true
let sinceScan = 0

const spring = (): Spring => ({ value: 0, velocity: 0 })

function step(s: Spring, target: number, frames: number): void {
  for (let i = 0; i < frames; i++) {
    s.velocity = (s.velocity + (target - s.value) * STIFFNESS) * DAMPING
    s.value += s.velocity
  }
  if (Math.abs(target - s.value) < 0.01 && Math.abs(s.velocity) < 0.01) {
    s.value = target
    s.velocity = 0
  }
}

function scan(): void {
  dirty = false
  const found = new Set(document.querySelectorAll<HTMLElement>('[data-proximity], [data-tilt]'))
  for (const el of items.keys()) if (!found.has(el)) items.delete(el)
  for (const el of found) {
    if (el.closest('[data-loop-clone]')) continue
    const item = items.get(el) ?? { el, proximity: false, maxTilt: null, alpha: 0, hovered: false, rx: spring(), ry: spring(), z: spring() }
    item.proximity = el.hasAttribute('data-proximity')
    const tilt = el.getAttribute('data-tilt')
    item.maxTilt = tilt === null ? null : Number.parseFloat(tilt) || DEFAULT_TILT
    items.set(el, item)
  }
}

function frame(_time: number, deltaMs: number): void {
  sinceScan += deltaMs
  if (dirty && sinceScan >= SCAN_MS) {
    sinceScan = 0
    scan()
  }

  const state = useContinuumState()
  const still = state.isReducedMotion || state.isCoarsePointer
  const enabled = !still && state.pointer.active
  const { x, y } = state.pointer
  const frames = Math.min(3, Math.max(1, Math.round(deltaMs / (1000 / 60))))
  const ease = 1 - Math.pow(0.82, deltaMs / (1000 / 60))

  // all layout reads before any style write
  const rects = Array.from(items.values(), (item) => ({ item, r: item.el.getBoundingClientRect() }))

  for (const { item, r } of rects) {
    const visible = r.width > 0 && r.bottom > -REACH && r.top < window.innerHeight + REACH &&
      r.right > -REACH && r.left < window.innerWidth + REACH
    const slack = item.hovered ? HYSTERESIS : 0
    item.hovered = enabled && visible && x >= r.left - slack && x <= r.right + slack && y >= r.top - slack && y <= r.bottom + slack

    if (item.proximity) {
      let target = 0
      if (enabled && visible) {
        const distance = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
        target = item.hovered ? 1 : Math.max(0, 1 - distance / REACH)
        item.el.style.setProperty('--spot-x', `${(x - r.left).toFixed(1)}px`)
        item.el.style.setProperty('--spot-y', `${(y - r.top).toFixed(1)}px`)
      }
      if (Math.abs(target - item.alpha) > 0.001) {
        item.alpha = still || Math.abs(target - item.alpha) < 0.01 ? target : item.alpha + (target - item.alpha) * ease
        item.el.style.setProperty('--prox-alpha', item.alpha.toFixed(3))
      }
    }

    if (item.maxTilt === null) continue
    const px = item.hovered ? Math.max(-1, Math.min(1, ((x - r.left) / r.width) * 2 - 1)) : 0
    const py = item.hovered ? Math.max(-1, Math.min(1, ((y - r.top) / r.height) * 2 - 1)) : 0
    const targets = [-py * item.maxTilt, px * item.maxTilt, item.hovered ? LIFT : 0] as const
    const springs = [item.rx, item.ry, item.z] as const
    if (springs.every((s, i) => s.value === targets[i] && s.velocity === 0)) continue
    springs.forEach((s, i) => {
      if (still) { s.value = 0; s.velocity = 0 } else step(s, targets[i], frames)
    })
    item.el.style.setProperty('--tilt-rx', `${item.rx.value.toFixed(2)}deg`)
    item.el.style.setProperty('--tilt-ry', `${item.ry.value.toFixed(2)}deg`)
    item.el.style.setProperty('--tilt-z', `${item.z.value.toFixed(2)}px`)
  }
}

export function initProximityTilt(): void {
  if (unregister || typeof window === 'undefined') return
  dirty = true
  sinceScan = SCAN_MS
  observer = new MutationObserver(() => { dirty = true })
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-proximity', 'data-tilt'] })
  unregister = registerTickerCallback(frame)
}

export function destroyProximityTilt(): void {
  unregister?.()
  unregister = null
  observer?.disconnect()
  observer = null
  items.clear()
}

if (import.meta.hot) import.meta.hot.dispose(destroyProximityTilt)
