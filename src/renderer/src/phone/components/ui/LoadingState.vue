<script setup lang="ts">
/** Noch nichts da: Platzhalter, solange es lädt, oder dass der Rechner nicht oder nicht lesbar antwortet. */
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'

defineProps<{ failed?: boolean }>()
defineEmits<{ retry: [] }>()
const { online } = useConnection()
const t = useRemoteText()
</script>

<template>
  <p v-if="!online" class="empty" role="status">{{ t.notLoaded }}</p>
  <div v-else-if="failed" class="empty">
    <p role="alert">{{ t.notLoaded }}</p>
    <button type="button" class="button" @click="$emit('retry')">{{ t.retry }}</button>
  </div>
  <div v-else class="lines" role="status">
    <span class="visually-hidden">{{ t.loading }}</span><i v-for="line in 4" :key="line" aria-hidden="true" />
  </div>
</template>

<style scoped>
/* Erst nach einem Augenblick: Was gleich da ist, soll nicht aufblitzen. */
.lines {
  display: grid;
  gap: 14px;
  padding: 20px 0;
  animation: appear 0.2s 0.25s both;
}

i {
  height: 14px;
  background: var(--surface);
  border-radius: var(--radius-m);
}

i:nth-child(even) {
  width: 62%;
}

@keyframes appear {
  from {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .lines {
    animation-duration: 0.01ms;
  }
}
</style>
