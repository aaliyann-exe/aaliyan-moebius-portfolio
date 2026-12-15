<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, scrollToAct, useContinuumState } from '@/composables/useMasterTicker'
import { initSectionTransitions } from '@/composables/useSectionTransitions'
import { ACTS, PORTRAITS, PROFILE } from '@/data/portfolio'
import { vMagnetic } from './magnetic'

const props = withDefaults(defineProps<{ isLoopClone?: boolean }>(), { isLoopClone: false })

const state = useContinuumState()
const portrait = PORTRAITS.standing
const host = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const firstWord = ref<HTMLElement | null>(null)
const secondWord = ref<HTMLElement | null>(null)
const figure = ref<HTMLElement | null>(null)
const ghost = ref<HTMLElement | null>(null)
const topBar = ref<HTMLElement | null>(null)
const bottomBar = ref<HTMLElement | null>(null)
const copy = ref<HTMLElement | null>(null)
const letters = [...'AALIYAN']
const proximity = letters.map(() => 0)
const offsetX = letters.map(() => 0)
const offsetY = letters.map(() => 0)
let wordTiltX = 0
let wordTiltY = 0
const risen = ref(props.isLoopClone)
let lensX = 0
let lensY = 0
let lensR = 0
let intro = 0
let unregister: (() => void) | null = null
let stopTransitions: (() => void) | null = null

const foley = (detail: 'tick' | 'detent') => window.dispatchEvent(new CustomEvent('continuum:foley', { detail }))
function go(act: 'work' | 'contact') {
  foley('detent')
  scrollToAct(act)
}

const clamp = (n: number) => Math.max(0, Math.min(1, n))
const signed = (n: number) => Math.max(-1, Math.min(1, n))

const smooth = (n: number) => n * n * (3 - 2 * n)
const motion = computed(() => !props.isLoopClone && state.isInfiniteEnabled && !state.isReducedMotion)
const sectionHeight = computed(() => (props.isLoopClone ? undefined : motion.value ? '210dvh' : '100dvh'))
let inView = true
let io: IntersectionObserver | null = null

function frame(_time: number, deltaMs: number) {
  if (props.isLoopClone || !inView || !stage.value || !ghost.value || !figure.value || !firstWord.value || !secondWord.value) return
  const vh = window.innerHeight
  // 210dvh runway = 110dvh of pinned scrub; hero sits at document top, so scrollY maps straight to p
  const p = motion.value ? clamp(state.rawScrollY / (1.1 * vh)) : 0
  const s = smooth(clamp((p - 0.1) / 0.78))
  const exit = clamp((p - 0.8) / 0.2)
  const active = !state.isReducedMotion && !state.isCoarsePointer && state.pointer.active && p < 0.5
  const { x, y } = state.pointer
  const ease = 1 - Math.exp(-deltaMs / 85)
  const word = ghost.value.getBoundingClientRect()
  const near = active && x >= word.left - 220 && x <= word.right + 220 &&
    y >= word.top - 220 && y <= word.bottom + 220
  const glyphs = Array.from(ghost.value.children) as HTMLElement[]
  const targets = glyphs.map(glyph => {
    if (!near) return { p: 0, lx: 0, ly: 0 }
    const box = glyph.getBoundingClientRect()
    const dx = x - (box.left + box.width / 2)
    const dy = Math.max(box.top - y, 0, y - box.bottom)
    return {
      p: clamp(1 - Math.hypot(dx, dy) / 220),
      lx: signed(dx / Math.max(1, box.width / 2)),
      ly: signed((y - (box.top + box.height / 2)) / Math.max(1, box.height / 2)),
    }
  })
  const cx = word.left + word.width / 2
  const cy = word.top + word.height / 2
  wordTiltX += ((near ? signed((x - cx) / Math.max(1, word.width / 2)) : 0) - wordTiltX) * ease
  wordTiltY += ((near ? signed((y - cy) / Math.max(1, word.height / 2)) : 0) - wordTiltY) * ease

  const person = figure.value
  const box = person.getBoundingClientRect()
  const upper = topBar.value!.getBoundingClientRect().top
  const lower = bottomBar.value!.getBoundingClientRect().bottom
  const hover = active && lower - upper > 2 && x >= box.left && x <= box.right && y >= upper && y <= lower
  if (hover) {
    const follow = lensR < 0.1 ? 1 : ease
    lensX += (x - box.left - lensX) * follow
    lensY += (y - box.top - lensY) * follow
  }
  lensR += ((hover ? 150 : 0) - lensR) * ease
  person.style.setProperty('--lens-r', `${lensR.toFixed(2)}px`)
  person.style.setProperty('--lens-x', `${lensX.toFixed(2)}px`)
  person.style.setProperty('--lens-y', `${lensY.toFixed(2)}px`)
  stage.value.style.setProperty('--split', s.toFixed(4))
  stage.value.style.setProperty('--exit', exit.toFixed(4))
  stage.value.style.setProperty('--ring', (clamp(s * 4) * (1 - exit)).toFixed(4))
  ghost.value.style.setProperty('--stroke', `${24 + s * 12}%`)
  glyphs.forEach((glyph, i) => {
    proximity[i] += (targets[i].p - proximity[i]) * ease
    offsetX[i] += (targets[i].lx - offsetX[i]) * ease
    offsetY[i] += (targets[i].ly - offsetY[i]) * ease
    const g = proximity[i]
    const lx = offsetX[i]
    const ly = offsetY[i]
    glyph.style.setProperty('--p', g.toFixed(3))
    glyph.style.setProperty('--rx', (lx * 24 * g + wordTiltX * 7).toFixed(2))
    glyph.style.setProperty('--ry', (-ly * 20 * g - wordTiltY * 5).toFixed(2))
    glyph.style.setProperty('--ex', (-lx * 3.5 * g).toFixed(2))
    glyph.style.setProperty('--ey', (-ly * 3.5 * g).toFixed(2))
  })
  // canyon doors: identity at p = 0
  const first = firstWord.value
  const second = secondWord.value
  if (s === 0 && exit === 0) {
    first.style.transform = ''
    second.style.transform = ''
    first.style.opacity = ''
    second.style.opacity = ''
  } else {
    const z = (s * 140).toFixed(2)
    const r = (s * 16).toFixed(3)
    first.style.transform = `perspective(1400px) translate3d(${(-s * 38).toFixed(3)}vw, 0, ${z}px) rotateY(${r}deg)`
    second.style.transform = `perspective(1400px) translate3d(${(s * 38).toFixed(3)}vw, 0, ${z}px) rotateY(${(-s * 16).toFixed(3)}deg)`
    first.style.opacity = String(1 - exit)
    second.style.opacity = String(1 - exit)
  }
  // copy + CTAs glide out diagonally once the corridor is open
  const out = smooth(clamp((p - 0.62) / 0.3))
  const copyEl = copy.value!
  copyEl.style.translate = out === 0 ? '' : `${(-out * 8).toFixed(2)}vw ${(out * 14).toFixed(2)}dvh`
  copyEl.style.setProperty('--copy-opacity', String(1 - out))
  copyEl.inert = p > 0.65
}

function reveal() {
  risen.value = true
  window.clearTimeout(intro)
}

onMounted(() => {
  if (props.isLoopClone) return
  io = new IntersectionObserver(([entry]) => { inView = entry?.isIntersecting ?? true }, { rootMargin: '10% 0px' })
  if (host.value) io.observe(host.value)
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
  io?.disconnect()
  stopTransitions?.()
  window.removeEventListener('continuum:intro-ready', reveal)
  window.clearTimeout(intro)
})
</script>

<template>
  <component
    :is="isLoopClone ? 'div' : 'section'"
    ref="host"
    :id="isLoopClone ? undefined : 'hero'"
    :data-act="isLoopClone ? undefined : 'hero'"
    class="relative z-10"
    :class="{ 'h-dvh overflow-hidden': isLoopClone, 'is-clone': isLoopClone }"
    :style="sectionHeight ? { minHeight: sectionHeight } : undefined"
  >
    <div ref="stage" class="stage flex flex-col" :class="{ ready: risen, motion }">
      <div ref="ghost" class="ghost font-display pointer-events-none absolute select-none" aria-hidden="true">
        <span v-for="(letter, i) in letters" :key="i" :style="{ '--spread': i - 3 }">{{ letter }}</span>
      </div>
      <div class="glow pointer-events-none absolute" />
      <span v-if="!isLoopClone" class="aperture pointer-events-none absolute" aria-hidden="true" />
      <div ref="figure" class="figure portrait-aperture pointer-events-none absolute">
        <div class="window">
          <img :src="portrait.webp" :alt="isLoopClone ? '' : portrait.alt" class="cutout" decoding="async" fetchpriority="high" draggable="false" />
          <img :src="portrait.color" alt="" class="cutout color" decoding="async" fetchpriority="low" draggable="false" />
        </div>
        <span ref="topBar" class="bar bar-top" />
        <span ref="bottomBar" class="bar bar-bottom" />
      </div>

      <div class="relative w-fit mx-5 mt-24 ml-10 lg:mt-28 lg:ml-20">
        <div>
          <div class="title">
            <component :is="isLoopClone ? 'p' : 'h1'" class="name name-stack font-display" aria-label="AALIYAN AMJAD">
              <span ref="firstWord" class="word"><RippleHeading tag="span" :inactive="isLoopClone" text="AALIYAN" :radius="220" /></span>
              <span ref="secondWord" class="word"><RippleHeading tag="span" :inactive="isLoopClone" text="AMJAD" :radius="220" /></span>
           </component>
          </div>
        </div>
      </div>

      <div ref="copy" class="copy relative mt-auto grid gap-4 px-5 pb-24 pl-10 lg:grid-cols-[minmax(0,26rem)_auto] lg:items-end lg:justify-start lg:gap-12 lg:pl-20">
        <div class="max-lg:pr-16">
          <p class="font-display text-xl leading-snug text-ink lg:text-2xl">You can select the text as the scene moves.</p>
          <p class="mt-2 text-sm text-ink">{{ PROFILE.standing }}</p>
          <p class="text-sm text-muted">{{ PROFILE.role }}</p>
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
          <p class="cue data-text text-muted" aria-hidden="true">Scroll / {{ ACTS.length }} acts</p>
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
.motion .name .word:first-child { transform-origin: 0% 50%; }
.motion .name .word:last-child { transform-origin: 0% 50%; }
.stage { position: sticky; top: 0; height: 100dvh; overflow: clip; }
.ghost, .title, .figure, .copy {
  --enter: cubic-bezier(0.16, 1, 0.3, 1);
  opacity: 0;
  transition: transform 800ms var(--enter) var(--delay, 0ms), opacity 600ms var(--enter) var(--delay, 0ms);
}
.ghost {
  left: 50%;
  top: 50%;
  translate: -50% -50%;
  transform: scale(0.86);
  font-size: 23vw;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  white-space: nowrap;
  perspective: 1100px;
  transform-style: preserve-3d;
  scale: calc(1 + var(--split, 0) * 0.5);
  filter: opacity(calc(1 - var(--exit, 0)));
}
.ghost span {
  --p: 0;
  --rx: 0;
  --ry: 0;
  --ex: 0;
  --ey: 0;
  display: inline-block;
  font-variation-settings: "opsz" 144, "wght" calc(700 + 100 * var(--p)), "SOFT" calc(100 * var(--p)), "WONK" var(--p);
  transform:
    translate3d(calc(var(--ex) * -1.2px), calc(var(--ey) * -1.2px - 8px * var(--p)), calc(44px * var(--p)))
    rotateX(calc(var(--ry) * 1deg))
    rotateY(calc(var(--rx) * 1deg));
  color: color-mix(in srgb, var(--ds-text) calc(9% * var(--p)), transparent);
  -webkit-text-stroke: 1px color-mix(in srgb, var(--ds-text) calc(var(--stroke, 24%) + 52% * var(--p)), transparent);
  text-shadow:
    calc(var(--ex) * 1px) calc(var(--ey) * 1px + 1px * var(--p)) 0 color-mix(in srgb, var(--ds-text-muted) calc(34% * var(--p)), transparent),
    calc(var(--ex) * 2px) calc(var(--ey) * 2px + 2px * var(--p)) 0 color-mix(in srgb, var(--ds-text-muted) calc(20% * var(--p)), transparent),
    calc(var(--ex) * 3px) calc(var(--ey) * 3px + 3px * var(--p)) 0 color-mix(in srgb, var(--ds-border) calc(90% * var(--p)), transparent),
    calc(var(--ex) * 4px) calc(var(--ey) * 4px + 6px * var(--p)) calc(12px * var(--p)) color-mix(in srgb, var(--ds-text) calc(10% * var(--p)), transparent);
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
  --inset: calc(100% * (1 - var(--hero-open) * (1 - var(--depth, 0))) + var(--split, 0) * 6%);
  right: 2vw;
  bottom: 3dvh;
  height: 76dvh;
  max-width: 74vw;
  aspect-ratio: 490 / 900;
  transform: translateX(120px);
  transform-origin: 50% 100%;
  scale: calc(1 + var(--split, 0) * 0.32);
  filter: drop-shadow(0 calc(var(--split, 0) * 26px) calc(var(--split, 0) * 38px) rgb(0 0 0 / calc(var(--split, 0) * 0.65)));
  transition: transform 800ms var(--enter) var(--delay), opacity 600ms var(--enter) var(--delay),
    --hero-open 780ms var(--enter);
}
.ready :is(.ghost, .title, .figure, .copy) { opacity: 1; transform: none; }
.copy { filter: opacity(var(--copy-opacity, 1)); }
.ready .figure { --hero-open: 1; }
.window {
  position: absolute; inset: 0; clip-path: inset(0 0 var(--inset));
  opacity: calc((1 - var(--depth, 0) * var(--depth, 0) * 0.9) * (1 - var(--exit, 0)));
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
  opacity: calc(1 - var(--exit, 0));
}
.bar-top { top: 0; }
.bar-bottom { bottom: var(--inset); }
.aperture {
  left: 50%;
  top: 50%;
  width: 62dvh;
  aspect-ratio: 1;
  margin: -31dvh 0 0 -31dvh;
  border: 2px solid var(--ds-accent);
  border-radius: 50%;
  opacity: var(--ring, 0);
  scale: calc(0.25 + var(--split, 0) * 2.15);
  background:
    linear-gradient(var(--ds-accent), var(--ds-accent)) center / 1px 100% no-repeat,
    linear-gradient(var(--ds-accent), var(--ds-accent)) center / 100% 1px no-repeat;
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-accent) 35%, transparent), inset 0 0 60px color-mix(in srgb, var(--ds-accent) 22%, transparent);
}
.is-clone :is(.ghost, .title, .figure, .copy) { transition: none; }
@media (prefers-reduced-motion: reduce) {
  .stage :is(.ghost, .title, .figure, .copy) { transition: none; transform: none; opacity: 1; }
  .aperture { display: none; }
  .figure, .ready .figure { --hero-open: 1; --inset: 0%; }
  .cue { display: none; }
}
.glow {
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
  .ghost { font-size: 21vw; }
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
</style>
