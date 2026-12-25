<script setup lang="ts">
/**
 * Der Reiter „Release Notes“ (D20): der Abschnitt der Release-Datei als Markdown, dargestellt im Arbeits-Thread der
 * Vorschau; scheitert das, als reiner Text. „Entwurf erzeugen“ oder „Neu erzeugen …“ zeigt den Diff (D8);
 * ein abgesagtes Release lässt sich nur lesen (D13).
 */
import { computed, ref, shallowRef, watch } from 'vue'
import { releaseNotesOf } from '../../../../../shared/releases/notes'
import { useMessages } from '../../../composables/use-i18n'
import { useRenderedPreview } from '../../../composables/use-rendered-preview'
import { useWorkflowDialogsStore } from '../../../stores/workflow-dialogs'
import type { ShownRelease } from '../../../workflow/releases-view'
import MarkdownView from '../../preview/MarkdownView.vue'

const props = defineProps<{ entry: ShownRelease }>()

const dialogs = useWorkflowDialogsStore()
const t = useMessages()
const words = computed(() => t.value.workflow.releases.notes)

const notes = computed(() => releaseNotesOf(props.entry.release.body))
/** Erst nach dem Aufruf gesetzt: `useRenderedPreview` stellt nur dar, was sich danach ändert. */
const requested = shallowRef<string>()
const { html, pending } = useRenderedPreview(requested, ref(true), props.entry.fileName, 'ticket')
watch(notes, (text) => (requested.value = text), { immediate: true })

const generate = (): void => void dialogs.show({ kind: 'release-notes', fileName: props.entry.fileName })
</script>

<template>
  <div class="release-notes">
    <div v-if="notes" class="notes">
      <MarkdownView v-if="html !== undefined" :html="html" :context="{ profile: 'ticket', path: entry.path }" />
      <p v-else-if="!pending" class="plain">{{ notes }}</p>
    </div>
    <button v-if="entry.release.status !== 'cancelled'" type="button" class="button" @click="generate">
      {{ notes ? words.regenerate : words.generate }}
    </button>
    <p v-else-if="!notes" class="none">{{ words.none }}</p>
  </div>
</template>

<style scoped>
.release-notes {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.notes {
  align-self: stretch;
  overflow-wrap: anywhere;
}

/* `MarkdownView` hat mehrere Wurzeln: Die Regeln gehen von der Hülle aus. */
.notes :deep(.markdown-view > :first-child) {
  margin-top: 0;
}

.notes :deep(.markdown-view > :last-child) {
  margin-bottom: 0;
}

.notes :deep(h3) {
  margin: 14px 0 4px;
  font-size: var(--text-m);
  font-weight: 700;
}

.notes :deep(:is(ul, ol)) {
  margin: 0 0 8px;
  padding-left: 18px;
}

.none {
  margin: 0;
  color: var(--muted);
}

.plain {
  margin: 0;
  white-space: pre-wrap;
}
</style>
