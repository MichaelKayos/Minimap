<script setup lang="ts">
/**
 * „Mit Ticket oder Feature verknüpfen“: je Feature dieses Ordners das Feature
 * selbst (sessions/51) und seine offenen Tickets. Ein Klick verknüpft; Enter
 * im Filter nimmt den ersten Treffer. Die Spalte des Tickets bleibt
 * (`writes.linkSession`, `writes.linkFeatureSession`).
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import { statusLabel, statusTitle } from '../../workflow/ticket-words'
import { anyLinkable, firstLinkable, linkGroups } from '../../workflow/link-ticket'
import AppIcon from '../ui/AppIcon.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const props = defineProps<{ sessionId: string }>()
const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const writes = useWorkflowWritesStore()
const t = useMessages()
const query = ref('')
const busy = ref(false)

/** Je Feature, das nicht eingestellt ist, das Feature selbst und seine offenen Tickets nach Nummer. */
const groups = computed(() => linkGroups(board.features, board.tickets, props.sessionId, query.value))
const anyOpen = computed(() => anyLinkable(board.features))

async function linkWith(write: () => Promise<boolean>): Promise<void> {
  if (busy.value) return
  busy.value = true
  try {
    await write()
  } finally {
    busy.value = false
    emit('close')
  }
}

const link = (path: string): Promise<void> => linkWith(() => writes.linkSession(path, props.sessionId))
const linkFeature = (id: string): Promise<void> => linkWith(() => writes.linkFeatureSession(id, props.sessionId))

function linkFirst(): void {
  const first = firstLinkable(groups.value)
  if (first?.kind === 'feature') void linkFeature(first.id)
  else if (first) void link(first.path)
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
    <section
      v-for="group in groups"
      :key="group.feature.id"
      class="group"
      :aria-labelledby="`link-feature-${group.feature.id}`"
    >
      <h2 :id="`link-feature-${group.feature.id}`">{{ group.feature.title }}</h2>
      <ul>
        <li v-if="group.offerFeature">
          <button
            type="button"
            class="pick"
            :disabled="busy"
            :aria-label="t.workflow.links.linkFeature(group.feature.title)"
            @click="linkFeature(group.feature.id)"
          >
            <AppIcon name="board" class="number" />
            <span class="title truncate">{{ t.workflow.links.wholeFeature }}</span>
          </button>
        </li>
        <li v-for="ticket in group.tickets" :key="ticket.path">
          <button type="button" class="pick" :disabled="busy" @click="link(ticket.path)">
            <span class="number">#{{ ticket.number }}</span>
            <span class="title truncate">{{ ticket.title }}</span>
            <span class="status" :title="statusTitle(ticket.status)">{{ statusLabel(ticket.status) }}</span>
          </button>
        </li>
      </ul>
    </section>
    <template #actions>
      <button type="button" class="button quiet" @click="emit('close')">
        {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
/* Das Feld selbst wie alle (styles/fields.css), hier volle Breite. */
.filter {
  width: 100%;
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

svg.number {
  align-self: center;
  width: 14px;
  height: 14px;
}

.status {
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}
</style>
