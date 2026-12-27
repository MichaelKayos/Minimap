<script setup lang="ts">
import MarkingInputs from './MarkingInputs.vue'
import { initialProbe, probeFacts, type MarkingProbe } from '../../../studio/marking-probe'
import { markingInputError } from '../../../../../shared/studio/marking-contract'
import { computed, ref, watch } from 'vue'
import { currentLanguage } from '../../../composables/use-i18n'
import { useModelRules } from '../../../composables/use-model-rules'
import {
  copyMarkingDraft,
  readMarkingDraft,
  changeMarkingRow,
  moveMarkingRow,
  type DraftRow,
  type MarkingDraftData
} from '../../../../../shared/studio/marking-draft'
import { compileMarking, markingDecision } from '../../../../../shared/studio/marking-rule'
import { markingDraftWords as de } from '../../../../../shared/i18n/de/marking-draft'
import { markingDraftWords as en } from '../../../../../shared/i18n/en/marking-draft'
import MarkingConditions from './MarkingConditions.vue'
import MarkingDraftGraph from './MarkingDraftGraph.vue'

const props = defineProps<{ raw: string | undefined; gap: number }>()
const emit = defineEmits<{ edit: [value: string | undefined] }>()
const probe = defineModel<MarkingProbe>('probe', { default: initialProbe })
const t = useModelRules()
const words = computed(() => ({ de, en })[currentLanguage()])
const selected = ref('')
const graph = ref(false)
const history = ref<(string | undefined)[]>([])
let expected = props.raw
watch(
  () => props.raw,
  (value) => {
    if (value !== expected) {
      history.value = []
      selected.value = ''
    }
    expected = value
  }
)
const draft = computed(() => (props.raw === undefined ? undefined : readMarkingDraft(props.raw)))
const row = computed(
  () => draft.value?.table.rows.find((item) => item.id === selected.value) ?? draft.value?.table.rows[0]
)
const broken = computed(() => props.raw !== undefined && !draft.value)
const index = computed(() => (row.value && draft.value ? draft.value.table.rows.indexOf(row.value) : -1))
const plan = computed(() => {
  if (!draft.value) return undefined
  const { table, operators } = draft.value
  const compiled = compileMarking(table, operators)
  if ('reason' in compiled) return undefined
  return { table, compiled }
})
const sample = computed(() => {
  if (!plan.value) return undefined
  const { table, compiled } = plan.value
  const input = probeFacts(probe.value)
  if (markingInputError(...input, table.parameters.gap)) return undefined
  const decision = compiled.explain(...input)
  const found = table.rows.findIndex((item) => item.id === decision.rule)
  return {
    original: markingDecision(...input, table.parameters.gap),
    result: decision.decision,
    match: found < 0 ? t.value.explanation.otherwise : words.value.row + ' ' + (found + 1)
  }
})
function commit(next: string | undefined) {
  if (next === props.raw) return
  history.value = [...history.value.slice(-19), props.raw]
  expected = next
  emit('edit', next)
}
function update(next: MarkingDraftData | undefined) {
  if (!next) return
  const raw = JSON.stringify(next)
  if (readMarkingDraft(raw)) commit(raw)
}
function move(direction: -1 | 1) {
  if (!draft.value || !row.value) return
  selected.value = row.value.id
  update(moveMarkingRow(draft.value, row.value.id, direction))
}
function change(next: DraftRow) {
  if (draft.value) update(changeMarkingRow(draft.value, next))
}
function undo() {
  if (!history.value.length) return
  expected = history.value.pop()
  emit('edit', expected)
}
</script>
<template>
  <details class="draft">
    <summary>{{ words.title }}</summary>
    <p>{{ words.guide }}</p>
    <div class="tools">
      <button v-if="raw === undefined" type="button" class="button" @click="commit(copyMarkingDraft(gap))">
        {{ words.copy }}
      </button>
      <button v-else type="button" class="button quiet" @click="commit(undefined)">{{ words.remove }}</button>
      <button type="button" class="button quiet" :disabled="!history.length" @click="undo">{{ t.undo }}</button>
    </div>
    <p v-if="broken" role="alert">{{ words.invalid }}</p>
    <template v-if="draft && row">
      <div class="tools">
        <label
          >{{ words.row }}
          <select :value="row.id" @change="selected = ($event.target as HTMLSelectElement).value">
            <option v-for="(item, i) in draft.table.rows" :key="item.id" :value="item.id">
              {{ i + 1 }} · {{ t[item.result] }}
            </option>
          </select></label
        >
        <button type="button" class="button" :disabled="index === 0" @click="move(-1)">{{ words.up }}</button>
        <button type="button" class="button" :disabled="index === draft.table.rows.length - 1" @click="move(1)">
          {{ words.down }}
        </button>
        <button type="button" class="button quiet" :aria-expanded="graph" @click="graph = !graph">
          {{ graph ? words.hide : words.show }}
        </button>
      </div>
      <MarkingDraftGraph v-if="graph" :draft="draft" :selected="row.id" @select="selected = $event" />
      <MarkingConditions :row="row" :parameters="draft.table.parameters" @edit="change" />
      <p>{{ words.sample }} · {{ t.gap }} {{ draft.table.parameters.gap }}</p>
      <MarkingInputs v-model="probe" :gap="draft.table.parameters.gap" />
      <p v-if="!sample" role="alert">{{ t.explanation.invalid }}</p>
      <output v-else
        >{{ words.original }} · {{ t[sample.original] }} → {{ words.draft }} ·
        <strong>{{ t[sample.result] }}</strong> ({{ sample.match }})</output
      >
    </template>
  </details>
</template>
<style scoped>
.draft {
  min-width: 0;
}
summary {
  font-weight: 600;
  cursor: pointer;
}
.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-block: 12px;
}
p {
  color: var(--muted);
}
select {
  max-width: 100%;
  padding: 6px;
  border-radius: var(--radius-m);
  border: 1px solid var(--field-line);
  background: var(--inset);
  color: var(--text);
}
</style>
