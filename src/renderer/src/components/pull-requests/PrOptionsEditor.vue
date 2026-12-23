<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  effectiveOptions,
  prDefaults,
  prModes,
  prSteps,
  scopes,
  type PrOptionView,
  type PrOptions
} from '../../../../shared/autopilot/pr-options'
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { useAutopilotStore } from '../../stores/autopilot'

const props = defineProps<{ pr: PullRequest; busy: boolean }>()
const emit = defineEmits<{ updated: [view: PrOptionView | undefined]; prepare: [text: string] }>()
const pilot = useAutopilotStore()
const t = usePrMessages()
const m = computed(() => t.value.autopilot.pr)
const view = ref<PrOptionView>()
const scope = ref<(typeof scopes)[number]>('project')
const draft = ref<PrOptions>({ ...prDefaults })
const status = ref<'saved' | 'unavailable' | 'stale'>()
const writing = ref(false)
const disabled = computed(() => writing.value || props.busy)
const policy = computed(() => (view.value ? effectiveOptions(view.value) : prDefaults))
const settings = computed(() => (scope.value === 'project' ? view.value?.project : view.value?.[scope.value]))
const limits = computed(() => {
  const value = view.value
  if (!value || scope.value === 'project') return { parallel: 4, startMinutes: 120 }
  if (scope.value === 'context') return value.project
  return effectiveOptions({ ...value, pr: null })
})
function reset() {
  const parent = scope.value === 'pr' ? view.value?.context : null
  draft.value = { ...(settings.value ?? parent ?? view.value?.project ?? prDefaults) }
}
watch(scope, () => {
  status.value = undefined
  reset()
})
function submit(id: string, contextId: string | null, save: PrOptions | null) {
  return pilot.savePrOptions({
    id,
    contextId,
    scope: scope.value,
    revision: view.value?.revision ?? 0,
    options: save ? { ...save } : null
  })
}
async function load(save?: PrOptions | null) {
  const { id, contextId } = props.pr
  writing.value = true
  status.value = undefined
  try {
    const result = save === undefined ? await pilot.prOptions(id) : await submit(id, contextId, save)
    if (id !== props.pr.id || contextId !== props.pr.contextId) return
    if ('reason' in result) {
      status.value = result.reason
      return
    }
    view.value = result.value
    emit('updated', result.value)
    reset()
    if (save !== undefined) status.value = 'saved'
  } catch {
    status.value = 'unavailable'
  } finally {
    writing.value = false
  }
}
watch(
  () => [props.pr.id, props.pr.contextId] as const,
  () => {
    emit('updated', undefined)
    void load()
  },
  { immediate: true }
)
const steps = computed(() => {
  const options = policy.value
  const words = m.value.instructions
  const tasks = prSteps.filter((key) => options[key]).map((key) => words[key])
  if (options.mode === 'review') tasks.push(words.review)
  return tasks
})
function prepare() {
  const { id, branch, base, tickets } = props.pr
  emit(
    'prepare',
    [id, (branch ?? '') + ' → ' + (base ?? ''), ...tickets, ...steps.value, m.value.instructions.private].join('\n')
  )
}
</script>
<template>
  <section>
    <details>
      <summary>{{ m.settings }} · {{ m[policy.mode] }}</summary>
      <form v-if="view" @submit.prevent="load(draft)">
        <fieldset :disabled="disabled">
          <label
            >{{ m.scope }}
            <select v-model="scope">
              <option v-for="name in scopes" :key="name" :value="name" :disabled="name === 'context' && !pr.contextId">
                {{ m[name] }}
              </option>
            </select></label
          >
          <span v-if="!settings">{{ m.inherited }}</span>
          <label
            >{{ m.mode
            }}<select v-model="draft.mode">
              <option v-for="name in prModes" :key="name" :value="name">{{ m[name] }}</option>
            </select></label
          >
          <label
            >{{ m.parallel }}
            <input type="number" min="1" :max="limits.parallel" v-model.number="draft.parallel" required
          /></label>
          <label
            >{{ m.startMinutes }}
            <input type="number" min="1" :max="limits.startMinutes" v-model.number="draft.startMinutes" required
          /></label>
          <label v-for="step in prSteps" :key="step"
            ><input type="checkbox" v-model="draft[step]" /> {{ m[step] }}</label
          >
          <div class="pr-row">
            <button class="button" type="submit">{{ m.save }}</button>
            <button class="button quiet" type="button" @click="load(null)">{{ m.reset }}</button>
          </div>
        </fieldset>
      </form>
    </details>
    <p v-if="status" role="status">
      {{ m[status] }}
      <button class="button quiet" v-if="status !== 'saved'" @click="load()" :disabled="disabled">
        {{ t.pullRequests.refresh }}
      </button>
    </p>
    <button v-if="steps.length" class="button" :disabled="disabled" @click="prepare">{{ m.prepare }}</button>
  </section>
</template>
<style scoped>
fieldset {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
  gap: 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  padding: 12px;
  margin: 12px 0;
}
fieldset .pr-row {
  grid-column: 1/-1;
}
input[type='number'] {
  width: 6em;
}
label {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
summary {
  cursor: pointer;
}
details {
  margin-block: 12px;
}
</style>
