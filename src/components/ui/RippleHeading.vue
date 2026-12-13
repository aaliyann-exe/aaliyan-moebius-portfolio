<script setup lang="ts">
import { computed, ref } from 'vue'
import { isCleanJ, useGlyphRipple } from '@/composables/useGlyphRipple'

const props = withDefaults(defineProps<{
  tag?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span'
  text: string
  radius?: number
  /** holds the rest pose: loop clone, or any static copy */
  inactive?: boolean
}>(), { tag: 'h2', radius: 180, inactive: false })

const root = ref<HTMLElement | null>(null)
const isHeading = computed(() => props.tag.startsWith('h'))
// radius is read once at setup
const { words } = useGlyphRipple(root, () => props.text, { radius: props.radius, disabled: () => props.inactive })
</script>

<template>
  <component :is="tag" ref="root" class="glyph-text font-display" :aria-label="isHeading ? text : undefined">
    <span v-if="!isHeading" class="sr-only select-none">{{ text }}</span>
    <span aria-hidden="true"><template v-for="w in words" :key="w.key"><span class="glyph-word"><span v-for="(c, i) in w.chars" :key="i" class="glyph-char" :class="{ 'glyph-clean-j': isCleanJ(c) }" data-glyph>{{ c }}</span></span>{{ ' ' }}</template></span>
  </component>
</template>
