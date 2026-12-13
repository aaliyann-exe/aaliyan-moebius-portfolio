<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { CAT_AVATARS, CONTACT_NOTES, PROFILE } from '@/data/portfolio'
import { useContinuumState } from '@/composables/useMasterTicker'
import { magnet, release } from './magnet'
import './craft.css'

const state = useContinuumState()
const [emailNote, ...profiles] = CONTACT_NOTES
const resumes = [{ label: 'Résumé (web)', href: PROFILE.resumeWeb }, { label: 'Résumé (PDF)', href: PROFILE.resumePdf }]

const format = new Intl.DateTimeFormat('en-GB', { timeZone: PROFILE.timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
const now = ref(new Date())
const time = computed(() => format.format(now.value))
let clock = 0
let copyTimer = 0

const copyStatus = ref('')
async function copyEmail() {
  try {
    await navigator.clipboard.writeText(PROFILE.email)
    copyStatus.value = 'Copied to clipboard'
  } catch {
    copyStatus.value = 'Copy failed. Use the mail link instead.'
  }
  window.clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => (copyStatus.value = ''), 4000)
}

const lens = (label: string) => state.setCursor('lens', `Open ${label} ↗`)
const unlens = (event: Event) => {
  release(event)
  state.setCursor('default')
}

onMounted(() => { clock = window.setInterval(() => (now.value = new Date()), 1000) })
onUnmounted(() => {
  window.clearInterval(clock)
  window.clearTimeout(copyTimer)
  state.setCursor('default')
})
</script>

<template>
  <section id="contact" data-act="contact" class="relative z-10" style="min-height: 120dvh" aria-labelledby="contact-title">
    <div class="cx-shell grid gap-10">
      <header class="grid items-end gap-8 lg:grid-cols-[8fr_4fr]">
        <div>
          <RippleHeading id="contact-title" tag="h2" text="Write to me." :radius="200" class="m-0 text-[clamp(3.25rem,11vw,9rem)] leading-none" />
          <p class="mt-5 text-xl">{{ PROFILE.availability }}</p>
        </div>
        <div class="border-t border-muted pt-4">
          <p class="m-0 font-mono text-4xl tabular-nums"><time>{{ time }}</time></p>
          <p class="data-text m-0 text-muted">{{ PROFILE.timeZoneLabel }}</p>
          <p class="m-0">{{ PROFILE.location }}</p>
        </div>
      </header>

      <div class="proximity-card cx-panel" data-proximity data-tilt="7">
        <h3 class="cx-sub">{{ emailNote.label }}</h3>
        <a class="link break-all font-display text-[clamp(1.35rem,4vw,2.75rem)]" :href="emailNote.href">{{ PROFILE.email }}</a>
        <p class="text-muted">{{ emailNote.note }}</p>
        <div class="flex flex-wrap items-center gap-3">
          <button type="button" class="cx-btn interactive-chip" @click="copyEmail">Copy Email</button>
          <a class="cx-btn interactive-chip" :href="emailNote.href">Open mail app</a>
          <span class="data-text text-accent" role="status">{{ copyStatus }}</span>
        </div>
      </div>

      <ul class="m-0 grid list-none gap-4 p-0 md:grid-cols-[7fr_5fr]">
        <li v-for="c in profiles" :key="c.id" class="grid min-w-0">
          <a
            class="row proximity-card" :href="c.href" target="_blank" rel="noopener noreferrer" data-proximity data-tilt="7"
            @pointerenter="lens(c.label)" @pointermove="magnet" @pointerleave="unlens" @focus="lens(c.label)" @blur="unlens"
          >
            <span class="flex items-center gap-3 font-display text-3xl">
              {{ c.label }}
              <span v-if="c.id === 'github'" class="cat" aria-hidden="true">
                <img :src="CAT_AVATARS.pfp" alt="" width="28" height="28" loading="lazy">
                <img class="cat-hover" :src="CAT_AVATARS.github" alt="" width="28" height="28" loading="lazy">
              </span>
              <span aria-hidden="true">↗</span>
            </span>
            <span class="data-text break-all">{{ c.href.replace(/^https:\/\/(www\.)?/, '') }}</span>
            <span class="text-muted">{{ c.note }}</span>
          </a>
        </li>
      </ul>

      <div class="flex flex-wrap items-center justify-between gap-6 border-t border-line pt-6">
        <div class="flex flex-wrap gap-3">
          <a
            v-for="r in resumes" :key="r.href" class="cx-btn proximity-card" :href="r.href" target="_blank" rel="noopener noreferrer" data-proximity
            @pointerenter="lens(r.label)" @pointermove="magnet" @pointerleave="unlens" @focus="lens(r.label)" @blur="unlens"
          >{{ r.label }}</a>
        </div>
        <button v-if="!state.isInfiniteEnabled" type="button" class="cx-btn tactile" @click="state.scrollToTop()">Return to top ↑</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.link { color: var(--ds-text); text-decoration: underline; text-decoration-color: var(--ds-text-muted); text-underline-offset: 0.2em; }
.link:hover { text-decoration-color: var(--ds-accent); }
.row { display: grid; align-content: start; gap: 0.5rem; padding: 1.25rem; border-radius: 0.5rem; background: var(--ds-surface-elevated); color: var(--ds-text); text-decoration: none; }
.cat { position: relative; width: 28px; height: 28px; flex: none; }
.cat img { position: absolute; inset: 0; width: 28px; height: 28px; border-radius: 50%; object-fit: cover; transition: opacity 260ms var(--ease-out-quint), scale 260ms var(--ease-out-quint), border-radius 260ms var(--ease-out-quint); }
.cat .cat-hover { opacity: 0; scale: 0.6; }
.row:hover .cat img, .row:focus-visible .cat img { opacity: 0; scale: 1.15; border-radius: 30%; }
.row:hover .cat .cat-hover, .row:focus-visible .cat .cat-hover { opacity: 1; scale: 1; }
</style>
