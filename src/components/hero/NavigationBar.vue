<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle, DialogTrigger } from 'reka-ui'
import { scrollToAct, useContinuumState } from '@/composables/useMasterTicker'
import { ACTS, PROFILE, type ActId } from '@/data/portfolio'
import { vMagnetic } from './magnetic'

const state = useContinuumState()
const open = ref(false)
let pending = 0
let wide: MediaQueryList | null = null

const closeWhenWide = () => {
  if (wide?.matches) open.value = false
}

function jumpFromSheet(id: ActId) {
  open.value = false
  // let the dialog release its scroll lock before travelling
  pending = window.setTimeout(() => scrollToAct(id), 60)
}

onMounted(() => {
  wide = window.matchMedia('(min-width: 64rem)')
  wide.addEventListener('change', closeWhenWide)
})
onUnmounted(() => {
  wide?.removeEventListener('change', closeWhenWide)
  window.clearTimeout(pending)
})
</script>

<template>
  <header class="fixed inset-x-0 top-0 z-40 px-3 pt-3 pl-9 lg:px-6 lg:pl-16">
    <div class="bar flex h-14 items-center justify-between gap-3 px-3 lg:px-4">
      <button v-magnetic type="button" class="wordmark tactile font-display" @click="scrollToAct('hero')">
        {{ PROFILE.fullName }}
      </button>

      <nav aria-label="Sections" class="hidden lg:block">
        <ul class="flex items-center">
          <li v-for="(act, i) in ACTS" :key="act.id">
            <button
              type="button"
              class="link tactile"
              :class="{ 'is-active': state.activeActIndex === i }"
              :aria-current="state.activeActIndex === i ? 'location' : undefined"
              @pointerenter="state.setCursor('pointer')"
              @pointerleave="state.setCursor('default')"
              @click="scrollToAct(act.id)"
            >
              {{ act.label }}
            </button>
          </li>
        </ul>
      </nav>

      <div class="flex items-center gap-2">
        <button v-magnetic type="button" class="cta" @click="scrollToAct('contact')">Contact</button>

        <DialogRoot v-model:open="open">
          <DialogTrigger class="menu tactile lg:hidden">Menu</DialogTrigger>
          <DialogPortal>
            <DialogOverlay class="overlay fixed inset-0 z-50" />
            <DialogContent class="sheet fixed inset-x-0 top-0 z-50 max-h-dvh overflow-y-auto p-5" data-lenis-prevent :aria-describedby="undefined">
              <div class="flex items-center justify-between">
                <DialogTitle class="font-display text-lg">Sections</DialogTitle>
                <DialogClose class="menu tactile">Close</DialogClose>
              </div>
              <ul class="mt-4">
                <li v-for="(act, i) in ACTS" :key="act.id" class="border-t border-line">
                  <button
                    type="button"
                    class="row tactile"
                    :class="{ 'is-active': state.activeActIndex === i }"
                    :aria-current="state.activeActIndex === i ? 'location' : undefined"
                    @click="jumpFromSheet(act.id)"
                  >
                    <span>{{ act.label }}</span>
                    <span class="data-text text-muted">{{ act.roman }}</span>
                  </button>
                </li>
              </ul>
            </DialogContent>
          </DialogPortal>
        </DialogRoot>
      </div>
    </div>
  </header>
</template>

<style scoped>
.bar,
.sheet {
  background: color-mix(in srgb, var(--ds-surface) 72%, transparent);
  border: 1px solid var(--ds-border);
  border-radius: 2px;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}
.sheet { background: color-mix(in srgb, var(--ds-surface) 94%, transparent); }
.overlay { background: color-mix(in srgb, var(--ds-surface) 60%, transparent); }

.wordmark {
  min-height: 2.75rem;
  white-space: nowrap;
  font-size: 1.15rem;
  font-variation-settings: 'opsz' 48, 'wght' 620, 'SOFT' 0, 'WONK' 0;
  color: var(--ds-text);
}

.link {
  position: relative;
  min-height: 2.75rem;
  padding: 0 0.7rem;
  font-size: 0.875rem;
  white-space: nowrap;
  color: var(--ds-text-muted);
  transition: color 180ms var(--ease-out-quint), transform 160ms var(--ease-out-quint);
}
.link::after {
  content: '';
  position: absolute;
  inset: auto 0.7rem 0.4rem;
  height: 2px;
  background: var(--ds-accent);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 320ms var(--ease-out-quint);
}
.link:hover,
.link.is-active { color: var(--ds-text); }
.link.is-active::after { transform: scaleX(1); }

.cta,
.menu {
  min-height: 2.5rem;
  padding: 0 0.9rem;
  border-radius: 2px;
  font-size: 0.875rem;
  font-weight: 600;
}
.cta {
  background: var(--ds-accent);
  color: var(--ds-on-accent);
  transition: translate 320ms var(--ease-out-quint), transform 160ms var(--ease-out-quint);
}
.cta:active { transform: scale(0.97); }
.wordmark { transition: translate 320ms var(--ease-out-quint), transform 160ms var(--ease-out-quint); }
.menu { border: 1px solid var(--ds-text-muted); color: var(--ds-text); }

.row {
  display: flex;
  width: 100%;
  min-height: 3.25rem;
  align-items: center;
  justify-content: space-between;
  color: var(--ds-text);
}
.row.is-active { color: var(--ds-accent); }

/* keeps passing text from showing above the floating bar */
header::before {
  content: '';
  position: absolute;
  inset: 0 0 -0.5rem;
  z-index: -1;
  pointer-events: none;
  background: linear-gradient(var(--ds-surface) 60%, transparent);
}
</style>
