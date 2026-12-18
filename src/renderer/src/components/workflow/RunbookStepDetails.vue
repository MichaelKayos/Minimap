<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import type { Runbook } from '../../composables/use-runbook'

import { computed, ref, watch } from 'vue'
import { stepStates, type RunbookStep } from '../../../../shared/workflow/runbook'
import { api } from '../../app/api'
import type { TicketNotes } from '../../composables/use-ticket-notes'
import ReviewNoteEditor from './ReviewNoteEditor.vue'
const props = defineProps<{ model: Runbook; notes?: TicketNotes | undefined; step: RunbookStep; index: number }>()
const emit = defineEmits<{ edit: [step: RunbookStep] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.runbook)

const locked = computed(() => props.model.busy || !!props.model.draft)
const editing = computed(() => {
  const anchor = props.notes?.editor?.anchor
  return anchor?.kind === 'runbook' && anchor.key === props.step.id
})
const copied = ref<boolean>()
watch(
  () => props.model.selected,
  () => {
    copied.value = undefined
  }
)

async function copy(step: RunbookStep) {
  const reply = await api.clipboard.writeText(step.command).catch(() => ({ ok: false }))
  if (props.model.selected === step) copied.value = reply.ok
}
async function status(step: RunbookStep, event: Event) {
  const select = event.target
  if (!(select instanceof HTMLSelectElement)) return
  const state = stepStates.find((s) => s === select.value)
  if (state) await props.model.save({ ...step, status: state })
  if (props.model.selected === step) select.value = step.status
}
</script>
<template>
  <section class="step-details" :aria-label="words.step(index + 1)">
    <span>{{ words.step(index + 1) }} · {{ words.types[step.type] }}</span>
    <h3>{{ step.name }}</h3>
    <p v-if="step.reference">{{ words.reference }} · {{ step.reference }}</p>
    <p v-if="step.environment">{{ words.environment }} · {{ step.environment }}</p>
    <p v-if="step.details">{{ step.details }}</p>
    <code v-if="step.command">{{ step.command }}</code>
    <div class="run-actions">
      <label
        >{{ words.status }}
        <select class="step-status" :disabled="locked" :value="step.status" @change="status(step, $event)">
          <option v-for="state in stepStates" :key="state" :value="state">{{ words.states[state] }}</option>
        </select></label
      >
      <button v-if="step.command" type="button" class="copy-command button quiet" @click="copy(step)">
        {{ words.copy }}
      </button>
      <span v-if="copied !== undefined" role="status">{{ copied ? words.copied : words.copyFailed }}</span>
      <button type="button" class="edit-step button quiet" :disabled="locked" @click="emit('edit', step)">
        {{ words.edit }}
      </button>
      <button
        v-if="notes"
        type="button"
        class="button quiet"
        @click="notes.open({ kind: 'runbook', key: step.id }, model.version)"
      >
        {{ t.workflow.ticketNotes.add }}
      </button>
    </div>
    <ReviewNoteEditor v-if="notes && editing" :model="notes" />
  </section>
</template>
<style scoped>
.step-details {
  min-width: 0;
  padding: 12px;
  background: var(--sidebar);
  border-radius: var(--radius-s);
  align-self: start;
}
.step-details :is(code, p) {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.step-details code {
  background: var(--base);
  padding: 8px;
}
.run-actions {
  margin-top: 16px;
}
</style>
