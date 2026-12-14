<script setup lang="ts">
import VisitorSignalStrip from './VisitorSignalStrip.vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { CAT_AVATARS, CONTACT_NOTES, PROFILE } from '@/data/portfolio'
import { registerTickerCallback, triggerShockwave, useContinuumState } from '@/composables/useMasterTicker'
import './craft.css'

const state = useContinuumState()
const [emailNote, ...profiles] = CONTACT_NOTES

const bare = (url: string) => url.replace(/^https:\/\/(www\.)?/, '')
const rows = [
  ...profiles.map((c) => ({ id: c.id as string, label: c.label, href: c.href, address: bare(c.href), note: c.note, arrow: '↗', download: false })),
  { id: 'resume-web', label: 'Résumé (web)', href: PROFILE.resumeWeb, address: '', note: 'Structured web view', arrow: '↗', download: false },
  { id: 'resume-pdf', label: 'Résumé (PDF)', href: PROFILE.resumePdf, address: '', note: 'Direct PDF download', arrow: '↓', download: true },
]

const format = new Intl.DateTimeFormat('en-GB', { timeZone: PROFILE.timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
const now = ref(new Date())
const time = computed(() => format.format(now.value))
let clock = 0
let copyTimer = 0

const foley = (detail: 'tick' | 'chime') => window.dispatchEvent(new CustomEvent('continuum:foley', { detail }))

/** announced once, whole */
const copyStatus = ref('')
/** the visible, scrambling copy of copyStatus */
const shown = ref('')
const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#/<>'
const SCRAMBLE_MS = 620
let stopScramble: (() => void) | null = null

function setStatus(text: string) {
  stopScramble?.()
  stopScramble = null
  copyStatus.value = text
  if (!text || state.isReducedMotion) {
    shown.value = text
    return
  }
  let elapsed = 0
  const step = (_time: number, deltaMs: number) => {
    elapsed += deltaMs
    const settled = Math.floor((elapsed / SCRAMBLE_MS) * text.length)
    shown.value = Array.from(text, (c, i) => (i < settled || c === ' ' ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join('')
    if (settled < text.length) return
    stopScramble?.()
    stopScramble = null
  }
  stopScramble = registerTickerCallback(step)
}

async function copyEmail(event: MouseEvent) {
  // keyboard activation reports no coordinates
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const x = event.detail ? event.clientX : box.left + box.width / 2
  const y = event.detail ? event.clientY : box.top + box.height / 2
  try {
    await navigator.clipboard.writeText(PROFILE.email)
    triggerShockwave((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2)
    foley('chime')
    setStatus('COPIED TO CLIPBOARD · REPLY < 24H')
  } catch {
    setStatus('Copy failed. Use the mail link instead.')
  }
  window.clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => setStatus(''), 4000)
}

const lens = (label: string) => state.setCursor('lens', label)
const unlens = () => state.setCursor('default')
function enterRow(event: PointerEvent, label: string) {
  lens(`Open ${label} ↗`)
  if (event.pointerType === 'mouse') foley('tick')
}

const rule = ref<HTMLElement | null>(null)
const drawn = ref(false)
let observer: IntersectionObserver | null = null

onMounted(() => {
  clock = window.setInterval(() => (now.value = new Date()), 1000)
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    drawn.value = true
    observer?.disconnect()
  })
  if (rule.value) observer.observe(rule.value)
})
onUnmounted(() => {
  window.clearInterval(clock)
  window.clearTimeout(copyTimer)
  stopScramble?.()
  observer?.disconnect()
  state.setCursor('default')
})
</script>

<template>
  <section id="contact" data-act="contact" class="departure relative z-10" aria-labelledby="contact-title">
    <div class="cx-shell shell">
      <header class="grid items-end gap-8 lg:grid-cols-[8fr_4fr]">
        <RippleHeading id="contact-title" tag="h2" text="Write to me." :radius="200" class="m-0 text-[clamp(3.25rem,11vw,9.5rem)] leading-[0.92] tracking-[-0.025em]" />
        <div class="telemetry">
          <p class="m-0 font-mono text-4xl tabular-nums"><time>{{ time }}</time></p>
          <p class="data-text m-0 text-muted">{{ PROFILE.timeZoneLabel }}</p>
          <p class="m-0 mt-3">Islamabad, Pakistan (on-site &amp; remote)</p>
          <p class="availability">{{ PROFILE.availability }}</p>
        </div>
      </header>

      <div class="centerpiece">
        <button
          type="button" class="email" data-cursor="lens" :aria-label="`Copy email address ${PROFILE.email}`"
          @click="copyEmail" @pointerenter="lens('Copy')" @pointerleave="unlens" @focus="lens('Copy')" @blur="unlens"
        >
          <svg viewBox="0 0 1000 88" aria-hidden="true" focusable="false">
            <text x="0" y="66" textLength="1000" lengthAdjust="spacingAndGlyphs">{{ PROFILE.email }}</text>
          </svg>
        </button>
        <div class="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <p class="m-0 max-w-[46ch] text-muted">{{ emailNote.note }}</p>
          <a class="cx-btn mail btn-pill-kinetic" :href="emailNote.href">Open mail app <span class="btn-arrow" aria-hidden="true">↗</span></a>
        </div>
        <p class="status data-text" aria-hidden="true">{{ shown }}</p>
        <p class="sr-only" role="status">{{ copyStatus }}</p>
      </div>

      <div>
        <div ref="rule" class="draw-rule" :class="{ 'is-in': drawn }" aria-hidden="true" />
        <ol class="m-0 list-none p-0">
          <li v-for="(row, i) in rows" :key="row.id">
            <a
              class="row" :href="row.href" target="_blank" rel="noopener noreferrer" :download="row.download ? '' : undefined"
              @pointerenter="enterRow($event, row.label)" @pointerleave="unlens" @focus="lens(`Open ${row.label} ↗`)" @blur="unlens"
            >
              <span class="index data-text" aria-hidden="true">0{{ i + 1 }}</span>
              <span class="label font-display">
                {{ row.label }}
                <span v-if="row.id === 'github'" class="cat" aria-hidden="true">
                  <img :src="CAT_AVATARS.pfp" alt="" width="28" height="28" loading="lazy">
                  <img class="cat-hover" :src="CAT_AVATARS.github" alt="" width="28" height="28" loading="lazy">
                </span>
              </span>
              <span class="detail">
                <span v-if="row.address" class="data-text break-all">{{ row.address }}</span>
                <span class="text-muted">{{ row.note }}</span>
              </span>
              <span class="arrow" :class="{ down: row.download }" aria-hidden="true">{{ row.arrow }}</span>
            </a>
          </li>
        </ol>
        <VisitorSignalStrip />
        <div v-if="!state.isInfiniteEnabled" class="flex justify-end pt-6">
          <button type="button" class="cx-btn tactile" @click="state.scrollToTop()">Return to top ↑</button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.departure { display: flex; flex-direction: column; }
.shell { flex: 1; display: flex; flex-direction: column; justify-content: space-between; gap: clamp(3.5rem, 8dvh, 6rem); padding-block: 7rem 4rem; }
@media (min-width: 64rem) {
  .departure { min-height: 135dvh; }
  .shell { padding-block: clamp(8rem, 16dvh, 11rem) 5rem; }
}

.telemetry { border-top: 1px solid var(--ds-border); padding-top: 1rem; }
.availability { margin: 0.5rem 0 0; padding-left: 0.75rem; border-left: 2px solid var(--ds-accent); }

.centerpiece { display: grid; gap: 1.25rem; min-width: 0; }
.email { position: relative; display: block; width: 100%; min-height: 2.75rem; padding: 0.5rem 0; border: 0; background: none; color: var(--ds-text); cursor: pointer; }
.email svg { display: block; width: 100%; height: auto; overflow: visible; }
.email text { fill: currentcolor; font-family: var(--ds-font-display); font-size: 68px; letter-spacing: -0.015em; }
.email::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: 1px; background: var(--ds-accent); transform: scaleX(0); transform-origin: right; transition: transform 700ms var(--ease-out-expo); }
.email:hover::after, .email:focus-visible::after { transform: scaleX(1); transform-origin: left; }
.email:focus-visible, .row:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 4px; }
.email:active svg { opacity: 0.75; }
.mail { border-radius: 999px; }
.status { min-height: 1.5em; margin: 0; color: var(--ds-accent); font-family: var(--ds-font-mono); font-variant-numeric: tabular-nums; }

.row {
  position: relative; isolation: isolate;
  display: grid; grid-template-columns: 2.25rem minmax(0, 1fr) auto; align-items: center; gap: 0.35rem 0.75rem;
  padding: 1.5rem 0.25rem; border-bottom: 1px solid var(--ds-border);
  color: var(--ds-text); text-decoration: none;
}
.row::before, .row::after { content: ''; position: absolute; pointer-events: none; }
.row::before { inset: 0; z-index: -1; background: var(--ds-surface-elevated); opacity: 0; transition: opacity 320ms var(--ease-out-quint); }
.row::after { inset-inline: 0; bottom: -1px; height: 1px; background: var(--ds-accent); transform: scaleX(0); transform-origin: right; transition: transform 640ms var(--ease-out-expo); }
.row:hover::before, .row:focus-visible::before { opacity: 1; }
.row:hover::after, .row:focus-visible::after { transform: scaleX(1); transform-origin: left; }
.index { grid-area: 1 / 1; color: var(--ds-text-muted); font-variant-numeric: tabular-nums; }
.label { grid-area: 1 / 2; display: flex; align-items: center; gap: 0.75rem; font-size: clamp(1.75rem, 4vw, 3.25rem); line-height: 1.1; transition: translate 420ms var(--ease-out-expo); }
.detail { grid-area: 2 / 2 / 3 / 4; display: grid; gap: 0.15rem; min-width: 0; }
.arrow { grid-area: 1 / 3; font-size: 1.75rem; transition: translate 420ms var(--ease-out-expo), color 220ms var(--ease-out-quint); }
.row:hover .label, .row:focus-visible .label { translate: 0.6rem 0; }
.row:hover .arrow, .row:focus-visible .arrow { color: var(--ds-accent); translate: 4px -4px; }
.row:hover .arrow.down, .row:focus-visible .arrow.down { translate: 0 4px; }
@media (min-width: 64rem) {
  .row { grid-template-columns: 4rem minmax(0, 5fr) minmax(0, 6fr) auto; padding: 1.75rem 1rem; }
  .detail { grid-area: 1 / 3; }
  .arrow { grid-area: 1 / 4; }
}

.cat { position: relative; width: 28px; height: 28px; flex: none; }
.cat img { position: absolute; inset: 0; width: 28px; height: 28px; border-radius: 50%; object-fit: cover; transition: opacity 260ms var(--ease-out-quint), scale 260ms var(--ease-out-quint), border-radius 260ms var(--ease-out-quint); }
.cat .cat-hover { opacity: 0; scale: 0.6; }
.row:hover .cat img, .row:focus-visible .cat img { opacity: 0; scale: 1.15; border-radius: 30%; }
.row:hover .cat .cat-hover, .row:focus-visible .cat .cat-hover { opacity: 1; scale: 1; }
</style>
