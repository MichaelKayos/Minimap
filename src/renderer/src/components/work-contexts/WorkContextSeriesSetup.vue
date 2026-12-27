<script setup lang="ts">
/**
 * Die ausdrückliche Auswahl einer Prüfserie im Reiter „Reviews“ (M15, Ticket 77; D52, Clickdummy
 * `rvSeries`): nur die offenen Prüftickets dieses Arbeitsstands, in der Reihenfolge der Prüfliste.
 * Erst „Serie starten“ beginnt die Serie; der Ablauf selbst gehört dem Prüffluss aus PR #68.
 */
import { computed, ref } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import WorkflowDialog from '../workflow/WorkflowDialog.vue'

const props = defineProps<{ tickets: readonly Ticket[] }>()
const emit = defineEmits<{ close: []; start: [tickets: Ticket[]] }>()
const t = useMessages()
const labels = computed(() => t.value.workflow.reviewSeries)
const chosen = ref<string[]>(props.tickets.map((ticket) => ticket.path))
const selected = computed(() => props.tickets.filter((ticket) => chosen.value.includes(ticket.path)))

function submit(): void {
  if (!selected.value.length) return
  emit('start', selected.value)
}
</script>

<template>
  <WorkflowDialog :title="labels.title" @close="emit('close')" @submit="submit">
    <ul class="series-choice">
      <li v-for="ticket in tickets" :key="ticket.path">
        <label
          ><input v-model="chosen" type="checkbox" name="ticket" :value="ticket.path" />
          <span class="truncate">#{{ ticket.number }} {{ ticket.title }}</span></label
        >
        <small class="truncate">{{ ticket.path }}</small>
      </li>
    </ul>
    <p class="series-preview" aria-live="polite">
      {{ selected.length ? labels.count(selected.length) : labels.empty }}
    </p>
    <template #actions>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.workflow.cancel }}</button>
      <button type="submit" class="button primary" :disabled="!selected.length">{{ labels.submit }}</button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.series-choice {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li,
label {
  display: grid;
  min-width: 0;
}

label {
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
}

small,
.series-preview {
  color: var(--muted);
  font-size: var(--text-s);
}

small {
  padding-inline-start: 24px;
  font-family: var(--font-mono);
}

.series-preview {
  margin: 8px 0 0;
}
</style>
