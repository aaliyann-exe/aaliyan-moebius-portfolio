<script setup lang="ts">
import { ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { BIO_PARAGRAPHS, CAT_AVATARS, EDUCATION, EXPERIENCE, PRINCIPLES, PROFILE, TIMELINE } from '@/data/portfolio'
import PrincipleDemo from './PrincipleDemo.vue'
import './craft.css'

const entries = TIMELINE.map((entry) => ({
  ...entry,
  extra: entry.id === 'sideline' ? [EXPERIENCE[0].type, EXPERIENCE[0].note]
    : entry.id === 'air-university' ? [EDUCATION[0].organisation] : [],
}))
// opens on the most recent milestone
const active = ref(entries.length - 1)
function hover(event: PointerEvent, i: number) {
  if (event.pointerType === 'mouse') active.value = i
}

const BEATS = ['Origin', 'Practice', 'Craft'] as const
const beat = ref(0)
const all = ref(false)
function showBeat(i: number) {
  beat.value = i
  all.value = false
}
</script>

<template>
  <section id="about" data-act="about" class="relative z-10 overflow-x-clip" style="min-height: 100dvh" aria-labelledby="about-title">
    <div class="cx-shell grid grid-cols-[minmax(0,1fr)] gap-12">
      <RippleHeading id="about-title" tag="h2" text="About" :radius="180" class="cx-title" />

      <div class="dossier">
        <div class="grid min-w-0 content-start gap-6">
          <div class="identity cx-obsidian">
            <img :src="CAT_AVATARS.pfp" alt="Aaliyan's cat avatar" width="72" height="72" loading="lazy" decoding="async">
            <ul class="data-text m-0 grid min-w-0 list-none gap-1 p-0">
              <li :title="PROFILE.location">Islamabad · PKT</li>
              <li>Air University · BS CS</li>
              <li class="text-accent">Sideline Tech · Intern</li>
            </ul>
          </div>

          <div class="cx-obsidian grid gap-4">
            <h3 class="m-0 font-display text-2xl">Trajectory</h3>
            <ol class="track">
              <li v-for="(entry, i) in entries" :key="entry.id" :class="{ reached: i <= active }">
                <span class="segment" aria-hidden="true" />
                <button
                  type="button" class="stop tactile" :aria-pressed="active === i" aria-controls="about-milestone"
                  @click="active = i" @focus="active = i" @pointerenter="hover($event, i)"
                >
                  <span class="data-text">{{ entry.date }}</span>
                </button>
              </li>
            </ol>
            <div id="about-milestone" class="stack">
              <article v-for="(entry, i) in entries" :key="entry.id" class="detail" :class="{ on: active === i }">
                <p class="data-text m-0 flex justify-between gap-3 text-muted">
                  <span>{{ entry.date }}</span><span class="tabular-nums">{{ i + 1 }} of {{ entries.length }}</span>
                </p>
                <h4 class="m-0 font-display text-xl">{{ entry.title }}</h4>
                <p class="m-0">{{ entry.detail }}</p>
                <p v-for="line in entry.extra" :key="line" class="m-0 text-sm text-muted">{{ line }}</p>
              </article>
            </div>
          </div>
        </div>

        <div class="grid min-w-0 content-start gap-6">
          <div class="grid gap-4">
            <div class="flex flex-wrap gap-2" role="group" aria-label="Story">
              <button
                v-for="(name, i) in BEATS" :key="name" type="button" class="cx-btn interactive-chip tabular-nums"
                :aria-pressed="!all && beat === i" @click="showBeat(i)"
              >0{{ i + 1 }} / {{ name }}</button>
              <button type="button" class="cx-btn interactive-chip ml-auto" :aria-pressed="all" @click="all = !all">Expand all</button>
            </div>
            <div class="story" :class="{ 'story--all': all }">
              <p v-for="(paragraph, i) in BIO_PARAGRAPHS" v-show="all || beat === i" :key="i" class="beat">{{ paragraph }}</p>
            </div>
          </div>

          <div>
            <RippleHeading tag="h3" text="Engineering principles" class="cx-sub" />
            <ol class="labs">
              <li v-for="(principle, i) in PRINCIPLES" :key="principle" class="cx-obsidian grid min-w-0 grid-cols-[minmax(0,1fr)] content-between gap-4">
                <p class="m-0 font-display text-lg leading-snug">{{ principle }}</p>
                <PrincipleDemo :index="i" />
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.dossier { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2rem; }
.identity { display: flex; align-items: center; gap: 1rem; }
.identity img { width: 4.5rem; height: 4.5rem; flex: none; border-radius: 0.5rem; object-fit: cover; border: 1px solid var(--ds-accent); }

.track { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.35rem; margin: 0; padding: 0; list-style: none; }
.track li { display: grid; grid-template-rows: auto 1fr; gap: 0.5rem; }
.segment { position: relative; height: 0.35rem; border-radius: 999px; background: var(--ds-border); overflow: hidden; }
.segment::after { content: ''; position: absolute; inset: 0; background: var(--ds-accent); transform: scaleX(0); transform-origin: left; }
.reached .segment::after { transform: none; }
.stop {
  min-height: 3.25rem; padding: 0.35rem 0.5rem; border: 1px solid transparent; border-radius: 0.375rem;
  background: none; color: var(--ds-text-muted); font: inherit; text-align: left; cursor: pointer;
}
.stop span { font-size: 0.72rem; }
.stop[aria-pressed='true'] { border-color: var(--ds-accent); background: var(--ds-surface-interactive); color: var(--ds-text); }

/* every panel shares one cell, so switching never moves the page */
.stack { display: grid; }
.detail { grid-area: 1 / 1; display: grid; align-content: start; gap: 0.5rem; visibility: hidden; }
.detail.on { visibility: visible; }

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

@media (prefers-reduced-motion: no-preference) {
  .segment::after { transition: transform 500ms var(--ease-out-expo); }
  .detail.on { animation: rise 420ms var(--ease-out-expo); }
  .beat { animation: unmask 620ms var(--ease-out-expo); }
}
@keyframes rise { from { opacity: 0; translate: 0 0.75rem; } }
@keyframes unmask { from { clip-path: inset(0 0 100% 0); translate: 0 0.75rem; } to { clip-path: inset(0); } }
</style>
