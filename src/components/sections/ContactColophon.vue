<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { contactChannels, identity } from '../../data/portfolio'
import { useMasterTicker } from '../../composables/useMasterTicker'

defineProps<{ isInfinite: boolean; prefersReducedMotion: boolean }>()
const emit = defineEmits<{ (e: 'return-to-cover'): void }>()

const format = new Intl.DateTimeFormat('en-GB', {
  timeZone: identity.timeZone,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
const clock = ref(format.format(new Date()))
const status = ref<'idle' | 'copied' | 'failed'>('idle')
let resetAt = 0
let off: (() => void) | undefined

async function copyEmail(): Promise<void> {
  try {
    await navigator.clipboard.writeText(identity.email)
    status.value = 'copied'
  } catch {
    status.value = 'failed'
  }
  resetAt = performance.now() + 2800
}

onMounted(() => {
  off = useMasterTicker().subscribe(() => {
    const now = format.format(new Date())
    if (now !== clock.value) clock.value = now
    if (status.value !== 'idle' && performance.now() > resetAt) status.value = 'idle'
  })
})
onUnmounted(() => off?.())
</script>

<template>
  <footer id="contact" data-theme="dark" class="paper-grain px-5 py-20 md:px-10 lg:py-28" aria-labelledby="contact-title">
    <div class="relative z-[2] mx-auto max-w-[80rem]">
      <h2 id="contact-title" class="mb-4">Colophon</h2>
      <p class="font-display text-[1.5rem]">{{ identity.availability }}</p>
      <p class="data-type mt-2 text-text-muted"><time>{{ clock }}</time> · {{ identity.timeZoneLabel }}</p>

      <div class="mt-10 flex flex-wrap items-center gap-5">
        <button
          type="button"
          class="press cursor-pointer rounded-control border border-accent bg-accent px-5 py-3 font-semibold text-on-accent active:scale-[0.97]"
          data-cursor="COPY EMAIL"
          @click="copyEmail"
        >Copy {{ identity.email }}</button>
        <p role="status" class="min-h-10">
          <span v-if="status === 'copied'" class="stamp data-type">COPIED TO CLIPBOARD</span>
          <span v-else-if="status === 'failed'">Copy failed. Select the address below instead.</span>
        </p>
      </div>

      <ul class="mt-12 border-t border-text">
        <li v-for="channel in contactChannels" :key="channel.id" class="grid gap-2 border-b border-border py-5 md:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)]">
          <span class="data-type text-text-muted">{{ channel.label }}</span>
          <a
            :href="channel.href"
            class="link break-all"
            :target="channel.id === 'email' ? undefined : '_blank'"
            rel="noopener noreferrer"
            data-cursor="OPEN CHANNEL ↗"
          >{{ channel.value }}</a>
          <p>{{ channel.note }}</p>
        </li>
      </ul>

      <div class="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
        <a class="link" :href="identity.resumeWeb" target="_blank" rel="noopener noreferrer" data-cursor="READ RÉSUMÉ ↗">Résumé (web)</a>
        <a class="link" :href="identity.resumePdf" target="_blank" rel="noopener noreferrer" data-cursor="OPEN PDF ↗">Résumé (PDF)</a>
        <button
          type="button"
          class="press cursor-pointer rounded-control border active:scale-[0.97]"
          :class="!isInfinite || prefersReducedMotion
            ? 'w-full border-text bg-surface-raised px-6 py-4 font-display text-[1.5rem] sm:ml-auto sm:w-auto'
            : 'data-type ml-auto border-text-muted px-4 py-2'"
          data-cursor="TO COVER ↑"
          @click="emit('return-to-cover')"
        >Return to Cover ↑</button>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.press {
  transition: transform 180ms var(--ease-press);
}

.link {
  text-decoration: underline;
  text-underline-offset: 0.25em;
  text-decoration-thickness: 1px;
}

.link:hover,
.link:focus-visible {
  color: var(--ds-accent);
  text-decoration-thickness: 2px;
}

.stamp {
  display: inline-block;
  border: 2px solid var(--ds-accent);
  outline: 1px solid var(--ds-accent);
  outline-offset: 2px;
  color: var(--ds-accent);
  padding: 0.4rem 0.75rem;
  font-weight: 700;
  transform: rotate(-4deg);
  animation: stamp 220ms var(--ease-press);
}

@keyframes stamp {
  from {
    opacity: 0;
    transform: rotate(-4deg) scale(1.35);
  }
}

@media (prefers-reduced-motion: reduce) {
  .stamp {
    animation: none;
  }
}
</style>
