<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { getViewportSize, registerTickerCallback, scrollToAct, useContinuumState } from '@/composables/useMasterTicker'
import { initSectionTransitions } from '@/composables/useSectionTransitions'
import { ACTS, PORTRAITS, PROFILE } from '@/data/portfolio'
import GhostWordmark from './GhostWordmark.vue'
import { vMagnetic } from './magnetic'

const props = withDefaults(defineProps<{ isLoopClone?: boolean }>(), { isLoopClone: false })

const state = useContinuumState()
const portrait = PORTRAITS.standing
const stage = ref<HTMLElement | null>(null)
const firstWord = ref<HTMLElement | null>(null)
const secondWord = ref<HTMLElement | null>(null)
const figure = ref<HTMLElement | null>(null)
const ghost = ref<HTMLElement | null>(null)
const titleAnchor = ref<HTMLElement | null>(null)
const topBar = ref<HTMLElement | null>(null)
const bottomBar = ref<HTMLElement | null>(null)
const copy = ref<HTMLElement | null>(null)
const risen = ref(props.isLoopClone)
let lensX = 0
let lensY = 0
let lensR = 0
let intro = 0
let unregister: (() => void) | null = null
let stopTransitions: (() => void) | null = null
let resizeObserver: ResizeObserver | null = null
const colorReady = ref(false)

// Cached layout geometry relative to .stage (measured on mount/resize/fonts-ready, never per frame)
let secDocTop = 0
let secHeight = 0
let stageH = 0
let anchorRelLeft = 0
let anchorRelTop = 0
let wordRelLeft = 0
let wordRelTop = 0
let wordWidth = 0
let wordHeight = 0
let boxRelLeft = 0
let boxRelTop = 0
let boxRelRight = 0
let upperRel = 0
let lowerRel = 0
let w1 = 0
let h1 = 0
let w2 = 0
let h2 = 0
let measured = false

let lastScrollY = Number.NaN
let lastPx = Number.NaN
let lastPy = Number.NaN
let lastActive = false
let lastDepth = Number.NaN
let lastLensR = Number.NaN
let lastLensX = Number.NaN
let lastLensY = Number.NaN
let lastCopyY = Number.NaN
let lastCopyOpacity = Number.NaN
let lastCopyInert: boolean | null = null
let lastFirstTf = ''
let lastSecondTf = ''

function measureLayout() {
  if (props.isLoopClone || !stage.value || !ghost.value || !figure.value || !titleAnchor.value || !firstWord.value || !secondWord.value || !topBar.value || !bottomBar.value) return
  const sec = stage.value.parentElement
  const sy = window.scrollY
  if (sec) {
    const sr = sec.getBoundingClientRect()
    secDocTop = sr.top + sy
    secHeight = sr.height
  }
  const st = stage.value.getBoundingClientRect()
  stageH = st.height
  const ar = titleAnchor.value.getBoundingClientRect()
  anchorRelLeft = ar.left - st.left
  anchorRelTop = ar.top - st.top
  const wr = ghost.value.getBoundingClientRect()
  wordRelLeft = wr.left - st.left
  wordRelTop = wr.top - st.top
  wordWidth = wr.width
  wordHeight = wr.height
  const br = figure.value.getBoundingClientRect()
  boxRelLeft = br.left - st.left
  boxRelTop = br.top - st.top
  boxRelRight = br.right - st.left
  upperRel = topBar.value.getBoundingClientRect().top - st.top
  lowerRel = bottomBar.value.getBoundingClientRect().bottom - st.top
  w1 = firstWord.value.offsetWidth
  h1 = firstWord.value.offsetHeight
  w2 = secondWord.value.offsetWidth
  h2 = secondWord.value.offsetHeight
  measured = true
  lastScrollY = Number.NaN
}

const foley = (detail: 'tick' | 'detent') => window.dispatchEvent(new CustomEvent('continuum:foley', { detail }))
function go(act: 'work' | 'contact') {
  foley('detent')
  scrollToAct(act)
}

const clamp = (n: number) => Math.max(0, Math.min(1, n))

function frame(_time: number, deltaMs: number) {
  if (props.isLoopClone || !stage.value || !ghost.value || !figure.value || !titleAnchor.value || !firstWord.value || !secondWord.value) return
  if (!measured) measureLayout()
  const { width: vw, height: vh } = getViewportSize()
  const scrollY = state.rawScrollY
  // Sticky stage viewport top computed without getBoundingClientRect()
  const stageTop = Math.max(secDocTop - scrollY, Math.min(0, secDocTop + secHeight - vh - scrollY))
  const offscreen = stageTop + stageH <= 0 || stageTop >= vh
  if (offscreen) return

  const active = !state.isReducedMotion && !state.isCoarsePointer && state.pointer.active
  const { x, y } = state.pointer
  const scrollMoved = scrollY !== lastScrollY
  const pointerMoved = x !== lastPx || y !== lastPy || active !== lastActive
  const lensSettled = (!active && lensR < 0.05) || (active && Math.abs(lensR - 150) < 0.05 && Math.abs(x - (boxRelLeft + lensX)) < 0.2 && Math.abs(y - (stageTop + boxRelTop + lensY)) < 0.2)
  if (!scrollMoved && !pointerMoved && lensSettled) return

  lastScrollY = scrollY
  lastPx = x
  lastPy = y
  lastActive = active

  const depth = state.isReducedMotion ? 0 : clamp(scrollY / (0.55 * vh))
  const e = depth * depth * (3 - 2 * depth)
  const ease = 1 - Math.exp(-deltaMs / 85)
  const wordLeft = wordRelLeft
  const wordTop = stageTop + wordRelTop
  const cx = wordLeft + wordWidth / 2
  const cy = wordTop + wordHeight / 2

  const person = figure.value
  const boxLeft = boxRelLeft
  const boxTop = stageTop + boxRelTop
  const upper = stageTop + upperRel
  const lower = stageTop + lowerRel
  const hover = active && lower - upper > 2 && x >= boxLeft && x <= boxRelRight && y >= upper && y <= lower
  if (hover) {
    if (!colorReady.value) colorReady.value = true
    const follow = lensR < 0.1 ? 1 : ease
    lensX += (x - boxLeft - lensX) * follow
    lensY += (y - boxTop - lensY) * follow
  }
  lensR += ((hover ? 150 : 0) - lensR) * ease
  if (lensR < 0.05 && !hover) lensR = 0
  const lr = Math.round(lensR * 100) / 100
  const lx = Math.round(lensX * 100) / 100
  const ly = Math.round(lensY * 100) / 100
  if (lr !== lastLensR) { lastLensR = lr; person.style.setProperty('--lens-r', `${lr}px`) }
  if (lx !== lastLensX) { lastLensX = lx; person.style.setProperty('--lens-x', `${lx}px`) }
  if (ly !== lastLensY) { lastLensY = ly; person.style.setProperty('--lens-y', `${ly}px`) }
  if (e !== lastDepth) {
    lastDepth = e
    person.style.setProperty('--depth', String(e))
    person.style.setProperty('--bar-strength', String(1 - clamp((e - 0.78) / 0.22)))
  }
  // stacked rest pose -> one centered line over the ghost word
  const first = firstWord.value
  const second = secondWord.value
  const gap = Math.max(18, w1 * 0.08)
  const totalW = w1 + gap + w2
  const endScale = Math.min(0.86, (vw * 0.88) / Math.max(1, totalW))
  const curScale = 1 + (endScale - 1) * e
  const anchorLeft = anchorRelLeft
  const anchorTop = stageTop + anchorRelTop
  const lineLeft = cx - (totalW * endScale) / 2
  const firstX = lineLeft - anchorLeft
  const firstY = cy - (h1 * endScale) / 2 - anchorTop
  const secondX = lineLeft + (w1 + gap) * endScale - anchorLeft
  const secondY = cy - (h2 * endScale) / 2 - (anchorTop + h1)
  const tf1 = `translate3d(${(firstX * e).toFixed(2)}px, ${(firstY * e).toFixed(2)}px, 0) scale(${curScale.toFixed(4)})`
  const tf2 = `translate3d(${(secondX * e).toFixed(2)}px, ${(secondY * e).toFixed(2)}px, 0) scale(${curScale.toFixed(4)})`
  if (tf1 !== lastFirstTf) { lastFirstTf = tf1; first.style.transform = tf1 }
  if (tf2 !== lastSecondTf) { lastSecondTf = tf2; second.style.transform = tf2 }
  const copyY = Math.round(e * 2400) / 100
  if (copyY !== lastCopyY) { lastCopyY = copyY; copy.value!.style.translate = `0 ${copyY}px` }
  const copyOp = Math.round((1 - e) * 1000) / 1000
  if (copyOp !== lastCopyOpacity) { lastCopyOpacity = copyOp; copy.value!.style.setProperty('--copy-opacity', String(copyOp)) }
  const copyInert = e > 0.99
  if (copyInert !== lastCopyInert) { lastCopyInert = copyInert; copy.value!.inert = copyInert }
}

function reveal() {
  risen.value = true
  window.clearTimeout(intro)
}

onMounted(() => {
  if (props.isLoopClone) return
  measureLayout()
  void document.fonts?.ready.then(measureLayout)
  resizeObserver = new ResizeObserver(measureLayout)
  if (stage.value) resizeObserver.observe(stage.value)
  window.addEventListener('resize', measureLayout, { passive: true })
  unregister = registerTickerCallback(frame)
  stopTransitions = initSectionTransitions()
  if (state.isReducedMotion || ['entering', 'done'].includes(document.documentElement.dataset.introPhase ?? '')) reveal()
  else {
    window.addEventListener('continuum:intro-ready', reveal, { once: true })
    intro = window.setTimeout(reveal, 4200)
  }
})
onUnmounted(() => {
  unregister?.()
  stopTransitions?.()
  resizeObserver?.disconnect()
  window.removeEventListener('resize', measureLayout)
  window.removeEventListener('continuum:intro-ready', reveal)
  window.clearTimeout(intro)
})
</script>

<template>
  <component
    :is="isLoopClone ? 'div' : 'section'"
    :id="isLoopClone ? undefined : 'hero'"
    :data-act="isLoopClone ? undefined : 'hero'"
    class="relative z-10"
    :class="{ 'h-dvh overflow-hidden': isLoopClone, 'is-clone': isLoopClone }"
    :style="isLoopClone ? undefined : { minHeight: '155dvh' }"
  >
    <div ref="stage" class="stage flex flex-col" :class="{ ready: risen }">
      <div ref="ghost" class="ghost font-display pointer-events-none absolute select-none" aria-hidden="true">
        <GhostWordmark :is-loop-clone="isLoopClone" />
      </div>
      <div class="glow pointer-events-none absolute" />
      <div ref="figure" class="figure portrait-aperture pointer-events-none absolute">
        <div class="window">
          <img :src="portrait.webp" :alt="isLoopClone ? '' : portrait.alt" class="cutout" decoding="async" fetchpriority="high" draggable="false" />
          <img v-if="!isLoopClone && colorReady" :src="portrait.color" alt="" class="cutout color" loading="lazy" decoding="async" fetchpriority="low" draggable="false" />
        </div>
        <span ref="topBar" class="bar bar-top" />
        <span ref="bottomBar" class="bar bar-bottom" />
      </div>

      <div class="title-layer relative w-fit mx-5 mt-24 ml-10 lg:mt-28 lg:ml-20">
        <div ref="titleAnchor">
          <div class="title">
            <component :is="isLoopClone ? 'p' : 'h1'" class="name name-stack font-display" aria-label="AALIYAN AMJAD">
              <span ref="firstWord" class="word"><RippleHeading tag="span" :inactive="isLoopClone" text="AALIYAN" :radius="220" /></span>
              <span ref="secondWord" class="word"><RippleHeading tag="span" :inactive="isLoopClone" text="AMJAD" :radius="220" /></span>
           </component>
          </div>
        </div>
      </div>

      <div ref="copy" class="copy relative mt-auto grid gap-4 px-5 pb-24 pl-10 lg:grid-cols-[minmax(0,26rem)_auto] lg:items-end lg:justify-start lg:gap-12 lg:pl-20">
        <div class="copy-block hover-rail max-lg:pr-16">
          <p class="copy-line font-display text-xl leading-snug text-ink lg:text-2xl">You can select the text as the scene moves.</p>
          <p class="copy-line mt-2 text-sm text-ink">{{ PROFILE.standing }}</p>
          <p class="copy-line text-sm text-muted">{{ PROFILE.role }}</p>
        </div>
        <div class="flex flex-col items-start gap-3">
          <div class="flex flex-wrap gap-3">
            <component
              :is="isLoopClone ? 'span' : 'button'"
              v-magnetic
              :type="isLoopClone ? undefined : 'button'"
              :tabindex="isLoopClone ? -1 : undefined"
              class="cta primary btn-kinetic"
              @pointerenter="foley('tick')"
              @click="go('work')"
            ><span class="btn-slot"><span>Explore Work</span></span></component>
            <component
              :is="isLoopClone ? 'span' : 'button'"
              v-magnetic
              :type="isLoopClone ? undefined : 'button'"
              :tabindex="isLoopClone ? -1 : undefined"
              class="cta secondary btn-kinetic"
              @pointerenter="foley('tick')"
              @click="go('contact')"
            ><span class="btn-slot"><span>Get in Touch</span></span></component>
          </div>
          <p class="cue hover-mono-pop data-text text-muted" aria-hidden="true">Scroll / {{ ACTS.length }} acts</p>
        </div>
      </div>
    </div>
 </component>
</template>

<style scoped>
.name {
  width: min-content;
  font-size: clamp(3.6rem, 11vw, 9.8rem);
  line-height: 0.94;
  letter-spacing: -0.03em;
  color: var(--ds-text);
  text-shadow: 0 0 24px var(--ds-surface);
}
.name-stack { display: flex; flex-direction: column; align-items: flex-start; width: fit-content; }
.word { display: inline-block; transform-origin: top left; will-change: transform; }
.stage { position: sticky; top: 0; height: 100dvh; overflow: clip; isolation: isolate; }
.ghost, .title, .figure, .copy {
  --enter: cubic-bezier(0.16, 1, 0.3, 1);
  opacity: 0;
  transition: transform 800ms var(--enter) var(--delay, 0ms), opacity 600ms var(--enter) var(--delay, 0ms);
}
.ghost {
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
}
.title { --delay: 120ms; transform: translateX(-72px); }
.copy { --delay: 320ms; transform: translateY(40px); }
@property --hero-open {
  syntax: "<number>";
  inherits: true;
  initial-value: 0;
}
.figure {
  --delay: 180ms;
  --hero-open: 0;
  /* full body on load, closes into the top bar as the hero scrolls */
  --inset: calc(100% * (1 - var(--hero-open) * (1 - var(--depth, 0))));
  z-index: 2;
  right: 2vw;
  bottom: 3dvh;
  height: 76dvh;
  max-width: 74vw;
  aspect-ratio: 490 / 900;
  transform: translateX(120px);
  transition: transform 800ms var(--enter) var(--delay), opacity 600ms var(--enter) var(--delay),
    --hero-open 780ms var(--enter);
}
.ready .ghost { opacity: 1; transform: none; }
.ready :is(.title, .figure, .copy) { opacity: 1; transform: none; }
.copy { filter: opacity(var(--copy-opacity, 1)); z-index: 3; }
.title-layer { z-index: 3; }
.ready .figure { --hero-open: 1; }
.window {
  position: absolute; inset: 0; clip-path: inset(0 0 var(--inset));
  opacity: calc(1 - var(--depth, 0) * var(--depth, 0) * 0.9);
}
.cutout {
  position: absolute; inset: 0; width: 100%; height: 100%;
  object-fit: cover; object-position: top;
}
.color {
  --lens: radial-gradient(circle var(--lens-r, 0px) at var(--lens-x, 50%) var(--lens-y, 50%), #000 0%, #000 56%, transparent 100%);
  -webkit-mask-image: var(--lens);
  mask-image: var(--lens);
}
.bar {
  position: absolute; left: 0; right: 0; height: 1px;
  background: var(--ds-text);
  border-inline: 8px solid var(--ds-accent);
  opacity: var(--bar-strength, 1);
  transform: scaleX(calc(0.84 + 0.16 * var(--bar-strength, 1)));
}
.bar-top { top: 0; }
.bar-bottom { bottom: var(--inset); }
.is-clone :is(.ghost, .title, .figure, .copy) { transition: none; }
@media (prefers-reduced-motion: reduce) {
  .stage :is(.ghost, .title, .figure, .copy) { transition: none; transform: none; opacity: 1; }
  .figure, .ready .figure { --hero-open: 1; --inset: 0%; }
  .cue { display: none; }
}
.glow {
  z-index: 1;
  right: -30vw;
  top: 12dvh;
  width: 100vw;
  height: 52dvh;
  background: radial-gradient(
    closest-side,
    color-mix(in srgb, var(--ds-accent) 22%, transparent),
    color-mix(in srgb, var(--ds-particle-gold) 9%, transparent) 50%,
    transparent
  );
}
@media (min-width: 64rem) {
  .figure { right: 4vw; height: 89dvh; }
  .glow { right: -9vw; top: 0; width: 52vw; height: 68dvh; }
}

.cta {
  display: inline-flex;
  min-height: 2.9rem;
  align-items: center;
  padding: 0 1.25rem;
  border-radius: 2px;
  font-size: 0.95rem;
  font-weight: 600;
  border: 1px solid var(--ds-border);
}
.primary { --btn-fill: var(--ds-text); background: var(--ds-accent); border-color: var(--ds-accent); color: var(--ds-on-accent); }
.secondary {
  background: color-mix(in srgb, var(--ds-surface) 60%, transparent);
  color: var(--ds-text);
}
.secondary:is(:hover, :focus-visible) { color: var(--ds-on-accent); border-color: var(--ds-accent); }
.cue { opacity: clamp(0, calc(var(--copy-opacity, 1) * 4 - 3), 1); }

/* ── hover pass: Dark Continuum V2 ── */
.copy-line { transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.copy-line:hover { color: var(--ds-text); text-shadow: 0 0 14px color-mix(in srgb, var(--ds-accent) 30%, transparent); }
.copy-line.text-muted:hover { color: var(--ds-particle-gold); }
.copy-block { padding-left: 0; }
.cta:is(:hover, :focus-visible) { box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-accent) 45%, transparent), 0 8px 22px -12px var(--ds-accent); }
.cta { transition-property: translate, scale, color, border-color, box-shadow; }
.primary:is(:hover, :focus-visible) { color: var(--ds-surface); box-shadow: 0 0 0 1px var(--ds-particle-gold), 0 8px 22px -12px var(--ds-accent); }
.cta:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 3px; }

/* portrait plane: catches pointer for rim + sheen; lens math still reads the pointer state */
.window { pointer-events: auto; }
.window::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(105deg, transparent 38%, color-mix(in srgb, var(--ds-text) 10%, transparent) 50%, transparent 62%);
  translate: -120% 0;
  transition: translate 800ms var(--ease-out-expo);
}
.window:hover::after { translate: 120% 0; }
.bar { transition: filter 200ms var(--ease-out-quint), border-color 200ms var(--ease-out-quint); }
.figure:hover .bar { filter: brightness(1.3) drop-shadow(0 0 6px var(--ds-accent)); border-color: var(--ds-particle-gold); }
.title .word, .name { transition: text-shadow 240ms var(--ease-out-quint); }
.name:hover { text-shadow: 0 0 24px var(--ds-surface), 0 0 40px color-mix(in srgb, var(--ds-accent) 22%, transparent); }
@media (prefers-reduced-motion: reduce) {
  .window::after { display: none; }
}
@media (max-width: 47.99rem) {
  /* portrait starts below the two-line name */
  .figure { top: 15.5rem; bottom: 3dvh; height: auto; }
  .copy::before {
    content: '';
    position: absolute;
    inset: -4rem 0 0;
    z-index: -1;
    pointer-events: none;
    background: linear-gradient(to top, var(--ds-surface) 0%, color-mix(in srgb, var(--ds-surface) 92%, transparent) 75%, transparent 100%);
  }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .glow {
  background: radial-gradient(
    closest-side,
    color-mix(in srgb, var(--ds-frost-glint) 26%, transparent),
    color-mix(in srgb, var(--ds-accent) 8%, transparent) 55%,
    transparent
  );
}
:root[data-theme='light'] .name { text-shadow: 0 0 28px var(--ds-surface); }
:root[data-theme='light'] .name:hover { text-shadow: 0 0 28px var(--ds-surface), 0 0 40px color-mix(in srgb, var(--ds-frost-glint) 35%, transparent); }
:root[data-theme='light'] .secondary {
  background: var(--ds-glass);
  -webkit-backdrop-filter: blur(10px) saturate(160%);
  backdrop-filter: blur(10px) saturate(160%);
}
:root[data-theme='light'] .copy-line:hover { text-shadow: none; }
:root[data-theme='light'] .window::after { background: linear-gradient(105deg, transparent 38%, var(--ds-sheen) 50%, transparent 62%); }
:root[data-theme='light'] .figure:hover .bar { filter: drop-shadow(0 0 6px var(--ds-frost-glint)); }

:root[data-theme='light'] .secondary {
  isolation: isolate;
  background: var(--ds-ice-glass-control);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] .secondary:hover {
  box-shadow: var(--ds-ice-glass-shadow-hover);
}

:root:not([data-theme='light']) .secondary:hover,
:root:not([data-theme='light']) .primary:hover,
:root:not([data-theme='light']) .cta:hover {
  border-color: #ffc355 #f06019 #86152b #ffe5a4;
  box-shadow: inset 0 0 0 1px #f06019, 0 0 12px rgb(255 105 33 / 0.58);
}
</style>
