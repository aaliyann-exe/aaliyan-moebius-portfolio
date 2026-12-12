<script lang="ts">
import { ref } from 'vue'

// Shared by the cover and its loop clone so both hold the same pose at the wrap seam.
const developed = ref(false)
const pointer = { x: -1e4, y: -1e4, nx: 0, ny: 0 }
</script>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useMasterTicker, type Tick } from '../../composables/useMasterTicker'
import { identity, portraits } from '../../data/portfolio'

const props = withDefaults(defineProps<{ isLoopClone?: boolean; activeProof?: string | null }>(), {
  isLoopClone: false,
  activeProof: null,
})

const letters = [...identity.shortName]
const root = ref<HTMLElement | null>(null)
const nameEl = ref<HTMLElement | null>(null)

let unsubscribe: (() => void) | undefined
let px = 0
let py = 0
let lastPose = ''
const weights = letters.map(() => 560)

function onPointer(event: PointerEvent): void {
  pointer.x = event.clientX
  pointer.y = event.clientY
  pointer.nx = Math.max(-1, Math.min(1, (event.clientX / window.innerWidth) * 2 - 1))
  pointer.ny = Math.max(-1, Math.min(1, (event.clientY / window.innerHeight) * 2 - 1))
}

function onTick(tick: Tick): void {
  const el = root.value
  if (!el) return
  const still = tick.prefersReducedMotion
  const ease = 1 - Math.pow(0.86, tick.deltaMs / 16.7)
  px += ((still ? 0 : pointer.nx) - px) * ease
  py += ((still ? 0 : pointer.ny) - py) * ease

  // Total vertical travel stays within 16px; the plinth seals far more than that.
  const drift = still || props.isLoopClone ? 0 : Math.min(10, Math.max(0, tick.scroll * 0.03))
  const pose = `${(px * 14).toFixed(2)}|${(py * 6 + drift).toFixed(2)}`
  if (pose !== lastPose) {
    lastPose = pose
    const [x, y] = pose.split('|')
    el.style.setProperty('--px', `${x}px`)
    el.style.setProperty('--py', `${y}px`)
  }

  const spans = nameEl.value?.children
  if (!spans) return
  const rect = nameEl.value!.getBoundingClientRect()
  if (rect.bottom < 0 || rect.top > window.innerHeight) return
  // Read every box before writing any style.
  const centres = Array.from(spans, (span) => {
    const box = span.getBoundingClientRect()
    return box.left + box.width / 2
  })
  const dy = pointer.y - (rect.top + rect.height / 2)
  centres.forEach((centre, i) => {
    const near = still ? 0 : Math.max(0, 1 - Math.hypot(pointer.x - centre, dy) / 320)
    const next = weights[i]! + (560 + near * 240 - weights[i]!) * ease
    if (Math.abs(next - weights[i]!) < 0.2) return
    weights[i] = next
    const t = (next - 560) / 240
    ;(spans[i] as HTMLElement).style.fontVariationSettings =
      `'opsz' 144, 'wght' ${next.toFixed(1)}, 'SOFT' ${(t * 100).toFixed(1)}, 'WONK' ${t > 0.5 ? 1 : 0}`
  })
}

function go(event: MouseEvent, target: string): void {
  event.preventDefault()
  useMasterTicker().scrollTo(target)
}

onMounted(() => {
  unsubscribe = useMasterTicker().subscribe(onTick)
  if (!props.isLoopClone) window.addEventListener('pointermove', onPointer, { passive: true })
})

onUnmounted(() => {
  unsubscribe?.()
  window.removeEventListener('pointermove', onPointer)
})
</script>

<template>
  <section
    :id="isLoopClone ? undefined : 'cover'"
    ref="root"
    class="hero paper-grain min-h-dvh"
    :aria-hidden="isLoopClone ? 'true' : undefined"
    :inert="isLoopClone || undefined"
    :data-loop-clone="isLoopClone ? '' : undefined"
    :data-proof="activeProof || undefined"
  >
    <div class="lead">
      <div class="stage">
        <h1 class="name" :aria-label="identity.shortName">
          <span ref="nameEl" class="letters" aria-hidden="true"
            ><span v-for="(letter, i) in letters" :key="i">{{ letter }}</span></span
          >
        </h1>

        <picture class="shadow" aria-hidden="true">
          <source :srcset="portraits.seated.webp" type="image/webp" />
          <img :src="portraits.seated.png" alt="" width="1187" height="1400" draggable="false" />
        </picture>

        <button
          type="button"
          class="portrait"
          :class="{ developed }"
          :tabindex="isLoopClone ? -1 : undefined"
          :aria-pressed="developed"
          :aria-label="`Develop proof: show the portrait of ${identity.fullName} in colour`"
          data-cursor="DEVELOP PROOF"
          @click="developed = !developed"
        >
          <picture>
            <source :srcset="portraits.seated.webp" type="image/webp" />
            <img
              :src="portraits.seated.png"
              :alt="`${identity.fullName} seated in a green leather armchair, holding an iced coffee`"
              width="1187"
              height="1400"
              draggable="false"
              fetchpriority="high"
            />
          </picture>
          <span class="proof" aria-hidden="true">
            <picture>
              <source :srcset="portraits.seated.webp" type="image/webp" />
              <img :src="portraits.seated.png" alt="" width="1187" height="1400" draggable="false" />
            </picture>
            <span class="dots" :style="{ maskImage: `url(${portraits.seated.webp})` }" />
          </span>
        </button>
      </div>

      <div class="plinth">
        <p class="thesis">{{ identity.headline }}</p>
        <p class="stamp data-type">
          <span>Edition 2026</span>
          <span>33.6844° N, 73.0479° E</span>
        </p>
      </div>
    </div>

    <div class="brief">
      <h2>{{ identity.headline }}</h2>
      <p>{{ identity.standing }}</p>
      <p>{{ identity.role }}</p>
    </div>

    <div class="digest">
      <p class="availability">{{ identity.availability }}</p>
      <p class="data-type muted">{{ identity.location }}</p>
      <ul class="links">
        <li>
          <a class="control primary" :href="identity.resumePdf" target="_blank" rel="noopener" :tabindex="isLoopClone ? -1 : undefined">Résumé (PDF)</a>
        </li>
        <li>
          <a class="control" :href="identity.github" target="_blank" rel="noopener" :tabindex="isLoopClone ? -1 : undefined">GitHub</a>
        </li>
        <li>
          <a class="control" href="#volumes" :tabindex="isLoopClone ? -1 : undefined" @click="go($event, '#volumes')">Volumes 01–06</a>
        </li>
        <li>
          <a class="control" href="#contact" :tabindex="isLoopClone ? -1 : undefined" @click="go($event, '#contact')">Contact</a>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.hero {
  --px: 0px;
  --py: 0px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: 'lead' 'brief' 'digest';
  align-content: start;
  gap: 1.5rem;
  padding: 4rem 1rem 5.5rem;
  overflow: clip;
}

.lead {
  grid-area: lead;
  min-width: 0;
}

.stage {
  position: relative;
  height: 26rem;
  container-type: inline-size;
}

.name {
  position: absolute;
  inset: 0 0 auto;
  margin: 0;
  font-size: min(19.5cqi, 28dvh);
  line-height: 0.94;
  text-align: center;
  text-transform: uppercase;
  white-space: nowrap;
}

.letters > span {
  font-variation-settings: 'opsz' 144, 'wght' 560, 'SOFT' 0, 'WONK' 0;
}

.shadow,
.portrait {
  position: absolute;
  bottom: 0;
  left: 50%;
  height: 88%;
  max-width: 100%;
  aspect-ratio: 1187 / 1400;
}

.shadow {
  z-index: 2;
  opacity: 0.2;
  filter: brightness(0) blur(14px);
  transform: translate3d(calc(-50% + 18px - var(--px) * 1.4), calc(var(--py) * -0.5), 0);
  pointer-events: none;
}

.portrait {
  z-index: 3;
  padding: 0;
  border: 0;
  border-radius: var(--radius-control);
  background: none;
  cursor: pointer;
  transform: translate3d(calc(-50% + var(--px)), var(--py), 0);
}

.shadow img,
.portrait img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: bottom;
}

.portrait picture {
  display: block;
  width: 100%;
  height: 100%;
}

.proof {
  position: absolute;
  inset: 0;
  transition: opacity 250ms var(--ease-press);
}

.proof img {
  filter: grayscale(1) sepia(0.45) contrast(1.08);
}

.dots {
  position: absolute;
  inset: 0;
  opacity: 0.28;
  mix-blend-mode: multiply;
  background-image: radial-gradient(circle, var(--ds-text) 1px, transparent 1.6px);
  background-size: 5px 5px;
  mask-size: 100% 100%;
}

.portrait:focus-visible .proof,
.portrait.developed .proof {
  opacity: 0;
}

@media (hover: hover) {
  .portrait:hover .proof {
    opacity: 0;
  }
}

/* Overlaps the stage by 2.5rem, sealing the cutout's cropped bottom edge. */
.plinth {
  position: relative;
  z-index: 4;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1.5rem;
  min-height: 6rem;
  margin-top: -2.5rem;
  padding: 1rem;
  background: var(--ds-surface-raised);
  border-top: 3px solid var(--ds-text);
  border-bottom: 1px solid var(--ds-text);
}

.thesis {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.25rem;
  line-height: 1.25;
}

.stamp {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  margin: 0;
  color: var(--ds-text-muted);
}

.brief,
.digest {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
  padding-top: 1rem;
  border-top: 1px solid var(--ds-border);
}

.brief {
  grid-area: brief;
}

.digest {
  grid-area: digest;
}

.brief h2,
.brief p,
.digest p {
  margin: 0;
}

.brief h2 {
  font-size: 1.75rem;
}

.availability {
  font-family: var(--font-display);
  font-size: 1.25rem;
  line-height: 1.3;
}

.muted {
  color: var(--ds-text-muted);
}

.links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.control {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0 1rem;
  border: 1px solid var(--ds-text-muted);
  border-radius: var(--radius-control);
  color: var(--ds-text);
  text-decoration: none;
  transition: transform 160ms var(--ease-press);
}

.control.primary {
  border-color: var(--ds-accent);
  background: var(--ds-accent);
  color: var(--ds-on-accent);
}

.control:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}

.control:active {
  transform: scale(0.97);
}

@media (min-width: 64rem) {
  .hero {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) 16rem;
    grid-template-areas: 'lead lead brief' 'lead lead digest';
    grid-template-rows: auto 1fr;
    column-gap: 2rem;
    padding: 3.5rem 2rem 1rem;
  }

  .stage {
    height: calc(100dvh - 8.5rem);
    min-height: 28rem;
  }

  .shadow,
  .portrait {
    height: 83%;
  }

  .brief {
    padding-top: 2rem;
    border-top: 0;
  }

  .digest {
    justify-content: flex-end;
    /* Clears the fixed compass. */
    padding-bottom: 7rem;
  }
}

@media (min-width: 90rem) {
  .hero {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .shadow {
    transform: translate3d(calc(-50% + 18px), 0, 0);
  }

  .portrait {
    transform: translate3d(-50%, 0, 0);
  }
}
</style>
