<script setup lang="ts">
import { onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import { bio, education, experience, portraits } from '../../data/portfolio'
import { useMasterTicker } from '../../composables/useMasterTicker'

// contact-02 is deliberately omitted (DESIGN.md decision).
const frames = portraits.contactSheet
  .filter((src) => !src.includes('contact-02'))
  .map((src) => ({ src, no: src.slice(-7, -5) }))

const developed = ref<string | null>(null)
const figure = useTemplateRef<HTMLElement>('figure')
const lift = useTemplateRef<HTMLElement>('lift')
let off: (() => void) | undefined

onMounted(() => {
  off = useMasterTicker().subscribe((tick) => {
    const host = figure.value
    const el = lift.value
    if (!host || !el) return
    if (tick.prefersReducedMotion) {
      el.style.transform = ''
      return
    }
    const rect = host.getBoundingClientRect()
    const vh = window.innerHeight
    if (rect.bottom < 0 || rect.top > vh) return
    const t = (rect.top + rect.height / 2 - vh / 2) / vh
    el.style.transform = `translate3d(0, ${Math.max(-1, Math.min(1, t)) * 16}px, 0)`
  })
})
onUnmounted(() => off?.())
</script>

<template>
  <section id="about" class="paper-grain px-5 py-20 md:px-10 lg:py-28" aria-labelledby="about-title">
    <div class="mx-auto max-w-[80rem]">
      <h2 id="about-title" class="mb-10 border-b border-border pb-4">Dossier</h2>

      <div class="grid gap-12 md:grid-cols-[minmax(0,62ch)_minmax(0,1fr)] md:gap-10">
        <div class="measure">
          <p v-for="(para, i) in bio" :key="i" class="mb-5" :class="i === 0 && 'font-display text-[1.375rem] leading-snug'">
            {{ para }}
          </p>

          <h3 class="mt-12 mb-4 border-t border-text pt-4">Experience</h3>
          <article v-for="job in experience" :key="job.organisation">
            <p class="font-semibold">{{ job.title }}, {{ job.organisation }}</p>
            <p class="data-type text-text-muted">{{ job.type }} · {{ job.dates }}</p>
            <p class="mt-2">{{ job.note }}</p>
          </article>

          <h3 class="mt-10 mb-4 border-t border-text pt-4">Education</h3>
          <article v-for="school in education" :key="school.organisation">
            <p class="font-semibold">{{ school.title }}, {{ school.organisation }}</p>
            <p class="mt-2">{{ school.note }}</p>
          </article>
        </div>

        <div ref="figure" class="relative flex items-end justify-center self-stretch">
          <div class="md:sticky md:bottom-8">
            <div ref="lift" class="relative">
              <span class="floor-shadow" aria-hidden="true" />
              <picture>
                <source :srcset="portraits.standing.webp" type="image/webp" />
                <img
                  :src="portraits.standing.png"
                  alt="Aaliyan standing, looking across toward the text"
                  width="395"
                  height="1500"
                  loading="lazy"
                  class="relative mx-auto h-[min(68dvh,46rem)] w-auto"
                />
              </picture>
            </div>
          </div>
        </div>
      </div>

      <div class="mt-20 border-t border-text pt-6">
        <h3 class="mb-6">Contact sheet</h3>
        <ul class="grid grid-cols-2 gap-3 bg-text p-3 sm:grid-cols-3 lg:grid-cols-5">
          <li v-for="frame in frames" :key="frame.src">
            <button
              type="button"
              class="frame block w-full cursor-pointer text-left text-surface active:scale-[0.97]"
              :class="developed === frame.src && 'is-developed'"
              :aria-pressed="developed === frame.src"
              :aria-label="`Develop frame ${frame.no}`"
              data-cursor="DEVELOP PROOF"
              @click="developed = developed === frame.src ? null : frame.src"
            >
              <span class="relative block aspect-[3/4] overflow-hidden">
                <img :src="frame.src" :alt="`Photograph of Aaliyan, frame ${frame.no}`" loading="lazy" class="h-full w-full object-cover" />
                <span class="halftone" aria-hidden="true" />
              </span>
              <span class="data-type mt-2 block" aria-hidden="true">35MM · {{ frame.no }}</span>
            </button>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.floor-shadow {
  position: absolute;
  left: 50%;
  bottom: -0.5rem;
  width: 130%;
  height: 1.75rem;
  transform: translateX(-50%);
  background: radial-gradient(closest-side, rgb(22 20 18 / 0.34), transparent);
}

.frame img {
  filter: grayscale(1) contrast(1.6) brightness(1.05);
  transition: filter 240ms var(--ease-press);
}

.frame {
  transition: transform 180ms var(--ease-press);
}

.halftone {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image: radial-gradient(rgb(22 20 18 / 0.7) 32%, transparent 36%);
  background-size: 4px 4px;
  mix-blend-mode: multiply;
  opacity: 0.55;
  transition: opacity 240ms var(--ease-press);
}

.frame:hover img,
.frame:focus-visible img,
.frame.is-developed img {
  filter: sepia(0.12) saturate(1.05);
}

.frame:hover .halftone,
.frame:focus-visible .halftone,
.frame.is-developed .halftone {
  opacity: 0;
}

.frame:focus-visible {
  outline-color: var(--ds-surface);
}
</style>
