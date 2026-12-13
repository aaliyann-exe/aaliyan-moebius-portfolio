<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, scrollToAct, useContinuumState } from '@/composables/useMasterTicker'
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

const risen = ref(props.isLoopClone)
const showHint = computed(() => !state.isCoarsePointer && !state.isReducedMotion)

let driftX = 0
let driftY = 0
let intro = 0
let unregister: (() => void) | null = null

const shift = (el: HTMLElement | null, x: number, y: number) => {
  if (el) el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`
}

// the clone runs the same pointer drift so the wrap has no visible seam
function frame(_time: number, deltaMs: number) {
  const host = section.value
  const plane = stage.value
  if (!host || !plane) return
  const rect = host.getBoundingClientRect()
  if (rect.bottom < 0 || rect.top > window.innerHeight) return

  const still = state.isReducedMotion || state.isCoarsePointer
  const active = !still && state.pointer.active
  const ease = 1 - Math.pow(0.92, deltaMs / (1000 / 60))
  driftX += ((active ? state.pointer.nx * 18 : 0) - driftX) * ease
  driftY += ((active ? -state.pointer.ny * 18 : 0) - driftY) * ease
  shift(figure.value, driftX, driftY * 0.5)
  shift(glow.value, driftX * -0.55, driftY * -0.55)
  shift(title.value, driftX * -0.25, driftY * -0.25)

  const depth = still || props.isLoopClone ? 0 : Math.min(1, Math.max(0, state.rawScrollY / window.innerHeight))
  if (depth < 0.001) {
    plane.style.transform = ''
    plane.style.opacity = ''
    return
  }
  plane.style.transform = `translate3d(0, ${(depth * 14).toFixed(3)}dvh, 0) scale(${(1 - depth * 0.09).toFixed(4)})`
  plane.style.opacity = (1 - depth * 0.6).toFixed(3)
}

onMounted(() => {
  unregister = registerTickerCallback(frame)
  if (!props.isLoopClone) intro = window.setTimeout(() => { risen.value = true }, 60)
})
onUnmounted(() => {
  unregister?.()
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
      <div ref="glow" class="glow pointer-events-none absolute" />
      <div class="floor pointer-events-none absolute" />
      <div ref="figure" class="figure pointer-events-none absolute">
        <picture>
          <source :srcset="portrait.webp" type="image/webp" />
          <img
            :src="portrait.png"
            :width="portrait.width"
            :height="portrait.height"
            :alt="isLoopClone ? '' : portrait.alt"
            class="cutout"
            fetchpriority="high"
            draggable="false"
          />
        </picture>
      </div>

      <div ref="title" class="relative px-5 pt-24 pl-10 lg:pl-20">
        <div class="masked-line" :class="{ 'is-in': risen }">
          <div>
            <RippleHeading :tag="isLoopClone ? 'p' : 'h1'" :inactive="isLoopClone" text="AALIYAN AMJAD" :radius="220" class="name" />
          </div>
        </div>
      </div>

      <div class="relative mt-auto grid gap-4 px-5 pb-24 pl-10 lg:grid-cols-[minmax(0,26rem)_auto] lg:items-end lg:justify-start lg:gap-12 lg:pl-20">
        <div class="max-lg:pr-32">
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
.stage { transform-origin: 50% 40%; }
.name {
  width: min-content;
  font-size: clamp(3.6rem, 11vw, 9.8rem);
  line-height: 0.94;
  letter-spacing: -0.03em;
  color: var(--ds-text);
}
.is-clone .masked-line > * { transition: none; }

.figure {
  right: 1rem;
  bottom: 12dvh;
  height: 58dvh;
  aspect-ratio: 358 / 1400;
}
.cutout {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: bottom;
  -webkit-mask-image: linear-gradient(to top, transparent, #000 16%);
  mask-image: linear-gradient(to top, transparent, #000 16%);
}
/* filtered on the wrapper: a mask on the same element would crop the glow to a rectangle */
.figure picture {
  display: block;
  height: 100%;
  filter:
    drop-shadow(-1.5px 0 0 color-mix(in srgb, var(--ds-text) 30%, transparent))
    drop-shadow(2px 0 0 color-mix(in srgb, var(--ds-accent) 55%, transparent))
    drop-shadow(0 0 28px color-mix(in srgb, var(--ds-accent) 22%, transparent));
}

.glow {
  right: -30vw;
  bottom: 14dvh;
  width: 80vw;
  height: 62dvh;
  background: radial-gradient(
    closest-side,
    color-mix(in srgb, var(--ds-accent) 16%, transparent),
    color-mix(in srgb, var(--ds-particle-gold) 5%, transparent) 55%,
    transparent
  );
}
.floor {
  right: -8vw;
  bottom: 6dvh;
  width: 56vw;
  height: 14dvh;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--ds-accent) 14%, transparent), transparent);
}
@media (min-width: 64rem) {
  .figure { right: 13vw; bottom: 0; height: 91dvh; }
  .glow { right: -4vw; bottom: 2dvh; width: 44vw; height: 94dvh; }
  .floor { right: 3vw; bottom: -5dvh; width: 32vw; height: 18dvh; }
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
