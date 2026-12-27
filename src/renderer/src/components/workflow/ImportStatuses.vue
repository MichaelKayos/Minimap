<script setup lang="ts">
/**
 * „Status“: je gefundenem Status der Tickets die Anzahl und der Status in Minimap, als Wort wie im Board
 * (Spec Entscheidung 4). Welche Status zählen, folgt der Typ-Zuordnung.
 */
import { computed, useId } from 'vue'
import type { ImportMapping } from '../../../../shared/workflow/import/mapping'
import type { ImportSurvey } from '../../../../shared/workflow/import/survey-model'
import { triageStatuses, type TriageStatus } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { importStatusRows } from '../../workflow/requirements-import'

const props = defineProps<{ survey: ImportSurvey; mapping: ImportMapping }>()
const emit = defineEmits<{ status: [value: string, status: TriageStatus] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.requirementsImport.statuses)
const id = useId()

const rows = computed(() =>
  importStatusRows(props.survey, props.mapping).map((row, at) => ({ ...row, id: `${id}-${at}` }))
)

const select = (event: Event): TriageStatus => (event.target as HTMLSelectElement).value as TriageStatus
</script>

<template>
  <section class="import-section" :aria-labelledby="`${id}-title`">
    <h2 :id="`${id}-title`" class="import-title">{{ words.title }}</h2>
    <p v-if="!rows.length" class="hint">{{ words.none }}</p>
    <div v-else class="import-table-wrap">
      <table class="import-table">
        <thead>
          <tr>
            <th scope="col" class="import-head">{{ words.value }}</th>
            <th scope="col" class="import-head num">{{ words.count }}</th>
            <th :id="`${id}-target`" scope="col" class="import-head pick wide">{{ words.target }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.value">
            <th :id="row.id" scope="row" class="import-cell value">
              <code v-if="row.value" class="import-code">{{ row.value }}</code>
              <span v-else class="muted">{{ words.empty }}</span>
            </th>
            <td class="import-cell num">{{ row.count }}</td>
            <td class="import-cell pick wide">
              <select
                class="import-select"
                :value="row.status"
                :aria-labelledby="`${id}-target ${row.id}`"
                @change="emit('status', row.value, select($event))"
              >
                <option v-for="status in triageStatuses" :key="status" :value="status">
                  {{ t.workflow.statusWords[status] }}
                </option>
              </select>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
