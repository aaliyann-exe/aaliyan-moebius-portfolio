import { computed, nextTick, onMounted, onUnmounted, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { registerTickerCallback, useContinuumState } from './useMasterTicker'

export interface GlyphAxes { opsz: number; wght: number; SOFT: number; WONK: number }

export interface GlyphRippleOptions {
  /** influence radius in px */
  radius?: number
  rest?: Partial<GlyphAxes>
  peak?: Partial<GlyphAxes>
  /** true holds every glyph at rest */
  disabled?: MaybeRefOrGetter<boolean>
}

export interface GlyphWord { key: number; chars: string[] }

/** Characters rendered with .glyph-clean-j (Fraunces draws a curled J). */
export const isCleanJ = (char: string): boolean => char === 'J' || char === 'j'

const REST: GlyphAxes = { opsz: 144, wght: 420, SOFT: 0, WONK: 0 }
const PEAK: GlyphAxes = { opsz: 60, wght: 780, SOFT: 100, WONK: 0 }

const format = (a: GlyphAxes) =>
  `'opsz' ${a.opsz.toFixed(1)}, 'wght' ${a.wght.toFixed(1)}, 'SOFT' ${a.SOFT.toFixed(1)}, 'WONK' ${a.WONK.toFixed(2)}`

/**
 * Per-glyph Fraunces axis ripple. Render each entry of `words` as
 * span.glyph-word > span.glyph-char[data-glyph], with a real space between words.
 */
export function useGlyphRipple(
  root: Ref<HTMLElement | null>,
  text: MaybeRefOrGetter<string>,
  options: GlyphRippleOptions = {},
) {
  const state = useContinuumState()
  const radius = options.radius ?? 180
  // WONK stays 0 whatever the caller passes
  const rest: GlyphAxes = { ...REST, ...options.rest, WONK: 0 }
  const peak: GlyphAxes = { ...PEAK, ...options.peak, WONK: 0 }

  const words = computed<GlyphWord[]>(() =>
    toValue(text).split(/\s+/).filter(Boolean).map((word, key) => ({ key, chars: Array.from(word) })),
  )

  let glyphs: { el: HTMLElement; x: number; y: number; t: number; written: number }[] = []
  let hostRect: DOMRect | null = null
  const invalidateRect = () => { hostRect = null }
  let unregister: (() => void) | null = null
  let resizeObserver: ResizeObserver | null = null
  let visibility: IntersectionObserver | null = null
  let visible = false
  // the ripple widens its own host, so a resize seen mid-ripple waits for rest
  let stale = false

  function measure(): void {
    const host = root.value
    if (!host) return
    const origin = (hostRect = host.getBoundingClientRect())
    glyphs = Array.from(host.querySelectorAll<HTMLElement>('[data-glyph]'), (el) => {
      el.style.fontVariationSettings = format(rest)
      const r = el.getBoundingClientRect()
      return { el, x: r.left + r.width / 2 - origin.left, y: r.top + r.height / 2 - origin.top, t: 0, written: 0 }
    })
  }

  function frame(_time: number, deltaMs: number): void {
    const host = root.value
    if (!host || !visible) return
    const enabled = !toValue(options.disabled) && state.pointer.active && !state.isReducedMotion && !state.isCoarsePointer
    const origin = hostRect ??= host.getBoundingClientRect()
    const px = state.pointer.x - origin.left
    const py = state.pointer.y - origin.top
    if (!glyphs.some((g) => g.t !== 0)) {
      const near = enabled && px > -radius && px < origin.width + radius && py > -radius && py < origin.height + radius
      if (!near) {
        if (stale) { stale = false; measure() }
        return
      }
    }
    const ease = 1 - Math.pow(0.86, deltaMs / (1000 / 60))

    for (const g of glyphs) {
      const near = enabled ? Math.max(0, 1 - Math.hypot(px - g.x, py - g.y) / radius) : 0
      const target = near * near * (3 - 2 * near)
      if (Math.abs(target - g.t) < 0.002) {
        // snap fully home once the target is zero so the idle early-return can hold
        if (target === 0 && g.t !== 0) { g.t = 0; g.written = 0; g.el.style.fontVariationSettings = format(rest) }
        continue
      }
      g.t += (target - g.t) * ease
      if (Math.abs(g.t - g.written) < 0.004) continue
      g.written = g.t
      const mix = (k: keyof GlyphAxes) => rest[k] + (peak[k] - rest[k]) * g.t
      g.el.style.fontVariationSettings = format({ opsz: mix('opsz'), wght: mix('wght'), SOFT: mix('SOFT'), WONK: mix('WONK') })
    }
    if (stale && glyphs.every((g) => g.t < 0.01)) {
      stale = false
      measure()
    }
  }

  onMounted(() => {
    const host = root.value
    if (!host) return
    measure()
    void document.fonts?.ready.then(measure)
    resizeObserver = new ResizeObserver(() => {
      if (glyphs.some((g) => g.t >= 0.01)) stale = true
      else measure()
    })
    resizeObserver.observe(host)
    window.addEventListener('scroll', invalidateRect, { passive: true })
    window.addEventListener('resize', invalidateRect, { passive: true })
    visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting })
    visibility.observe(host)
    unregister = registerTickerCallback(frame)
  })

  watch(words, () => { void nextTick(measure) })

  onUnmounted(() => {
    unregister?.()
    resizeObserver?.disconnect()
    visibility?.disconnect()
    window.removeEventListener('scroll', invalidateRect)
    window.removeEventListener('resize', invalidateRect)
    glyphs = []
  })

  return { words, measure }
}
