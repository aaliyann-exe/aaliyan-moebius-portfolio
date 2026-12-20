<script setup lang="ts">
import VisitorSignalStrip from './VisitorSignalStrip.vue'
import { onMounted, onUnmounted, ref } from 'vue'
import NowShippingStrip from './NowShippingStrip.vue'
import { useLivePresence } from '@/composables/useLivePresence'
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

const { time, label: presenceLabel } = useLivePresence()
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
    setStatus('Email copied. I reply within a day.')
  } catch {
    setStatus('Copy failed. Use the mail link instead.')
  }
  window.clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => setStatus(''), 4000)
}

const lens = (label: string) => state.setCursor('lens', label)
const unlens = () => state.setCursor('default')
function enterRow(event: PointerEvent, label: string) {
  lens(`Open ${label}`)
  if (event.pointerType === 'mouse') foley('tick')
}

const entered = ref(false)
let observer: IntersectionObserver | null = null

const leftRows = rows.filter((r) => r.id === 'github')
const rightRows = rows.filter((r) => r.id !== 'github')
const docks = [
  { key: 'l', rows: leftRows, offset: 0 },
  { key: 'r', rows: rightRows, offset: leftRows.length },
]

/* Staged entrance: fires once when the console scrolls into view; settled immediately for reduced motion. */
const section = ref<HTMLElement | null>(null)

onMounted(() => {
  if (state.isReducedMotion || !('IntersectionObserver' in window)) {
    entered.value = true
    return
  }
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    entered.value = true
    observer?.disconnect()
  }, { threshold: 0.16 })
  if (section.value) observer.observe(section.value)
})
onUnmounted(() => {
  window.clearTimeout(copyTimer)
  stopScramble?.()
  observer?.disconnect()
  state.setCursor('default')
})
</script>

<template>
  <section id="contact" ref="section" data-act="contact" class="departure relative z-10" aria-labelledby="contact-title">
    <div class="pin">
      <div class="cx-shell shell console" :class="{ 'is-in': entered }">
        <svg class="trace" aria-hidden="true" focusable="false">
          <rect width="100%" height="100%" rx="11" pathLength="1" />
        </svg>
        <header class="head">
          <div class="headline">
            <RippleHeading id="contact-title" tag="h2" text="Write to me." :radius="200" class="m-0 title" />
          </div>
          <div tabindex="0" class="telemetry">
            <p class="clock font-mono tabular-nums"><time>{{ time }}</time></p>
            <p class="data-text m-0 text-muted">{{ PROFILE.timeZoneLabel }}</p>
            <p class="data-text m-0">{{ presenceLabel }}</p>
            <p class="m-0 loc">Islamabad, Pakistan (on-site &amp; remote)</p>
            <p class="availability">{{ PROFILE.availability }}</p>
          </div>
        </header>

        <div
          v-for="dock in docks" :key="dock.key"
          class="dock" :class="`dock--${dock.key}`"
        >
          <div v-if="dock.key === 'l'" class="centerpiece">
            <button
              type="button" class="email" data-cursor="lens" :aria-label="`Copy email address ${PROFILE.email}`"
              @click="copyEmail" @pointerenter="lens('Copy')" @pointerleave="unlens" @focus="lens('Copy')" @blur="unlens"
            >
              <svg viewBox="0 0 1000 88" aria-hidden="true" focusable="false">
                <text x="0" y="66" textLength="1000" lengthAdjust="spacingAndGlyphs">{{ PROFILE.email }}</text>
              </svg>
            </button>
            <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <p class="note m-0 max-w-[46ch] text-muted">{{ emailNote.note }}</p>
              <a class="cx-btn mail btn-pill-kinetic" :href="emailNote.href">Open mail app <span class="btn-arrow" aria-hidden="true">↗</span></a>
            </div>
            <p class="status data-text" aria-hidden="true">{{ shown }}</p>
            <p class="sr-only" role="status">{{ copyStatus }}</p>
          </div>

          <div>
            <div class="draw-rule" :class="{ 'is-in': entered }" style="--line-delay: 180ms" aria-hidden="true" />
            <ol class="m-0 list-none p-0">
              <li v-for="(row, i) in dock.rows" :key="row.id" class="item" :style="{ '--i': dock.offset + i }">
                <a
                  class="row" :href="row.href" target="_blank" rel="noopener noreferrer" :download="row.download ? '' : undefined"
                  @pointerenter="enterRow($event, row.label)" @pointerleave="unlens" @focus="lens(`Open ${row.label}`)" @blur="unlens"
                >
                  <span class="index data-text" aria-hidden="true">0{{ dock.offset + i + 1 }}</span>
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
          </div>
        </div>

        <div class="band">
          <NowShippingStrip />
          <VisitorSignalStrip />
          <div v-if="!state.isInfiniteEnabled" class="flex justify-end pt-6">
            <button type="button" class="cx-btn tactile" @click="state.scrollToTop()">Return to top</button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.departure { display: block; }
.shell { display: flex; flex-direction: column; gap: clamp(2.5rem, 6dvh, 4rem); }
.title { font-size: clamp(2.5rem, 10.5vw, 9.5rem); line-height: 0.92; letter-spacing: -0.025em; white-space: nowrap; max-width: 100%; }
.headline { min-width: 0; }
.head { display: grid; gap: 2rem; align-items: end; }
.clock { margin: 0; font-size: 2.25rem; }
@media (min-width: 64rem) {
  .head { grid-template-columns: minmax(max-content, 8fr) minmax(0, 4fr); }
  
}
.dock { display: grid; gap: 1.5rem; min-width: 0; align-content: start; }
.loc { margin-top: 0.75rem; }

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
.cat { border-radius: 50%; overflow: visible; }
.cat::before { content: ''; position: absolute; inset: -4px; border-radius: 50%; pointer-events: none; opacity: 0; background: radial-gradient(circle, color-mix(in srgb, var(--ds-particle-gold) 45%, transparent) 0%, transparent 70%); transition: opacity 260ms var(--ease-out-quint); }
.cat::after { content: ''; position: absolute; inset: 0; border-radius: 50%; pointer-events: none; opacity: 0; background: linear-gradient(115deg, transparent 35%, color-mix(in srgb, var(--ds-particle-gold) 70%, white) 50%, transparent 65%); background-size: 250% 100%; background-position: 130% 0; mix-blend-mode: soft-light; }
.row:is(:hover, :focus-visible) .cat::before { opacity: 1; }
@media (prefers-reduced-motion: no-preference) {
  .cat { transition: transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1); }
  .row:is(:hover, :focus-visible) .cat { transform: translateY(-2px) scale(1.08); animation: cat-wiggle 640ms ease-in-out 1; }
  .row:is(:hover, :focus-visible) .cat::after { opacity: 1; animation: cat-sheen 760ms ease-out 1 forwards; }
}
@keyframes cat-wiggle { 0% { rotate: 0deg; } 25% { rotate: -4deg; } 55% { rotate: 4deg; } 80% { rotate: -2deg; } 100% { rotate: 0deg; } }
@keyframes cat-sheen { from { background-position: 130% 0; } to { background-position: -30% 0; } }

.console {
  position: relative;
  box-sizing: border-box;
  padding: clamp(1.25rem, 2.5vw, 2.25rem);
  border: 1px solid color-mix(in srgb, var(--ds-border) 85%, transparent);
  border-radius: 12px;
  background: rgba(14, 11, 18, 0.84);
  backdrop-filter: blur(18px) saturate(1.15);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

/* dispatch console: grounded in page flow, 3-column grid on wide screens */
@media (min-width: 64rem) {
  .console {
    width: min(100% - 3rem, 78rem); gap: 1.25rem clamp(1.25rem, 2.5vw, 2.5rem);
    display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr) minmax(0, 1fr); grid-template-rows: auto auto auto;
    grid-template-areas: 'tele tele tele' 'left head right' 'band band band'; align-items: center;
  }
  .head { display: contents; }
  .headline { grid-area: head; padding-inline: clamp(0.5rem, 1.5vw, 1.5rem); border-inline: 1px solid var(--ds-border); align-self: stretch; display: flex; align-items: center; }
  .title { font-size: clamp(2.5rem, 4.4vw, 4.5rem); }
  .telemetry { grid-area: tele; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.25rem 2rem; border-top: 0; border-bottom: 1px solid var(--ds-border); padding: 0 0 0.75rem; }
  .clock { font-size: 1.75rem; }
  .loc, .availability { margin: 0; }
  .dock--l { grid-area: left; }
  .dock--r { grid-area: right; }
  .dock { align-self: stretch; align-content: center; gap: 0.9rem; }
  .band { grid-area: band; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0 clamp(1.25rem, 2.5vw, 2.5rem); align-items: end; }
  .row { grid-template-columns: 2.25rem minmax(0, 1fr) auto; padding: 0.85rem 0.25rem; }
  .detail { grid-area: 2 / 2 / 3 / 4; }
  .arrow { grid-area: 1 / 3; font-size: 1.4rem; }
  .label { font-size: clamp(1.25rem, 2.2vw, 1.85rem); }
  .centerpiece { gap: 0.6rem; }
}
.trace { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; display: none; }
@media (min-width: 64rem) { .trace { display: block; } }
.trace rect { fill: none; stroke: var(--ds-accent); stroke-width: 1; vector-effect: non-scaling-stroke; stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0.7; }

/* staged entrance (scoped to no-preference; reduced motion renders settled) */
@media (prefers-reduced-motion: no-preference) {
  .console:not(.is-in) .telemetry { opacity: 0; transform: translateY(-10px); }
  .console:not(.is-in) .headline { opacity: 0; clip-path: inset(0 0 100% 0); transform: translateY(14px); }
  .console:not(.is-in) :is(.dock, .item) { opacity: 0; transform: translateY(12px); }
  .console:not(.is-in) .band { opacity: 0; transform: translateY(10px); }
  .console.is-in .trace rect { stroke-dashoffset: 0; transition: stroke-dashoffset 720ms cubic-bezier(0.22, 1, 0.36, 1); }
  .console.is-in .telemetry { transition: opacity 380ms var(--ease-out-quint) 60ms, transform 380ms var(--ease-out-quint) 60ms; }
  .console.is-in .headline { transition: clip-path 520ms cubic-bezier(0.16, 1, 0.3, 1) 120ms, transform 520ms cubic-bezier(0.16, 1, 0.3, 1) 120ms, opacity 200ms linear 120ms; }
  .console.is-in .dock { transition: opacity 360ms var(--ease-out-quint) 180ms, transform 360ms var(--ease-out-quint) 180ms; }
  .console.is-in .dock--r { transition-delay: 225ms; }
  .console.is-in .item { transition: opacity 340ms var(--ease-out-quint) calc(180ms + var(--i, 0) * 45ms), transform 340ms var(--ease-out-quint) calc(180ms + var(--i, 0) * 45ms); }
  .console.is-in .band { transition: opacity 420ms var(--ease-out-quint) 340ms, transform 420ms var(--ease-out-quint) 340ms; }
}
@media (prefers-reduced-motion: reduce) { .trace rect { stroke-dashoffset: 0; } }
.telemetry:is(:hover, :focus-visible) { box-shadow: -2px 0 var(--ds-accent); }
.telemetry:is(:hover, :focus-visible) .clock, .row:is(:hover, :focus-visible) .index,
.telemetry:focus-visible .availability, .availability:hover, .status:hover { color: var(--ds-particle-gold); }
.availability:hover { box-shadow: 0 1px var(--ds-accent); }
.email:is(:hover, :focus-visible) { color: var(--ds-accent); }
@media (prefers-reduced-motion: no-preference) {
  :is(.row, .email):active { scale: .98; }
  .row:active .arrow { translate: 6px -6px; }
  .row:active .arrow.down { translate: 0 6px; }
}
@media (prefers-reduced-motion: reduce) {
  .email::after, .row::before, .row::after, .row .label, .row .arrow, .row .cat img { transition: none; }
  .row:is(:hover, :focus-visible) :is(.label, .arrow, .arrow.down) { translate: none; }
  .row:is(:hover, :focus-visible) .cat img { scale: none; }
}

/* Ice thin-glass: directional bevel */
:root[data-theme='light'] .mail {
  isolation: isolate; background: var(--ds-ice-glass-control, linear-gradient(145deg, rgb(255 255 255 / 0.62), rgb(200 228 243 / 0.38)));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%)); backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
  border: 1px solid var(--ds-ice-border, rgb(120 178 208 / 0.42)); border-top-color: var(--ds-ice-border-top, rgb(255 255 255 / 0.9)); border-left-color: var(--ds-ice-border-left, rgb(255 255 255 / 0.7));
  box-shadow: var(--ds-ice-glass-shadow, inset 1px 1px 0 rgb(255 255 255 / 0.85), inset -1px -1px 0 rgb(120 178 208 / 0.28), 0 8px 22px -10px rgb(11 22 38 / 0.28));
}
:root[data-theme='light'] .mail:is(:hover, :focus-visible) { box-shadow: var(--ds-ice-glass-shadow-hover, inset 1px 1px 0 rgb(255 255 255 / 0.95), inset -1px -1px 0 rgb(120 178 208 / 0.4), 0 12px 28px -10px rgb(11 22 38 / 0.36)); }

/* Fire lava hover border */
:root:not([data-theme='light']) .email:is(:hover, :focus-visible),
:root:not([data-theme='light']) .mail:is(:hover, :focus-visible),
:root:not([data-theme='light']) .row:is(:hover, :focus-visible) {
  border-color: #f06019; border-top-color: #ffe5a4; border-left-color: #ffc355; border-bottom-color: #86152b;
  box-shadow: inset 0 1px 0 rgb(255 229 164 / 0.55), inset 0 -1px 0 #86152b, 0 0 0 1px rgb(240 96 25 / 0.55), 0 0 18px -2px rgb(255 105 33 / 0.58);
}
:root:not([data-theme='light']) .trace rect { stroke: #f06019; stroke-width: 1.5; opacity: 0.95; filter: drop-shadow(0 0 4px rgb(255 105 33 / 0.58)) drop-shadow(0 0 10px rgb(255 195 85 / 0.35)); }
:root[data-theme='light'] .console {
  isolation: isolate; background: var(--ds-ice-glass-bg, linear-gradient(145deg, rgb(255 255 255 / 0.52), rgb(214 236 248 / 0.3)));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%)); backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
  border: 1px solid var(--ds-ice-border, rgb(120 178 208 / 0.42)); border-top-color: var(--ds-ice-border-top, rgb(255 255 255 / 0.9)); border-left-color: var(--ds-ice-border-left, rgb(255 255 255 / 0.7));
  box-shadow: var(--ds-ice-glass-shadow, inset 1px 1px 0 rgb(255 255 255 / 0.85), inset -1px -1px 0 rgb(120 178 208 / 0.28), 0 8px 22px -10px rgb(11 22 38 / 0.28));
}
:root[data-theme='light'] .console:is(:hover, :focus-visible) { box-shadow: var(--ds-ice-glass-shadow-hover, inset 1px 1px 0 rgb(255 255 255 / 0.95), inset -1px -1px 0 rgb(120 178 208 / 0.4), 0 12px 28px -10px rgb(11 22 38 / 0.36)); }
</style>
