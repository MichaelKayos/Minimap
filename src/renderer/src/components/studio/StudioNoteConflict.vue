<script setup lang="ts">
/**
 * Die Ablehnung im Editor einer Rückmeldung (design-studio/15, Clickdummy C10):
 * „Inzwischen geändert · r{n}“ mit dem aktuellen Text und „Aktuellen laden“ oder
 * „Inzwischen gelöscht“ mit „Wiederherstellen“, dazu „Als neue speichern“.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioNotesStore } from '../../stores/studio-notes'

const store = useStudioNotesStore()
const t = useMessages()

const editor = computed(() => t.value.studio.notes.editor)
/** „Inzwischen geändert · r{n}“ mit dem aktuellen Text oder „Inzwischen gelöscht“ (C10). */
const conflict = computed(() => {
  const now = store.conflict
  const words = editor.value
  if (now?.kind === 'changed')
    return {
      title: words.changed(now.revision),
      comment: now.comment,
      first: { label: words.loadCurrent, run: store.loadCurrent }
    }
  if (now?.kind === 'gone') return { title: words.gone, first: { label: words.restore, run: store.restore } }
  return undefined
})
</script>

<template>
  <div v-if="conflict" class="conflict" role="alert" data-note-conflict>
    <strong>{{ conflict.title }}</strong>
    <p v-if="conflict.comment" class="comment">{{ conflict.comment }}</p>
    <div class="row-buttons">
      <button type="button" class="button" @click="conflict.first.run()">{{ conflict.first.label }}</button>
      <button type="button" class="button primary" @click="store.saveAsNew()">{{ editor.saveAsNew }}</button>
    </div>
  </div>
</template>

<style scoped>
/* Eine Ablehnung beim Speichern ist ein Fehler: rot getönt mit Wort (Clickdummy C10, DESIGN.md). */
.conflict {
  display: grid;
  gap: 6px;
  padding: 8px;
  background: var(--red-bg);
  border: 1px solid var(--red-line);
  border-radius: var(--radius-m);
}

.conflict strong {
  color: var(--red);
}

.conflict .comment {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-m);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.row-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
