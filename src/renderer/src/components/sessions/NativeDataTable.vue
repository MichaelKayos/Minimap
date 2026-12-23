<script setup lang="ts">
import { computed } from 'vue'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import {
  dataCellText,
  columnTitle,
  type DataBlock,
  type DataOrder,
  type DataRow
} from '../../sessions/native-data-view'

/** Die Tabelle einer Datensicht: Kopf mit Sortierung, je Zeile ein Knopf zum Beleg und das Statuswort. */
const props = defineProps<{
  block: DataBlock
  rows: DataRow[]
  order: DataOrder
  selected: string | undefined
  states: Map<string, string>
  /** Ohne Belege (Ticket 44, berechnete Rangfolge): Zeilen nur zum Lesen, ohne Auswahl und ohne Spalte „Beleg“. */
  plain?: boolean
}>()
const emit = defineEmits<{ sort: [column: number]; select: [rowId: string] }>()

const messages = useMessages()
const t = computed(() => messages.value.nativeChat.blocks.data)
const numeric = computed(() => props.block.columns.map((column) => column.kind === 'number'))
const lines = computed(() =>
  props.rows.map((row) => {
    const [head, ...rest] = row.cells.map((value) => dataCellText(value, currentLocale()))
    return {
      rowId: row.rowId,
      head: head ?? t.value.missing,
      rest: rest.map((value) => ({ text: value ?? t.value.missing, missing: value === undefined }))
    }
  })
)
function sorted(index: number) {
  if (props.order?.column !== index) return undefined
  return props.order.descending ? 'descending' : 'ascending'
}
/** Der Pfeil einer sortierten Spalte; ohne Sortierung keiner. */
function arrow(index: number): string | undefined {
  const order = sorted(index)
  if (!order) return undefined
  return order === 'ascending' ? ' ↑' : ' ↓'
}
/** `data-selected` steht nur an der gewählten Zeile. */
function selectedMark(rowId: string): true | undefined {
  return rowId === props.selected || undefined
}
</script>
<template>
  <div class="scroll" tabindex="0" role="region" :aria-label="block.title">
    <table>
      <thead>
        <tr>
          <th v-for="(column, index) in block.columns" :key="column.key" scope="col" :aria-sort="sorted(index)">
            <button class="button quiet small" type="button" @click="emit('sort', index)">
              {{ columnTitle(column) }}<span v-if="arrow(index)" aria-hidden="true">{{ arrow(index) }}</span>
            </button>
          </th>
          <th v-if="!plain" scope="col">{{ t.evidence }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="line in lines" :key="line.rowId" :data-selected="selectedMark(line.rowId)">
          <th scope="row">
            <span v-if="plain" dir="auto">{{ line.head }}</span>
            <button
              v-else
              class="button quiet small"
              type="button"
              :aria-pressed="line.rowId === selected"
              @click="emit('select', line.rowId)"
            >
              {{ line.head }}
            </button>
          </th>
          <td
            v-for="(cell, index) in line.rest"
            :key="index"
            :class="{ number: numeric[index + 1], missing: cell.missing }"
          >
            {{ cell.text }}
          </td>
          <td v-if="!plain" class="state">{{ states.get(line.rowId) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
<style scoped>
.scroll {
  overflow-x: auto;
  max-width: 100%;
}
table {
  border-collapse: collapse;
  font-size: var(--text-s);
}
th,
td {
  padding: 2px 8px;
  border-bottom: 1px solid var(--line);
  text-align: start;
  white-space: nowrap;
}
td.number {
  text-align: end;
  font-variant-numeric: tabular-nums;
}
tr[data-selected] {
  background: var(--selected);
}
.missing,
.state {
  color: var(--muted);
}
</style>
