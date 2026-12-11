<script setup lang="ts">
/**
 * „Mit Ticket oder Feature verknüpfen“: je Feature dieses Ordners das Feature
 * selbst (sessions/54) und seine offenen Tickets. Ein Klick verknüpft; Enter
 * im Filter nimmt den ersten Treffer. Hängt die Session schon, heißt der
 * Dialog „Verknüpfung ändern“, nennt die jetzige und bietet „Verknüpfung
 * lösen“; ein Klick hängt dann um (sessions/55). Die Spalte eines Tickets
 * bleibt (`writes.relinkSession`).
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import { statusLabel, statusTitle } from '../../workflow/ticket-words'
import { anyLinkable, firstLinkable, linkGroups, sessionOwners } from '../../workflow/link-ticket'
import { featureTitle } from '../../workflow/ticket-view'
import type { SessionLink } from '../../sessions/dialog-preset'
import WorkflowDialog from './WorkflowDialog.vue'
import type { SessionId } from '../../../../shared/brands'

const props = defineProps<{ sessionId: SessionId }>()
const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const writes = useWorkflowWritesStore()
const t = useMessages()
const query = ref('')
const busy = ref(false)

/** Je Feature, das nicht eingestellt ist, das Feature selbst und seine offenen Tickets nach Nummer. */
const groups = computed(() => linkGroups(board.features, board.tickets, props.sessionId, query.value))
const anyOpen = computed(() => anyLinkable(board.features))

/** Wo die Session jetzt hängt, als „Alpha #02“ oder „Alpha“. */
const current = computed(() =>
  sessionOwners(writes.linkIdsOf(props.sessionId), board.tickets, board.features).map((owner) => {
    if ('feature' in owner) return featureTitle(board.features, owner.feature)
    const found = board.tickets.find(({ path }) => path === owner.path)
    return found ? `${featureTitle(board.features, found.feature)} #${found.number}` : owner.path
  })
)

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

const relink = (target?: SessionLink): Promise<void> => linkWith(() => writes.relinkSession(props.sessionId, target))
const link = (path: string): Promise<void> => relink({ path })
const linkFeature = (id: string): Promise<void> => relink({ feature: id })

function linkFirst(): void {
  const first = firstLinkable(groups.value)
  if (first?.kind === 'feature') void linkFeature(first.id)
  else if (first) void link(first.path)
}
</script>

<template>
  <WorkflowDialog
    :title="current.length ? t.workflow.links.changeTitle : t.workflow.links.pickTitle"
    @close="emit('close')"
    @submit="linkFirst"
  >
    <p v-if="current.length" class="current">{{ t.workflow.links.current(current.join(', ')) }}</p>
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
      <!-- Das Feature ist die Überschrift seiner Gruppe und wählbar wie ein Ticket. -->
      <h2 :id="`link-feature-${group.feature.id}`">
        <button
          v-if="group.offerFeature"
          type="button"
          class="pick feature"
          :disabled="busy"
          @click="linkFeature(group.feature.id)"
        >
          <span class="title truncate">{{ group.feature.title }}</span>
        </button>
        <span v-else class="feature-title">{{ group.feature.title }}</span>
      </h2>
      <ul>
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
      <button v-if="current.length" type="button" class="button quiet unlink" :disabled="busy" @click="relink()">
        {{ t.workflow.links.unlink }}
      </button>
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

.current {
  margin: 0;
}

.unlink {
  margin-right: auto;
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

/* Die Überschrift als Knopf: wie ein Ticket wählbar, im Text wie eine Überschrift. */
.pick.feature {
  grid-template-columns: minmax(0, 1fr);
  font-weight: 600;
}

.feature-title {
  display: block;
  padding: 0 9px;
}

.status {
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}
</style>
