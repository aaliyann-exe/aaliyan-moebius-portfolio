<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useGlyphRipple } from '@/composables/useGlyphRipple'
import { registerTickerCallback, scrollToAct, useContinuumState } from '@/composables/useMasterTicker'
import { PORTRAITS, PROFILE } from '@/data/portfolio'
import { vMagnetic } from './magnetic'

const props = withDefaults(defineProps<{ isLoopClone?: boolean }>(), { isLoopClone: false })

const state = useContinuumState()
const portrait = PORTRAITS.standing
const section = ref<HTMLElement | null>(null)
const title = ref<HTMLElement | null>(null)
const cutout = ref<HTMLElement | null>(null)
const glow = ref<HTMLElement | null>(null)

// the clone runs the same ripple and pointer drift so the wrap has no visible seam
const { words, measure } = useGlyphRipple(title, PROFILE.fullName, { radius: 200 })

const risen = ref(props.isLoopClone)
const showHint = computed(() => !state.isCoarsePointer && !state.isReducedMotion)

let driftX = 0
let driftY = 0
let intro = 0
let unregister: (() => void) | null = null

function frame(_time: number, deltaMs: number) {
  const host = section.value
  const figure = cutout.value
  if (!host || !figure) return
  const rect = host.getBoundingClientRect()
  if (rect.bottom < 0 || rect.top > window.innerHeight) return

  const still = state.isReducedMotion || state.isCoarsePointer
  const active = !still && state.pointer.active
  const ease = 1 - Math.pow(0.92, deltaMs / (1000 / 60))
  driftX += ((active ? state.pointer.nx * 14 : 0) - driftX) * ease
  driftY += ((active ? -state.pointer.ny * 14 : 0) - driftY) * ease
  const depth = still || props.isLoopClone ? 0 : Math.min(1.15, Math.max(0, -rect.top / window.innerHeight))

  figure.style.transform = `translate3d(${driftX.toFixed(2)}px, ${(driftY + depth * 56).toFixed(2)}px, 0)`
  if (glow.value) {
    glow.value.style.transform = `translate3d(${(driftX * -0.6).toFixed(2)}px, ${(driftY * -0.6 + depth * 24).toFixed(2)}px, 0)`
  }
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
    <div class="stage relative flex h-dvh flex-col overflow-clip">
      <div ref="glow" class="glow pointer-events-none absolute" />
      <div ref="cutout" class="figure pointer-events-none absolute">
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
      <div class="scrim pointer-events-none absolute inset-x-0 bottom-0" />

      <div class="relative px-5 pt-24 pl-10 lg:pl-20">
        <component
          :is="isLoopClone ? 'p' : 'h1'"
          ref="title"
          class="name glyph-text font-display"
          :aria-label="isLoopClone ? undefined : PROFILE.fullName"
        >
          <span aria-hidden="true">
            <template v-for="w in words" :key="w.key">
              <span class="masked-line" :class="{ 'is-in': risen }" :style="{ '--line-delay': `${w.key * 120}ms` }" @transitionend="measure">
                <span><span class="glyph-word"><span v-for="(c, i) in w.chars" :key="i" class="glyph-char" data-glyph>{{ c }}</span></span></span>
              </span>{{ ' ' }}
            </template>
          </span>
        </component>
      </div>

      <div class="relative mt-auto grid gap-4 px-5 pb-24 pl-10 lg:grid-cols-[minmax(0,26rem)_auto] lg:items-end lg:justify-between lg:gap-10 lg:pr-60 lg:pb-9 lg:pl-20">
        <div>
          <p class="font-display text-xl leading-snug text-ink lg:text-2xl">{{ PROFILE.headline }}</p>
          <p class="mt-2 text-sm text-ink">{{ PROFILE.standing }}</p>
          <p class="text-sm text-muted">{{ PROFILE.role }}</p>
        </div>
        <div class="flex flex-col gap-3 lg:items-end">
          <p v-if="showHint" class="data-text text-muted">Move cursor to stir the field · Click for shockwave</p>
          <div class="flex flex-wrap gap-3">
            <component
              :is="isLoopClone ? 'span' : 'button'"
              v-magnetic
              :type="isLoopClone ? undefined : 'button'"
              :tabindex="isLoopClone ? -1 : undefined"
              class="cta primary"
              @click="scrollToAct('work')"
            >Explore Selected Work</component>
            <component
              :is="isLoopClone ? 'span' : 'button'"
              v-magnetic
              :type="isLoopClone ? undefined : 'button'"
              :tabindex="isLoopClone ? -1 : undefined"
              class="cta secondary"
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
  font-size: clamp(3.6rem, 11vw, 9.8rem);
  line-height: 0.94;
  letter-spacing: -0.03em;
  text-transform: uppercase;
  font-variation-settings: 'opsz' 144, 'wght' 420, 'SOFT' 0, 'WONK' 0;
  color: var(--ds-text);
}
.is-clone .masked-line > * { transition: none; }

.figure {
  right: -8vw;
  bottom: 30dvh;
  height: 46dvh;
  aspect-ratio: 1161 / 1400;
  will-change: transform;
}
.cutout {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: bottom;
  -webkit-mask-image: linear-gradient(to top, transparent 3%, #000 30%);
  mask-image: linear-gradient(to top, transparent 3%, #000 30%);
}
@media (min-width: 64rem) {
  .figure { right: 6vw; bottom: 0; height: min(88dvh, 62vw); }
}

.glow {
  right: -10vw;
  bottom: 26dvh;
  width: 90vw;
  height: 56dvh;
  background: radial-gradient(
    closest-side,
    color-mix(in srgb, var(--ds-accent) 17%, transparent),
    color-mix(in srgb, var(--ds-particle-gold) 6%, transparent) 55%,
    transparent
  );
}
@media (min-width: 64rem) {
  .glow { right: 0; bottom: 4dvh; width: 52vw; height: 90dvh; }
}

.scrim {
  height: 52dvh;
  background: radial-gradient(70% 62% at 34% 58%, color-mix(in srgb, var(--ds-surface) 82%, transparent), transparent 100%);
  -webkit-mask-image: linear-gradient(transparent, #000 25% 78%, transparent);
  mask-image: linear-gradient(transparent, #000 25% 78%, transparent);
}

.cta {
  display: inline-flex;
  min-height: 2.9rem;
  align-items: center;
  padding: 0 1.25rem;
  border-radius: 2px;
  font-size: 0.95rem;
  font-weight: 600;
  transition: translate 320ms var(--ease-out-quint), transform 160ms var(--ease-out-quint);
}
.cta:active { transform: scale(0.97); }
.primary { background: var(--ds-accent); color: var(--ds-on-accent); }
.secondary {
  border: 1px solid var(--ds-text-muted);
  background: color-mix(in srgb, var(--ds-surface) 60%, transparent);
  color: var(--ds-text);
}
</style>
