<script setup lang="ts">
import { useId } from 'vue'
import type { PersonalWorld } from '@/data/portfolio'

defineProps<{ id: PersonalWorld['id']; active?: boolean; ice?: boolean }>()
const uid = useId()
const g = (name: string) => `url(#${uid}-${name})`

/** die-cut outline per sticker; stroked wide in paper white behind the artwork */
const CUT: Record<PersonalWorld['id'], string> = {
  coffee: 'M32 48H55L48 19L61 15L73 48H128V61L111 144H49L32 61Z',
  minecraft: 'M80 10L98 22V44L140 68V96L80 150L20 96V68L52 50V34Z',
  blender: 'M80 37a62 47 0 1 1 0 94 62 47 0 1 1 0-94Z M80 74a17 10 0 1 0 0 20 17 10 0 1 0 0-20Z',
  anime: 'M22 30L140 18L150 104L94 112L58 146L60 116L16 116Z',
  perfumes: 'M59 17H101V48L122 61V135Q122 145 112 145H48Q38 145 38 135V61L59 48Z',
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

    <path class="cut" :d="CUT[id]" fill-rule="evenodd" />

    <template v-if="id === 'coffee'">
      <path v-if="ice" d="M64 65L54 19" stroke="#c72728" stroke-width="10" />
      <path d="M36 56h88l-16 85H52Z" :fill="ice ? g('glass') : '#bd181e'" />
      <path v-if="ice" d="M40 65h80l-4 22H44Z" fill="#ead7bd" />
      <path d="M36 48h88l4 13H32Z" :fill="ice ? '#e8edf2' : '#251d1e'" />
      <text x="80" y="105" text-anchor="middle" fill="#fff" font-family="cursive" font-size="15" font-style="italic" font-weight="bold" transform="rotate(-12 80 105)">Tim Hortons</text>
      <path v-if="!ice" class="flow" d="M78 40c-8-7 7-12 0-20m16 20c-8-7 7-12 0-20" fill="none" stroke="#aca3a0" stroke-width="3" stroke-linecap="round" />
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
      <path d="M80 40a60 44 0 1 1 0 88 60 44 0 1 1 0-88Zm0 34a18 11 0 1 0 0 22 18 11 0 1 0 0-22Z" fill="#be7748" fill-rule="evenodd" />
      <path d="M80 39c32 0 58 16 59 38-4 12-14 19-24 16-7-2-6 9-17 12-15 4-18-6-29-4-13 2-29-3-30-11-12 0-19-7-18-14C24 56 49 39 80 39Zm0 33c-11 0-18 5-18 11s7 11 18 11 18-5 18-11-7-11-18-11Z" :fill="ice ? '#fffaf3' : '#4a2419'" fill-rule="evenodd" />
      <path d="m45 63 7-3m20-9 6 1m17 5 5-3m16 17 6 2m-16 18 6-3m-65-9 4 4" fill="none" stroke="#d0836a" stroke-width="3" stroke-linecap="round" />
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
      <rect x="59" y="17" width="42" height="35" rx="3" :fill="ice ? '#beced8' : g('dark')" />
      <path d="M62 48h36l23 14v72q0 8-8 8H47q-8 0-8-8V62Z" :fill="ice ? '#397b9e' : '#8f152f'" />
      <path d="M46 69l10-8v68H46Z" fill="#fff" fill-opacity=".32" /><path d="M113 68l-8-8v70h8Z" fill="#000" fill-opacity=".28" />
      <text x="80" y="95" text-anchor="middle" fill="#fff" font-family="serif" font-size="15">HAWAS</text>
      <text x="80" y="112" text-anchor="middle" fill="#fff" font-size="11">{{ ice ? 'ICE' : 'FIRE' }}</text>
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
