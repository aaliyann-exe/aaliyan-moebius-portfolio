<script setup lang="ts">
import { ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { BIO_PARAGRAPHS, CAT_AVATARS, PRINCIPLES, PROFILE } from '@/data/portfolio'
import GitHubActivityField from './GitHubActivityField.vue'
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
        <div data-proximity tabindex="0" class="identity proximity-card cx-obsidian self-start">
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
            <p v-for="(paragraph, i) in BIO_PARAGRAPHS" v-show="all || beat === i" :key="i" class="beat" tabindex="0">{{ paragraph }}</p>
          </div>
        </div>
      </div>

      <ol class="principles" aria-label="Principles">
        <li v-for="(principle, i) in PRINCIPLES" :key="principle" class="principle proximity-card" data-proximity tabindex="0">
          <span class="data-text" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
          {{ principle }}
        </li>
      </ol>

      <TrajectoryLoom />

      <GitHubActivityField />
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

@media (min-width: 1024px) {
  .dossier { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); }
}

@media (prefers-reduced-motion: no-preference) {
  .beat { animation: unmask 620ms var(--ease-out-expo); }
  .cat-avatar img { transition: opacity 260ms var(--ease-out-quint), scale 260ms var(--ease-out-quint); }
}
@keyframes unmask { from { clip-path: inset(0 0 100% 0); translate: 0 0.75rem; } to { clip-path: inset(0); } }
.principles { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: 1rem; padding: 0; margin: 0; list-style: none; }
.principle { padding: 1rem; border: 1px solid var(--ds-border); border-radius: .5rem; background-color: var(--ds-surface-elevated); }
.principle span { display: block; color: var(--ds-text-muted); }
.principle:is(:hover, :focus-visible) span, .identity li:hover { color: var(--ds-particle-gold); }
.identity:focus-visible .cat-hover { opacity: 1; scale: 1; }
.cat-avatar::before { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; opacity: 0; box-shadow: inset 0 0 18px color-mix(in srgb, var(--ds-particle-gold) 55%, transparent); }
.cat-avatar::after { content: ''; position: absolute; inset: 0; z-index: 2; pointer-events: none; opacity: 0; background: linear-gradient(115deg, transparent 35%, color-mix(in srgb, var(--ds-particle-gold) 70%, white) 50%, transparent 65%); background-size: 250% 100%; background-position: 130% 0; mix-blend-mode: soft-light; }
.identity:is(:hover, :focus-visible) .cat-avatar::before, .cat-avatar:hover::before { opacity: 1; }
.identity:is(:hover, :focus-visible) .cat-avatar, .cat-avatar:hover { box-shadow: 0 0 14px color-mix(in srgb, var(--ds-particle-gold) 40%, transparent); }
@media (prefers-reduced-motion: no-preference) {
  .cat-avatar { transition: transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 260ms var(--ease-out-quint); }
  .cat-avatar::before { transition: opacity 260ms var(--ease-out-quint); }
  .identity:is(:hover, :focus-visible) .cat-avatar, .cat-avatar:hover { transform: translateY(-2px) scale(1.08); animation: cat-wiggle 640ms ease-in-out 1; }
  .identity:is(:hover, :focus-visible) .cat-avatar::after, .cat-avatar:hover::after { opacity: 1; animation: cat-sheen 760ms ease-out 1 forwards; }
}
@keyframes cat-wiggle { 0% { rotate: 0deg; } 25% { rotate: -4deg; } 55% { rotate: 4deg; } 80% { rotate: -2deg; } 100% { rotate: 0deg; } }
@keyframes cat-sheen { from { background-position: 130% 0; } to { background-position: -30% 0; } }
.beat { padding-inline-start: .85rem; border-inline-start: 2px solid var(--ds-border); user-select: text; }
.beat:is(:hover, :focus-visible) { border-color: var(--ds-accent); background-color: var(--ds-surface-interactive); }
@media (prefers-reduced-motion: reduce) { .cat-avatar .cat-hover { scale: none; } }

/* Ice thin-glass: directional bevel */
:root[data-theme='light'] .beat {
  isolation: isolate; background: var(--ds-ice-glass-bg, linear-gradient(145deg, rgb(255 255 255 / 0.52), rgb(214 236 248 / 0.3)));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%)); backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
  border: 1px solid var(--ds-ice-border, rgb(120 178 208 / 0.42)); border-top-color: var(--ds-ice-border-top, rgb(255 255 255 / 0.9)); border-left-color: var(--ds-ice-border-left, rgb(255 255 255 / 0.7));
  box-shadow: var(--ds-ice-glass-shadow, inset 1px 1px 0 rgb(255 255 255 / 0.85), inset -1px -1px 0 rgb(120 178 208 / 0.28), 0 8px 22px -10px rgb(11 22 38 / 0.28));
}
:root[data-theme='light'] .beat:is(:hover, :focus-visible) { box-shadow: var(--ds-ice-glass-shadow-hover, inset 1px 1px 0 rgb(255 255 255 / 0.95), inset -1px -1px 0 rgb(120 178 208 / 0.4), 0 12px 28px -10px rgb(11 22 38 / 0.36)); }

/* Fire lava hover border */
:root:not([data-theme='light']) .beat:is(:hover, :focus-visible) {
  border-color: #f06019; border-top-color: #ffe5a4; border-left-color: #ffc355; border-bottom-color: #86152b;
  box-shadow: inset 0 1px 0 rgb(255 229 164 / 0.55), inset 0 -1px 0 #86152b, 0 0 0 1px rgb(240 96 25 / 0.55), 0 0 18px -2px rgb(255 105 33 / 0.58);
}
</style>
