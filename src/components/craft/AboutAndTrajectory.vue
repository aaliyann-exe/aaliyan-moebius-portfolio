<script setup lang="ts">
import { ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { BIO_PARAGRAPHS, CAT_AVATARS, PRINCIPLES, PROFILE } from '@/data/portfolio'
import PrincipleDemo from './PrincipleDemo.vue'
import TrajectoryLoom from './TrajectoryLoom.vue'
import './craft.css'

const BEATS = ['Origin', 'Practice', 'Craft'] as const
const beat = ref(0)
const all = ref(false)
const detent = () => window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'detent' }))
function toggleAll() {
  detent()
  all.value = !all.value
}
function onLab(event: MouseEvent) {
  if ((event.target as Element).closest('button')) detent()
}
function showBeat(i: number) {
  detent()
  beat.value = i
  all.value = false
}
</script>

<template>
  <section id="about" data-act="about" class="relative z-10 overflow-x-clip" style="min-height: 100dvh" aria-labelledby="about-title">
    <div class="cx-shell grid grid-cols-[minmax(0,1fr)] gap-12">
      <RippleHeading id="about-title" tag="h2" text="About" :radius="180" class="cx-title" />

      <div class="dossier">
        <div class="identity cx-obsidian self-start">
          <span class="cat-avatar">
            <img :src="CAT_AVATARS.pfp" alt="Aaliyan's cat avatar" width="72" height="72" loading="lazy" decoding="async">
            <img class="cat-hover" :src="CAT_AVATARS.github" alt="" aria-hidden="true" width="72" height="72" loading="lazy" decoding="async">
          </span>
          <ul class="data-text m-0 grid min-w-0 list-none gap-1 p-0">
            <li :title="PROFILE.location">Islamabad · PKT</li>
            <li>Air University · BS CS</li>
            <li class="text-accent">Sideline Tech · Software Engineer</li>
          </ul>
        </div>

        <div class="grid gap-4">
          <div class="flex flex-wrap gap-2" role="group" aria-label="Story">
            <button
              v-for="(name, i) in BEATS" :key="name" type="button" class="cx-btn interactive-chip btn-pill-kinetic tabular-nums"
              :aria-pressed="!all && beat === i" @click="showBeat(i)"
            >0{{ i + 1 }} / {{ name }}</button>
            <button type="button" class="cx-btn interactive-chip btn-pill-kinetic ml-auto" :aria-pressed="all" @click="toggleAll">Expand all</button>
          </div>
          <div class="story" :class="{ 'story--all': all }">
            <p v-for="(paragraph, i) in BIO_PARAGRAPHS" v-show="all || beat === i" :key="i" class="beat">{{ paragraph }}</p>
          </div>
        </div>
      </div>

      <TrajectoryLoom />

      <div>
        <RippleHeading tag="h3" text="Engineering principles" class="cx-sub" />
        <ol class="labs" @click="onLab">
          <li v-for="(principle, i) in PRINCIPLES" :key="principle" class="cx-obsidian grid min-w-0 grid-cols-[minmax(0,1fr)] content-between gap-4">
            <p class="m-0 font-display text-lg leading-snug">{{ principle }}</p>
            <PrincipleDemo :index="i" />
          </li>
        </ol>
      </div>
    </div>
  </section>
</template>

<style scoped>
.dossier { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2rem; }
.identity { display: flex; align-items: center; gap: 1rem; }
.cat-avatar { position: relative; display: block; width: 4.5rem; height: 4.5rem; flex: none; border-radius: 0.5rem; overflow: hidden; border: 1px solid var(--ds-accent); }
.cat-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 0; object-fit: cover; }
.cat-avatar .cat-hover { opacity: 0; scale: 0.92; }
.cat-avatar:hover .cat-hover, .identity:hover .cat-hover { opacity: 1; scale: 1; }

.story { min-height: 9.5rem; }
.beat { margin: 0; max-width: 62ch; font-size: 1.125rem; line-height: 1.65; }
.story--all { display: grid; gap: 1rem; }

.labs { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.875rem; margin: 0; padding: 0; list-style: none; }

@media (min-width: 768px) {
  .labs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (min-width: 1024px) {
  .dossier { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); }
}

.labs :deep(button:hover) { border-color: var(--ds-accent); }

@media (prefers-reduced-motion: no-preference) {
  .labs :deep(button) { transition: translate 200ms var(--ease-out-expo), scale 140ms var(--ease-out-quint), border-color 160ms; }
  .labs :deep(button:hover) { translate: 0 -2px; }
  .labs :deep(button:active) { translate: 0 0; scale: 0.97; }
  .beat { animation: unmask 620ms var(--ease-out-expo); }
  .cat-avatar img { transition: opacity 260ms var(--ease-out-quint), scale 260ms var(--ease-out-quint); }
}
@keyframes unmask { from { clip-path: inset(0 0 100% 0); translate: 0 0.75rem; } to { clip-path: inset(0); } }
</style>
