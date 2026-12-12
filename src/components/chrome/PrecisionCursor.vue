<script setup lang="ts">
import { onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import { useMasterTicker } from '../../composables/useMasterTicker'

const fine = ref(false)
const label = ref('')
const cursor = useTemplateRef<HTMLElement>('cursor')
let query: MediaQueryList | undefined
let off: (() => void) | undefined
let x = 0
let y = 0
let targetX = 0
let targetY = 0
let seen = false

const syncFine = () => (fine.value = !!query?.matches)

function onMove(event: PointerEvent): void {
  if (event.pointerType === 'touch') return
  targetX = event.clientX
  targetY = event.clientY
  if (!seen) {
    x = targetX
    y = targetY
    seen = true
  }
}

function onLeave(): void {
  seen = false
}

onMounted(() => {
  query = window.matchMedia('(pointer: fine)')
  syncFine()
  query.addEventListener('change', syncFine)
  window.addEventListener('pointermove', onMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  off = useMasterTicker().subscribe((tick) => {
    const el = cursor.value
    if (!el) return
    el.style.opacity = seen ? '1' : '0'
    if (!seen) return
    const k = 1 - Math.exp(-tick.deltaMs / 55)
    x += (targetX - x) * k
    y += (targetY - y) * k
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`
    // Re-read each tick: scrolling moves content under a still pointer.
    const hit = document.elementFromPoint(targetX, targetY)
    const next = hit?.closest<HTMLElement>('[data-cursor]')?.dataset.cursor ?? ''
    if (next !== label.value) label.value = next
  })
})

onUnmounted(() => {
  off?.()
  query?.removeEventListener('change', syncFine)
  window.removeEventListener('pointermove', onMove)
  document.documentElement.removeEventListener('pointerleave', onLeave)
})
</script>

<template>
  <!-- The native cursor and focus outlines stay; this only annotates. -->
  <div
    v-if="fine && !useMasterTicker().state.prefersReducedMotion"
    ref="cursor"
    class="pointer-events-none fixed top-0 left-0 z-[100] opacity-0"
    aria-hidden="true"
  >
    <span v-if="label" class="pill data-type">{{ label }}</span>
    <span v-else class="reticle" />
  </div>
</template>

<style scoped>
.reticle {
  position: absolute;
  width: 28px;
  height: 28px;
  translate: -50% -50%;
  border: 1px solid var(--ds-accent);
  border-radius: 50%;
}

.reticle::before,
.reticle::after {
  content: "";
  position: absolute;
  background: var(--ds-accent);
}

.reticle::before {
  left: -6px;
  right: -6px;
  top: 50%;
  height: 1px;
  mask-image: linear-gradient(to right, #000 30%, transparent 30% 70%, #000 70%);
}

.reticle::after {
  top: -6px;
  bottom: -6px;
  left: 50%;
  width: 1px;
  mask-image: linear-gradient(to bottom, #000 30%, transparent 30% 70%, #000 70%);
}

.pill {
  position: absolute;
  left: 14px;
  top: 14px;
  white-space: nowrap;
  padding: 0.3rem 0.6rem;
  border-radius: var(--radius-control);
  background: var(--ds-accent);
  color: var(--ds-on-accent);
  font-weight: 700;
}
</style>
