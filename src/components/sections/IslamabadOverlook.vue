<script setup lang="ts">
import { onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import { identity, portraits } from '../../data/portfolio'
import { useMasterTicker } from '../../composables/useMasterTicker'

const format = new Intl.DateTimeFormat('en-GB', {
  timeZone: identity.timeZone,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
const clock = ref(format.format(new Date()))
const root = useTemplateRef<HTMLElement>('root')
const plate = useTemplateRef<HTMLElement>('plate')
const type = useTemplateRef<HTMLElement>('type')
const person = useTemplateRef<HTMLElement>('person')
let off: (() => void) | undefined

onMounted(() => {
  off = useMasterTicker().subscribe((tick) => {
    const now = format.format(new Date())
    if (now !== clock.value) clock.value = now
    const el = root.value
    if (!el || !plate.value || !type.value || !person.value) return
    let t = 0
    if (!tick.prefersReducedMotion) {
      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight
      if (rect.bottom < 0 || rect.top > vh) return
      t = Math.max(-1, Math.min(1, rect.top / vh))
    }
    plate.value.style.transform = `translate3d(0, ${t * -24}px, 0) scale(1.08)`
    type.value.style.transform = `translate3d(0, ${t * 24}px, 0)`
    // Horizontal only: the cutout's bottom edge must never leave the section edge.
    person.value.style.transform = `translate3d(${t * 12}px, 0, 0)`
  })
})
onUnmounted(() => off?.())
</script>

<template>
  <section ref="root" data-theme="dark" id="overlook" class="relative isolate min-h-dvh overflow-hidden" aria-labelledby="overlook-title">
    <div ref="plate" class="absolute inset-0 -z-10 scale-[1.08]">
      <img :src="portraits.overlook.nightPlate" alt="" loading="lazy" class="h-full w-full object-cover object-[50%_28%]" />
      <span class="scrim" aria-hidden="true" />
    </div>

    <div ref="type" class="relative px-5 pt-16 md:px-10">
      <h2 id="overlook-title" class="headline">ISLAMABAD&nbsp;· UTC+5</h2>
      <div class="data-type mt-4 flex flex-wrap gap-x-8 gap-y-1">
        <p>33.6844° N, 73.0479° E</p>
        <p><time>{{ clock }}</time> PKT</p>
        <p>{{ identity.location }}</p>
      </div>
    </div>

    <div class="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center">
      <picture ref="person" class="block">
        <source :srcset="portraits.overlook.webp" type="image/webp" />
        <img
          :src="portraits.overlook.png"
          alt="Aaliyan leaning on a railing above the city at night"
          width="1101"
          height="1200"
          loading="lazy"
          class="cutout block h-[min(68dvh,calc(108vw*1.09))] w-auto max-w-none"
        />
      </picture>
    </div>
  </section>
</template>

<style scoped>
.scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgb(20 18 16 / 0.72), rgb(20 18 16 / 0.2) 55%, rgb(20 18 16 / 0.55));
}

.headline {
  font-size: clamp(2.5rem, 9vw, 9rem);
  line-height: 0.92;
  letter-spacing: -0.03em;
}

/* Feathers the railing ends so it does not stop mid-air. */
.cutout {
  mask-image: linear-gradient(to right, transparent, #000 14%, #000 86%, transparent);
  filter: drop-shadow(0 -0.25rem 1.5rem rgb(0 0 0 / 0.55));
}
</style>
