<script setup lang="ts">
/**
 * Filter und Liste der Auswahl „Mit Ticket oder Feature verknüpfen“: je Feature das Feature selbst als
 * wählbare Überschrift und seine Tickets. Geteilt von `LinkTicketDialog` (Sessions, sessions/54) und der Auswahl
 * einer Entscheidung (`InteractionLinkDialog`, agent-driven-interactions/19); was gewählt wird, entscheidet der Dialog.
 */
import { useId } from 'vue'
import type { Feature, Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { statusLabel, statusTitle } from '../../workflow/ticket-words'

interface Group {
  feature: Pick<Feature, 'id' | 'title'>
  offerFeature: boolean
  tickets: readonly Ticket[]
}

defineProps<{
  groups: readonly Group[]
  /** Gibt es ein laufendes Feature? Sonst steht „keines“ statt eines Filters. */
  anyOpen: boolean
  busy: boolean
  /** Das Statuswort je Ticket zeigen. */
  status?: boolean
}>()
const emit = defineEmits<{ feature: [id: string]; ticket: [path: string] }>()
const query = defineModel<string>('query', { required: true })

const t = useMessages()
const prefix = useId()
</script>

<template>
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
    :aria-labelledby="`${prefix}-${group.feature.id}`"
  >
    <!-- Das Feature ist die Überschrift seiner Gruppe und wählbar wie ein Ticket. -->
    <h2 :id="`${prefix}-${group.feature.id}`">
      <button
        v-if="group.offerFeature"
        type="button"
        class="pick feature"
        :disabled="busy"
        @click="emit('feature', group.feature.id)"
      >
        <span class="title truncate">{{ group.feature.title }}</span>
      </button>
      <span v-else class="feature-title">{{ group.feature.title }}</span>
    </h2>
    <ul>
      <li v-for="ticket in group.tickets" :key="ticket.path">
        <button type="button" class="pick" :disabled="busy" @click="emit('ticket', ticket.path)">
          <span class="number">#{{ ticket.number }}</span>
          <span class="title truncate">{{ ticket.title }}</span>
          <span v-if="status" class="status" :title="statusTitle(ticket.status)">{{ statusLabel(ticket.status) }}</span>
        </button>
      </li>
    </ul>
  </section>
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
