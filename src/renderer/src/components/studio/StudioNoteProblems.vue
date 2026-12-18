<script setup lang="ts">
/**
 * Dateien unter `.minimap/studio/notes/`, die sich nicht lesen lassen
 * (design-studio/15, C10): Name, der Befund als Wort („Konflikt in der Datei“)
 * und „Im Editor öffnen“. Die übrigen Rückmeldungen bleiben davon unberührt.
 */
import { computed } from 'vue'
import { childEntry, ROOT_ENTRY } from '../../../../shared/brands'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import { useStudioNotesStore } from '../../stores/studio-notes'

const store = useStudioNotesStore()
const t = useMessages()
const openFile = useOpenFile()
const problemWords = computed<Record<string, string>>(() => t.value.studio.problem)

function openProblem(file: string): void {
  const entry = childEntry(ROOT_ENTRY, '.minimap', 'studio', 'notes', file)
  if (entry) void openFile(entry)
}
</script>

<template>
  <ul v-if="store.problems.length" class="problems">
    <li v-for="problem in store.problems" :key="problem.file" data-note-problem-file>
      <span class="file">{{ problem.file }}</span>
      <span class="word">{{ problemWords[problem.reason] }}</span>
      <button type="button" class="text-button action" @click="openProblem(problem.file)">
        {{ t.studio.notes.openInEditor }}
      </button>
    </li>
  </ul>
</template>

<style scoped>
.problems {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0 10px 8px;
  list-style: none;
  font-size: var(--text-s);
}

/* Name in der ersten Zeile, darunter Befund und Aktion, in jeder Breite gleich. */
.problems li {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0 8px;
  align-items: baseline;
}

.file {
  grid-column: 1 / -1;
  font-family: var(--mono);
  overflow-wrap: anywhere;
}

.word {
  color: var(--text);
  font-weight: 600;
}

.action {
  justify-self: start;
  color: var(--accent);
}
</style>
