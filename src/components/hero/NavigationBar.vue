<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle, DialogTrigger } from 'reka-ui'
import { registerTickerCallback, scrollToAct, useContinuumState } from '@/composables/useMasterTicker'
import { ACTS, CAT_AVATARS, PROFILE, type ActId } from '@/data/portfolio'
import { vMagnetic } from './magnetic'
import MusicVisualizer from '@/components/chrome/MusicVisualizer.vue'
import { foley, isPlaying, readActiveSpectrum } from '@/components/chrome/lofiEngine'
import { useTheme } from '@/composables/useTheme'

const links = [
  { label: 'Email', hint: PROFILE.email, href: `mailto:${PROFILE.email}` },
  { label: 'GitHub', hint: 'aaliyann-exe', href: PROFILE.github },
  { label: 'LinkedIn', hint: 'aaliyan-amjad', href: PROFILE.linkedin },
  { label: 'Resume', hint: 'PDF', href: PROFILE.resumePdf },
]

const state = useContinuumState()
const { isLight, toggleTheme } = useTheme()
const themeLabel = computed(() => (isLight.value ? 'Switch to Dark theme' : 'Switch to Light theme'))

function flipTheme() {
  toggleTheme()
  foley('detent')
}
const act = computed(() => ACTS[state.activeActIndex] ?? ACTS[0]!)

const open = ref(false)
const condensed = ref(false)
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const shortcut = isMac ? 'Cmd K' : 'Ctrl K'

const pill = ref<HTMLElement | null>(null)
const list = ref<HTMLElement | null>(null)
const ring = ref<SVGCircleElement | null>(null)
const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const marker = ref({ x: 0, width: 0 })

let pending = 0
let unregister: (() => void) | null = null
let resizeObserver: ResizeObserver | null = null

/** offsets are layout values, so the magnetic translate on a button does not move the marker */
function place() {
  const item = list.value?.querySelectorAll<HTMLElement>('li')[state.activeActIndex]
  if (item) marker.value = { x: item.offsetLeft, width: item.offsetWidth }
}
watch(() => state.activeActIndex, () => { void nextTick(place) })

let seenY = -1
let seenProgress = -1

function frame() {
  if (state.rawScrollY === seenY && state.scrollProgress === seenProgress) return
  seenY = state.rawScrollY
  seenProgress = state.scrollProgress
  condensed.value = state.rawScrollY > 48
  ring.value?.setAttribute('stroke-dashoffset', (1 - state.scrollProgress).toFixed(4))
}

function sheen(event: PointerEvent) {
  const el = pill.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  el.style.setProperty('--sheen-x', `${(event.clientX - rect.left).toFixed(0)}px`)
  el.style.setProperty('--sheen-y', `${(event.clientY - rect.top).toFixed(0)}px`)
}

function onShortcut(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    open.value = !open.value
  }
}

const rows = (root: EventTarget | null) =>
  Array.from((root as HTMLElement | null)?.querySelectorAll<HTMLElement>('[data-row]') ?? [])

function onOpenFocus(event: Event) {
  event.preventDefault()
  rows(event.target)[state.activeActIndex]?.focus()
}

function onRowKeys(event: KeyboardEvent) {
  const items = rows(event.currentTarget)
  const at = items.indexOf(document.activeElement as HTMLElement)
  const next = event.key === 'ArrowDown' ? at + 1
    : event.key === 'ArrowUp' ? (at < 0 ? items.length - 1 : at - 1)
    : event.key === 'Home' ? 0
    : event.key === 'End' ? items.length - 1
    : null
  if (next === null) return
  event.preventDefault()
  items[(next + items.length) % items.length]?.focus()
}

function jump(id: ActId) {
  open.value = false
  // let the dialog release its scroll lock before travelling
  pending = window.setTimeout(() => scrollToAct(id), 60)
}

function detent(event: PointerEvent) {
  if (event.pointerType === 'mouse') foley('detent')
}

function toggleDeck(detail: { open?: boolean; play?: boolean } = {}) {
  window.dispatchEvent(new CustomEvent('continuum:toggle-deck', { detail }))
}

function quick(action: 'deck' | 'telemetry' | 'theme') {
  if (action === 'theme') {
    flipTheme()
    return
  }
  open.value = false
  // after the dialog has handed focus back
  pending = window.setTimeout(() => {
    if (action === 'deck') toggleDeck()
    else window.dispatchEvent(new CustomEvent('continuum:telemetry-toggle'))
  }, 60)
}

onMounted(() => {
  unregister = registerTickerCallback(frame)
  window.addEventListener('keydown', onShortcut)
  resizeObserver = new ResizeObserver(place)
  if (list.value) resizeObserver.observe(list.value)
  void document.fonts?.ready.then(place)
})
onUnmounted(() => {
  unregister?.()
  resizeObserver?.disconnect()
  window.removeEventListener('keydown', onShortcut)
  window.clearTimeout(pending)
})
</script>

<template>
  <header class="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-3 pt-3">
    <DialogRoot v-model:open="open">
      <div ref="pill" class="island pointer-events-auto flex w-full items-center justify-between gap-2" :class="{ 'is-condensed': condensed }" @pointermove="sheen">
        <button type="button" class="badge tactile flex items-center gap-2" :aria-label="`${PROFILE.fullName}, act ${act.roman} of VII. Back to top`" @click="scrollToAct('hero')">
          <span class="relative grid size-11 place-items-center">
            <svg class="absolute inset-0 size-full -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
              <defs>
              <linearGradient :id="'nav-lava-ring'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="44" y2="44">
                <stop offset="0" stop-color="#86152b" />
                <stop offset="0.3" stop-color="#f06019" />
                <stop offset="0.55" stop-color="#ffc355" />
                <stop offset="0.75" stop-color="#ffe5a4" />
                <stop offset="1" stop-color="#b92920" />
                <animateTransform v-if="!reduceMotion" attributeName="gradientTransform" type="rotate" from="0 22 22" to="360 22 22" dur="8s" repeatCount="indefinite" />
              </linearGradient>
            </defs>
              <circle cx="22" cy="22" r="20" fill="none" stroke="var(--ds-border)" stroke-width="2" />
              <circle ref="ring" class="lava-ring" cx="22" cy="22" r="20" fill="none" stroke="var(--ds-accent)" stroke-width="2" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" />
            </svg>
            <span class="cat-avatar relative block size-8 overflow-hidden rounded-full">
              <img :src="CAT_AVATARS.pfp" alt="" width="32" height="32" draggable="false" class="size-full object-cover" />
              <img class="cat-hover" :src="CAT_AVATARS.github" alt="" width="32" height="32" draggable="false" aria-hidden="true" />
            </span>
          </span>
          <span class="numeral data-text" aria-hidden="true">{{ act.roman }}</span>
        </button>

        <nav aria-label="Sections" class="hidden lg:block">
          <ul ref="list" class="relative flex items-center">
            <span class="marker absolute left-0" aria-hidden="true" :style="{ width: `${marker.width}px`, transform: `translateX(${marker.x}px)` }" />
            <li v-for="(item, i) in ACTS" :key="item.id">
              <button
                v-magnetic
                type="button"
                class="link tactile"
                :class="{ 'is-active': state.activeActIndex === i }"
                :aria-current="state.activeActIndex === i ? 'location' : undefined"
                :aria-label="item.label"
                @click="scrollToAct(item.id)"
                @pointerenter="detent"
              >
                <span class="roll" aria-hidden="true">
                  <span>{{ item.label }}</span>
                  <span>{{ item.label }}</span>
                </span>
              </button>
            </li>
          </ul>
        </nav>

        <div class="flex items-center gap-3">
          <button
            type="button"
            class="header-wave tactile"
            :class="{ 'is-live': isPlaying }"
            aria-label="Toggle Lo-Fi Deck"
            :aria-hidden="!isPlaying"
            :tabindex="isPlaying ? 0 : -1"
            @click="toggleDeck()"
          >
            <MusicVisualizer :read-spectrum="readActiveSpectrum" mode="compact" />
          </button>
          <button
            type="button"
            class="theme-toggle tactile"
            :class="{ 'is-ice': isLight }"
            :aria-label="themeLabel"
            :title="themeLabel"
            @click="flipTheme"
            @pointerenter="detent"
          >
            <span class="theme-icon-wrap" aria-hidden="true">
              <svg class="glyph flame" viewBox="0 0 16 16"><path d="M8.2 1.2c.3 2.3 2.3 3.5 3.3 5.3 1.1 2 .8 4.5-.8 6A4.2 4.2 0 0 1 3.6 9.6c0-1.7.8-2.8 1.7-3.6.2 1.1.8 1.8 1.6 2.1-.2-2.1 0-4.6 1.3-6.9z" /></svg>
              <svg class="glyph flake" viewBox="0 0 16 16"><path d="M8 1.5v13M2.37 4.75l11.26 6.5M2.37 11.25l11.26-6.5M6.2 2.7 8 4.2l1.8-1.5M6.2 13.3 8 11.8l1.8 1.5M2.6 7.1l2.2.9-.4 2.3M13.4 8.9l-2.2-.9.4-2.3" /></svg>
            </span>
            <span class="theme-name data-text">{{ isLight ? 'Light' : 'Dark' }}</span>
          </button>
          <button type="button" class="audio tactile" aria-label="Open and play Lo-Fi Deck" @click="toggleDeck({ open: true, play: true })">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11.5V3l9-1.5V10a2.25 2.25 0 1 1-1.5-2.1V4.8L6.5 5.8v5.7A2.25 2.25 0 1 1 5 9.4z" /></svg>
          </button>
          <DialogTrigger class="trigger tactile" aria-keyshortcuts="Control+K Meta+K" @pointerenter="detent">
            <span class="lg:hidden">Menu</span>
            <span class="hidden lg:inline">Index</span>
            <kbd class="data-text text-muted hidden lg:inline">{{ shortcut }}</kbd>
          </DialogTrigger>
        </div>
      </div>

      <DialogPortal>
        <DialogOverlay class="overlay fixed inset-0 z-50" />
        <DialogContent class="palette fixed z-50 overflow-y-auto" data-lenis-prevent :aria-describedby="undefined" @open-auto-focus="onOpenFocus" @keydown="onRowKeys">
          <div class="flex items-center justify-between gap-4">
            <DialogTitle class="font-display text-lg">Quick jump</DialogTitle>
            <DialogClose class="trigger tactile">Close</DialogClose>
          </div>
          <ul class="mt-3" aria-label="Sections">
            <li v-for="(item, i) in ACTS" :key="item.id">
              <button
                type="button"
                data-row
                class="row tactile"
                :class="{ 'is-active': state.activeActIndex === i }"
                :aria-current="state.activeActIndex === i ? 'location' : undefined"
                @click="jump(item.id)"
              >
                <span>{{ item.label }}</span>
                <span class="data-text text-muted">{{ item.roman }}</span>
              </button>
            </li>
          </ul>
          <ul class="mt-3 border-t border-line pt-3" aria-label="Quick actions">
            <li>
              <button type="button" data-row class="row tactile" @click="quick('deck')">
                <span>Toggle Lo-Fi Deck</span>
              </button>
            </li>
            <li>
              <button type="button" data-row class="row tactile" :aria-pressed="isLight" @click="quick('theme')">
                <span>{{ isLight ? 'Switch to Dark theme' : 'Switch to Light theme' }}</span>
                <kbd class="data-text text-muted">{{ isLight ? 'Light on' : 'Dark on' }}</kbd>
              </button>
            </li>
            <li>
              <button type="button" data-row class="row tactile" aria-keyshortcuts="Shift+D" @click="quick('telemetry')">
                <span>Toggle Craft Telemetry HUD</span>
                <kbd class="data-text text-muted">Shift + D</kbd>
              </button>
            </li>
          </ul>
          <ul class="mt-3 border-t border-line pt-3" aria-label="Direct links">
            <li v-for="link in links" :key="link.label">
              <a data-row class="row tactile" :href="link.href" :target="link.href.startsWith('http') ? '_blank' : undefined" rel="noopener noreferrer">
                <span>{{ link.label }}</span>
                <span class="data-text text-muted truncate">{{ link.hint }}</span>
              </a>
            </li>
          </ul>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </header>
</template>

<style scoped>
.island {
  --sheen-x: 50%;
  --sheen-y: 0px;
  position: relative;
  max-width: 76rem;
  min-height: 4rem;
  padding: 0.5rem 0.6rem;
  border: 1px solid color-mix(in srgb, var(--ds-text) 12%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--ds-surface-elevated) 62%, transparent);
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  box-shadow: 0 10px 30px color-mix(in srgb, var(--ds-surface) 60%, transparent);
  transition:
    max-width 520ms var(--ease-out-quint),
    min-height 520ms var(--ease-out-quint),
    padding 520ms var(--ease-out-quint),
    background-color 320ms var(--ease-out-quint);
}
.island.is-condensed {
  min-height: 3.5rem;
  padding: 0.3rem 0.4rem;
  background: color-mix(in srgb, var(--ds-surface) 80%, transparent);
}
@media (min-width: 64rem) {
  .island.is-condensed { max-width: 63rem; }
}
/* specular hairline that follows the cursor */
.island::after {
  content: '';
  position: absolute;
  inset: -1px;
  border-radius: inherit;
  padding: 1px;
  background: radial-gradient(180px circle at var(--sheen-x) var(--sheen-y), color-mix(in srgb, var(--ds-text) 75%, transparent), transparent 70%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
  opacity: 0;
  pointer-events: none;
  transition: opacity 240ms var(--ease-out-quint);
}
.island:hover::after { opacity: 1; }

.badge { min-height: 2.75rem; padding-right: 0.4rem; border-radius: 999px; }
.cat-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.cat-avatar .cat-hover { opacity: 0; scale: 0.92; }
.badge:hover .cat-hover, .badge:focus-visible .cat-hover, .cat-avatar:hover .cat-hover { opacity: 1; scale: 1; }
.cat-avatar::before { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; border-radius: inherit; opacity: 0; box-shadow: inset 0 0 10px color-mix(in srgb, var(--ds-particle-gold) 55%, transparent); }
.cat-avatar::after { content: ''; position: absolute; inset: 0; z-index: 2; pointer-events: none; border-radius: inherit; opacity: 0; background: linear-gradient(115deg, transparent 35%, color-mix(in srgb, var(--ds-particle-gold) 70%, white) 50%, transparent 65%); background-size: 250% 100%; background-position: 130% 0; mix-blend-mode: soft-light; }
.badge:is(:hover, :focus-visible) .cat-avatar { box-shadow: 0 0 0 1px var(--ds-particle-gold), 0 0 12px color-mix(in srgb, var(--ds-particle-gold) 45%, transparent); }
.badge:is(:hover, :focus-visible) .cat-avatar::before { opacity: 1; }
@media (prefers-reduced-motion: no-preference) {
  .cat-avatar img { transition: opacity 260ms var(--ease-out-quint), scale 260ms var(--ease-out-quint); }
  .cat-avatar { transition: transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 260ms var(--ease-out-quint); }
  .cat-avatar::before { transition: opacity 260ms var(--ease-out-quint); }
  .badge:is(:hover, :focus-visible) .cat-avatar { transform: translateY(-2px) scale(1.08); animation: cat-wiggle 640ms ease-in-out 1; }
  .badge:is(:hover, :focus-visible) .cat-avatar::after { opacity: 1; animation: cat-sheen 760ms ease-out 1 forwards; }
}
@keyframes cat-wiggle { 0% { rotate: 0deg; } 25% { rotate: -4deg; } 55% { rotate: 4deg; } 80% { rotate: -2deg; } 100% { rotate: 0deg; } }
@keyframes cat-sheen { from { background-position: 130% 0; } to { background-position: -30% 0; } }
.numeral { min-width: 2.2em; text-align: left; color: var(--ds-text); }

.marker {
  top: 0.25rem;
  bottom: 0.25rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--ds-accent) 70%, transparent);
  background: color-mix(in srgb, var(--ds-accent) 16%, transparent);
  transition: transform 520ms var(--ease-out-quint), width 520ms var(--ease-out-quint);
}
.link {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 2.75rem;
  padding: 0 0.7rem;
  border-radius: 999px;
  font-size: 0.85rem;
  white-space: nowrap;
  color: var(--ds-text-muted);
  transition: color 180ms var(--ease-out-quint), translate 320ms var(--ease-out-quint), scale 160ms var(--ease-out-quint), background-position 480ms var(--ease-out-quint);
}
.link:hover,
.link.is-active { color: var(--ds-text); }
.roll { display: block; height: 1.4em; line-height: 1.4; overflow: clip; }
.roll > span { display: block; transition: transform 360ms var(--ease-out-quint); }
.link:hover .roll > span,
.link:focus-visible .roll > span { transform: translateY(-100%); }

/* fully collapsed while silent, so no idle dashes */
.header-wave {
  display: flex;
  width: 0;
  min-height: 2.75rem;
  margin-right: -0.75rem;
  align-items: center;
  overflow: hidden;
  visibility: hidden;
  opacity: 0;
  border-radius: 999px;
  transition:
    width 520ms cubic-bezier(0.16, 1, 0.3, 1),
    margin 520ms cubic-bezier(0.16, 1, 0.3, 1),
    opacity 240ms var(--ease-out-quint),
    visibility 0s 520ms;
}
.header-wave.is-live {
  width: 4.5rem;
  margin-right: 0;
  visibility: visible;
  opacity: 1;
  transition-delay: 0s;
}
.header-wave :deep(canvas) { width: 4.5rem; height: 1.5rem; flex: none; }
@media (min-width: 48rem) {
  .header-wave.is-live,
  .header-wave :deep(canvas) { width: 7.5rem; }
}
.audio {
  display: grid;
  width: 2.75rem;
  height: 2.75rem;
  flex: none;
  place-items: center;
  border: 1px solid var(--ds-text-muted);
  border-radius: 50%;
  color: var(--ds-text);
}
.audio svg { width: 1rem; height: 1rem; fill: currentcolor; }
.audio:hover { border-color: var(--ds-accent); color: var(--ds-accent); }
/* scoped display beats the md:hidden utility */
@media (min-width: 48rem) { .audio { display: none; } }
@media (min-width: 64rem) and (max-width: 71.9375rem) {
  .link { padding: 0 0.45rem; }
}

.trigger {
  display: inline-flex;
  min-height: 2.75rem;
  align-items: center;
  gap: 0.5rem;
  padding: 0 0.9rem;
  border: 1px solid var(--ds-text-muted);
  border-radius: 999px;
  font-size: 0.85rem;
  font-weight: 600;
  white-space: nowrap;
  color: var(--ds-text);
}
.trigger:hover { border-color: var(--ds-accent); }

/* directional sheen */
.link, .trigger, .row {
  background-image: linear-gradient(105deg, transparent 38%, color-mix(in srgb, var(--ds-accent) 22%, transparent) 50%, transparent 62%);
  background-size: 260% 100%;
  background-position: 100% 0;
  background-repeat: no-repeat;
}
.trigger { transition: background-position 480ms var(--ease-out-quint), border-color 180ms var(--ease-out-quint), translate 180ms var(--ease-out-quint), scale 160ms var(--ease-out-quint); }
.row { transition: background-position 480ms var(--ease-out-quint), scale 160ms var(--ease-out-quint); }
.link:hover, .trigger:hover, .row:hover { background-position: 0 0; }
.trigger:hover { translate: 0 -1px; }
.link::after {
  content: '';
  position: absolute;
  right: 0.7rem;
  bottom: 0.45rem;
  left: 0.7rem;
  height: 1px;
  background: var(--ds-accent);
  scale: 0 1;
  transform-origin: right;
  transition: scale 280ms var(--ease-out-quint);
}
.link:hover::after, .link:focus-visible::after { scale: 1 1; transform-origin: left; }

.overlay {
  background: color-mix(in srgb, var(--ds-surface) 62%, transparent);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}
.palette {
  top: 0.75rem;
  left: 0.75rem;
  right: 0.75rem;
  max-height: calc(100dvh - 1.5rem);
  padding: 1rem;
  border: 1px solid color-mix(in srgb, var(--ds-text) 14%, transparent);
  border-radius: 20px;
  background: color-mix(in srgb, var(--ds-surface-elevated) 88%, transparent);
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
}
@media (prefers-reduced-motion: no-preference) {
  .palette[data-state='open'] { animation: drop 320ms var(--ease-out-quint); }
}
@keyframes drop {
  from { opacity: 0; translate: 0 -0.75rem; }
}
@media (min-width: 64rem) {
  .palette { top: 12dvh; left: 0; right: 0; width: 32rem; max-height: 80dvh; margin-inline: auto; }
}

.row {
  display: flex;
  width: 100%;
  min-height: 2.75rem;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0 0.75rem;
  border-radius: 10px;
  color: var(--ds-text);
}
.row:hover,
.row:focus-visible { background: var(--ds-surface-interactive); }
.row.is-active { color: var(--ds-accent); }

/* ── hover pass: Dark Continuum V2 ── */
.island { transition-property: max-width, min-height, padding, background-color, border-color, box-shadow; }
.island:hover { border-color: color-mix(in srgb, var(--ds-accent) 38%, transparent); box-shadow: 0 10px 30px color-mix(in srgb, var(--ds-surface) 60%, transparent), inset 0 0 22px -12px var(--ds-particle-gold); }
.badge { transition: border-color 200ms var(--ease-out-quint), box-shadow 240ms var(--ease-out-quint), background-color 200ms var(--ease-out-quint); }
.badge:is(:hover, :focus-visible) { background: color-mix(in srgb, var(--ds-accent) 10%, transparent); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-accent) 45%, transparent); }
.badge:is(:hover, :focus-visible) .cat-avatar { box-shadow: 0 0 0 1px var(--ds-particle-gold); }
.cat-avatar { transition: box-shadow 220ms var(--ease-out-quint); }
.numeral { transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.badge:is(:hover, :focus-visible) .numeral { color: var(--ds-particle-gold); text-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 55%, transparent); }
.link:focus-visible, .link.is-active:hover { color: var(--ds-text); }
.link:hover { text-shadow: 0 0 12px color-mix(in srgb, var(--ds-accent) 35%, transparent); }
.header-wave { transition-property: width, margin, opacity, visibility, filter; }
.header-wave.is-live:is(:hover, :focus-visible) { filter: drop-shadow(0 0 6px var(--ds-accent)) brightness(1.2); }
.audio { transition: border-color 180ms var(--ease-out-quint), color 180ms var(--ease-out-quint), box-shadow 220ms var(--ease-out-quint); }
.audio:is(:hover, :focus-visible) { border-color: var(--ds-accent); color: var(--ds-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ds-accent) 18%, transparent); }
.trigger:focus-visible { border-color: var(--ds-accent); background-position: 0 0; }
.trigger:hover { box-shadow: inset 0 -2px 0 var(--ds-accent); }
.trigger kbd { transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.trigger:is(:hover, :focus-visible) kbd, .row:is(:hover, :focus-visible) kbd { color: var(--ds-particle-gold); text-shadow: 0 0 8px color-mix(in srgb, var(--ds-particle-gold) 50%, transparent); }
.row { position: relative; transition: background-position 480ms var(--ease-out-quint), scale 160ms var(--ease-out-quint), background-color 180ms var(--ease-out-quint), color 180ms var(--ease-out-quint); }
.row::before {
  content: '';
  position: absolute;
  top: 0.55rem;
  bottom: 0.55rem;
  left: 0;
  width: 2px;
  background: linear-gradient(var(--ds-accent), var(--ds-particle-gold));
  transform: scaleY(0);
  transform-origin: bottom;
  transition: transform 320ms var(--ease-out-expo);
}
.row:is(:hover, :focus-visible)::before { transform: scaleY(1); }
.row:focus-visible { background-position: 0 0; }
.row:is(:hover, :focus-visible) > .data-text { color: var(--ds-text); }
.row > .data-text { transition: color 180ms var(--ease-out-quint); }
@media (prefers-reduced-motion: reduce) {
  .row::before { transition: none; }
}
/* ── Fire / Ice theme toggle ── */
.theme-toggle {
  display: inline-flex;
  min-height: 2.75rem;
  min-width: 2.75rem;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 0.7rem;
  border: 1px solid var(--ds-text-muted);
  border-radius: 999px;
  color: var(--ds-text);
  transition: border-color 180ms var(--ease-out-quint), box-shadow 220ms var(--ease-out-quint), translate 180ms var(--ease-out-quint), scale 160ms var(--ease-out-quint), background-color 200ms var(--ease-out-quint);
}
.theme-toggle:is(:hover, :focus-visible) {
  border-color: var(--ds-accent);
  background: color-mix(in srgb, var(--ds-accent) 10%, transparent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ds-accent) 18%, transparent);
}
.theme-icon-wrap { position: relative; display: inline-grid; place-items: center; width: 1.05rem; height: 1.05rem; }
.glyph { grid-area: 1 / 1; width: 100%; height: 100%; transform-origin: 50% 70%; opacity: 0; scale: 0.35; rotate: 120deg; filter: blur(2px); transition: opacity 420ms cubic-bezier(0.34, 1.4, 0.64, 1), scale 420ms cubic-bezier(0.34, 1.4, 0.64, 1), rotate 420ms cubic-bezier(0.34, 1.4, 0.64, 1), filter 420ms cubic-bezier(0.34, 1.4, 0.64, 1); }
.flame { fill: var(--ds-accent); opacity: 1; scale: 1; rotate: 0deg; filter: blur(0); }
.flake { fill: none; stroke: var(--ds-accent); stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; transform-origin: 50% 50%; }
.theme-toggle.is-ice .flame { opacity: 0; scale: 0.35; rotate: -120deg; filter: blur(2px); }
.theme-toggle.is-ice .flake { opacity: 1; scale: 1; rotate: 0deg; filter: blur(0); }
.theme-toggle:is(:hover, :focus-visible):not(.is-ice) .flame { animation: flame-sway 1100ms ease-in-out infinite; }
.theme-toggle.is-ice:is(:hover, :focus-visible) .flake { animation: flake-spin 2400ms cubic-bezier(0.45, 0.05, 0.25, 1) infinite; }
.theme-name { display: none; color: var(--ds-text-muted); transition: color 180ms var(--ease-out-quint); }
.theme-toggle:is(:hover, :focus-visible) .theme-name { color: var(--ds-text); }
@media (min-width: 64rem) { .theme-name { display: inline; } }
@keyframes flame-sway {
  0%, 100% { transform: scaleY(1) skewX(0deg) rotate(0deg); filter: blur(0) drop-shadow(0 0 2px rgb(255 140 40 / 0.5)); }
  25% { transform: scaleY(1.1) skewX(-5deg) rotate(-3deg); filter: blur(0) drop-shadow(0 0 5px rgb(255 160 50 / 0.85)); }
  50% { transform: scaleY(0.94) skewX(3deg) rotate(2deg); filter: blur(0) drop-shadow(0 0 3px rgb(255 120 30 / 0.55)); }
  75% { transform: scaleY(1.07) skewX(5deg) rotate(3deg); filter: blur(0) drop-shadow(0 0 6px rgb(255 170 60 / 0.9)); }
}
@keyframes flake-spin {
  0% { transform: rotate(0deg); filter: blur(0) drop-shadow(0 0 1px rgb(170 220 255 / 0.4)); }
  50% { transform: rotate(180deg); filter: blur(0) drop-shadow(0 0 6px rgb(190 235 255 / 0.95)); }
  100% { transform: rotate(360deg); filter: blur(0) drop-shadow(0 0 1px rgb(170 220 255 / 0.4)); }
}
@media (prefers-reduced-motion: reduce) {
  .glyph { transition: opacity 1ms; rotate: none !important; scale: none !important; filter: none !important; }
  .theme-toggle .glyph { animation: none !important; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .island {
  border-color: color-mix(in srgb, var(--ds-border) 90%, white);
  background: var(--ds-glass);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  box-shadow: var(--ds-shadow-soft), inset 0 1px 0 var(--ds-sheen);
}
:root[data-theme='light'] .island.is-condensed { background: var(--ds-glass-strong); }
:root[data-theme='light'] .island:hover {
  border-color: color-mix(in srgb, var(--ds-accent) 38%, var(--ds-border));
  box-shadow: var(--ds-shadow-soft), inset 0 1px 0 var(--ds-sheen), inset 0 0 22px -12px var(--ds-frost-glint);
}
:root[data-theme='light'] .island::after {
  background: radial-gradient(180px circle at var(--sheen-x) var(--sheen-y), color-mix(in srgb, var(--ds-frost-glint) 80%, transparent), transparent 70%);
}
:root[data-theme='light'] :is(.trigger, .audio, .theme-toggle) { border-color: var(--ds-border); background-color: var(--ds-surface-elevated); }
:root[data-theme='light'] :is(.trigger, .audio, .theme-toggle):is(:hover, :focus-visible) { border-color: var(--ds-accent); background-color: var(--ds-surface-interactive); }
:root[data-theme='light'] .link:hover { text-shadow: none; }
:root[data-theme='light'] .header-wave.is-live:is(:hover, :focus-visible) { filter: drop-shadow(0 0 6px var(--ds-frost-glint)); }
:root[data-theme='light'] .cat-avatar::after { background: linear-gradient(115deg, transparent 35%, rgb(255 255 255 / 0.85) 50%, transparent 65%); background-size: 250% 100%; background-position: 130% 0; }
:root[data-theme='light'] .badge:is(:hover, :focus-visible) .numeral { text-shadow: none; }
:root[data-theme='light'] .trigger:is(:hover, :focus-visible) kbd,
:root[data-theme='light'] .row:is(:hover, :focus-visible) kbd { text-shadow: none; }
:root[data-theme='light'] .overlay { background: var(--ds-scrim); }
:root[data-theme='light'] .palette {
  border-color: var(--ds-border);
  background: var(--ds-glass-strong);
  backdrop-filter: blur(22px) saturate(180%);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  box-shadow: var(--ds-shadow-lift), inset 0 1px 0 var(--ds-sheen);
}
:root[data-theme='light'] .row::before { background: linear-gradient(var(--ds-accent), var(--ds-frost-glint)); }

/* ── Fire: molten lava ring ── */
:root:not([data-theme='light']) .lava-ring {
  stroke: url(#nav-lava-ring);
  filter: drop-shadow(0 0 4px rgb(255 105 33 / 0.8));
}

:root:not([data-theme='light']) .island:hover {
  border-color: rgb(240 96 25 / 0.7);
  box-shadow: 0 10px 30px color-mix(in srgb, var(--ds-surface) 60%, transparent), 0 0 14px rgb(255 105 33 / 0.4), inset 0 0 22px -12px #ffc355;
}
:root:not([data-theme='light']) :is(.trigger, .audio):is(:hover, :focus-visible) {
  border-color: #f06019;
  color: #ffe5a4;
  box-shadow: 0 0 12px rgb(255 105 33 / 0.55), inset 0 0 12px -6px #ffc355;
}
:root:not([data-theme='light']) .badge:is(:hover, :focus-visible) { box-shadow: 0 0 0 1px #f06019, 0 0 12px rgb(255 105 33 / 0.5); }
:root:not([data-theme='light']) .link::after { background: linear-gradient(90deg, #86152b, #f06019, #ffc355); box-shadow: 0 0 8px rgb(255 105 33 / 0.8); }

/* Ice: directional-bevel glass */
:root[data-theme='light'] .island {
  isolation: isolate;
  background: var(--ds-ice-glass-bg, var(--ds-glass));
  border: 1px solid var(--ds-ice-border, var(--ds-border));
  border-top-color: var(--ds-ice-border-top, var(--ds-ice-border, var(--ds-border)));
  border-left-color: var(--ds-ice-border-left, var(--ds-ice-border, var(--ds-border)));
  box-shadow: var(--ds-ice-glass-shadow, var(--ds-shadow-soft));
  backdrop-filter: var(--ds-ice-filter, blur(20px) saturate(180%));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(20px) saturate(180%));
}
:root[data-theme='light'] .island:hover { box-shadow: var(--ds-ice-glass-shadow-hover, var(--ds-ice-glass-shadow, var(--ds-shadow-soft))); border-color: var(--ds-accent); }
:root[data-theme='light'] :is(.trigger, .audio, .theme-toggle) {
  border-top-color: var(--ds-ice-border-top, var(--ds-border));
  border-left-color: var(--ds-ice-border-left, var(--ds-border));
}
</style>
