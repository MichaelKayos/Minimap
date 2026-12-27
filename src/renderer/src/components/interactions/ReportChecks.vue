<script setup lang="ts">
/**
 * Die Prüfungen eines Berichts (agent-driven-interactions/30, fuehrung.md): getrennt, welcher Test lief und ob die
 * Anforderung tatsächlich geprüft ist. Ohne Test steht „Kein Test“, ein Test ohne Ergebnis „Nicht gelaufen“; geprüft
 * ist eine Anforderung nur mit bestandenem Test. Verknüpfte Befunde zeigen ihren Beleg.
 */
import { computed } from 'vue'
import type { ReportCheck } from '../../../../shared/interactions/quick/report'
import { useMessages } from '../../composables/use-i18n'
import { checkState, type FindingRow } from '../../interactions/report-view'

const props = defineProps<{ checks: ReportCheck[]; rows: FindingRow[] }>()
const emit = defineEmits<{ select: [id: string] }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.report)
const lines = computed(() =>
  props.checks.map((check) => ({
    check,
    ...checkState(check),
    findings: (check.findingIds ?? []).flatMap((id) => props.rows.filter((row) => row.finding.id === id))
  }))
)
const checked = computed(() => lines.value.filter((line) => line.checked).length)
</script>

<template>
  <section class="report-checks" data-test="report-checks" :aria-label="t.checks">
    <p class="meta">
      <strong>{{ t.checks }}</strong> <span data-test="checked">{{ t.checked(checked, checks.length) }}</span>
    </p>
    <div class="scroll" tabindex="-1" role="region" :aria-label="t.checks">
      <table>
        <thead>
          <tr>
            <th scope="col">{{ t.requirement }}</th>
            <th scope="col">{{ t.test }}</th>
            <th scope="col">{{ t.result }}</th>
            <th scope="col">{{ t.status }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="line in lines" :key="line.check.id" :data-check="line.check.id">
            <th scope="row">
              <span dir="auto">{{ line.check.requirement }}</span>
              <span v-if="line.findings.length" class="links">
                <button
                  v-for="row in line.findings"
                  :key="row.finding.id"
                  class="button quiet small"
                  type="button"
                  @click="emit('select', row.finding.id)"
                >
                  <span dir="auto">{{ row.finding.text }}</span>
                </button>
              </span>
            </th>
            <td :class="{ open: !line.check.test }" dir="auto">{{ line.check.test ?? t.noTest }}</td>
            <td class="result" :class="{ open: !line.checked }">{{ t.checkState[line.state] }}</td>
            <td class="result" :class="{ open: !line.checked }">
              {{ line.checked ? t.requirementState.checked : t.requirementState.unchecked }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.report-checks {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0 10px;
  margin: 0;
  font-size: var(--text-s);
}
.meta span {
  color: var(--muted);
}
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
  vertical-align: top;
  font-weight: normal;
}
thead th {
  color: var(--muted);
}
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 6px;
}
.result {
  white-space: nowrap;
}
.open {
  color: var(--amber);
}
</style>
