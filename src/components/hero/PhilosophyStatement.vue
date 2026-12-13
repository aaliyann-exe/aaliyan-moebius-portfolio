<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { BIO_PARAGRAPHS, HERO_METRICS, PROFILE } from '@/data/portfolio'

const state = useContinuumState()

const terms = ['LAYOUT & TYPE', 'SELECTABLE DOM', 'VUE 3 & THREE.JS', 'ACCESSIBLE SEMANTICS', '10,000+ PRODUCTS', 'ISLAMABAD · PKT']
const rows = [terms, [...terms].reverse()]

// first and third sentences of the third bio paragraph
const sentences = (BIO_PARAGRAPHS[2] ?? '').split(/(?<=\.)\s+/)
const thesis = [sentences[0], sentences[2]].filter(Boolean).join(' ')
const highlight = new Set(['stay', 'readable.', 'layout,', 'type,', 'real', 'text'])
const headlineWords = PROFILE.headline.split(' ')
const thesisWords = thesis.split(' ')
const total = headlineWords.length + thesisWords.length

const isStatic = computed(() => state.isReducedMotion || state.isCoarsePointer)
const lit = ref(0)
const isLit = (index: number) => isStatic.value || index < lit.value

const section = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const metrics = ref<HTMLElement | null>(null)
const marquees = ref<HTMLElement[]>([])
const drawn = ref(false)

let widths: number[] = []
const offsets = [0, 0]
let skew = 0
let unregister: (() => void) | null = null
let resizeObserver: ResizeObserver | null = null
let metricsObserver: IntersectionObserver | null = null

function measure() {
  widths = marquees.value.map((el) => (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0)
}

function frame(_time: number, deltaMs: number) {
  const host = section.value
  const line = track.value
  if (!host || !line) return
  const bounds = host.getBoundingClientRect()
  if (bounds.bottom < 0 || bounds.top > window.innerHeight) return

  if (!isStatic.value) {
    const rect = line.getBoundingClientRect()
    const lead = window.innerHeight * 0.6
    const span = lead + rect.height - window.innerHeight
    const progress = Math.min(1, Math.max(0, ((lead - rect.top) / span) * 1.08))
    lit.value = Math.round(progress * total)
  }

  const step = Math.min(deltaMs / (1000 / 60), 4)
  const velocity = state.isReducedMotion ? 0 : state.scrollVelocity
  const target = Math.max(-8, Math.min(8, velocity * 0.25))
  skew += (target - skew) * Math.min(1, 0.12 * step)

  marquees.value.forEach((el, i) => {
    const width = widths[i]
    if (!width) return
    if (state.isReducedMotion) {
      el.style.transform = ''
      return
    }
    const direction = i === 0 ? -1 : 1
    const travel = (0.6 + Math.min(Math.abs(velocity), 80) * 0.18) * direction * step
    offsets[i] = (((offsets[i] ?? 0) + travel) % width - width) % width
    el.style.transform = `translate3d(${(offsets[i] ?? 0).toFixed(2)}px, 0, 0) skewX(${(skew * -direction).toFixed(2)}deg)`
  })
}

function spotlight(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  el.style.setProperty('--spot-x', `${event.clientX - r.left}px`)
  el.style.setProperty('--spot-y', `${event.clientY - r.top}px`)
}

onMounted(() => {
  measure()
  void document.fonts?.ready.then(measure)
  resizeObserver = new ResizeObserver(measure)
  marquees.value.forEach((el) => resizeObserver?.observe(el))
  metricsObserver = new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting) drawn.value = true
  }, { threshold: 0.3 })
  if (metrics.value) metricsObserver.observe(metrics.value)
  unregister = registerTickerCallback(frame)
})
onUnmounted(() => {
  unregister?.()
  resizeObserver?.disconnect()
  metricsObserver?.disconnect()
})
</script>

<template>
  <section id="philosophy" ref="section" data-act="philosophy" class="relative z-10" style="min-height: 160dvh">
    <div class="flex min-h-[24dvh] flex-col justify-center gap-2 overflow-clip py-8">
      <ul class="sr-only">
        <li v-for="term in terms" :key="term">{{ term }}</li>
      </ul>
      <div v-for="(row, r) in rows" :key="r" ref="marquees" class="marquee font-display" :class="{ second: r === 1 }" aria-hidden="true">
        <div v-for="copy in 2" :key="copy" class="flex shrink-0">
          <span v-for="term in row" :key="term" class="term">{{ term }}<span class="divider" /></span>
        </div>
      </div>
    </div>

    <div ref="track" class="track" :class="{ 'is-static': isStatic }">
      <div class="pin flex flex-col justify-center gap-8 px-5 py-20 pl-10 lg:gap-12 lg:pr-12 lg:pl-20">
        <div>
          <h2 class="headline font-display">
            <template v-for="(word, i) in headlineWords" :key="i">
              <span class="word" :class="{ 'is-lit': isLit(i), 'is-accent': highlight.has(word) }">{{ word }}</span>{{ ' ' }}
            </template>
          </h2>
          <p class="thesis font-display">
            <template v-for="(word, i) in thesisWords" :key="i">
              <span class="word" :class="{ 'is-lit': isLit(headlineWords.length + i), 'is-accent': highlight.has(word) }">{{ word }}</span>{{ ' ' }}
            </template>
          </p>
        </div>

        <dl ref="metrics" class="metrics">
          <div
            v-for="(metric, i) in HERO_METRICS"
            :key="metric.label"
            class="spotlight-surface metric flex flex-col-reverse justify-end p-3 lg:p-5"
            :style="{ '--line-delay': `${i * 110}ms` }"
            @pointermove="spotlight"
          >
            <dt class="text-sm text-muted">{{ metric.label }}</dt>
            <dd class="value font-display tabular-nums">{{ metric.value }}</dd>
            <span class="draw-rule rule" :class="{ 'is-in': drawn }" aria-hidden="true" />
          </div>
        </dl>
      </div>
    </div>
  </section>
</template>

<style scoped>
.marquee {
  display: flex;
  width: max-content;
  font-size: clamp(2rem, 5.4vw, 4.75rem);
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

.track { height: 136dvh; }
.pin { position: sticky; top: 0; min-height: 100dvh; }
.track.is-static { height: auto; }
.is-static .pin { position: static; }

.headline {
  font-size: clamp(2rem, 5vw, 4.5rem);
  line-height: 1.04;
  letter-spacing: -0.02em;
}
.thesis {
  max-width: 36ch;
  margin-top: 1.25rem;
  font-size: clamp(1.25rem, 2.4vw, 2.25rem);
  line-height: 1.34;
}
.word { color: #6f6d76; transition: color 320ms var(--ease-out-quint); }
.word.is-lit { color: var(--ds-text); }
.word.is-lit.is-accent { color: var(--ds-accent); }

.metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}
@media (min-width: 64rem) {
  .metrics { grid-template-columns: 1fr 1.4fr 1.3fr 1.1fr; align-items: start; gap: 1.25rem; padding-right: 9rem; }
  .metric:nth-child(2) { margin-top: 1.5rem; }
  .metric:nth-child(4) { margin-top: 2.5rem; }
}
.metric { border-top-color: transparent; }
.value {
  font-size: clamp(1.5rem, 3.4vw, 3rem);
  line-height: 1.1;
  margin: 0;
  color: var(--ds-text);
}
.rule {
  position: absolute;
  inset: -1px 0 auto;
  background: var(--ds-text-muted);
}
</style>
