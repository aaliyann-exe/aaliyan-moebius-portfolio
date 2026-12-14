<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watchPostEffect } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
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
const headline = ref<InstanceType<typeof RippleHeading> | null>(null)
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
const slab = ref<HTMLElement | null>(null)

// word-by-word lighting of the RippleHeading's own word spans
watchPostEffect(() => {
  const root = headline.value?.$el as HTMLElement | undefined
  root?.querySelectorAll('.glyph-word').forEach((el, i) => {
    el.classList.toggle('is-lit', isLit(i))
    el.classList.toggle('is-accent', highlight.has(headlineWords[i] ?? ''))
  })
})

/** tilted back while entering, flat once the act has arrived */
function elevate(top: number) {
  const el = slab.value
  if (!el) return
  const rest = isStatic.value ? 0 : Math.min(1, Math.max(0, (top / window.innerHeight - 0.08) / 0.92))
  el.style.transform = rest < 0.001
    ? ''
    : `perspective(1200px) translate3d(0, ${(rest * 36).toFixed(2)}px, 0) rotateX(${(rest * 16).toFixed(2)}deg)`
}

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
  elevate(bounds.top)
  // the marquees arrive at speed out of the hero aperture and settle as the act lands
  const rush = state.isReducedMotion ? 0 : Math.min(1, Math.max(0, bounds.top / window.innerHeight)) * 14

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
    const travel = (0.6 + rush + Math.min(Math.abs(velocity), 80) * 0.18) * direction * step
    offsets[i] = (((offsets[i] ?? 0) + travel) % width - width) % width
    el.style.transform = `translate3d(${(offsets[i] ?? 0).toFixed(2)}px, 0, 0) skewX(${(skew * -direction).toFixed(2)}deg)`
  })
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
  <section id="philosophy" ref="section" data-act="philosophy" class="relative z-10" style="min-height: 145dvh">
    <div class="rails flex min-h-[24dvh] flex-col justify-center gap-2 overflow-clip pt-24 pb-8 lg:pt-28">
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
      <div class="pin flex flex-col justify-center px-5 py-20 pl-10 lg:pr-12 lg:pl-20">
      <div ref="slab" class="slab flex flex-col gap-8 lg:gap-12">
        <div>
          <RippleHeading ref="headline" :text="PROFILE.headline" :radius="200" class="headline" />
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
            class="proximity-card metric flex flex-col-reverse justify-end p-3 lg:p-5"
            :style="{ '--line-delay': `${i * 110}ms` }"
            data-proximity
            data-tilt="10"
          >
            <dt class="text-sm text-muted">{{ metric.label }}</dt>
            <dd class="value font-display tabular-nums">{{ metric.value }}</dd>
            <span class="draw-rule rule" :class="{ 'is-in': drawn }" aria-hidden="true" />
          </div>
        </dl>
      </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rails {
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent);
}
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

.track { height: 121dvh; }
.slab { transform-origin: 50% 100%; }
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
.word,
.headline :deep(.glyph-word) {
  display: inline-block;
  color: #6f6d76;
  transition: color 320ms var(--ease-out-quint), translate 180ms var(--ease-out-quint);
}
.word.is-lit,
.headline :deep(.glyph-word.is-lit) { color: var(--ds-text); }
.word.is-lit.is-accent,
.headline :deep(.glyph-word.is-lit.is-accent) { color: var(--ds-accent); }
.word:hover,
.word.is-lit:hover,
.headline :deep(.glyph-word:hover) { color: var(--ds-accent); translate: 0 -3px; }
.term:hover { color: var(--ds-accent); }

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
.metric { border-radius: 2px; background: color-mix(in srgb, var(--ds-surface-elevated) 70%, transparent); }
.metric > dd,
.metric > dt { translate: 0 0 24px; transition: color 180ms var(--ease-out-quint); }
.metric:hover > dd { color: var(--ds-accent); }
.metric:hover > dt { color: var(--ds-text); }
.metric:hover > .rule { background: var(--ds-accent); }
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
