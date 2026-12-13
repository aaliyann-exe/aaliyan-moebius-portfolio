<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { BIO_PARAGRAPHS, EDUCATION, EXPERIENCE, PORTRAITS, PRINCIPLES, TIMELINE } from '@/data/portfolio'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import './craft.css'

const state = useContinuumState()
const portrait = PORTRAITS.standing
const pinned = computed(() => !state.isReducedMotion && !state.isCoarsePointer)

const root = ref<HTMLElement | null>(null)
const figure = ref<HTMLElement | null>(null)

const entries = TIMELINE.map((entry) => ({
  ...entry,
  extra: entry.id === 'sideline' ? [EXPERIENCE[0].type, EXPERIENCE[0].note]
    : entry.id === 'air-university' ? [EDUCATION[0].organisation] : [],
}))

let visible = false
let unregister: (() => void) | null = null
let observer: IntersectionObserver | null = null
let ruleObserver: IntersectionObserver | null = null

onMounted(() => {
  const host = root.value
  if (!host) return
  observer = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
  observer.observe(host)
  ruleObserver = new IntersectionObserver((items) => {
    for (const item of items) {
      if (!item.isIntersecting) continue
      item.target.classList.add('is-in')
      ruleObserver?.unobserve(item.target)
    }
  })
  host.querySelectorAll('.draw-rule').forEach((el) => ruleObserver?.observe(el))

  unregister = registerTickerCallback(() => {
    const el = figure.value
    if (!el || !visible) return
    if (!pinned.value) { el.style.transform = ''; return }
    const rect = host.getBoundingClientRect()
    const t = Math.min(Math.max(-rect.top / Math.max(1, rect.height - window.innerHeight), 0), 1)
    el.style.transform = `translate3d(0, ${((0.5 - t) * 24).toFixed(2)}px, 0)`
  })
})

onUnmounted(() => {
  unregister?.()
  observer?.disconnect()
  ruleObserver?.disconnect()
})
</script>

<template>
  <section id="about" ref="root" data-act="about" class="relative z-10" style="min-height: 210dvh" aria-labelledby="about-title">
    <div class="cx-shell grid gap-12 md:grid-cols-[minmax(15rem,4fr)_8fr]">
      <div>
        <div class="stage" :class="{ 'stage--pinned': pinned }">
          <div ref="figure" class="figure">
            <picture>
              <source :srcset="portrait.webp" type="image/webp">
              <img class="portrait" :src="portrait.png" :alt="portrait.alt" :width="portrait.width" :height="portrait.height" loading="lazy" decoding="async">
            </picture>
          </div>
        </div>
      </div>

      <div class="grid content-start gap-24">
        <div>
          <h2 id="about-title" class="cx-title mb-8">About</h2>
          <p v-for="(paragraph, i) in BIO_PARAGRAPHS" :key="i" class="mb-4 max-w-[62ch]">{{ paragraph }}</p>
        </div>

        <div>
          <h3 class="cx-sub">Engineering principles</h3>
          <ol class="m-0 list-none p-0">
            <li v-for="(principle, i) in PRINCIPLES" :key="principle" :class="i % 2 ? 'md:ml-24' : 'md:mr-24'">
              <div class="draw-rule" :style="{ transformOrigin: i % 2 ? 'right' : 'left' }" />
              <div class="flex items-baseline gap-5 py-5">
                <span class="font-display text-4xl text-accent tabular-nums" aria-hidden="true">{{ i + 1 }}</span>
                <p class="m-0 text-lg">{{ principle }}</p>
              </div>
            </li>
          </ol>
        </div>

        <div>
          <h3 class="cx-sub">Trajectory</h3>
          <ol class="m-0 list-none border-l border-muted p-0">
            <li v-for="entry in entries" :key="entry.id" class="relative pb-10 pl-7">
              <span class="absolute -left-[5px] top-2 size-[9px] rounded-full bg-accent" aria-hidden="true" />
              <p class="data-text m-0 text-muted">{{ entry.date }}</p>
              <h4 class="my-1 font-display text-xl">{{ entry.title }}</h4>
              <p class="m-0">{{ entry.detail }}</p>
              <p v-for="line in entry.extra" :key="line" class="mb-0 mt-1 text-muted">{{ line }}</p>
            </li>
          </ol>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stage { display: flex; justify-content: center; }
.stage--pinned { position: sticky; top: 6rem; }
.figure { position: relative; isolation: isolate; padding-inline: 3rem; }
/* soft stage floor, then a tight contact shadow under the shoes */
.figure::before,
.figure::after { content: ''; position: absolute; left: 50%; translate: -50% 50%; bottom: 0; border-radius: 50%; z-index: -1; }
.figure::before { width: 100%; height: 3.5rem; background: radial-gradient(closest-side, var(--ds-surface-interactive), transparent); }
.figure::after { width: 55%; height: 1.1rem; background: radial-gradient(closest-side, #000, transparent); }
.portrait { display: block; width: auto; height: min(78dvh, 46rem); max-width: 100%; object-fit: contain; object-position: bottom; }
</style>
