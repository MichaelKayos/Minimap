<script setup lang="ts">
import { computed } from 'vue'
import { markingRule, THRESHOLDS } from '../../../../../shared/studio/marking-rule'
import { useProductMessages } from '../../../composables/use-product-messages'
const props = defineProps<{ rows: { label: string; gap: number }[] }>()
const t = useProductMessages()
const seconds = [64, 65, 66]
function outcomes(gap: number) {
  const decide = markingRule(gap)
  return seconds.map((second) => decide(95, second, true))
}
const standard = outcomes(THRESHOLDS.gap)
const comparison = computed(() =>
  props.rows.map((row) => ({
    ...row,
    cells: outcomes(row.gap).map((outcome, index) => ({
      label: outcome === 'missing' ? t.value.missingTarget : t.value[outcome],
      changed: outcome !== standard[index]
    }))
  }))
)
</script>
<template>
  <div class="scroll">
    <table :aria-label="t.compare">
      <thead>
        <tr>
          <th>{{ t.version }}</th>
          <th>{{ t.minimum }}</th>
          <th v-for="second in seconds" :key="second">95 / {{ second }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in comparison" :key="row.label">
          <th>{{ row.label }}</th>
          <td>{{ row.gap }}</td>
          <td v-for="(cell, i) in row.cells" :key="i" :class="{ changed: cell.changed }">
            {{ cell.label }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
<style scoped>
.scroll {
  overflow: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
th,
td {
  text-align: start;
  padding: 9px 10px;
  border-bottom: 1px solid var(--line);
}
thead th {
  font-weight: 500;
  color: var(--muted);
  background: var(--inset);
}
.changed {
  font-weight: 650;
  box-shadow: inset 0 -2px var(--accent);
}
</style>
