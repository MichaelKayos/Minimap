<script setup lang="ts">
/**
 * Statt der Fläche des Editors: Die Datei des Boards fehlt oder lässt sich nicht zeigen. Name, Grund als Wort und der Weg
 * zurück; wird die Datei wieder lesbar, zeigt der Editor sie von selbst.
 */
import type { PreviewProblem } from '../../whiteboards/board-preview'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ name: string; headingId: string; problem: PreviewProblem }>()
defineEmits<{ close: [] }>()
const t = useMessages()
</script>

<template>
  <div class="unreadable">
    <h1 :id="headingId" class="page-title">{{ name }}</h1>
    <p role="alert">{{ t.whiteboards.problem[problem] }}</p>
    <button type="button" class="button" @click="$emit('close')">{{ t.canvas.edit.close }}</button>
  </div>
</template>

<style scoped>
.unreadable {
  display: grid;
  gap: 10px;
  justify-items: start;
  padding: 24px;
}

.unreadable p {
  margin: 0;
  color: var(--muted);
}
</style>
