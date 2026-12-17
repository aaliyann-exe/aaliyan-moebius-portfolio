<script setup lang="ts">
import { useId } from 'vue'
import type { PersonalWorld } from '@/data/portfolio'

defineProps<{ id: PersonalWorld['id']; active?: boolean }>()
const uid = useId()
const g = (name: string) => `url(#${uid}-${name})`

/** die-cut outline per sticker; stroked wide in paper white behind the artwork */
const CUT: Record<PersonalWorld['id'], string> = {
  coffee: 'M38 66C30 54 56 40 50 26C58 14 74 24 72 36C80 16 104 18 98 40L116 62C146 58 152 98 114 106C110 116 104 122 98 126C134 130 130 146 76 146C22 146 18 130 54 126C42 114 36 92 38 66Z',
  minecraft: 'M80 10L98 22V44L140 68V96L80 150L20 96V68L52 50V34Z',
  blender: 'M80 8L94 30L128 46L134 92L154 114L140 134L114 126L80 144L46 126L20 136L8 114L26 94L30 46L66 30Z',
  anime: 'M22 30L140 18L150 104L94 112L58 146L60 116L16 116Z',
  perfumes: 'M62 14H98V44L124 62V136Q124 148 112 148H48Q36 148 36 136V62L62 44ZM112 18H148V52H112Z',
  music: 'M14 38Q14 28 24 28H136Q146 28 146 38V122Q146 132 136 132H24Q14 132 14 122Z',
}
</script>

<template>
  <svg class="sticker" :class="{ 'is-active': active }" viewBox="0 0 160 160" aria-hidden="true">
    <defs>
      <linearGradient :id="`${uid}-red`" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff9a7c" /><stop offset=".35" stop-color="#ff6a45" /><stop offset="1" stop-color="#a5331a" /></linearGradient>
      <linearGradient :id="`${uid}-gold`" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c9" /><stop offset=".45" stop-color="#e5c07b" /><stop offset="1" stop-color="#8d682c" /></linearGradient>
      <linearGradient :id="`${uid}-dark`" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3942" /><stop offset="1" stop-color="#121216" /></linearGradient>
      <linearGradient :id="`${uid}-glass`" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd9a8" /><stop offset=".3" stop-color="#e8a35c" /><stop offset=".75" stop-color="#b4622f" /><stop offset="1" stop-color="#d98d4e" /></linearGradient>
      <linearGradient :id="`${uid}-moss`" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c4cf72" /><stop offset="1" stop-color="#7d8b3c" /></linearGradient>
    </defs>

    <path class="cut" :d="CUT[id]" />

    <template v-if="id === 'coffee'">
      <ellipse cx="76" cy="134" rx="46" ry="9" fill="#cfc9bc" /><ellipse cx="76" cy="131" rx="36" ry="6" fill="#8f897d" />
      <path d="M110 72c28-6 34 26 0 30" fill="none" :stroke="g('red')" stroke-width="10" />
      <path d="M40 66h72c0 34-10 62-36 62S40 100 40 66Z" :fill="g('red')" />
      <ellipse cx="76" cy="66" rx="36" ry="10" fill="#f8efe0" /><ellipse cx="76" cy="66.5" rx="30" ry="7" fill="#6b3a1e" />
      <path d="M62 67c8-7 20-7 28 0-8 5-20 5-28 0ZM66 67h22" fill="none" stroke="#e8c89a" stroke-width="2" stroke-linecap="round" />
      <path class="flow" d="M64 48c-10-9 9-14 0-24M86 46c-10-9 9-14 0-22" fill="none" stroke="#9a989e" stroke-width="4" stroke-linecap="round" />
      <path d="M48 78c0 18 6 32 14 40" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round" />
    </template>

    <template v-else-if="id === 'minecraft'">
      <!-- floating blocky islet with a lantern -->
      <path d="M28 92l52 24 52-24-24 30-12-2-16 22-14-24-12 2Z" fill="#5c3b2a" />
      <path d="M28 76l52 24v18L28 92Z" fill="#b0714a" /><path d="M132 76l-52 24v18l52-26Z" fill="#834f35" />
      <path d="M80 52l52 24-52 24-52-24Z" :fill="g('moss')" />
      <path d="M28 76l52 24 52-24v7l-9 4v6l-9 4v-6l-34 16-18-8v7l-9-4v-7l-25-11Z" fill="#a3b153" />
      <path d="M60 36l18 8v34l-18-8Z" :fill="g('dark')" /><path d="M96 36l-18 8v34l18-8Z" fill="#232228" />
      <path d="M64 47l10 5v17l-10-5ZM92 47l-10 5v17l10-5Z" class="glow" fill="#ffd77a" />
      <path d="M78 26l18 10-18 8-18-8Z" :fill="g('gold')" />
      <path d="M106 66h6v-12h-6ZM100 56h18v-8h-18ZM104 48h10v-6h-10Z" fill="#d8db8c" />
      <path d="M44 74h8v4h-8ZM66 88h8v4h-8ZM104 80h8v4h-8Z" fill="#ffe7a8" />
    </template>

    <template v-else-if="id === 'blender'">
      <!-- faceted mesh with axis handles -->
      <path d="M16 116l64-28 64 28-64 30Z" :fill="g('dark')" />
      <path d="M38 106l64 30M58 97l64 29M122 106l-64 30M102 97l-64 29" stroke="#9a989e" stroke-opacity=".5" fill="none" />
      <path d="M80 38l38 24-10 42H52L42 62Z" :fill="g('gold')" />
      <path d="M80 38L62 68H42Z" fill="#fff3d2" /><path d="M80 38l18 30H62Z" fill="#f1d59a" /><path d="M98 68l20-6-10 42Z" fill="#8d682c" />
      <path d="M62 68h36l-18 36Z" :fill="g('red')" /><path d="M42 62l20 6-10 36ZM52 104l10-36 18 36Z" fill="#c89c52" />
      <path d="M80 38L62 68l18 36 18-36ZM42 62l20 6h36l20-6M52 104l10-36M108 104L98 68" fill="none" stroke="#3a2a12" stroke-width="1.5" />
      <path d="M80 38V16M108 104l34 16M52 104l-34 16" stroke="#f3f1ec" stroke-width="4" stroke-linecap="round" />
      <path d="M80 10l7 12H73Z" fill="#ff6a45" /><circle cx="142" cy="120" r="7" fill="#c4cf72" /><circle cx="18" cy="120" r="7" fill="#7bb8d9" />
      <path d="M38 62a4 4 0 1 0 8 0 4 4 0 1 0-8 0M114 62a4 4 0 1 0 8 0 4 4 0 1 0-8 0" fill="#fff" />
    </template>

    <template v-else-if="id === 'anime'">
      <!-- original manga panel: one wide eye and speed lines -->
      <path d="M24 32L138 22l9 80-55 7-28 29 2-27-48 1Z" fill="#f8f4ea" />
      <path d="M26 40l34 14M26 56l24 6M28 100l28-12M144 34l-32 18M146 54l-22 8M144 98l-28-12" stroke="#17161b" stroke-width="3" stroke-linecap="round" />
      <path d="M42 56q40-22 76-6" fill="none" stroke="#17161b" stroke-width="6" stroke-linecap="round" />
      <path d="M52 70q30-18 62-4-6 34-32 36-24-2-30-32Z" fill="#fff" stroke="#17161b" stroke-width="3" />
      <ellipse cx="84" cy="81" rx="19" ry="21" :fill="g('red')" /><ellipse cx="84" cy="84" rx="9" ry="12" fill="#17161b" />
      <circle cx="76" cy="72" r="7" fill="#fff" /><circle cx="93" cy="92" r="3" fill="#fff" />
      <path d="M50 70q32-22 66-4" fill="none" stroke="#17161b" stroke-width="6" stroke-linecap="round" />
      <path class="glow" d="M124 72l4 11 11 4-11 4-4 11-4-11-11-4 11-4Z" :fill="g('gold')" />
    </template>

    <template v-else-if="id === 'perfumes'">
      <rect x="118" y="22" width="26" height="26" rx="13" :fill="g('red')" />
      <path d="M96 30q12-8 24 2" fill="none" :stroke="g('gold')" stroke-width="5" />
      <rect x="66" y="18" width="28" height="24" rx="4" :fill="g('gold')" />
      <path d="M70 42h20v10H70Z" fill="#8d682c" />
      <path d="M62 50h36l20 16v70q0 6-6 6H48q-6 0-6-6V66Z" :fill="g('glass')" />
      <path d="M48 70l14-12v76H48Z" fill="#fff" fill-opacity=".32" /><path d="M112 70l-10-8v72h10Z" fill="#000" fill-opacity=".18" />
      <rect x="60" y="80" width="40" height="42" rx="2" fill="#f8f4ea" />
      <path d="M80 87c9 11 10 14 10 18a10 10 0 0 1-20 0c0-4 1-7 10-18Z" :fill="g('red')" />
      <path d="M68 118h24" stroke="#8d682c" stroke-width="2" />
      <g class="mist" fill="#f3f1ec"><circle cx="52" cy="30" r="3" /><circle cx="42" cy="22" r="2.4" /><circle cx="38" cy="36" r="2" /><circle cx="50" cy="16" r="1.6" /></g>
    </template>

    <template v-else>
      <!-- cassette -->
      <rect x="20" y="34" width="120" height="92" rx="7" :fill="g('dark')" />
      <rect x="30" y="42" width="100" height="58" rx="4" fill="#f8f4ea" />
      <path d="M30 50h100v10H30Z" :fill="g('red')" /><path d="M30 63h100v4H30Z" :fill="g('gold')" />
      <rect x="44" y="70" width="72" height="24" rx="12" fill="#26252c" />
      <g class="reel reel-l"><circle cx="57" cy="82" r="8" fill="#f8f4ea" /><path d="M57 74v16M49 82h16" stroke="#26252c" stroke-width="3" /></g>
      <g class="reel reel-r"><circle cx="103" cy="82" r="8" fill="#f8f4ea" /><path d="M103 74v16M95 82h16" stroke="#26252c" stroke-width="3" /></g>
      <path d="M74 78h12v8H74Z" fill="#8d682c" />
      <path d="M44 126l8-18h56l8 18Z" fill="#4a4952" /><circle cx="60" cy="118" r="3" fill="#121216" /><circle cx="100" cy="118" r="3" fill="#121216" />
      <path d="M26 40h36" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round" />
    </template>

    <path class="gloss" d="M20 74Q34 30 92 18" />
  </svg>
</template>

<style scoped>
.sticker { display: block; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 2px 1px rgb(0 0 0 / 0.55)) drop-shadow(0 14px 16px rgb(0 0 0 / 0.5)); }
.cut { fill: #f3f1ec; stroke: #f3f1ec; stroke-width: 13; stroke-linejoin: round; }
.gloss { fill: none; stroke: #fff; stroke-width: 7; stroke-linecap: round; opacity: 0.3; pointer-events: none; }
.reel-l { transform-origin: 57px 82px; }
.reel-r { transform-origin: 103px 82px; }
/* hover/focus on the emblem itself: gold bloom, micro-lift, gloss sweep, cut-edge rim */
.sticker { transition: filter 260ms var(--ease-out-quint), translate 260ms var(--ease-out-expo), scale 200ms var(--ease-out-quint); }
.sticker:hover, .sticker.is-active { filter: drop-shadow(0 2px 1px rgb(0 0 0 / 0.55)) drop-shadow(0 14px 16px rgb(0 0 0 / 0.5)) drop-shadow(0 0 12px rgb(229 192 123 / 0.45)); }
.sticker:hover .cut, .sticker.is-active .cut { fill: #fff6e2; stroke: #fff6e2; }
.cut { transition: fill 200ms, stroke 200ms; }
.gloss { transition: opacity 240ms var(--ease-out-quint), translate 500ms var(--ease-out-expo); }
.sticker:hover .gloss, .sticker.is-active .gloss { opacity: 0.55; translate: 6px 4px; }
.sticker:active { scale: 0.97; }
@media (prefers-reduced-motion: no-preference) { .sticker:hover { translate: 0 -3px; } }
@media (prefers-reduced-motion: reduce) { .sticker, .gloss { transition: filter 160ms, opacity 160ms; } .sticker:hover .gloss { translate: none; } }
.is-active .reel { animation: spin 3s linear infinite; }
.is-active .flow { stroke-dasharray: 14 6; animation: flow 900ms linear infinite; }
.is-active .glow { animation: glow 1.2s ease-in-out infinite alternate; }
.is-active .mist { animation: mist 1.4s ease-in-out infinite alternate; }
@keyframes spin { to { rotate: 360deg; } }
@keyframes flow { to { stroke-dashoffset: 20; } }
@keyframes glow { to { opacity: 0.55; } }
@keyframes mist { to { translate: -5px -4px; opacity: 0.5; } }
@media (prefers-reduced-motion: reduce) {
  .is-active .reel, .is-active .flow, .is-active .glow, .is-active .mist { animation: none; }
}

/* ── Ice (light) theme ── */
/* white die-cut stickers on frost: navy contact shadow keeps the cut edge legible */
:root[data-theme='light'] .sticker { filter: drop-shadow(0 0 0.5px rgb(11 22 38 / 0.35)) drop-shadow(0 2px 1px rgb(11 22 38 / 0.22)) drop-shadow(0 14px 16px rgb(11 22 38 / 0.18)); }
:root[data-theme='light'] .sticker:is(:hover, .is-active) { filter: drop-shadow(0 0 0.5px rgb(11 22 38 / 0.35)) drop-shadow(0 2px 1px rgb(11 22 38 / 0.22)) drop-shadow(0 14px 16px rgb(11 22 38 / 0.18)) drop-shadow(0 0 12px color-mix(in srgb, var(--ds-frost-glint) 55%, transparent)); }
:root[data-theme='light'] .cut { fill: #ffffff; stroke: #ffffff; }
</style>
