<script setup lang="ts">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, ref } from 'vue'
import { chapters, identity, type ChapterId } from '../../data/portfolio'

const props = defineProps<{
  activeChapter: ChapterId
  loopProgress: number
  isInfinite: boolean
  theme: 'light' | 'dark'
}>()

const emit = defineEmits<{ (e: 'jump', chapterId: ChapterId): void }>()

const links = chapters.filter((chapter) => chapter.id !== 'overlook')
const open = ref(false)

const turn = computed(() => {
  const p = props.loopProgress
  // A finite document stops at 359 instead of wrapping back to 000 at the foot.
  return props.isInfinite ? ((p % 1) + 1) % 1 : Math.min(359 / 360, Math.max(0, p))
})
const degrees = computed(() => String(Math.floor(turn.value * 360)).padStart(3, '0'))

function jump(id: ChapterId): void {
  open.value = false
  emit('jump', id)
}
</script>

<template>
  <header class="rail" :data-theme="theme">
    <a class="wordmark" href="#cover" @click.prevent="jump('cover')">{{ identity.fullName }}</a>
    <nav class="chapters" aria-label="Chapters">
      <a
        v-for="chapter in links"
        :key="chapter.id"
        class="item"
        :href="`#${chapter.id}`"
        :aria-current="chapter.id === activeChapter ? 'location' : undefined"
        @click.prevent="jump(chapter.id)"
        >{{ chapter.label }}</a
      >
    </nav>
    <a class="resume" :href="identity.resumePdf" target="_blank" rel="noopener">Résumé</a>
  </header>

  <PopoverRoot v-model:open="open">
    <PopoverTrigger class="compass" :data-theme="theme" :aria-label="`Menu / Compass, ${degrees} degrees`">
      <svg class="dial" viewBox="0 0 80 80" aria-hidden="true" :style="{ transform: `rotate(${turn * 360}deg)` }">
        <circle cx="40" cy="40" r="36" fill="none" stroke="currentColor" stroke-width="1" />
        <circle cx="40" cy="40" r="31" fill="none" stroke="currentColor" stroke-width="5" stroke-dasharray="1 7.115" />
        <path d="M40 1 L45 12 L35 12 Z" class="needle" />
      </svg>
      <span class="label">Menu<span class="sr-only"> / Compass</span></span>
      <span class="degrees data-type">{{ degrees }}°</span>
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent class="compass-sheet" side="top" align="end" :side-offset="8" :collision-padding="16" :data-theme="theme">
        <nav aria-label="Compass chapters">
          <button
            v-for="chapter in links"
            :key="chapter.id"
            type="button"
            class="row"
            :aria-current="chapter.id === activeChapter ? 'location' : undefined"
            @click="jump(chapter.id)"
          >
            {{ chapter.label }}
          </button>
        </nav>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<style>
/* Unscoped: the popover is portalled outside this component, and Reka copies its z-index to the wrapper. */
.compass-sheet {
  z-index: 50;
  min-width: 13rem;
  padding: 0.25rem;
  border: 1px solid var(--ds-text-muted);
  background: var(--ds-surface-raised);
  color: var(--ds-text);
}
</style>

<style scoped>
.rail {
  position: fixed;
  inset: 0 0 auto;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  height: 3.5rem;
  /* The right slot below 64rem belongs to the docked compass. */
  padding: 0 8rem 0 0.75rem;
  border-bottom: 1px solid var(--ds-border);
}

.wordmark,
.item,
.resume {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  color: var(--ds-text);
  text-decoration: none;
  white-space: nowrap;
  transition: transform 160ms var(--ease-press);
}

.wordmark {
  font-family: var(--font-display);
  font-weight: 700;
  text-transform: uppercase;
}

.chapters {
  display: none;
  gap: 1.5rem;
}

.item {
  color: var(--ds-text-muted);
  font-size: 0.9375rem;
}

.item:hover,
.item:focus-visible,
.item[aria-current] {
  color: var(--ds-text);
  text-decoration: underline;
  text-decoration-color: var(--ds-accent);
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}

.resume {
  min-height: 2.25rem;
  padding: 0 0.75rem;
  border: 1px solid var(--ds-text-muted);
  border-radius: var(--radius-control);
}

.wordmark:active,
.item:active,
.resume:active,
.compass:active,
.row:active {
  transform: scale(0.97);
}

/* Below 64rem the trigger docks in the rail, so it never floats over page copy. */
.compass {
  position: fixed;
  top: 0.375rem;
  right: 0.75rem;
  width: 6.5rem;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  min-height: 2.75rem;
  padding: 0 0.5rem;
  border: 1px solid var(--ds-text-muted);
  border-radius: var(--radius-control);
  background: var(--ds-surface-raised);
  color: var(--ds-text);
  cursor: pointer;
  transition: transform 160ms var(--ease-press);
}

.dial {
  display: none;
}

.needle {
  fill: var(--ds-accent);
}

.degrees {
  min-width: 4ch;
  text-align: right;
}

.row {
  display: block;
  width: 100%;
  min-height: 2.75rem;
  padding: 0 0.75rem;
  border: 0;
  border-radius: var(--radius-control);
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: transform 160ms var(--ease-press);
}

.row:hover,
.row:focus-visible,
.row[aria-current] {
  background: var(--ds-accent);
  color: var(--ds-on-accent);
}

@media (max-width: 23.99rem) {
  .rail {
    padding-right: 4.75rem;
  }

  .wordmark {
    font-size: 0.875rem;
  }

  .compass {
    width: 3.5rem;
  }

  .degrees {
    display: none;
  }
}

@media (min-width: 64rem) {
  .rail {
    padding: 0 2rem;
  }

  .chapters {
    display: flex;
  }

  .compass {
    top: auto;
    right: 1rem;
    bottom: 1rem;
    width: 5.5rem;
    height: 5.5rem;
    padding: 0;
    border-radius: 50%;
  }

  .dial {
    display: block;
    position: absolute;
    inset: 0.25rem;
    width: calc(100% - 0.5rem);
    height: calc(100% - 0.5rem);
  }

  .label {
    display: none;
  }

  .degrees {
    text-align: center;
  }
}
</style>
