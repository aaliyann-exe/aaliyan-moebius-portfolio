<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, scrollToAct, useContinuumState } from '@/composables/useMasterTicker'
import { initSectionTransitions } from '@/composables/useSectionTransitions'
import { PORTRAITS, PROFILE } from '@/data/portfolio'
import { vMagnetic } from './magnetic'

const props = withDefaults(defineProps<{ isLoopClone?: boolean }>(), { isLoopClone: false })

const state = useContinuumState()
const portrait = PORTRAITS.standing
const section = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const title = ref<HTMLElement | null>(null)
const figure = ref<HTMLElement | null>(null)
const glow = ref<HTMLElement | null>(null)
const ghost = ref<HTMLElement | null>(null)
const copy = ref<HTMLElement | null>(null)

const risen = ref(props.isLoopClone)
const showHint = computed(() => !state.isCoarsePointer && !state.isReducedMotion)

let driftX = 0
let driftY = 0
let intro = 0
let unregister: (() => void) | null = null
let stopTransitions: (() => void) | null = null

const shift = (el: HTMLElement | null, x: number, y: number) => {
  if (el) el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`
}

// the clone runs the same pointer drift so the wrap has no visible seam
function frame(_time: number, deltaMs: number) {
  const host = section.value
  const plane = stage.value
  const person = figure.value
  if (!host || !plane || !person) return
  const rect = host.getBoundingClientRect()
  if (rect.bottom < 0 || rect.top > window.innerHeight) return

  const active = !state.isReducedMotion && !state.isCoarsePointer && state.pointer.active
  const ease = 1 - Math.pow(0.92, deltaMs / (1000 / 60))
  driftX += ((active ? state.pointer.nx * 18 : 0) - driftX) * ease
  driftY += ((active ? -state.pointer.ny * 18 : 0) - driftY) * ease

  // 0 = rest pose; the loop clone and reduced motion never leave it
  const depth = state.isReducedMotion || props.isLoopClone ? 0 : Math.min(1, Math.max(0, state.rawScrollY / window.innerHeight))
  const out = depth < 0.001 ? 0 : depth
  const part = out * window.innerWidth * 0.16

  shift(glow.value, driftX * 2.4, driftY * 1.6)
  shift(ghost.value, driftX * -0.6 + part, driftY * -0.3)
  shift(title.value, driftX * -0.25 - part, driftY * -0.25)
  shift(copy.value, -part * 0.55, 0)

  person.style.transform = `translate3d(${driftX.toFixed(2)}px, ${(driftY * 0.5 + out * window.innerHeight * 0.35).toFixed(2)}px, 0) scale(${(1 + out * 0.12).toFixed(4)})`
  const aperture = out ? `radial-gradient(circle at 55% 24%, #000 ${(100 - out * 90).toFixed(1)}%, transparent ${(130 - out * 96).toFixed(1)}%)` : ''
  // raises the dissolve so the parallax never carries a hard edge past the stage
  person.style.setProperty('--lift', `${(out * 50).toFixed(1)}%`)
  person.style.maskImage = aperture
  person.style.webkitMaskImage = aperture
  person.style.opacity = out ? (1 - out * 0.9).toFixed(3) : ''
  plane.style.opacity = out ? (1 - out * 0.35).toFixed(3) : ''
}

onMounted(() => {
  unregister = registerTickerCallback(frame)
  if (props.isLoopClone) return
  stopTransitions = initSectionTransitions()
  intro = window.setTimeout(() => { risen.value = true }, 60)
})
onUnmounted(() => {
  unregister?.()
  stopTransitions?.()
  window.clearTimeout(intro)
})
</script>

<template>
  <component
    :is="isLoopClone ? 'div' : 'section'"
    :id="isLoopClone ? undefined : 'hero'"
    ref="section"
    :data-act="isLoopClone ? undefined : 'hero'"
    class="relative z-10"
    :class="{ 'h-dvh overflow-hidden': isLoopClone, 'is-clone': isLoopClone }"
    :style="isLoopClone ? undefined : { minHeight: '115dvh' }"
  >
    <div ref="stage" class="stage relative flex h-dvh flex-col overflow-clip">
      <div ref="ghost" class="ghost font-display pointer-events-none absolute select-none" aria-hidden="true">AALIYAN</div>
      <div ref="glow" class="glow pointer-events-none absolute" />
      <div ref="figure" class="figure pointer-events-none absolute">
        <span class="rim">
          <img
            :src="portrait.webp"
            :width="portrait.width"
            :height="portrait.height"
            :alt="isLoopClone ? '' : portrait.alt"
            class="cutout"
            fetchpriority="high"
            draggable="false"
          />
        </span>
      </div>
      <div class="scrim pointer-events-none absolute inset-x-0 bottom-0" />

      <div ref="title" class="relative w-fit px-5 pt-24 pl-10 lg:pt-28 lg:pl-20">
        <div class="masked-line" :class="{ 'is-in': risen }">
          <div>
            <RippleHeading :tag="isLoopClone ? 'p' : 'h1'" :inactive="isLoopClone" text="AALIYAN AMJAD" :radius="220" class="name" />
          </div>
        </div>
      </div>

      <div ref="copy" class="relative mt-auto grid gap-4 px-5 pb-24 pl-10 lg:grid-cols-[minmax(0,26rem)_auto] lg:items-end lg:justify-start lg:gap-12 lg:pl-20">
        <div class="max-lg:pr-16">
          <p class="font-display text-xl leading-snug text-ink lg:text-2xl">{{ PROFILE.headline }}</p>
          <p class="mt-2 text-sm text-ink">{{ PROFILE.standing }}</p>
          <p class="text-sm text-muted">{{ PROFILE.role }}</p>
        </div>
        <div class="flex flex-col items-start gap-3">
          <p v-if="showHint" class="hint data-text interactive-text text-muted">Move to stir · Click for shockwave · Hold for blackhole</p>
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
.is-clone .masked-line > * { transition: none; }

.ghost {
  left: 50%;
  top: 30dvh;
  translate: -50% 0;
  font-size: 23vw;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  white-space: nowrap;
  color: transparent;
  -webkit-text-stroke: 1px color-mix(in srgb, var(--ds-text) 24%, transparent);
}
/* head, shoulders and torso: the frame ends near the watch and the mask dissolves it */
.figure {
  right: -2.5rem;
  bottom: 0;
  height: 76dvh;
  aspect-ratio: 490 / 900;
  transform-origin: 55% 20%;
}
.rim {
  display: block;
  height: 100%;
  /* filtered on the wrapper: a mask on the same element would crop the glow to a rectangle */
  filter:
    drop-shadow(-1.5px 0 0 color-mix(in srgb, var(--ds-particle-gold) 45%, transparent))
    drop-shadow(2px 0 0 color-mix(in srgb, var(--ds-accent) 60%, transparent))
    drop-shadow(0 0 28px color-mix(in srgb, var(--ds-accent) 26%, transparent));
}
.cutout {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
  -webkit-mask-image:
    linear-gradient(to bottom, #000 0%, #000 calc(58% - var(--lift, 0%)), transparent calc(98% - var(--lift, 0%))),
    radial-gradient(115% 100% at 52% 35%, #000 52%, transparent 74%);
  mask-image:
    linear-gradient(to bottom, #000 0%, #000 calc(58% - var(--lift, 0%)), transparent calc(98% - var(--lift, 0%))),
    radial-gradient(115% 100% at 52% 35%, #000 52%, transparent 74%);
  -webkit-mask-composite: source-in;
  mask-composite: intersect;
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
/* keeps the positioning copy readable where it crosses the torso on narrow screens */
.scrim {
  height: 48dvh;
  background: linear-gradient(to top, var(--ds-surface) 18%, color-mix(in srgb, var(--ds-surface) 78%, transparent) 62%, transparent);
}
@media (min-width: 64rem) {
  .figure { right: 4vw; height: 89dvh; }
  .glow { right: -9vw; top: 0; width: 52vw; height: 68dvh; }
  .ghost { top: 34dvh; font-size: 21vw; }
  .scrim { display: none; }
}

.hint:hover { color: var(--ds-accent); }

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
