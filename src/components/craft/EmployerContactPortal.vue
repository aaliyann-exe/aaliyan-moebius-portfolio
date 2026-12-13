<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { CONTACT_NOTES, PROFILE } from '@/data/portfolio'
import { useContinuumState } from '@/composables/useMasterTicker'
import { useGlyphRipple } from '@/composables/useGlyphRipple'
import { spotlight } from './spotlight'
import './craft.css'

const state = useContinuumState()

const HEADLINE = 'Write to me.'
const heading = ref<HTMLElement | null>(null)
const { words } = useGlyphRipple(heading, HEADLINE)

const [emailNote, ...profiles] = CONTACT_NOTES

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

function magnet(event: PointerEvent) {
  if (state.isReducedMotion || state.isCoarsePointer) return
  const el = event.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  el.style.translate = `${(event.clientX - r.left - r.width / 2) * 0.18}px ${(event.clientY - r.top - r.height / 2) * 0.3}px`
}
const release = (event: PointerEvent) => { (event.currentTarget as HTMLElement).style.translate = '' }

onMounted(() => { clock = window.setInterval(() => (now.value = new Date()), 1000) })
onUnmounted(() => {
  window.clearInterval(clock)
  window.clearTimeout(copyTimer)
  state.setCursor('default')
})
</script>

<template>
  <section id="contact" data-act="contact" class="relative z-10" style="min-height: 120dvh" aria-labelledby="contact-title">
    <div class="cx-shell grid gap-14">
      <header class="grid items-end gap-8 lg:grid-cols-[8fr_4fr]">
        <div>
          <h2 id="contact-title" ref="heading" class="glyph-text m-0 font-display text-[clamp(3.25rem,11vw,9rem)] leading-none" :aria-label="HEADLINE">
            <span aria-hidden="true"><template v-for="w in words" :key="w.key"><span class="glyph-word"><span v-for="(c, i) in w.chars" :key="i" class="glyph-char" data-glyph>{{ c }}</span></span>{{ ' ' }}</template></span>
          </h2>
          <p class="mt-5 text-xl">{{ PROFILE.availability }}</p>
        </div>
        <div class="border-t border-muted pt-4">
          <p class="m-0 font-mono text-4xl tabular-nums"><time>{{ time }}</time></p>
          <p class="data-text m-0 text-muted">{{ PROFILE.timeZoneLabel }}</p>
          <p class="m-0">{{ PROFILE.location }}</p>
        </div>
      </header>

      <div class="spotlight-surface cx-panel" @pointermove="spotlight">
        <h3 class="cx-sub">{{ emailNote.label }}</h3>
        <a class="link break-all font-display text-[clamp(1.35rem,4vw,2.75rem)]" :href="emailNote.href">{{ PROFILE.email }}</a>
        <p class="text-muted">{{ emailNote.note }}</p>
        <div class="flex flex-wrap items-center gap-3">
          <button type="button" class="cx-btn" @click="copyEmail">Copy Email</button>
          <a class="cx-btn" :href="emailNote.href">Open mail app</a>
          <span class="data-text text-accent" role="status">{{ copyStatus }}</span>
        </div>
      </div>

      <ul class="m-0 list-none p-0">
        <li v-for="c in profiles" :key="c.id" class="grid gap-x-8 gap-y-1 border-t border-line py-5 md:grid-cols-[16rem_1fr] md:items-baseline">
          <a
            class="link font-display text-3xl" :href="c.href" target="_blank" rel="noopener noreferrer"
            @pointerenter="state.setCursor('lens', `Open ${c.label} ↗`)" @pointerleave="state.setCursor('default')"
            @focus="state.setCursor('lens', `Open ${c.label} ↗`)" @blur="state.setCursor('default')"
          >{{ c.label }} <span aria-hidden="true">↗</span></a>
          <div>
            <p class="data-text m-0 break-all">{{ c.href.replace(/^https:\/\/(www\.)?/, '') }}</p>
            <p class="m-0 text-muted">{{ c.note }}</p>
          </div>
        </li>
      </ul>

      <div class="flex flex-wrap items-center justify-between gap-6 border-t border-line pt-6">
        <div class="flex flex-wrap gap-3">
          <a class="cx-btn" :href="PROFILE.resumeWeb" target="_blank" rel="noopener noreferrer">Résumé (web)</a>
          <a class="cx-btn" :href="PROFILE.resumePdf" target="_blank" rel="noopener noreferrer">Résumé (PDF)</a>
        </div>
        <button type="button" class="cx-btn" @click="state.scrollToTop()" @pointermove="magnet" @pointerleave="release">Return to top ↑</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.link { color: var(--ds-text); text-decoration: underline; text-decoration-color: var(--ds-text-muted); text-underline-offset: 0.2em; }
.link:hover { text-decoration-color: var(--ds-accent); }
</style>
