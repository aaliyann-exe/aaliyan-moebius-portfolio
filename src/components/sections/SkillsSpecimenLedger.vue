<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { skills, toolCategories, type Skill } from '../../data/portfolio'
import { useMasterTicker } from '../../composables/useMasterTicker'

const props = defineProps<{ activeProofs: Record<string, boolean> }>()
const emit = defineEmits<{ (e: 'toggle-proof', id: Skill['id']): void }>()

const outlines = computed(() => !!props.activeProofs.vue)
const fpsEl = useTemplateRef<HTMLElement[]>('fps')
const velEl = useTemplateRef<HTMLElement[]>('vel')
const msEl = useTemplateRef<HTMLElement[]>('ms')
const wire = ref(false)
let off: (() => void) | undefined

function stop(): void {
  off?.()
  off = undefined
}

watch(
  () => !!props.activeProofs.javascript,
  (on) => sync(on),
)

function sync(on: boolean): void {
  stop()
  if (!on) return
  off = useMasterTicker().subscribe((tick) => {
    const [f] = fpsEl.value ?? []
    const [v] = velEl.value ?? []
    const [m] = msEl.value ?? []
    if (f) f.textContent = tick.fps.toFixed(0)
    if (v) v.textContent = tick.velocity.toFixed(1)
    if (m) m.textContent = tick.frameTimeMs.toFixed(1)
  })
}

watch(() => !!props.activeProofs.threejs, (on) => (wire.value = on), { immediate: true })

onMounted(() => sync(!!props.activeProofs.javascript))
onUnmounted(stop)
</script>

<template>
  <section id="skills" class="paper-grain px-5 py-20 md:px-10 lg:py-28" aria-labelledby="skills-title">
    <div class="mx-auto max-w-[80rem]" :class="outlines && 'islands'">
      <header class="island mb-10 border-b border-border pb-4" data-island="SectionHeader">
        <h2 id="skills-title">Skills</h2>
        <p class="mt-2 text-text-muted">Select a row to switch on its live proof.</p>
      </header>

      <ul class="border-t border-text">
        <li v-for="skill in skills" :key="skill.id" class="island border-b border-border" data-island="SkillRow">
          <button
            type="button"
            class="row grid w-full cursor-pointer gap-x-6 gap-y-1 px-2 py-5 text-left active:scale-[0.97] md:grid-cols-[13rem_9rem_minmax(0,1fr)_5rem]"
            :aria-pressed="!!activeProofs[skill.id]"
            :aria-controls="`proof-${skill.id}`"
            data-cursor="TOGGLE PROOF"
            @click="emit('toggle-proof', skill.id)"
          >
            <span class="font-display text-[1.5rem] leading-tight">{{ skill.name }}</span>
            <span class="data-type self-center">{{ skill.level }}</span>
            <span class="text-text-muted">{{ skill.note }}</span>
            <span
              class="data-type self-center justify-self-start border px-2 py-1 md:justify-self-end"
              :class="activeProofs[skill.id] ? 'border-accent bg-accent text-on-accent' : 'border-text-muted'"
              aria-hidden="true"
            >{{ activeProofs[skill.id] ? 'ON' : 'OFF' }}</span>
          </button>

          <div v-show="activeProofs[skill.id]" :id="`proof-${skill.id}`" class="px-2 pb-6">
            <div v-if="skill.id === 'html-css'" class="baseline bg-surface-raised p-4">
              <p class="font-display text-[1.5rem]">Text sitting on a 3rem baseline grid. Each line rests on a rule drawn with plain CSS.</p>
            </div>

            <dl v-else-if="skill.id === 'javascript'" class="data-type flex flex-wrap gap-x-10 gap-y-2 bg-surface-raised p-4">
              <div class="flex gap-2"><dt>FPS</dt><dd ref="fps" class="min-w-[4ch]">–</dd></div>
              <div class="flex gap-2"><dt>Scroll velocity</dt><dd ref="vel" class="min-w-[7ch]">0.0</dd></div>
              <div class="flex gap-2"><dt>Frame ms</dt><dd ref="ms" class="min-w-[5ch]">–</dd></div>
            </dl>

            <p v-else-if="skill.id === 'vue'" class="bg-surface-raised p-4">
              Dashed outlines now mark the Vue islands in this section, each labelled with its part name.
            </p>

            <ul v-else-if="skill.id === 'accessibility'" class="flex flex-wrap gap-3">
              <li class="data-type border border-text-muted bg-surface px-3 py-2 text-text">Ink on rag · 16.04:1 · AAA</li>
              <li class="data-type border border-text-muted bg-surface px-3 py-2 text-accent">Vermilion on rag · 5.30:1 · AA</li>
            </ul>

            <div v-else-if="skill.id === 'python'" class="bg-surface-raised p-4">
              <p class="data-type">rembg matte pipeline</p>
              <ol class="data-type mt-2 flex list-inside list-decimal flex-wrap gap-x-8 gap-y-1">
                <li>source photo</li>
                <li>rembg matte</li>
                <li>.webp + .png cutout</li>
              </ol>
              <p class="mt-2">The cutouts on this page came through this step.</p>
            </div>

            <div v-else class="flex flex-wrap items-center gap-6 bg-surface-raised p-4">
              <svg viewBox="0 0 120 120" class="h-28 w-28" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true">
                <path d="M20 40 60 20l40 20v44L60 104 20 84Z M20 40l40 20 40-20 M60 60v44" />
                <path v-if="wire" d="M20 40 60 104 100 40 20 40 M20 84 60 60l40 24 M60 20v40 M40 30l40 20v44 M80 30 40 50v44" />
              </svg>
              <p class="max-w-[36ch]">WebGL wireframe toggle: the 3D paper plates now draw as triangles.</p>
            </div>
          </div>
        </li>
      </ul>

      <div class="island mt-16 grid gap-8 md:grid-cols-3" data-island="ToolShelf">
        <div v-for="category in toolCategories" :key="category.name" class="border-t border-text pt-4">
          <h3>{{ category.name }}</h3>
          <p class="data-type text-text-muted">{{ category.scope }}</p>
          <ul class="mt-3">
            <li v-for="tool in category.tools" :key="tool" class="border-b border-border py-1">{{ tool }}</li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.row {
  transition: background-color 180ms var(--ease-press), transform 180ms var(--ease-press);
}

.row:hover,
.row:focus-visible {
  background-color: var(--ds-surface-raised);
}

.baseline p {
  line-height: 3rem;
  background-image: repeating-linear-gradient(to bottom, transparent 0 2.1rem, var(--ds-accent) 2.1rem calc(2.1rem + 1px), transparent calc(2.1rem + 1px) 3rem);
}

.islands .island {
  position: relative;
  outline: 1px dashed var(--ds-accent);
  outline-offset: 3px;
}

.islands .island::before {
  content: "<" attr(data-island) ">";
  position: absolute;
  right: 0;
  top: -0.7rem;
  background: var(--ds-surface);
  color: var(--ds-accent);
  font-family: var(--font-mono);
  font-size: 0.7rem;
  padding: 0 0.25rem;
}
</style>
