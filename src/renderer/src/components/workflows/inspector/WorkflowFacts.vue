<script setup lang="ts">
import { computed } from 'vue'
import { FACT_MINUTES } from '../../../../../shared/workflows/facts'
import type { WorkflowDefinition, WorkflowNode } from '../../../../../shared/workflows/model'
import { useMessages } from '../../../composables/use-i18n'
import { useProjectChoices } from '../../../composables/use-project-choices'
import {
  needsPull,
  newFact,
  newFacts,
  pullSources,
  readFacts,
  withConditions,
  type FactDraft
} from '../../../workflows/facts'
import { fieldSources } from '../../../workflows/forms'
import WorkflowFact from './WorkflowFact.vue'

/** Geprüfte Bedingungen als Abschluss eines Promptschritts (workflows/73); sie ersetzen jede andere Regel. */
const props = defineProps<{ doc: WorkflowDefinition; node: WorkflowNode }>()
const emit = defineEmits<{ change: [completion: unknown] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.fields.facts)
const facts = computed(() => readFacts(props.node.settings?.['completion']))
const pulls = computed(() => {
  const known = pullSources(fieldSources(props.doc, props.node.id))
  const current = facts.value?.pull
  return current && !known.includes(current) ? [current, ...known] : known
})
const project = useProjectChoices(
  () => '',
  () => !!facts.value?.conditions.some(({ kind }) => kind === 'label')
)

const toggle = () => emit('change', facts.value ? undefined : newFacts(props.doc))
function conditions(next: FactDraft[]) {
  if (facts.value) emit('change', withConditions(facts.value, next, newFacts(props.doc).pull))
}
function replace(index: number, fact: FactDraft | undefined) {
  conditions((facts.value?.conditions ?? []).flatMap((old, at) => (at === index ? (fact ?? []) : old)))
}
function patch(change: { pull?: string | undefined; minutes?: number | undefined }) {
  const next = { ...facts.value, ...change }
  emit('change', Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)))
}
</script>
<template>
  <label class="check-toggle">
    <input type="checkbox" value="facts" :checked="!!facts" @change="toggle" />{{ labels.title }}
  </label>
  <template v-if="facts">
    <label v-if="needsPull(facts)" class="field">
      <span class="caption">{{ labels.pull }}</span>
      <select
        name="factsPull"
        :value="facts.pull ?? ''"
        @change="patch({ pull: ($event.target as HTMLSelectElement).value || undefined })"
      >
        <option value="">{{ labels.choose }}</option>
        <option v-for="pull in pulls" :key="pull" :value="pull">{{ pull }}</option>
      </select>
    </label>
    <WorkflowFact
      v-for="(fact, index) in facts.conditions"
      :key="index"
      :fact="fact"
      :labels="project.labels ?? []"
      @change="replace(index, $event)"
      @remove="replace(index, undefined)"
    />
    <button
      type="button"
      class="button"
      data-action="add-fact"
      @click="conditions([...facts.conditions, newFact('label')])"
    >
      {{ labels.add }}
    </button>
    <label class="field">
      <span class="caption">{{ labels.minutes }}</span>
      <input
        name="factsMinutes"
        type="number"
        min="1"
        :max="FACT_MINUTES"
        :value="facts.minutes"
        @change="patch({ minutes: Number(($event.target as HTMLInputElement).value) || undefined })"
      />
    </label>
  </template>
</template>
