<script setup lang="ts">
/** Ein Freigabekriterium: Titel, Bezug zum Ticket und Stand als Wort; ohne Ticket mit Kästchen, wenn `editable`. */
import type { CriteriaView } from '../../../workflow/release-criteria'
import ScopeRow from './ScopeRow.vue'
import ScopeTicketState from './ScopeTicketState.vue'

defineProps<{
  row: CriteriaView['rows'][number]
  /** Sonst ist die Zeile nur zu lesen (D9). */
  editable: boolean
  /** Andere Kriterien nennen ein Ticket: Ohne eines bleibt die Spalte frei, die Titel stehen untereinander. */
  aligned: boolean
}>()
const emit = defineEmits<{ tick: [done: boolean]; remove: [] }>()
</script>

<template>
  <ScopeRow
    :missing="row.missing"
    :reference="row.reference ?? (aligned ? '' : undefined)"
    :title="row.title"
    :removable="editable ? row.title : undefined"
    @remove="emit('remove')"
  >
    <label v-if="editable && row.done !== undefined" class="by-hand">
      <input
        type="checkbox"
        :checked="row.done"
        :aria-label="row.title"
        @change="emit('tick', ($event.target as HTMLInputElement).checked)"
      />
      {{ row.state.word }}
    </label>
    <ScopeTicketState v-else :state="row.state" />
  </ScopeRow>
</template>

<style scoped>
.by-hand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
  cursor: pointer;
}
</style>
