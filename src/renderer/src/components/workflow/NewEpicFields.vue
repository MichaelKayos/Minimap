<script setup lang="ts">
/**
 * Titel und Beschreibung eines neuen Epics, direkt in einem anderen Dialog
 * (Feld „Epic“, „Epic …“ an einer Feature-Karte; workflow-board/50), mit der
 * ID, die daraus entsteht und danach fest bleibt.
 */
import { computed, useId, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'

const title = defineModel<string>('title', { required: true })
const description = defineModel<string>('description', { required: true })
defineProps<{ invalid?: boolean | undefined }>()

const board = useWorkflowStateStore()
const t = useMessages()
const input = useTemplateRef('input')
const hintId = useId()

const words = computed(() => t.value.workflow.epic.field)
const idHint = computed(() =>
  title.value.trim() ? words.value.idFixed(board.epicWork.idFor(title.value)) : words.value.idHint
)

defineExpose({ focus: (): void => input.value?.focus() })
</script>

<template>
  <div class="new-epic-fields">
    <label class="field">
      <span class="caption">{{ words.newTitle }}</span>
      <input
        ref="input"
        v-model="title"
        type="text"
        maxlength="80"
        autocomplete="off"
        :aria-invalid="invalid || undefined"
        :aria-describedby="hintId"
      />
    </label>
    <label class="field">
      <span class="caption">{{ words.newDescription }} <small>{{ t.workflow.newTicket.optional }}</small></span>
      <input v-model="description" type="text" maxlength="1000" autocomplete="off" />
    </label>
    <small :id="hintId">{{ idHint }}</small>
  </div>
</template>

<style scoped>
.new-epic-fields {
  display: grid;
  gap: 11px;
  padding: 10px 12px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
</style>
