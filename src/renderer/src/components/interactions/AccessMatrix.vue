<script setup lang="ts">
/**
 * Die Berechtigungsmatrix (agent-driven-interactions/57): eine Tabelle mit den Ressourcen als Zeilen und den Rollen als
 * Spalten, je Zelle eine native Auswahl der Stufe mit eindeutiger Beschriftung aus Rolle und Ressource. Vorgabe jeder
 * Zelle ist „Kein Zugriff“. Der Kopf „Ressource“ sortiert die Zeilen nach Namen oder wie vorgeschlagen; das ist nur
 * Ansicht: Jede Wahl geht über Rolle und Ressource an den Hauptprozess (`withAccess`), nie über die Stelle.
 */
import { computed, ref } from 'vue'
import { ACCESS_LEVELS, withAccess } from '../../../../shared/interactions/quick/compose-access'
import type { ComposeValues } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'
import { accessRowsOf, levelOptions, type AccessLeaf, type AccessOrder } from '../../interactions/access-matrix-view'

const props = defineProps<{ leaf: AccessLeaf; values: ComposeValues | undefined; disabled?: boolean }>()
const emit = defineEmits<{ pick: [value: string[]] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.accessMatrix)
const order = ref<AccessOrder>('given')
const rows = computed(() => accessRowsOf(props.leaf, props.values, order.value, words.value))
const options = computed(() => levelOptions(words.value))

const toggle = () => (order.value = order.value === 'given' ? 'name' : 'given')

function choose(roleId: string, resourceId: string, event: Event): void {
  const field = event.target
  if (props.disabled || !(field instanceof HTMLSelectElement)) return
  const level = ACCESS_LEVELS.find((entry) => entry === field.value)
  const next = level && withAccess(props.leaf, props.values?.[props.leaf.id], roleId, resourceId, level)
  if (next) emit('pick', next)
}
</script>

<template>
  <div class="scroll" tabindex="0" role="region" :aria-label="words.matrix" data-test="access-matrix">
    <table>
      <thead>
        <tr>
          <th scope="col" :aria-sort="order === 'name' ? 'ascending' : undefined">
            <button
              class="button quiet small"
              type="button"
              data-test="access-order"
              :aria-pressed="order === 'name'"
              @click="toggle"
            >
              {{ words.resource }} · {{ words.orders[order] }}
            </button>
          </th>
          <th v-for="role in leaf.roles" :key="role.id" scope="col" dir="auto" :data-role="role.id">
            {{ role.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id" :data-resource="row.id">
          <th scope="row" dir="auto">{{ row.label }}</th>
          <td v-for="cell in row.cells" :key="cell.roleId" :data-level="cell.level">
            <select
              :aria-label="cell.label"
              :data-cell="`${cell.roleId}/${row.id}`"
              :disabled="disabled"
              @change="choose(cell.roleId, row.id, $event)"
            >
              <option
                v-for="option in options"
                :key="option.id"
                :value="option.id"
                :selected="option.id === cell.level"
              >
                {{ option.label }}
              </option>
            </select>
          </td>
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
  padding: 4px 8px;
  border-bottom: 1px solid var(--line);
  text-align: start;
}

thead th {
  white-space: nowrap;
}

tbody th {
  min-width: 12ch;
  font-weight: normal;
  overflow-wrap: anywhere;
}

td:not([data-level='none']) select {
  color: var(--accent);
}
</style>
