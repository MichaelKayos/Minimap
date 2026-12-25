<script setup lang="ts">
/**
 * Rückfrage zu von Hand geänderten Dateien (azure-devops/04): eine Antwort für alle genannten. Schließen bricht den
 * Abruf ab, dann ändert sich keine Datei.
 */
import type { OverwriteQuestion } from '../../../../shared/azure-devops/backlog'
import { useAzureMessages } from '../../composables/use-azure-messages'
import { useAzureBacklogStore } from '../../stores/azure-backlog'
import AzureQuestion from './AzureQuestion.vue'

defineProps<{ question: OverwriteQuestion }>()
const t = useAzureMessages()
const store = useAzureBacklogStore()
</script>

<template>
  <AzureQuestion
    :title="t.azureDevOps.editedTitle"
    :action="t.azureDevOps.overwrite"
    :second="t.azureDevOps.keep"
    danger
    @close="store.cancel()"
    @second="store.answer(question.id, 'keep')"
    @confirm="store.answer(question.id, 'overwrite')"
  >
    <ul class="files">
      <li v-for="{ file, title, change } in question.files" :key="file">
        <span><code>{{ file }}</code> {{ title }}</span><small>{{ t.azureDevOps.changes[change] }}</small>
      </li>
    </ul>
  </AzureQuestion>
</template>

<style scoped>
.files {
  max-height: 45vh;
  margin: 0;
  padding: 6px 16px;
  overflow: auto;
  list-style: none;
}
.files li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 12px;
  padding: 8px 0;
  overflow-wrap: anywhere;
}
.files li + li {
  border-top: 1px solid var(--line);
}
.files code {
  font-family: var(--mono);
}
.files small {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
