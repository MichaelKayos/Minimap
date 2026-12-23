<script setup lang="ts">
import SimulationControls from './SimulationControls.vue'
import { markingFields, markingInputError } from '../../../../../shared/studio/marking-contract'
import { computed, ref, shallowRef, watch } from 'vue'
import { previewRule, type RuleNode } from '../../../../../shared/studio/ecs-graph'
import { markingDecision } from '../../../../../shared/studio/marking-rule'
import { useModelRules } from '../../../composables/use-model-rules'
import RulePlayback from './RulePlayback.vue'
const props = defineProps<{ path: RuleNode[]; revision: number; names: Record<string, string>; minimumGap: number }>()
const emit = defineEmits<{ gap: [value: number]; select: [id: string] }>()
const t = useModelRules()
const top = ref(95)
const second = ref(65)
const keyed = ref(true)
const probe = computed(() => ({ top: top.value, second: second.value, keyed: keyed.value, gap: props.minimumGap }))
const issue = computed(() => markingInputError(top.value, second.value, keyed.value, props.minimumGap))
const valid = computed(() => !issue.value)
const feedback = computed(() => (issue.value === 'gap' ? t.value.explanation.invalidGap : t.value.explanation.invalid))
const cancelable = computed(() => !done.value && (snapshot.value?.trace.length ?? 0) > 1)
const decision = computed(() => markingDecision(top.value, second.value, keyed.value, props.minimumGap))
const run = computed(() => (valid.value ? previewRule(props.path, probe.value, props.revision) : undefined))
const snapshot = shallowRef(run.value?.read())
function refresh() {
  snapshot.value = run.value?.read()
}
watch(run, refresh)
const done = computed(() => !!snapshot.value && ['completed', 'aborted'].includes(snapshot.value.status))
function advance(all: boolean) {
  if (done.value) run.value?.restart()
  if (all) run.value?.run()
  else run.value?.step()
  refresh()
}
function answer(yes: boolean) {
  const key = snapshot.value?.question
  if (key) run.value?.answer(key, yes)
  refresh()
}
function cancel() {
  run.value?.cancel()
  refresh()
}
function changeGap(event: Event) {
  const n = (event.target as HTMLInputElement).valueAsNumber
  emit('gap', n)
}
</script>
<template>
  <section class="simulation">
    <strong>{{ t.preview }} · {{ revision }}</strong>
    <div v-if="path[0]?.kind === 'scores'" class="line">
      <label
        >{{ t.top }} <input v-model.number="top" v-bind="markingFields.top" :aria-invalid="issue === 'top'"
      /></label>
      <label
        >{{ t.second }}
        <input v-model.number="second" v-bind="markingFields.second" :max="top" :aria-invalid="issue === 'second'"
      /></label>
      <label
        >{{ t.gap }}
        <input :value="minimumGap" v-bind="markingFields.gap" :aria-invalid="issue === 'gap'" @input="changeGap"
      /></label>
      <label><input v-model="keyed" v-bind="markingFields.keyed" /> {{ t.keyed }}</label>
      <output>{{ valid ? t[decision] : t.failed }}</output>
    </div>
    <p v-if="issue" role="alert">{{ feedback }}</p>
    <template v-if="snapshot && run">
      <SimulationControls
        :waiting="!!snapshot.question"
        :done="done"
        :cancelable="cancelable"
        @advance="advance"
        @answer="answer"
        @cancel="cancel"
      />
      <RulePlayback
        v-if="snapshot.trace.length > 1"
        :snapshot="snapshot"
        :names="names"
        @select="emit('select', $event)"
      />
    </template>
  </section>
</template>
<style scoped>
.simulation {
  display: grid;
  gap: 12px;
}
input[type='number'] {
  width: 5em;
}
output {
  font-weight: 600;
}
</style>
