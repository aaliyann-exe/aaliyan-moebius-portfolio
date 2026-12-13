<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, scrollToAct, useContinuumState } from '@/composables/useMasterTicker'
import { initSectionTransitions } from '@/composables/useSectionTransitions'
import { PORTRAITS, PROFILE } from '@/data/portfolio'
import { vMagnetic } from './magnetic'

const props = withDefaults(defineProps<{ isLoopClone?: boolean }>(), { isLoopClone: false })

const state = useContinuumState()
const portrait = PORTRAITS.standing
const stage = ref<HTMLElement | null>(null)
const title = ref<HTMLElement | null>(null)
const figure = ref<HTMLElement | null>(null)
const ghost = ref<HTMLElement | null>(null)
const titleAnchor = ref<HTMLElement | null>(null)
const topBar = ref<HTMLElement | null>(null)
const bottomBar = ref<HTMLElement | null>(null)
const copy = ref<HTMLElement | null>(null)
const letters = [...'AALIYAN']
const proximity = letters.map(() => 0)
const risen = ref(props.isLoopClone)
let lensX = 0
let lensY = 0
let lensR = 0
let intro = 0
let unregister: (() => void) | null = null
let stopTransitions: (() => void) | null = null

const clamp = (n: number) => Math.max(0, Math.min(1, n))

function frame(_time: number, deltaMs: number) {
  if (props.isLoopClone || !stage.value || !ghost.value || !figure.value || !titleAnchor.value) return
  const plane = stage.value.getBoundingClientRect()
  if (plane.bottom <= 0 || plane.top >= window.innerHeight) return

  const depth = state.isReducedMotion ? 0 : clamp(state.rawScrollY / (0.55 * window.innerHeight))
  const e = depth * depth * (3 - 2 * depth)
  const active = !state.isReducedMotion && !state.isCoarsePointer && state.pointer.active
  const { x, y } = state.pointer
  const ease = 1 - Math.exp(-deltaMs / 85)
  const anchor = titleAnchor.value.getBoundingClientRect()
  const word = ghost.value.getBoundingClientRect()
  const near = active && x >= word.left - 220 && x <= word.right + 220 &&
    y >= word.top - 220 && y <= word.bottom + 220
  const glyphs = Array.from(ghost.value.children) as HTMLElement[]
  const targets = glyphs.map(glyph => {
    if (!near) return 0
    const box = glyph.getBoundingClientRect()
    const dx = x - (box.left + box.width / 2)
    const dy = Math.max(box.top - y, 0, y - box.bottom)
    return clamp(1 - Math.hypot(dx, dy) / 220)
  })

  const person = figure.value
  const box = person.getBoundingClientRect()
  const upper = topBar.value!.getBoundingClientRect().top
  const lower = bottomBar.value!.getBoundingClientRect().bottom
  const shift = e * box.height * 0.10
  const hover = active && lower - upper > 2 && x >= box.left && x <= box.right && y >= upper && y <= lower
  if (hover) {
    const follow = lensR < 0.1 ? 1 : ease
    lensX += (x - box.left - lensX) * follow
    lensY += (y - box.top - shift - lensY) * follow
  }
  lensR += ((hover ? 150 : 0) - lensR) * ease
  person.style.setProperty('--lens-r', `${lensR.toFixed(2)}px`)
  person.style.setProperty('--lens-x', `${lensX.toFixed(2)}px`)
  person.style.setProperty('--lens-y', `${lensY.toFixed(2)}px`)
  person.style.setProperty('--depth', String(e))
  person.style.setProperty('--shift', `${shift}px`)
  person.style.setProperty('--bar-strength', String(1 - clamp((e - 0.85) / 0.15)))
  ghost.value.style.setProperty('--stroke', `${24 + e * 12}%`)
  glyphs.forEach((glyph, i) => {
    proximity[i] += (targets[i] - proximity[i]) * ease
    glyph.style.setProperty('--p', proximity[i].toFixed(3))
  })
  const tx = word.left + word.width / 2 - anchor.left - anchor.width / 2
  const ty = word.top + word.height / 2 - anchor.top - anchor.height / 2
  title.value!.style.translate = `${tx * e}px ${ty * e}px`
  copy.value!.style.translate = `0 ${e * 24}px`
  copy.value!.style.setProperty('--copy-opacity', String(1 - e))
  copy.value!.inert = e > 0.99
}

function reveal() {
  risen.value = true
  window.clearTimeout(intro)
}

onMounted(() => {
  if (props.isLoopClone) return
  unregister = registerTickerCallback(frame)
  stopTransitions = initSectionTransitions()
  if (state.isReducedMotion || ['entering', 'done'].includes(document.documentElement.dataset.introPhase ?? '')) reveal()
  else {
    window.addEventListener('continuum:intro-ready', reveal, { once: true })
    intro = window.setTimeout(reveal, 2600)
  }
})
onUnmounted(() => {
  unregister?.()
  stopTransitions?.()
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
        <span v-for="(letter, i) in letters" :key="i" :style="{ '--spread': i - 3 }">{{ letter }}</span>
      </div>
      <div class="glow pointer-events-none absolute" />
      <div ref="figure" class="figure portrait-aperture pointer-events-none absolute">
        <div class="window">
          <img :src="portrait.webp" :alt="isLoopClone ? '' : portrait.alt" class="cutout" fetchpriority="high" draggable="false" />
          <img :src="portrait.colorPng" alt="" class="cutout color" draggable="false" />
        </div>
        <span ref="topBar" class="bar bar-top" />
        <span ref="bottomBar" class="bar bar-bottom" />
      </div>

      <div class="relative w-fit mx-5 mt-24 ml-10 lg:mt-28 lg:ml-20">
        <div ref="titleAnchor">
          <div ref="title" class="title">
            <RippleHeading :tag="isLoopClone ? 'p' : 'h1'" :inactive="isLoopClone" text="AALIYAN AMJAD" :radius="220" class="name" />
          </div>
        </div>
      </div>

      <div ref="copy" class="copy relative mt-auto grid gap-4 px-5 pb-24 pl-10 lg:grid-cols-[minmax(0,26rem)_auto] lg:items-end lg:justify-start lg:gap-12 lg:pl-20">
        <div class="max-lg:pr-16">
          <p class="font-display text-xl leading-snug text-ink lg:text-2xl">{{ PROFILE.headline }}</p>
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
              class="cta primary proximity-card"
              data-proximity
              @click="scrollToAct('work')"
            >Explore Work</component>
            <component
              :is="isLoopClone ? 'span' : 'button'"
              v-magnetic
              :type="isLoopClone ? undefined : 'button'"
              :tabindex="isLoopClone ? -1 : undefined"
              class="cta secondary proximity-card"
              data-proximity
              @click="scrollToAct('contact')"
            >Get in Touch</component>
          </div>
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
}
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
}
.ghost span {
  --p: 0;
  --ink: var(--ds-accent);
  display: inline-block;
  font-variation-settings: "opsz" 144, "wght" calc(700 + 100 * var(--p)), "SOFT" calc(100 * var(--p)), "WONK" var(--p);
  transform: translate3d(calc(var(--spread) * 2px * var(--p)), calc(-14px * var(--p)), 0);
  color: color-mix(in srgb, var(--ink) calc(13% * var(--p)), transparent);
  -webkit-text-stroke: 1px color-mix(in srgb, var(--ink) calc(95% * var(--p)), color-mix(in srgb, var(--ds-text) var(--stroke, 24%), transparent));
  text-shadow: 2px 2px 0 color-mix(in srgb, var(--ink) calc(28% * var(--p)), transparent);
}
.ghost span:nth-child(even) { --ink: var(--ds-particle-gold); }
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
  --inset: calc(50% * (1 - var(--hero-open) * (1 - var(--depth, 0))));
  right: 2vw;
  bottom: 3dvh;
  height: 76dvh;
  max-width: 74vw;
  aspect-ratio: 490 / 900;
  transform: translateX(120px);
  transition: transform 800ms var(--enter) var(--delay), opacity 600ms var(--enter) var(--delay),
    --hero-open 780ms var(--enter) 440ms;
}
.ready :is(.ghost, .title, .figure, .copy) { opacity: 1; transform: none; }
.copy { filter: opacity(var(--copy-opacity, 1)); }
.ready .figure { --hero-open: 1; }
.window { position: absolute; inset: 0; clip-path: inset(var(--inset) 0); }
.cutout {
  position: absolute; inset: 0; width: 100%; height: 100%;
  object-fit: cover; object-position: top;
  transform: translateY(var(--shift, 0px));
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
.bar-top { top: var(--inset); }
.bar-bottom { bottom: var(--inset); }
.is-clone :is(.ghost, .title, .figure, .copy) { transition: none; }
@media (prefers-reduced-motion: reduce) {
  .stage :is(.ghost, .title, .figure, .copy) { transition: none; transform: none; opacity: 1; }
  .figure { --hero-open: 1; }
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
  transition: translate 320ms var(--ease-out-quint), scale 160ms var(--ease-out-quint), border-color 180ms var(--ease-out-quint);
}
.cta:active { scale: 0.97; }
.primary { background: var(--ds-accent); color: var(--ds-on-accent); }
.secondary {
  background: color-mix(in srgb, var(--ds-surface) 60%, transparent);
  color: var(--ds-text);
}
</style>
