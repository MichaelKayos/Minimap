<script setup lang="ts">
import ConditionChoice from './ConditionChoice.vue'
import { computed } from 'vue'
import { currentLanguage } from '../../../composables/use-i18n'
import { useModelRules } from '../../../composables/use-model-rules'
import { decisionOperators } from '../../../../../shared/studio/decision-operators'
import type { DraftRow, MarkingDraftData } from '../../../../../shared/studio/marking-draft'
import { markingDraftWords as de } from '../../../../../shared/i18n/de/marking-draft'
import { markingDraftWords as en } from '../../../../../shared/i18n/en/marking-draft'
const props = defineProps<{ row: DraftRow; parameters: MarkingDraftData['table']['parameters'] }>()
const emit = defineEmits<{ edit: [value: DraftRow] }>()
const t = useModelRules()
const words = computed(() => ({ de, en })[currentLanguage()])
const facts = computed(() => ({
  top: t.value.top,
  second: t.value.second,
  distance: t.value.explanation.distance,
  keyed: t.value.keyed
}))
const limits = computed(() => ({ auto: words.value.auto, suggest: words.value.suggest, gap: t.value.gap }))
type Check = DraftRow['when'][number]
function replace(index: number, value: Check) {
  const when = props.row.when.map((part, i) => (i === index ? value : part))
  emit('edit', { ...props.row, when })
}
function fact(index: number, check: Check, name: string) {
  if (name === 'keyed') return replace(index, { fact: name, op: 'is', value: true })
  if (name === 'second' || name === 'distance' || name === 'top')
    replace(index, check.op === 'is' ? { fact: name, op: 'gte', value: 'auto' } : { ...check, fact: name })
}
function comparison(index: number, check: Check, name: string) {
  if (check.op === 'is') {
    if (name === 'yes' || name === 'no') replace(index, { ...check, value: name === 'yes' })
  } else if (name === 'lt' || name === 'gte') replace(index, { ...check, op: name })
}
function limit(index: number, check: Check, name: string) {
  if (check.op !== 'is' && (name === 'gap' || name === 'auto' || name === 'suggest'))
    replace(index, { ...check, value: name })
}
const limitLabels = computed(() => ({
  auto: limits.value.auto + ' · ' + props.parameters.auto,
  suggest: limits.value.suggest + ' · ' + props.parameters.suggest,
  gap: limits.value.gap + ' · ' + props.parameters.gap
}))
const booleans = computed(() => ({ yes: words.value.yes, no: words.value.no }))
function operand(check: Check) {
  if (check.op !== 'is') return check.op
  return check.value ? 'yes' : 'no'
}
</script>
<template>
  <div v-for="(check, i) in row.when" :key="i" class="condition">
    <ConditionChoice
      :title="words.check + ' ' + (i + 1)"
      :value="check.fact"
      :options="facts"
      @choose="fact(i, check, $event)"
    />
    <ConditionChoice
      :title="words.operator"
      :value="operand(check)"
      :options="check.op === 'is' ? booleans : decisionOperators.number.symbols"
      @choose="comparison(i, check, $event)"
    />
    <ConditionChoice
      v-if="check.op !== 'is'"
      :title="words.limit"
      :value="check.value"
      :options="limitLabels"
      @choose="limit(i, check, $event)"
    />
  </div>
</template>
<style scoped>
.condition {
  display: flex;
  align-items: end;
  gap: 12px;
  flex-wrap: wrap;
  margin-block: 10px;
}
</style>
