<script setup lang="ts">
import VisitorSignalStrip from './VisitorSignalStrip.vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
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

const rule = ref<HTMLElement | HTMLElement[] | null>(null)
const drawn = ref(false)
let observer: IntersectionObserver | null = null

const leftRows = rows.filter((r) => r.id === 'github')
const rightRows = rows.filter((r) => r.id !== 'github')
const docks = [
  { key: 'l', rows: leftRows, offset: 0 },
  { key: 'r', rows: rightRows, offset: leftRows.length },
]

/* Act VII: pinned dispatch chamber on wide screens, plain flow otherwise */
const wide = ref(false)
const motion = computed(() => wide.value && state.isInfiniteEnabled && !state.isReducedMotion)
const section = ref<HTMLElement | null>(null)
const consoleEl = ref<HTMLElement | null>(null)
const tele = ref<HTMLElement | null>(null)
const headline = ref<HTMLElement | null>(null)
const dockEls = ref<HTMLElement[]>([])
const trace = ref<SVGRectElement | null>(null)
const horizon = ref<HTMLElement | null>(null)

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
let visible = false
let last = -1
let locked = false
let unregisterScroll: (() => void) | null = null
let scrollObserver: IntersectionObserver | undefined
let query: MediaQueryList | undefined

function frame() {
  if (!visible || !motion.value || !section.value) return
  const box = section.value.getBoundingClientRect()
  const run = box.height - window.innerHeight
  const p = run > 0 ? clamp01(-box.top / run) : 0
  if (Math.abs(p - last) < 0.0004) return
  last = p

  const e = smooth(0, 0.32, p)
  const f = smooth(0.78, 1, p)
  const rest = 1 - e
  if (tele.value) {
    tele.value.style.transform = `translate3d(0, ${(-48 * rest).toFixed(1)}px, 0)`
    tele.value.style.opacity = e.toFixed(3)
  }
  if (headline.value) {
    headline.value.style.transform = `perspective(1100px) translate3d(0, 0, ${(-180 * rest).toFixed(1)}px) scale(${(0.88 + 0.12 * e).toFixed(3)})`
    headline.value.style.opacity = e.toFixed(3)
  }
  dockEls.value.forEach((el, i) => {
    el.style.transform = `translate3d(${((i ? 14 : -14) * rest).toFixed(2)}vw, 0, 0)`
    el.style.opacity = e.toFixed(3)
  })
  const on = e > 0.9
  if (on !== locked) {
    locked = on
    consoleEl.value?.classList.toggle('is-locked', on)
  }
  if (trace.value) trace.value.style.strokeDashoffset = String(1 - smooth(0.32, 0.78, p))
  if (consoleEl.value) {
    consoleEl.value.style.transform = f
      ? `perspective(1200px) rotateX(${(14 * f).toFixed(2)}deg) scale(${(1 - 0.14 * f).toFixed(3)}) translate3d(0, ${(-4 * f).toFixed(2)}vh, 0)`
      : ''
    consoleEl.value.style.opacity = (1 - 0.3 * f).toFixed(3)
  }
  if (horizon.value) {
    horizon.value.style.opacity = f.toFixed(3)
    horizon.value.style.transform = `scaleX(${(0.15 + 0.85 * f).toFixed(3)})`
  }
}
function onQuery(e: MediaQueryListEvent) { wide.value = e.matches }

onMounted(() => {
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    drawn.value = true
    observer?.disconnect()
  })
  const ruleEl = Array.isArray(rule.value) ? rule.value[0] : rule.value
  if (ruleEl) observer.observe(ruleEl)

  query = window.matchMedia('(min-width: 1024px)')
  wide.value = query.matches
  query.addEventListener('change', onQuery)
  if (section.value && 'IntersectionObserver' in window) {
    scrollObserver = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting }, { rootMargin: '10% 0px' })
    scrollObserver.observe(section.value)
  } else visible = true
  unregisterScroll = registerTickerCallback(frame)
})
onUnmounted(() => {
  window.clearTimeout(copyTimer)
  stopScramble?.()
  observer?.disconnect()
  scrollObserver?.disconnect()
  unregisterScroll?.()
  query?.removeEventListener('change', onQuery)
  state.setCursor('default')
})
</script>

<template>
  <section
    id="contact" ref="section" data-act="contact" class="departure relative z-10" :class="{ 'is-motion': motion }"
    :style="motion ? { minHeight: '260dvh' } : undefined" aria-labelledby="contact-title"
  >
    <div class="pin">
      <div ref="consoleEl" class="cx-shell shell console">
        <svg v-if="motion" class="trace" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <rect ref="trace" x="0.2" y="0.2" width="99.6" height="99.6" pathLength="1" />
        </svg>
        <header class="head">
          <div ref="headline" class="headline">
            <RippleHeading id="contact-title" tag="h2" text="Write to me." :radius="200" class="m-0 title" />
          </div>
          <div ref="tele" tabindex="0" class="telemetry">
            <p class="clock font-mono tabular-nums"><time>{{ time }}</time></p>
            <p class="data-text m-0 text-muted">{{ PROFILE.timeZoneLabel }}</p>
            <p class="data-text m-0">{{ presenceLabel }}</p>
            <p class="m-0 loc">Islamabad, Pakistan (on-site &amp; remote)</p>
            <p class="availability">{{ PROFILE.availability }}</p>
          </div>
        </header>

        <div
          v-for="(dock, d) in docks" :key="dock.key" :ref="(el) => { if (el) dockEls[d] = el as HTMLElement }"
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
            <div v-if="dock.key === 'l'" ref="rule" class="draw-rule" :class="{ 'is-in': drawn }" aria-hidden="true" />
            <div v-else class="draw-rule" :class="{ 'is-in': drawn }" aria-hidden="true" />
            <ol class="m-0 list-none p-0">
              <li v-for="(row, i) in dock.rows" :key="row.id">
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
      <span v-if="motion" ref="horizon" class="horizon" aria-hidden="true" />
    </div>
  </section>
</template>

<style scoped>
.departure { display: block; }
.shell { display: flex; flex-direction: column; gap: clamp(2.5rem, 6dvh, 4rem); padding-block: 7rem 4rem; }
.title { font-size: clamp(2.5rem, 10.5vw, 9.5rem); line-height: 0.92; letter-spacing: -0.025em; white-space: nowrap; max-width: 100%; }
.headline { min-width: 0; }
.head { display: grid; gap: 2rem; align-items: end; }
.clock { margin: 0; font-size: 2.25rem; }
@media (min-width: 64rem) {
  .head { grid-template-columns: minmax(max-content, 8fr) minmax(0, 4fr); }
  .shell:not(.console) { padding-block: clamp(8rem, 16dvh, 11rem) 5rem; }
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

/* pinned dispatch chamber */
.is-motion .pin { position: sticky; top: 0; height: 100dvh; overflow-x: clip; box-sizing: border-box; padding-block: 4.5rem 1.25rem; display: flex; }
.is-motion .console {
  position: relative; width: min(100% - 3rem, 78rem); height: 100%; padding: 1.25rem clamp(1rem, 2vw, 1.75rem); box-sizing: border-box; gap: 0.9rem clamp(1.25rem, 2.5vw, 2.5rem);
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto;
  grid-template-areas: 'tele tele tele' 'left head right' 'band band band'; transform-origin: 50% 100%; align-items: center;
}
@media (min-width: 64rem) { .is-motion .pin { padding-bottom: 4.75rem; } }
.is-motion .head { display: contents; }
.is-motion .headline { grid-area: head; transform-origin: 50% 50%; padding-inline: clamp(0.5rem, 1.5vw, 1.5rem); border-inline: 1px solid var(--ds-border); align-self: stretch; display: flex; align-items: center; }
.is-motion .title { font-size: clamp(2.5rem, 4.4vw, 4.5rem); }
.is-motion .telemetry { grid-area: tele; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.25rem 2rem; border-top: 0; border-bottom: 1px solid var(--ds-border); padding: 0 0 0.75rem; }
.is-motion .clock { font-size: 1.75rem; }
.is-motion .loc { margin: 0; }
.is-motion .availability { margin: 0; }
.is-motion .dock--l { grid-area: left; }
.is-motion .dock--r { grid-area: right; }
.is-motion .dock { align-self: stretch; align-content: center; gap: 0.9rem; pointer-events: none; will-change: transform, opacity; }
.is-motion .console.is-locked .dock { pointer-events: auto; }
.is-motion .band { grid-area: band; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0 clamp(1.25rem, 2.5vw, 2.5rem); align-items: end; }
.is-motion .row { grid-template-columns: 2.25rem minmax(0, 1fr) auto; padding: 0.85rem 0.25rem; }
.is-motion .detail { grid-area: 2 / 2 / 3 / 4; }
.is-motion .arrow { grid-area: 1 / 3; font-size: 1.4rem; }
.is-motion .label { font-size: clamp(1.25rem, 2.2vw, 1.85rem); }
.is-motion .centerpiece { gap: 0.6rem; }
.trace { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
.trace rect { fill: none; stroke: var(--ds-accent); stroke-width: 1; vector-effect: non-scaling-stroke; stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0.7; }
.horizon {
  position: absolute; inset-inline: 0; bottom: 0; height: 1px; opacity: 0; transform-origin: 50% 50%; background: var(--ds-accent);
  box-shadow: 0 0 14px 1px rgb(255 106 69 / 0.55); will-change: transform, opacity;
}
.telemetry:is(:hover, :focus-visible) { box-shadow: -2px 0 var(--ds-accent); }
.telemetry:is(:hover, :focus-visible) .clock, .row:is(:hover, :focus-visible) .index,
.telemetry:focus-visible .availability, .availability:hover, .status:hover { color: var(--ds-particle-gold); }
.availability:hover { box-shadow: 0 1px var(--ds-accent); }
.email:is(:hover, :focus-visible) { color: var(--ds-accent); }
@media (prefers-reduced-motion: no-preference) {
  :is(.row, .email):active { scale: .97; }
}
@media (prefers-reduced-motion: reduce) {
  .email::after, .row::before, .row::after, .row .label, .row .arrow, .row .cat img { transition: none; }
  .row:is(:hover, :focus-visible) :is(.label, .arrow, .arrow.down) { translate: none; }
  .row:is(:hover, :focus-visible) .cat img { scale: none; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .horizon { box-shadow: 0 0 14px 1px color-mix(in srgb, var(--ds-frost-glint) 60%, transparent); }
</style>
