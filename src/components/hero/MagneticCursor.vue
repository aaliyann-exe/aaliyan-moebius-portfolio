<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

const state = useContinuumState()
const root = ref<HTMLElement | null>(null)
const visible = computed(
  () => !state.isCoarsePointer && !state.isReducedMotion && state.pointer.active && state.cursorMode !== 'hidden',
)
const mode = computed(() => (state.cursorMode === 'lens' && !state.cursorLabel ? 'pointer' : state.cursorMode))

let x = 0
let y = 0
let vx = 0
let vy = 0
let placed = false
let unregister: (() => void) | null = null

function frame(_time: number, deltaMs: number) {
  const el = root.value
  if (!el) return
  if (!visible.value) {
    placed = false
    return
  }
  if (!placed) {
    x = state.pointer.x
    y = state.pointer.y
    vx = vy = 0
    placed = true
  }
  const steps = Math.max(1, Math.min(4, Math.round(deltaMs / (1000 / 60))))
  for (let i = 0; i < steps; i++) {
    vx = (vx + (state.pointer.x - x) * 0.24) * 0.58
    vy = (vy + (state.pointer.y - y) * 0.24) * 0.58
    x += vx
    y += vy
  }
  el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`
}

onMounted(() => { unregister = registerTickerCallback(frame) })
onUnmounted(() => unregister?.())
</script>

<template>
  <div
    ref="root"
    class="cursor pointer-events-none fixed top-0 left-0 z-60"
    :class="[`is-${mode}`, { 'is-visible': visible }]"
    aria-hidden="true"
  >
    <span class="part cross" />
    <span class="part ring" />
    <span class="part lens data-text">{{ state.cursorLabel }}</span>
  </div>
</template>

<style scoped>
.cursor { opacity: 0; transition: opacity 180ms var(--ease-out-quint); }
.cursor.is-visible { opacity: 1; }

.part {
  position: absolute;
  top: 0;
  left: 0;
  translate: -50% -50%;
  opacity: 0;
  transform: scale(0.6);
  transition: opacity 180ms var(--ease-out-quint), transform 240ms var(--ease-out-quint);
}

.cross {
  width: 18px;
  height: 18px;
  background:
    radial-gradient(circle, var(--ds-accent) 2.5px, transparent 3px),
    linear-gradient(var(--ds-text), var(--ds-text)) center / 100% 1px no-repeat,
    linear-gradient(var(--ds-text), var(--ds-text)) center / 1px 100% no-repeat;
  -webkit-mask: radial-gradient(circle, #000 3px, transparent 3.5px 5px, #000 5.5px);
  mask: radial-gradient(circle, #000 3px, transparent 3.5px 5px, #000 5.5px);
}
.ring {
  width: 44px;
  height: 44px;
  border: 1.5px solid var(--ds-accent);
  border-radius: 50%;
}
.lens {
  padding: 0.6rem 1rem;
  white-space: nowrap;
  border-radius: 999px;
  background: var(--ds-accent);
  color: var(--ds-on-accent);
  font-weight: 700;
}

.is-default .cross,
.is-pointer .ring,
.is-lens .lens { opacity: 1; transform: scale(1); }
</style>
