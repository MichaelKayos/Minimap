<script setup lang="ts">
import MarkingReplay from './MarkingReplay.vue'
import MarkingInputs from './MarkingInputs.vue'
import { initialProbe, probeFacts, type MarkingProbe } from '../../../studio/marking-probe'
import { markingInputError, operatorVersion } from '../../../../../shared/studio/marking-contract'
import { decisionOperators } from '../../../../../shared/studio/decision-operators'
import { computed } from 'vue'
import { markingTable } from '../../../../../shared/studio/marking-definition'
import { compileMarking, explainMarking, markingDistance } from '../../../../../shared/studio/marking-rule'
import { currentLanguage } from '../../../composables/use-i18n'
import { useModelRules } from '../../../composables/use-model-rules'
import { useProductMessages } from '../../../composables/use-product-messages'

const props = defineProps<{ gap: number; variant: string; activeGap: number | undefined; operators?: number }>()
const t = useModelRules()
const labels = useProductMessages()
const words = computed(() => t.value.explanation)
const probe = defineModel<MarkingProbe>('probe', { default: initialProbe })
const plan = computed(() =>
  compileMarking({ ...markingTable, parameters: { ...markingTable.parameters, gap: props.gap } }, props.operators)
)
const issue = computed(() => markingInputError(...probeFacts(probe.value), props.gap))
const error = computed(() => {
  if (issue.value === 'gap') return words.value.invalidGap
  if ((props.operators ?? operatorVersion) !== operatorVersion) return words.value.unavailable
  if ('reason' in plan.value) return words.value.invalidOperand
  if (issue.value) return words.value.invalid
  return undefined
})
const inputs = computed(() => {
  if (error.value) return undefined
  return probeFacts(probe.value)
})
const sample = computed(() => {
  const values = inputs.value
  if (!values || 'reason' in plan.value) return undefined
  const explanation = plan.value.explain(...values)
  const active = props.activeGap
  const live = active === undefined || active === props.gap ? undefined : explainMarking(...values, active)
  const distance = markingDistance(values[0], values[1]).toLocaleString(currentLanguage(), { maximumFractionDigits: 1 })
  return { explanation, live, distance }
})

type Check = (typeof markingTable.rows)[number]['when'][number]
const symbols = decisionOperators.number.symbols
function comparison(check: Check) {
  if (check.op === 'is') return check.value ? t.value[check.fact] : words.value.noKey
  const threshold = { ...markingTable.parameters, gap: props.gap }[check.value]
  return [symbols[check.op], threshold].join(' ')
}
function condition(check: Check) {
  const text = comparison(check)
  if (check.op === 'is') return text
  const fact = check.fact === 'distance' ? words.value.distance : t.value[check.fact]
  return [fact, text].join(' ')
}
const hints = computed(() => {
  const checks = 'reason' in plan.value ? [] : markingTable.rows.flatMap<Check>((row) => row.when)
  const hint = (key: 'top' | 'second') =>
    checks
      .filter((check) => check.fact === key)
      .map(comparison)
      .join(' · ')
  return { top: hint('top'), second: hint('second') }
})
const rows = computed(() => {
  const checks = sample.value?.explanation.trace
  const ordered = [...markingTable.rows, markingTable.fallback]
  return ordered.map((row) => {
    const step = checks?.find((one) => one.id === row.id)
    return {
      id: row.id,
      text: 'when' in row ? row.when.map(condition).join(' · ') : words.value.otherwise,
      outcome: t.value[row.result],
      matched: step?.matched,
      status: !step ? words.value.skipped : step.matched ? words.value.matched : words.value.missed
    }
  })
})
</script>
<template>
  <details class="explanation">
    <summary>{{ words.title }}</summary>
    <p>{{ words.guide }}</p>
    <MarkingInputs v-model="probe" :gap="gap" :hints="hints" />
    <p v-if="!sample" role="alert">{{ error }}</p>
    <template v-else>
      <output>
        <small>{{ words.distance }} {{ sample.distance }}</small>
        <strong>{{ variant }} · {{ t.gap }} {{ gap }} → {{ t[sample.explanation.decision] }}</strong>
        <span v-if="sample.live"
          >{{ labels.active }} · {{ t.gap }} {{ activeGap }} → {{ t[sample.live.decision] }}</span
        >
      </output>
      <div class="scroll">
        <table :aria-label="words.title">
          <thead>
            <tr>
              <th>{{ words.condition }}</th>
              <th>{{ t.result }}</th>
              <th>{{ words.status }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.id" :aria-current="row.matched">
              <th scope="row">{{ row.text }}</th>
              <td>{{ row.outcome }}</td>
              <td>{{ row.status }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <MarkingReplay :inputs="inputs" :plan="plan" />
  </details>
</template>
<style scoped>
.explanation {
  min-width: 0;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  padding: 12px;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
p,
thead {
  color: var(--muted);
}
output {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 20px;
  margin: 16px 0 8px;
}
.scroll {
  overflow: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
  font-size: var(--text-s);
}
th,
td {
  text-align: start;
  padding: 9px 10px;
  border-bottom: 1px solid var(--line);
  font-weight: 400;
}
tbody tr[aria-current='true'] {
  background: var(--inset);
  box-shadow: inset 3px 0 var(--accent);
}
tr[aria-current='true'] td {
  font-weight: 650;
}
</style>
