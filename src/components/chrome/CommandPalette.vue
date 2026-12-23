<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { useCraftInspector } from '@/composables/useCraftInspector'
import { scrollToAct, selectProject } from '@/composables/useMasterTicker'
import { useTheme } from '@/composables/useTheme'
import { ACTS, CLIENT_PROJECTS, FLAGSHIP_PROJECTS, PROFILE } from '@/data/portfolio'

interface Command { id: string; group: string; label: string; hint?: string; keywords?: string; run: () => void }

const { isLight, toggleTheme } = useTheme()

const inspector = useCraftInspector()
const query = ref('')
const active = ref(0)
const status = ref('')
let pending = 0
let returnFocus: HTMLElement | null = null

const emit = (name: string, detail?: unknown) => window.dispatchEvent(new CustomEvent(name, { detail }))
const visit = (url: string) => window.open(url, '_blank', 'noopener,noreferrer')
/** travel after the dialog has released its scroll lock and focus */
function later(fn: () => void) {
  window.clearTimeout(pending)
  pending = window.setTimeout(fn, 60)
}
async function copyEmail() {
  try {
    await navigator.clipboard.writeText(PROFILE.email)
    status.value = 'Email copied'
  } catch {
    status.value = `Copy failed: ${PROFILE.email}`
    inspector.paletteOpen = true
  }
}

const commands: Command[] = [
  ...ACTS.map((act) => ({
    id: `act-${act.id}`, group: 'Acts', label: act.label, hint: act.roman,
    run: () => later(() => { selectProject(null); scrollToAct(act.id) }),
  })),
  ...[...FLAGSHIP_PROJECTS, ...CLIENT_PROJECTS].map((project) => ({
    id: `project-${project.slug}`, group: 'Projects', label: project.title,
    run: () => later(() => selectProject(project.slug)),
  })),
  { id: 'telemetry', group: 'Inspector', label: 'Toggle Craft Telemetry', hint: 'Shift D', run: () => later(() => emit('continuum:telemetry-toggle')) },
  { id: 'wireframe', group: 'Inspector', label: 'Toggle Wireframe', hint: 'X', run: () => { inspector.wireframeMode = !inspector.wireframeMode } },
  { id: 'contrast', group: 'Inspector', label: 'Toggle Contrast Probe', run: () => { inspector.contrastProbeMode = !inspector.contrastProbeMode } },
  { id: 'tabs', group: 'Inspector', label: 'Toggle Tab Order', run: () => { inspector.tabOrderMode = !inspector.tabOrderMode } },
  {
    id: 'theme', group: 'Theme', keywords: 'theme mode light dark fire ice toggle appearance colour color',
    get label() { return isLight.value ? 'Switch to Dark theme' : 'Switch to Light theme' },
    run: toggleTheme,
  },
  { id: 'deck', group: 'Audio', label: 'Open or Close Lo-Fi Deck', run: () => later(() => emit('continuum:toggle-deck', {})) },
  { id: 'lofi', group: 'Audio', label: 'Play or Pause Lo-Fi', run: () => emit('aaliyan:toggle-lofi') },
  { id: 'sfx', group: 'Audio', label: 'Toggle Sound Effects', run: () => emit('aaliyan:toggle-sfx') },
  { id: 'email', group: 'Links', label: 'Copy Email', hint: PROFILE.email, run: copyEmail },
  { id: 'resume', group: 'Links', label: 'Open Résumé', keywords: 'resume cv', run: () => visit(PROFILE.resumeWeb) },
  { id: 'resume-pdf', group: 'Links', label: 'Open Résumé PDF', keywords: 'resume cv print', run: () => visit(PROFILE.resumePdf) },
  { id: 'github', group: 'Links', label: 'Open GitHub', run: () => visit(PROFILE.github) },
  { id: 'linkedin', group: 'Links', label: 'Open LinkedIn', run: () => visit(PROFILE.linkedin) },
]

const results = computed(() => {
  const words = query.value.toLowerCase().split(/\s+/).filter(Boolean)
  return commands.filter((c) => words.every((word) => `${c.group} ${c.label} ${c.hint ?? ''} ${c.keywords ?? ''}`.toLowerCase().includes(word)))
})

function run(command: Command | undefined) {
  if (!command) return
  status.value = ''
  inspector.paletteOpen = false
  command.run()
}

function onKeys(event: KeyboardEvent) {
  if (event.isComposing) return
  const count = results.value.length
  if (event.key === 'Enter') {
    event.preventDefault()
    run(results.value[active.value])
    return
  }
  if ((event.key !== 'ArrowDown' && event.key !== 'ArrowUp') || !count) return
  event.preventDefault()
  active.value = (active.value + (event.key === 'ArrowDown' ? 1 : count - 1)) % count
  void nextTick(() => document.getElementById(`cmd-${results.value[active.value]?.id}`)?.scrollIntoView({ block: 'nearest' }))
}

const lock = (locked: boolean) => window.dispatchEvent(new CustomEvent('continuum:scroll-lock', { detail: { locked, source: 'command-palette' } }))

watch(query, () => { active.value = 0 })
watch(() => inspector.paletteOpen, (open) => {
  lock(open)
  if (!open) return
  returnFocus = document.activeElement as HTMLElement | null
  query.value = ''
  active.value = 0
})
/** focusing the field on a touch screen would open the keyboard over the list */
function onOpenFocus(event: Event) {
  if (!window.matchMedia('(pointer: coarse)').matches) return
  event.preventDefault()
  ;(event.target as HTMLElement | null)?.focus()
}
/** the palette opens from several places, so there is no single trigger for the dialog to return to */
function onCloseFocus(event: Event) {
  event.preventDefault()
  returnFocus?.focus({ preventScroll: true })
}

onUnmounted(() => {
  window.clearTimeout(pending)
  if (inspector.paletteOpen) lock(false)
})
</script>

<template>
  <span class="sr-only" role="status">{{ status }}</span>
  <DialogRoot v-model:open="inspector.paletteOpen">
    <DialogPortal>
      <DialogOverlay class="palette-overlay" />
      <DialogContent class="palette" data-no-blackhole @open-auto-focus="onOpenFocus" @close-auto-focus="onCloseFocus" @keydown="onKeys">
        <DialogTitle class="sr-only">Command palette</DialogTitle>
        <DialogDescription class="sr-only">Search commands, move with arrow keys, run with Enter.</DialogDescription>
        <div class="palette-head">
        <input
          v-model="query" class="palette-input" type="text" role="combobox" aria-label="Search commands"
          aria-controls="cmd-list" aria-expanded="true" autocomplete="off" spellcheck="false" placeholder="Search commands"
          :aria-activedescendant="results[active] ? `cmd-${results[active]!.id}` : undefined"
        >
        <DialogClose class="palette-close tactile" @keydown.enter.stop>Close</DialogClose>
        </div>
        <ul id="cmd-list" class="palette-list" role="listbox" aria-label="Commands" data-lenis-prevent>
          <li
            v-for="(command, i) in results" :id="`cmd-${command.id}`" :key="command.id" class="palette-row"
            role="option" :aria-selected="i === active" @pointermove="active = i" @click="run(command)"
          >
            <span class="palette-group">{{ command.group }}</span>
            <span>{{ command.label }}</span>
            <span class="palette-hint">{{ command.hint }}</span>
          </li>
        </ul>
        <p v-if="!results.length" class="palette-empty">No matching command.</p>
        <p v-if="status.startsWith('Copy failed')" class="palette-empty">{{ status }}</p>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
.palette-overlay { position: fixed; inset: 0; z-index: 80; background: color-mix(in srgb, var(--ds-surface) 78%, transparent); }
.palette {
  position: fixed; top: 14dvh; left: 50%; translate: -50% 0; z-index: 81;
  display: flex; flex-direction: column;
  width: min(34rem, calc(100vw - 1.5rem)); max-height: 70dvh;
  border: 1px solid var(--ds-border); border-top-color: var(--ds-accent); border-radius: 4px;
  background: var(--ds-surface-elevated); color: var(--ds-text);
}
.palette-input { width: 100%; padding: 0.85rem 1rem; border: 0; border-bottom: 1px solid var(--ds-border); background: transparent; color: inherit; }
.palette-input:focus-visible { outline: 2px solid var(--ds-accent); outline-offset: -2px; }
.palette-head { display: flex; }
.palette-close { flex: none; min-width: 44px; padding: 0 1rem; border-bottom: 1px solid var(--ds-border); color: var(--ds-text-muted); font-size: 0.875rem; }
.palette-close:is(:hover, :focus-visible) { color: var(--ds-text); }
.palette:focus-visible { outline: none; }
@media (pointer: coarse) {
  .palette { top: 0.75rem; max-height: calc(100dvh - 1.5rem); }
  .palette .palette-row { min-height: 44px; align-items: center; }
}
.palette-list { margin: 0; padding: 0.3rem; overflow-y: auto; overscroll-behavior: contain; list-style: none; }
.palette-row { display: grid; grid-template-columns: 6rem 1fr auto; gap: 0.75rem; align-items: baseline; padding: 0.5rem 0.7rem; border-radius: 2px; cursor: pointer; }
.palette-row[aria-selected='true'] { background: var(--ds-surface-interactive); box-shadow: inset 2px 0 0 var(--ds-accent); }
.palette-group, .palette-hint { color: var(--ds-text-muted); font-family: var(--ds-font-mono); font-size: 0.75rem; font-variant-numeric: tabular-nums; }
.palette-hint { overflow: hidden; text-overflow: ellipsis; }
/* ── hover pass: Dark Continuum V2 ── */
.palette { transition: border-color 220ms var(--ease-out-quint), box-shadow 260ms var(--ease-out-quint); }
.palette:hover { box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-accent) 30%, transparent), inset 0 0 28px -16px var(--ds-particle-gold); }
.palette-input { transition: border-color 180ms var(--ease-out-quint), background-color 180ms var(--ease-out-quint); }
.palette-input:hover { border-bottom-color: var(--ds-accent); background: color-mix(in srgb, var(--ds-surface-interactive) 40%, transparent); }
.palette-row {
  position: relative;
  transition: background-color 160ms var(--ease-out-quint), box-shadow 220ms var(--ease-out-quint), color 160ms var(--ease-out-quint), scale 160ms var(--ease-out-quint);
}
.palette-row:hover { background: var(--ds-surface-interactive); box-shadow: inset 2px 0 0 var(--ds-accent); }
.palette-row:active { scale: 0.97; }
.palette-row > :nth-child(2) { transition: color 160ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.palette-row:is(:hover, [aria-selected='true']) > :nth-child(2) { color: var(--ds-text); text-shadow: 0 0 12px color-mix(in srgb, var(--ds-accent) 35%, transparent); }
.palette-group, .palette-hint { transition: color 160ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.palette-row:is(:hover, [aria-selected='true']) .palette-group { color: var(--ds-accent); }
.palette-row:is(:hover, [aria-selected='true']) .palette-hint { color: var(--ds-particle-gold); text-shadow: 0 0 8px color-mix(in srgb, var(--ds-particle-gold) 45%, transparent); }
.palette-empty { transition: color 180ms var(--ease-out-quint); }
.palette-empty:hover { color: var(--ds-text); }
@media (prefers-reduced-motion: reduce) {
  .palette-row:active { scale: none; }
}
.palette-empty { margin: 0; padding: 0.85rem 1rem; color: var(--ds-text-muted); }

/* ── Ice (light) theme ── */
:root[data-theme='light'] .palette-overlay {
  background: var(--ds-scrim);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
}
:root[data-theme='light'] .palette {
  background: var(--ds-glass-strong);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  backdrop-filter: blur(22px) saturate(180%);
  box-shadow: var(--ds-shadow-lift), inset 0 1px 0 var(--ds-sheen);
}
:root[data-theme='light'] .palette:hover { box-shadow: var(--ds-shadow-lift), 0 0 0 1px color-mix(in srgb, var(--ds-accent) 30%, transparent), inset 0 0 28px -16px var(--ds-frost-glint); }
:root[data-theme='light'] .palette-row:is(:hover, [aria-selected='true']) > :nth-child(2),
:root[data-theme='light'] .palette-row:is(:hover, [aria-selected='true']) .palette-hint { text-shadow: none; }

:root[data-theme='light'] .palette {
  isolation: isolate;
  background: var(--ds-ice-glass-bg);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] .palette-input {
  isolation: isolate;
  background: var(--ds-ice-glass-control);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] .palette:hover,
:root[data-theme='light'] .palette-input:hover {
  box-shadow: var(--ds-ice-glass-shadow-hover);
}

:root:not([data-theme='light']) .palette:hover,
:root:not([data-theme='light']) .palette-input:hover,
:root:not([data-theme='light']) .palette-row:hover {
  border-color: #ffc355 #f06019 #86152b #ffe5a4;
  box-shadow: inset 0 0 0 1px #f06019, 0 0 12px rgb(255 105 33 / 0.58);
}
</style>
