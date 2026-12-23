import { getViewportSize, registerTickerCallback, useContinuumState } from './useMasterTicker'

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
  near: boolean
  fixed: boolean
  docLeft: number
  docTop: number
  width: number
  height: number
  rx: Spring
  ry: Spring
  z: Spring
}

const items = new Map<HTMLElement, Item>()
let unregister: (() => void) | null = null
let observer: MutationObserver | null = null
let resizeObserver: ResizeObserver | null = null
let io: IntersectionObserver | null = null
let dirty = true
let sinceScan = 0
let rectsDirty = true
let settled = false
let lastX = Number.NaN
let lastY = Number.NaN
let lastEnabled = false
const invalidateRects = () => { rectsDirty = true }

const TRACKED = '[data-proximity], [data-tilt]'
const hasTracked = (nodes: NodeList) => Array.from(nodes).some((n) =>
  n instanceof Element && (n.matches(TRACKED) || n.querySelector(TRACKED) !== null))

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

function isElementFixed(el: HTMLElement): boolean {
  let cur: HTMLElement | null = el
  while (cur && cur !== document.body) {
    if (getComputedStyle(cur).position === 'fixed') return true
    cur = cur.parentElement
  }
  return false
}

function scan(): void {
  dirty = false
  const found = new Set(document.querySelectorAll<HTMLElement>(TRACKED))
  for (const [el] of items) if (!found.has(el)) { items.delete(el); io?.unobserve(el) }
  for (const el of found) {
    if (el.closest('[data-loop-clone]')) continue
    let item = items.get(el)
    if (!item) {
      item = {
        el, proximity: false, maxTilt: null, alpha: 0, hovered: false, near: false,
        fixed: isElementFixed(el), docLeft: 0, docTop: 0, width: 0, height: 0,
        rx: spring(), ry: spring(), z: spring(),
      }
      io?.observe(el)
    }
    item.proximity = el.hasAttribute('data-proximity')
    const tilt = el.getAttribute('data-tilt')
    item.maxTilt = tilt === null ? null : Number.parseFloat(tilt) || DEFAULT_TILT
    items.set(el, item)
  }
  rectsDirty = true
  settled = false
}

function frame(_time: number, deltaMs: number): void {
  sinceScan += deltaMs
  if (dirty && sinceScan >= SCAN_MS) {
    sinceScan = 0
    scan()
  }

  const state = useContinuumState()
  if (Math.abs(state.scrollVelocity) > 25) return
  const still = state.isReducedMotion || state.isCoarsePointer
  const enabled = !still && state.pointer.active
  const { x, y } = state.pointer
  const scrollY = state.rawScrollY
  const { width: vw, height: vh } = getViewportSize()
  const frames = Math.min(3, Math.max(1, Math.round(deltaMs / (1000 / 60))))
  const ease = 1 - Math.pow(0.82, deltaMs / (1000 / 60))

  if (!rectsDirty && settled && enabled === lastEnabled && x === lastX && y === lastY) return
  lastEnabled = enabled
  lastX = x
  lastY = y

  // all layout reads (near items only, cached until resize/mutation) before any style write
  if (rectsDirty) {
    rectsDirty = false
    const sy = window.scrollY
    for (const item of items.values()) {
      if (!item.near) { item.width = 0; continue }
      const r = item.el.getBoundingClientRect()
      item.docLeft = r.left
      item.docTop = item.fixed ? r.top : r.top + sy
      item.width = r.width
      item.height = r.height
    }
  }

  let allSettled = true
  for (const item of items.values()) {
    const w = item.width
    const h = item.height
    const left = item.docLeft
    const top = item.fixed ? item.docTop : item.docTop - scrollY
    const right = left + w
    const bottom = top + h
    const visible = w > 0 && bottom > -REACH && top < vh + REACH && right > -REACH && left < vw + REACH
    const slack = item.hovered ? HYSTERESIS : 0
    item.hovered = enabled && visible && x >= left - slack && x <= right + slack && y >= top - slack && y <= bottom + slack

    if (item.proximity) {
      let target = 0
      if (enabled && visible) {
        const distance = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom))
        target = item.hovered ? 1 : Math.max(0, 1 - distance / REACH)
        if (target > 0) {
          item.el.style.setProperty('--spot-x', `${Math.round(x - left)}px`)
          item.el.style.setProperty('--spot-y', `${Math.round(y - top)}px`)
        }
      }
      if (Math.abs(target - item.alpha) > 0.001) {
        item.alpha = still || Math.abs(target - item.alpha) < 0.01 ? target : item.alpha + (target - item.alpha) * ease
        item.el.style.setProperty('--prox-alpha', item.alpha.toFixed(3))
        if (Math.abs(target - item.alpha) > 0.001) allSettled = false
      }
    }

    if (item.maxTilt === null) continue
    const px = item.hovered && w > 0 ? Math.max(-1, Math.min(1, ((x - left) / w) * 2 - 1)) : 0
    const py = item.hovered && h > 0 ? Math.max(-1, Math.min(1, ((y - top) / h) * 2 - 1)) : 0
    const targets = [-py * item.maxTilt, px * item.maxTilt, item.hovered ? LIFT : 0] as const
    const springs = [item.rx, item.ry, item.z] as const
    if (springs.every((s, i) => s.value === targets[i] && s.velocity === 0)) continue
    springs.forEach((s, i) => {
      if (still) { s.value = 0; s.velocity = 0 } else step(s, targets[i], frames)
    })
    item.el.style.setProperty('--tilt-rx', `${item.rx.value.toFixed(2)}deg`)
    item.el.style.setProperty('--tilt-ry', `${item.ry.value.toFixed(2)}deg`)
    item.el.style.setProperty('--tilt-z', `${item.z.value.toFixed(2)}px`)
    const moving = !springs.every((s, i) => s.value === targets[i] && s.velocity === 0)
    // a flat card at rest needs no 3D layer of its own
    item.el.toggleAttribute('data-tilting', moving || item.hovered)
    if (moving) allSettled = false
  }
  settled = allSettled
}

export function initProximityTilt(): void {
  if (unregister || typeof window === 'undefined') return
  dirty = true
  rectsDirty = true
  settled = false
  sinceScan = SCAN_MS
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const item = items.get(e.target as HTMLElement)
      if (item) item.near = e.isIntersecting
    }
    rectsDirty = true
    settled = false
  }, { rootMargin: '200px' })
  window.addEventListener('resize', invalidateRects, { passive: true })
  // text updates (counters, clocks) also arrive as childList records; only tracked elements coming or going matter
  observer = new MutationObserver((records) => {
    if (dirty) return
    dirty = records.some((r) => r.type === 'attributes' || hasTracked(r.addedNodes) || hasTracked(r.removedNodes))
  })
  // layout shifts that move cards without resizing the window
  resizeObserver = new ResizeObserver(invalidateRects)
  resizeObserver.observe(document.body)
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-proximity', 'data-tilt'] })
  unregister = registerTickerCallback(frame)
}

export function destroyProximityTilt(): void {
  unregister?.()
  unregister = null
  observer?.disconnect()
  observer = null
  resizeObserver?.disconnect()
  resizeObserver = null
  io?.disconnect()
  io = null
  window.removeEventListener('resize', invalidateRects)
  items.clear()
}

if (import.meta.hot) import.meta.hot.dispose(destroyProximityTilt)
