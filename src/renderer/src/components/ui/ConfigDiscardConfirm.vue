<script setup lang="ts">
/**
 * Die Rückfrage im Fuß eines Dialogs, bevor geänderte Eingaben verloren gehen:
 * „Änderungen verwerfen?“ mit „Weiter bearbeiten“ (leise, hat den Fokus) und
 * „Verwerfen“ (Gefahr). Für „Workflow konfigurieren“, „Neues Feature“ und
 * „Autopilot“; die Wörter stehen darum weiter unter `workflow.config`.
 */
import { onMounted, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'

const emit = defineEmits<{ keep: []; discard: [] }>()
const t = useMessages()
const keep = useTemplateRef('keep')

onMounted(() => keep.value?.focus())
</script>

<template>
  <p class="discard-question" role="alert">{{ t.workflow.config.discardQuestion }}</p>
  <button ref="keep" type="button" class="button quiet" @click="emit('keep')">
    {{ t.workflow.config.keepEditing }}
  </button>
  <button type="button" class="button danger" @click="emit('discard')">{{ t.workflow.config.discard }}</button>
</template>

<style scoped>
.discard-question {
  flex: 1 1 160px;
  min-width: 0;
  margin: 0;
  font-weight: 600;
}
</style>
