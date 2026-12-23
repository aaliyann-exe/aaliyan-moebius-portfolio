<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watchPostEffect } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { BIO_PARAGRAPHS, HERO_METRICS, PROFILE } from '@/data/portfolio'

const state = useContinuumState()

const terms = ['LAYOUT & TYPE', 'SELECTABLE DOM', 'VUE 3 & THREE.JS', 'ACCESSIBLE SEMANTICS', '10,000+ PRODUCTS', 'ISLAMABAD / PKT']
const rows = [terms, [...terms].reverse()]

const thesis = BIO_PARAGRAPHS[2]
const highlight = new Set(['stay', 'readable.', 'layout,', 'type,', 'real', 'text'])
const headlineWords = PROFILE.headline.split(' ')
const headline = ref<InstanceType<typeof RippleHeading> | null>(null)
const thesisWords = thesis.split(' ')

const motion = computed(() => state.isInfiniteEnabled && !state.isReducedMotion)

const section = ref<HTMLElement | null>(null)
const statement = ref<HTMLElement | null>(null)
const plotter = ref<HTMLElement | null>(null)
const halfLeft = ref<HTMLElement | null>(null)
const halfRight = ref<HTMLElement | null>(null)
const railEls: (HTMLElement | null)[] = []
const metrics = ref<HTMLElement | null>(null)
const marqueeEls: (HTMLElement | null)[] = []
const drawn = ref(false)

// odometer cells: digits count up through the reel, letters step through the alphabet, punctuation stays put
const CELLS = 8
const wrapChar = (ch: string, shift: number) => {
  if (/\d/.test(ch)) return String((((Number(ch) + shift) % 10) + 10) % 10)
  const base = ch === ch.toUpperCase() ? 65 : 97
  return String.fromCharCode(base + ((((ch.charCodeAt(0) - base + shift) % 26) + 26) % 26))
}
const metricChars = HERO_METRICS.map((metric) =>
  [...metric.value].map((ch) => ({
    ch,
    cells: /[A-Za-z0-9]/.test(ch) ? Array.from({ length: CELLS }, (_, c) => wrapChar(ch, c - (CELLS - 1))) : null,
  })),
)

// only the headline words need the accent class; lock colour is driven by --lock
watchPostEffect(() => {
  const root = headline.value?.$el as HTMLElement | undefined
  root?.querySelectorAll('.glyph-word').forEach((el, i) => {
    el.classList.toggle('is-accent', highlight.has(headlineWords[i] ?? ''))
  })
})

interface Line { left: number; right: number; top: number; height: number; words: { el: HTMLElement; left: number; width: number }[] }
let lines: Line[] = []
let lock: number[] = []
let flare: number[] = []
let reels: { el: HTMLElement; metric: number; k: number; idx: number }[] = []
let runway = 1
let sectionDocTop = 0
let widths: number[] = []
const offsets = [0, 0]
const drift = [0, 0]
let skew = 0
let inView = true
let unregister: (() => void) | null = null
let resizeObserver: ResizeObserver | null = null
let metricsObserver: IntersectionObserver | null = null
let viewObserver: IntersectionObserver | null = null

const clamp = (n: number) => Math.max(0, Math.min(1, n))
const smooth = (n: number) => n * n * (3 - 2 * n)

function measure() {
  widths = marqueeEls.map((el) => (el?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0)
  const host = section.value
  if (host) {
    const rect = host.getBoundingClientRect()
    sectionDocTop = rect.top + window.scrollY
    runway = Math.max(1, rect.height - window.innerHeight)
  }
  const root = statement.value
  if (!root) return
  const els = [
    ...Array.from(root.querySelectorAll<HTMLElement>('.headline .glyph-word')),
    ...Array.from(root.querySelectorAll<HTMLElement>('.thesis .word')),
  ]
  // release pinned widths, read all geometry once, then pin so the weight flare never reflows a line
  els.forEach((el) => { el.style.width = '' })
  const boxes = els.map((el) => ({ el, left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight }))
  lines = []
  for (const b of boxes) {
    let line = lines[lines.length - 1]
    if (!line || Math.abs(b.top - line.top) > b.height * 0.5) {
      line = { left: b.left, right: b.left + b.width, top: b.top, height: b.height, words: [] }
      lines.push(line)
    }
    line.right = Math.max(line.right, b.left + b.width)
    line.words.push({ el: b.el, left: b.left, width: Math.max(1, b.width) })
  }
  if (motion.value) boxes.forEach((b) => { b.el.style.width = `${b.width}px` })
  lock = els.map(() => -1)
  flare = els.map(() => -1)
}

function setWord(el: HTMLElement, i: number, l: number, f: number) {
  const lq = Math.round(l * 100) / 100
  const fq = Math.round(f * 100) / 100
  if (lq !== lock[i]) { lock[i] = lq; el.style.setProperty('--lock', String(lq)) }
  if (fq !== flare[i]) { flare[i] = fq; el.style.setProperty('--flare', String(fq)) }
}

function frame(_time: number, deltaMs: number) {
  const host = section.value
  if (!host || !inView) return
  const top = sectionDocTop - state.rawScrollY
  const reduced = state.isReducedMotion
  const p = motion.value ? clamp(-top / runway) : 0
  const step = Math.min(deltaMs / (1000 / 60), 4)
  const velocity = reduced ? 0 : state.scrollVelocity
  skew += (Math.max(-8, Math.min(8, velocity * 0.25)) - skew) * Math.min(1, 0.12 * step)

  // counter-gliding rails: position scrubbed by p, plus live velocity push and skew
  marqueeEls.forEach((el, i) => {
    const width = widths[i]
    if (!el || !width || reduced) return
    const direction = i === 0 ? -1 : 1
    drift[i] += (0.35 + Math.min(Math.abs(velocity), 80) * 0.12) * direction * step
    offsets[i] = ((((p * width * 1.6 * direction + drift[i]) % width) - width) % width)
    el.style.transform = `translate3d(${offsets[i].toFixed(2)}px, 0, 0) skewX(${(skew * -direction).toFixed(2)}deg)`
  })
  if (!motion.value) return

  // phase 1: serpentine plotter sweep, left->right then right->left per line
  const t1 = clamp((p - 0.05) / 0.53)
  const u = t1 * lines.length
  let counter = 0
  let headX = 0
  let headY = 0
  let headH = 0
  lines.forEach((line, l) => {
    const forward = l % 2 === 0
    const progress = clamp(u - l)
    const span = line.right - line.left
    const x = forward ? line.left + progress * span : line.right - progress * span
    line.words.forEach((w) => {
      const l01 = forward ? clamp((x - w.left) / w.width) : clamp((w.left + w.width - x) / w.width)
      setWord(w.el, counter, l01, 4 * l01 * (1 - l01))
      counter += 1
    })
    if (u >= l && (u < l + 1 || l === lines.length - 1)) { headX = x; headY = line.top; headH = line.height }
  })
  const bar = plotter.value
  if (bar) {
    const live = t1 > 0 && t1 < 1
    bar.style.opacity = live ? '1' : '0'
    bar.style.height = `${headH}px`
    bar.style.transform = `translate3d(${headX.toFixed(1)}px, ${headY.toFixed(1)}px, 0)`
  }

  // phase 2: mechanical odometers, staggered per metric and per character
  const t2 = clamp((p - 0.42) / 0.38)
  for (const r of reels) {
    const local = smooth(clamp((t2 - r.metric * 0.09 - r.k * 0.022) / 0.5))
    const idx = Math.round((CELLS - 1) * local * 1000) / 1000
    if (idx !== r.idx) { r.idx = idx; r.el.style.setProperty('--idx', String(idx)) }
  }

  // phase 3: dive through the center gutter
  const exit = smooth(clamp((p - 0.8) / 0.2))
  const scale = (1 + exit * 0.4).toFixed(4)
  const alpha = String(1 - exit)
  for (const half of [halfLeft.value, halfRight.value]) {
    if (!half) continue
    half.style.transform = exit === 0 ? '' : `scale(${scale})`
    half.style.opacity = exit === 0 ? '' : alpha
  }
  for (const rail of railEls) if (rail) rail.style.opacity = exit === 0 ? '' : alpha
}

onMounted(() => {
  measure()
  reels = Array.from(section.value?.querySelectorAll<HTMLElement>('[data-reel]') ?? []).map((el) => ({
    el,
    metric: Number(el.dataset.metric),
    k: Number(el.dataset.k),
    idx: CELLS - 1,
  }))
  void document.fonts?.ready.then(measure)
  resizeObserver = new ResizeObserver(measure)
  marqueeEls.forEach((el) => el && resizeObserver?.observe(el))
  if (statement.value) resizeObserver.observe(statement.value)
  if (section.value) resizeObserver.observe(section.value)
  window.addEventListener('resize', measure, { passive: true })
  metricsObserver = new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting) drawn.value = true
  }, { threshold: 0.3 })
  if (metrics.value) metricsObserver.observe(metrics.value)
  viewObserver = new IntersectionObserver(([entry]) => { inView = entry?.isIntersecting ?? true }, { rootMargin: '10% 0px' })
  if (section.value) viewObserver.observe(section.value)
  unregister = registerTickerCallback(frame)
})
onUnmounted(() => {
  unregister?.()
  resizeObserver?.disconnect()
  window.removeEventListener('resize', measure)
  metricsObserver?.disconnect()
  viewObserver?.disconnect()
})
</script>

<template>
  <section id="philosophy" ref="section" data-act="philosophy" class="relative z-10" :style="motion ? { minHeight: '250dvh' } : undefined">
    <div class="stage" :class="{ 'is-motion': motion }">
      <ul class="sr-only">
        <li v-for="term in terms" :key="term">{{ term }}</li>
      </ul>
      <div :ref="(el) => (railEls[0] = el as HTMLElement | null)" class="rails overflow-clip">
        <div :ref="(el) => (marqueeEls[0] = el as HTMLElement | null)" class="marquee font-display" aria-hidden="true">
          <div v-for="copy in 2" :key="copy" class="flex shrink-0">
            <span v-for="term in rows[0]" :key="term" class="term">{{ term }}<span class="divider" /></span>
          </div>
        </div>
      </div>

      <div class="split">
        <div ref="halfLeft" class="half half-left">
          <div ref="statement" class="statement">
            <span ref="plotter" class="plotter" aria-hidden="true" />
            <RippleHeading ref="headline" :text="PROFILE.headline" :radius="200" class="headline" />
            <p class="thesis font-display">
              <template v-for="(word, i) in thesisWords" :key="i">
                <span class="word" :class="{ 'is-accent': highlight.has(word) }">{{ word }}</span>{{ ' ' }}
              </template>
            </p>
          </div>
        </div>

        <div ref="halfRight" class="half half-right">
          <dl ref="metrics" class="metrics">
            <div
              v-for="(metric, i) in HERO_METRICS"
              :key="metric.label"
              class="proximity-card metric flex flex-col-reverse justify-end p-3 lg:p-5"
              :style="{ '--line-delay': `${i * 110}ms` }"
              data-proximity
              data-tilt="10"
            >
              <dt class="text-sm text-muted">{{ metric.label }}</dt>
              <dd class="value font-display tabular-nums">
                <span class="sr-only">{{ metric.value }}</span>
                <span class="odo" aria-hidden="true">
                  <span v-for="(c, k) in metricChars[i]" :key="k" class="digit">
                    <template v-if="c.cells">
                      <span class="sizer">{{ c.ch }}</span>
                      <span class="reel" data-reel :data-metric="i" :data-k="k" :style="{ '--idx': CELLS - 1 }">
                        <span v-for="(cell, n) in c.cells" :key="n">{{ cell }}</span>
                      </span>
                    </template>
                    <template v-else>{{ c.ch }}</template>
                  </span>
                </span>
              </dd>
              <span class="draw-rule rule" :class="{ 'is-in': drawn }" aria-hidden="true" />
            </div>
          </dl>
        </div>
      </div>

      <div :ref="(el) => (railEls[1] = el as HTMLElement | null)" class="rails overflow-clip">
        <div :ref="(el) => (marqueeEls[1] = el as HTMLElement | null)" class="marquee font-display second" aria-hidden="true">
          <div v-for="copy in 2" :key="copy" class="flex shrink-0">
            <span v-for="term in rows[1]" :key="term" class="term">{{ term }}<span class="divider" /></span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stage {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1rem;
  padding: 5.5rem 0 1.5rem;
}
.stage.is-motion { position: sticky; top: 0; height: 100dvh; overflow: clip; }
.rails {
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent);
}
.marquee {
  display: flex;
  width: max-content;
  font-size: clamp(1.75rem, 4.2vw, 3.5rem);
  line-height: 1.15;
  white-space: nowrap;
  color: var(--ds-text);
}
.second { color: var(--ds-text-muted); }
.term { display: inline-flex; align-items: center; }
.divider {
  width: 2.5rem;
  height: 1px;
  margin: 0 1.5rem;
  background: var(--ds-accent);
}

.split {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr);
  align-content: center;
  gap: 1.5rem;
  padding: 0 1.25rem 0 2.5rem;
}
@media (min-width: 64rem) {
  .split { grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); column-gap: 5rem; padding: 0 3rem 0 5rem; align-items: center; }
}
.half { will-change: transform, opacity; }
.half-left { transform-origin: 115% 50%; }
.half-right { transform-origin: -15% 50%; }
.statement { position: relative; }
.plotter {
  position: absolute;
  left: 0;
  top: 0;
  width: 3ch;
  margin-left: -1.5ch;
  display: none;
  opacity: 0;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--ds-accent) 55%, transparent), transparent);
}
.plotter::after {
  content: '';
  position: absolute;
  inset: 0 auto 0 50%;
  width: 1px;
  background: var(--ds-accent);
}
.is-motion .plotter { display: block; }

.headline {
  font-size: clamp(1.75rem, 4.2vw, 3.6rem);
  line-height: 1.04;
  letter-spacing: -0.02em;
}
.thesis {
  max-width: 36ch;
  margin-top: 1rem;
  font-size: clamp(1.05rem, 1.9vw, 1.75rem);
  line-height: 1.34;
}
.word,
.headline :deep(.glyph-word) {
  display: inline-block;
  color: color-mix(in srgb, var(--ds-text) calc(var(--lock, 1) * 100%), var(--ds-text-muted));
  opacity: calc(0.24 + 0.76 * var(--lock, 1));
  translate: 0 calc((1 - var(--lock, 1)) * 6px);
  transition: translate 180ms var(--ease-out-quint);
}
.is-motion .word,
.is-motion .headline :deep(.glyph-word) {
  --lock: 0;
  --flare: 0;
  font-variation-settings: "wght" calc(380 + 300 * var(--flare)), "SOFT" calc(20 + 60 * var(--flare));
}
.word.is-accent,
.headline :deep(.glyph-word.is-accent) {
  color: color-mix(in srgb, var(--ds-accent) calc(var(--lock, 1) * 100%), var(--ds-text-muted));
}
.word:hover,
.headline :deep(.glyph-word:hover) { color: var(--ds-accent); translate: 0 -3px; }
.term:hover { color: var(--ds-accent); }

.metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}
@media (min-width: 64rem) {
  .metrics { gap: 1.25rem; }
  .metric:nth-child(even) { margin-top: 1.5rem; }
}
.metric { position: relative; border-radius: 2px; background: color-mix(in srgb, var(--ds-surface-elevated) 70%, transparent); }
.metric > dd,
.metric > dt { transition: color 180ms var(--ease-out-quint); }
.metric:hover > dd { color: var(--ds-accent); }
.metric:hover > dt { color: var(--ds-text); }
.metric:hover > .rule { background: var(--ds-accent); }
.value {
  font-size: clamp(1.5rem, 3.4vw, 3rem);
  line-height: 1;
  margin: 0;
  color: var(--ds-text);
}
.odo { display: inline-flex; height: 1em; overflow: hidden; line-height: 1; white-space: pre; font-variant-numeric: tabular-nums; }
.digit { position: relative; display: inline-block; height: 1em; overflow: hidden; line-height: 1; }
.sizer { visibility: hidden; }
.reel {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  will-change: transform;
  transform: translate3d(0, calc(var(--idx) * -1em), 0);
}
.reel > span { display: block; height: 1em; line-height: 1; }
.rule {
  position: absolute;
  inset: -1px 0 auto;
  background: var(--ds-text-muted);
}

/* ── hover pass: Dark Continuum V2 ── */
.word,
.headline :deep(.glyph-word) {
  transition: translate 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint);
}
.word:hover,
.headline :deep(.glyph-word:hover) { text-shadow: 0 0 18px color-mix(in srgb, var(--ds-accent) 45%, transparent), 0 1px 0 color-mix(in srgb, var(--ds-particle-gold) 60%, transparent); }
.word.is-accent:hover,
.headline :deep(.glyph-word.is-accent:hover) { color: var(--ds-particle-gold); }

/* marquee tokens: gold pop + divider draws out to the right */
.term { transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.term:hover { text-shadow: 0 0 20px color-mix(in srgb, var(--ds-accent) 40%, transparent); }
.divider { transition: scale 320ms var(--ease-out-expo), background-color 180ms var(--ease-out-quint); transform-origin: left; }
.term:hover .divider { scale: 1.6 1; background: var(--ds-particle-gold); }
.marquee { pointer-events: auto; }

/* metric card: gold inner rim, vertical lift, left-rail charge, mono pop */
.metric {
  transition: box-shadow 260ms var(--ease-out-quint), translate 200ms var(--ease-out-quint), scale 160ms var(--ease-out-quint), background-color 200ms var(--ease-out-quint);
}
.metric:hover {
  translate: 0 -2px;
  background: color-mix(in srgb, var(--ds-surface-interactive) 80%, transparent);
  box-shadow: inset 2px 0 0 var(--ds-accent), inset 0 0 22px -10px var(--ds-particle-gold), 0 10px 24px -16px var(--ds-accent);
}
.metric:active { scale: 0.97; }
.metric:hover > dd { text-shadow: 0 0 14px color-mix(in srgb, var(--ds-accent) 45%, transparent); }
.metric > dd { transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.metric > dt { font-family: var(--ds-font-mono); letter-spacing: 0.02em; }
.metric:hover > dt { color: var(--ds-particle-gold); }
.metric > .rule { transition: background-color 180ms var(--ease-out-quint), scale 320ms var(--ease-out-expo); }
.metric:hover > .rule { scale: 1 2; }
@media (prefers-reduced-motion: reduce) {
  .metric:hover, .word:hover, .headline :deep(.glyph-word:hover) { translate: none; }
  .metric:active { scale: none; }
  .term:hover .divider, .metric:hover > .rule { scale: none; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .metric {
  background: var(--ds-glass);
  -webkit-backdrop-filter: blur(10px) saturate(160%);
  backdrop-filter: blur(10px) saturate(160%);
  box-shadow: inset 0 0 0 1px var(--ds-border);
}
:root[data-theme='light'] .metric:hover {
  background: var(--ds-surface-elevated);
  box-shadow: inset 2px 0 0 var(--ds-accent), inset 0 0 0 1px var(--ds-border), 0 12px 26px -16px color-mix(in srgb, var(--ds-accent) 55%, transparent);
}
:root[data-theme='light'] .headline :deep(.glyph-word:hover) { text-shadow: 0 0 18px color-mix(in srgb, var(--ds-frost-glint) 55%, transparent); }
:root[data-theme='light'] .term:hover,
:root[data-theme='light'] .metric:hover > dd { text-shadow: 0 0 16px color-mix(in srgb, var(--ds-frost-glint) 50%, transparent); }
</style>
