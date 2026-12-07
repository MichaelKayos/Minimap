<script setup lang="ts">
/**
 * „Mit Ticket verknüpfen“: die offenen Tickets der Features dieses Ordners,
 * nach Feature gruppiert. Ein Klick verknüpft; Enter im Filter nimmt den
 * ersten Treffer. Die Spalte des Tickets bleibt (`workflow.linkSession`).
 */
import { computed, ref } from 'vue'
import { isOpenWork } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../i18n'
import { statusLabel, statusTitle, useWorkflowStore } from '../../stores/workflow'
import WorkflowDialog from './WorkflowDialog.vue'

const props = defineProps<{ sessionId: string }>()
const emit = defineEmits<{ close: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()
const query = ref('')
const busy = ref(false)

const matches = (ticket: Ticket, words: string): boolean =>
  !words || `#${ticket.number} ${ticket.number} ${ticket.title}`.toLowerCase().includes(words)

/** Je Feature, das nicht eingestellt ist, seine offenen Tickets nach Nummer. */
const groups = computed(() => {
  const words = query.value.trim().toLowerCase()
  return workflow.features
    .filter((feature) => !feature.sunset)
    .map((feature) => ({
      feature,
      tickets: workflow.tickets
        .filter((ticket) => ticket.feature === feature.id && isOpenWork(ticket) &&
          !ticket.sessions.includes(props.sessionId) &&
          (matches(ticket, words) || feature.title.toLowerCase().includes(words)))
        .sort((a, b) => Number(a.number) - Number(b.number))
    }))
    .filter(({ tickets }) => tickets.length > 0)
})
const anyOpen = computed(() => workflow.tickets.some((ticket) => isOpenWork(ticket) &&
  !workflow.features.find(({ id }) => id === ticket.feature)?.sunset))

async function link(path: string): Promise<void> {
  if (busy.value) return
  busy.value = true
  try {
    await workflow.linkSession(path, props.sessionId)
  } finally {
    busy.value = false
    emit('close')
  }
}

function linkFirst(): void {
  const first = groups.value[0]?.tickets[0]
  if (first) void link(first.path)
}
</script>

<template>
  <WorkflowDialog :title="t.workflow.links.pickTitle" @close="emit('close')" @submit="linkFirst">
    <p class="hint">{{ t.workflow.links.pickHint }}</p>
    <input
      v-if="anyOpen"
      v-model="query"
      type="text"
      class="filter"
      autocomplete="off"
      :aria-label="t.workflow.links.filter"
      :placeholder="t.workflow.links.filter"
      autofocus
    />
    <p v-if="!anyOpen" class="empty">{{ t.workflow.links.none }}</p>
    <p v-else-if="!groups.length" class="empty">{{ t.workflow.links.noMatch(query.trim()) }}</p>
    <section v-for="group in groups" :key="group.feature.id" class="group" :aria-labelledby="`link-feature-${group.feature.id}`">
      <h2 :id="`link-feature-${group.feature.id}`">{{ group.feature.title }}</h2>
      <ul>
        <li v-for="ticket in group.tickets" :key="ticket.path">
          <button type="button" class="pick" :disabled="busy" @click="link(ticket.path)">
            <span class="number">#{{ ticket.number }}</span>
            <span class="title">{{ ticket.title }}</span>
            <span class="status" :title="statusTitle(ticket.status)">{{ statusLabel(ticket.status) }}</span>
          </button>
        </li>
      </ul>
    </section>
    <template #actions>
      <button type="button" class="button quiet" @click="emit('close')">{{ t.sessionDialogs.cancel }} <kbd>Esc</kbd></button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.filter {
  width: 100%;
  min-height: 34px;
  box-sizing: border-box;
  padding: 6px 8px;
  font: inherit;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}

.empty {
  margin: 0;
  color: var(--muted);
}

.group h2 {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

ul {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pick {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 8px;
  width: 100%;
  min-height: 32px;
  padding: 5px 8px;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: 1px solid transparent;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.pick:hover:not(:disabled) {
  background: var(--inset);
  border-color: var(--line);
}

.pick:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.pick:disabled {
  opacity: 0.5;
  cursor: default;
}

.number {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status {
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}
</style>
