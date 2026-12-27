<script setup lang="ts">
/**
 * Zahlen je Name als Tabelle (kosten/06, 07, Kennzahlen aus kosten/12): Werkzeuge mit Aufrufen
 * und Fehlern, Subagenten je Typ, Skills. Namen stehen in Festbreitenschrift.
 */
import { formatCount } from '../../costs/format'
import CostTitledTable from './CostTitledTable.vue'
import './cost-page.css'

defineProps<{
  title: string
  column: string
  countLabel: string
  /** Mit Beschriftung eine Spalte für die Fehler. */
  failedLabel?: string | undefined
  rows: readonly { name: string; count: number; failed?: number }[]
}>()
</script>

<template>
  <CostTitledTable :title="title" :column="column">
    <template #head>
      <th scope="col" class="end">{{ countLabel }}</th>
      <th v-if="failedLabel" scope="col" class="end">{{ failedLabel }}</th>
    </template>
    <tr v-for="row in rows" :key="row.name">
      <td class="mono name">{{ row.name }}</td>
      <td class="end">{{ formatCount(row.count) }}</td>
      <td v-if="failedLabel" class="end">{{ formatCount(row.failed ?? 0) }}</td>
    </tr>
  </CostTitledTable>
</template>

<style scoped>
.name {
  overflow-wrap: anywhere;
}
</style>
