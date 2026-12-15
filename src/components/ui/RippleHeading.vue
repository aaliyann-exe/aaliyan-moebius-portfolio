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
  <component :is="tag" ref="root" class="glyph-text font-display ripple-heading" :data-hover="inactive ? undefined : 'heading'" :aria-label="isHeading ? text : undefined">
    <span v-if="!isHeading" class="sr-only select-none">{{ text }}</span>
    <span aria-hidden="true"><template v-for="w in words" :key="w.key"><span class="glyph-word"><span v-for="(c, i) in w.chars" :key="i" class="glyph-char" :class="{ 'glyph-clean-j': isCleanJ(c) }" data-glyph>{{ c }}</span></span>{{ ' ' }}</template></span>
  </component>
</template>

<style scoped>
.ripple-heading :deep(.glyph-char) {
  transition: text-shadow 220ms var(--ease-out-quint);
}
.ripple-heading:hover :deep(.glyph-char) {
  text-shadow: 0 0 22px color-mix(in srgb, var(--ds-accent) 28%, transparent);
}
.ripple-heading :deep(.glyph-char:hover) {
  text-shadow: 0 0 16px color-mix(in srgb, var(--ds-accent) 60%, transparent), 0 1px 0 color-mix(in srgb, var(--ds-particle-gold) 70%, transparent);
}
</style>
