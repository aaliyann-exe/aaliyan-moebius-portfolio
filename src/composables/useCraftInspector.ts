import { reactive, watch } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { formationNames } from '@/webgl/formations'
import '@/styles/inspector.css'

export interface ContrastProbe { ratio: string; grade: 'AAA' | 'AA' | 'FAIL'; token: string; x: number; y: number }
export interface TabBadge { label: string; x: number; y: number }

const inspector = reactive({
  wireframeMode: false,
  contrastProbeMode: false,
  tabOrderMode: false,
  /** 0..5, null = follow scroll */
  formationOverride: null as number | null,
  paletteOpen: false,
  probe: null as ContrastProbe | null,
  tabBadges: [] as TabBadge[],
})

export function useCraftInspector() {
  return inspector
}

type Rgba = [number, number, number, number]

const TOKENS = ['text', 'text-muted', 'accent', 'particle-gold', 'focus', 'surface', 'surface-elevated', 'surface-interactive', 'border', 'on-accent']
const FALLBACK: Rgba = [8, 8, 10, 1] // #08080A
let paint: CanvasRenderingContext2D | null = null
const cache = new Map<string, Rgba>()

/** any CSS colour (oklch, color-mix, hex) to sRGB via a 1px canvas */
function toRgba(css: string): Rgba {
  const hit = cache.get(css)
  if (hit) return hit
  paint ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  if (!paint) return FALLBACK
  paint.clearRect(0, 0, 1, 1)
  paint.fillStyle = '#000'
  paint.fillStyle = css
  paint.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0, a = 0] = paint.getImageData(0, 0, 1, 1).data
  const rgba: Rgba = [r, g, b, a / 255]
  cache.set(css, rgba)
  return rgba
}

const over = (top: Rgba, base: Rgba): Rgba => [
  top[0] * top[3] + base[0] * (1 - top[3]),
  top[1] * top[3] + base[1] * (1 - top[3]),
  top[2] * top[3] + base[2] * (1 - top[3]),
  1,
]

function background(el: Element): Rgba {
  const layers: Rgba[] = []
  for (let node: Element | null = el; node; node = node.parentElement) {
    const colour = toRgba(getComputedStyle(node).backgroundColor)
    if (colour[3] > 0) layers.push(colour)
    if (colour[3] >= 1) break
  }
  return layers.reduceRight((base, layer) => over(layer, base), FALLBACK)
}

function luminance([r, g, b]: Rgba): number {
  const [lr = 0, lg = 0, lb = 0] = [r, g, b].map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
}

function tokenName(colour: Rgba): string {
  const root = getComputedStyle(document.documentElement)
  const match = TOKENS.find((name) => {
    const value = root.getPropertyValue(`--ds-${name}`).trim()
    if (!value) return false
    const token = toRgba(value)
    return [0, 1, 2].every((i) => Math.abs(token[i]! - colour[i]!) <= 2)
  })
  const hex = colour.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()
  return match ? `--ds-${match}` : `#${hex}`
}

let probed: Element | null = null

function probe(target: EventTarget | null, x: number, y: number): void {
  if (!inspector.contrastProbeMode || !(target instanceof Element)) return
  const at = { x: Math.max(8, Math.min(x + 14, window.innerWidth - 248)), y: Math.max(8, Math.min(y + 18, window.innerHeight - 56)) }
  if (target === probed && inspector.probe) {
    Object.assign(inspector.probe, at)
    return
  }
  probed = target
  const base = background(target)
  const colour = toRgba(getComputedStyle(target).color)
  const [hi, lo] = [luminance(over(colour, base)), luminance(base)].sort((a, b) => b - a) as [number, number]
  const ratio = (hi + 0.05) / (lo + 0.05)
  inspector.probe = {
    ratio: `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`,
    grade: ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'FAIL',
    token: tokenName(colour),
    ...at,
  }
}

const FOCUSABLE = 'a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [tabindex], [contenteditable]:not([contenteditable="false"])'

function measureTabOrder(): void {
  const stops = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) =>
    el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]')
    && el.checkVisibility({ visibilityProperty: true }) && el.getClientRects().length > 0)
  // positive tabindex goes first, then document order (sort is stable)
  const rank = (el: HTMLElement) => (el.tabIndex > 0 ? el.tabIndex : Number.MAX_SAFE_INTEGER)
  stops.sort((a, b) => rank(a) - rank(b))
  inspector.tabBadges = stops.flatMap((el, i) => {
    const rect = el.getBoundingClientRect()
    if (rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth) return []
    return [{ label: String(i + 1).padStart(2, '0'), x: Math.max(0, rect.left), y: Math.max(0, rect.top) }]
  })
}

let stopTabs: (() => void) | null = null

watch(() => inspector.wireframeMode, (on) => document.documentElement.classList.toggle('ds-wireframe', on))
watch(() => inspector.contrastProbeMode, () => {
  inspector.probe = null
  probed = null
})
watch(() => inspector.tabOrderMode, (on) => {
  stopTabs?.()
  stopTabs = null
  inspector.tabBadges = []
  if (!on) return
  measureTabOrder()
  let elapsed = 0
  stopTabs = registerTickerCallback((_time, deltaMs) => {
    elapsed += deltaMs
    if (elapsed < 120) return
    elapsed = 0
    measureTabOrder()
  })
})
watch(() => inspector.formationOverride, (slot) => {
  useContinuumState().particleControls.formationOverride = slot === null ? null : formationNames[slot] ?? null
})

function onKey(event: KeyboardEvent): void {
  if (event.isComposing || event.altKey || event.shiftKey) return
  const key = event.key.toLowerCase()
  if ((event.metaKey || event.ctrlKey) && key === 'k') {
    // capture phase: keeps NavigationBar's own Cmd/Ctrl+K menu from also opening
    event.preventDefault()
    event.stopPropagation()
    if (!event.repeat) inspector.paletteOpen = !inspector.paletteOpen
    return
  }
  if (key !== 'x' || event.metaKey || event.ctrlKey || event.repeat || inspector.paletteOpen) return
  const target = event.target
  if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select'))) return
  inspector.wireframeMode = !inspector.wireframeMode
}

const onPointer = (event: PointerEvent) => probe(event.target, event.clientX, event.clientY)
function onFocus(event: FocusEvent): void {
  if (!(event.target instanceof Element)) return
  const rect = event.target.getBoundingClientRect()
  probe(event.target, rect.left, rect.bottom)
}

/** binds the global listeners; returns the teardown */
export function initCraftInspector(): () => void {
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('pointermove', onPointer, { passive: true })
  window.addEventListener('focusin', onFocus)
  return () => {
    window.removeEventListener('keydown', onKey, true)
    window.removeEventListener('pointermove', onPointer)
    window.removeEventListener('focusin', onFocus)
    Object.assign(inspector, { wireframeMode: false, contrastProbeMode: false, tabOrderMode: false, formationOverride: null, paletteOpen: false })
  }
}
