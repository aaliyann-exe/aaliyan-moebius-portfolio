import { gsap } from 'gsap'
import Lenis, { type ScrollToOptions } from 'lenis'
import { readonly, shallowReactive } from 'vue'

export interface TickerState {
  scroll: number
  limit: number
  /** 0..1 over the document. */
  progress: number
  /** 0..1, where 1 wraps to 0. */
  loopProgress: number
  velocity: number
  direction: -1 | 0 | 1
  isInfinite: boolean
  prefersReducedMotion: boolean
  /** Refreshed every 250ms. */
  fps: number
  /** Mean frame interval, refreshed every 250ms. */
  frameTimeMs: number
}

export interface Tick extends Readonly<TickerState> {
  /** Seconds since the GSAP ticker started. */
  time: number
  deltaMs: number
}

export type TickListener = (tick: Tick) => void
export type ScrollTarget = number | string | HTMLElement

export interface MasterTicker {
  state: Readonly<TickerState>
  subscribe: (listener: TickListener) => () => void
  scrollTo: (target: ScrollTarget, options?: ScrollToOptions) => void
  destroy: () => void
}

const state = shallowReactive<TickerState>({
  scroll: 0,
  limit: 0,
  progress: 0,
  loopProgress: 0,
  velocity: 0,
  direction: 0,
  isInfinite: false,
  prefersReducedMotion: false,
  fps: 0,
  frameTimeMs: 0,
})

let instance: MasterTicker | null = null

function createTicker(): MasterTicker {
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  const coarseQuery = window.matchMedia('(pointer: coarse)')
  const listeners = new Set<TickListener>()
  let lenis: Lenis | null = null
  let sampleMs = 0
  let sampleFrames = 0

  function createScroller(): void {
    lenis?.destroy()
    lenis = null
    const reduced = reducedQuery.matches
    const infinite = !reduced && !coarseQuery.matches
    state.prefersReducedMotion = reduced
    try {
      lenis = new Lenis({ autoRaf: false, syncTouch: false, smoothWheel: !reduced, infinite })
      state.isInfinite = infinite
    } catch (error) {
      // Native finite scrolling keeps working.
      state.isInfinite = false
      console.error('Lenis failed to start', error)
    }
  }

  function readScroll(): void {
    const root = document.documentElement
    const limit = lenis ? lenis.limit : Math.max(0, root.scrollHeight - window.innerHeight)
    const scroll = lenis ? lenis.scroll : window.scrollY
    const ratio = limit > 0 ? scroll / limit : 0
    state.scroll = scroll
    state.limit = limit
    state.progress = Math.min(1, Math.max(0, ratio))
    state.loopProgress = ((ratio % 1) + 1) % 1
    state.velocity = lenis?.velocity ?? 0
    state.direction = lenis?.direction ?? 0
  }

  function onTick(time: number, deltaMs: number): void {
    lenis?.raf(time * 1000)
    readScroll()

    sampleMs += deltaMs
    sampleFrames += 1
    if (sampleMs >= 250) {
      state.frameTimeMs = sampleMs / sampleFrames
      state.fps = 1000 / state.frameTimeMs
      sampleMs = 0
      sampleFrames = 0
    }

    if (!listeners.size) return
    const tick: Tick = { ...state, time, deltaMs }
    for (const listener of listeners) {
      try {
        listener(tick)
      } catch (error) {
        console.error('Ticker listener failed', error)
      }
    }
  }

  createScroller()
  readScroll()
  reducedQuery.addEventListener('change', createScroller)
  coarseQuery.addEventListener('change', createScroller)
  gsap.ticker.lagSmoothing(0)
  gsap.ticker.add(onTick)

  return {
    state: readonly(state),
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    scrollTo(target, options) {
      const immediate = reducedQuery.matches || options?.immediate
      if (lenis) {
        lenis.scrollTo(target, { ...options, immediate })
        return
      }
      const offset = options?.offset ?? 0
      let top: number
      if (typeof target === 'number') top = target
      else {
        const element = typeof target === 'string' ? document.querySelector(target) : target
        if (!element) return
        top = element.getBoundingClientRect().top + window.scrollY
      }
      window.scrollTo({ top: top + offset })
    },
    destroy() {
      gsap.ticker.remove(onTick)
      reducedQuery.removeEventListener('change', createScroller)
      coarseQuery.removeEventListener('change', createScroller)
      listeners.clear()
      lenis?.destroy()
      lenis = null
      state.isInfinite = false
      instance = null
    },
  }
}

/** Singleton: the only animation loop in the app. Browser only. */
export function useMasterTicker(): MasterTicker {
  instance ??= createTicker()
  return instance
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => instance?.destroy())
}
