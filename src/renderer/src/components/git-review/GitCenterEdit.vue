<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { WorkingState } from '../../../../shared/git/working-changes'
import { revisionEdit, revisions, type RevisionEdit } from '../../../../shared/git/revision-edit'
import { safeParse } from 'valibot'
import { shortHash } from '../../git-bar/commit-labels'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitCheckoutStore } from '../../stores/git-checkout'
import GitRebasePause from './GitRebasePause.vue'
import { useGitConflictsStore } from '../../stores/git-conflicts'
import { conflictPaths, unresolved, openConflictOperation } from '../../git-bar/conflict-rules'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'

const props = defineProps<{ working: WorkingState; hash: string | undefined }>()
const emit = defineEmits<{ refresh: [] }>()
const actions = useGitActionsStore()
const checkout = useGitCheckoutStore()
const conflicts = useGitConflictsStore()
const conflictCount = computed(() =>
  unresolved(conflictPaths(props.working.changes).length, checkout.checkout?.conflicts)
)
const cannotContinue = computed(() => !!actions.running || conflictCount.value > 0)
const messages = useGitCenterMessages()
const words = computed(() => messages.value.gitActions.revision)
type Operation = Exclude<RevisionEdit['operation'], 'resume' | 'admin'>
const operation = ref<Operation>('branch')
const name = ref('')
const paths = ref<string[]>([])
const feedback = ref('')
const current = computed(() => checkout.checkout?.operation)
const target = computed(() => props.hash ?? props.working.head)
const named = computed(() => ['branch', 'tag', 'rename'].includes(operation.value))
const blocked = computed(
  () => revisions.some((key) => key === operation.value) && (!props.working.branch || props.working.changes.length > 0)
)
const choices = computed(() => props.working.changes.filter((file) => !file.from && file.change !== 'conflict'))
const options: Operation[] = ['branch', 'tag', 'rename', 'stash-files', ...revisions]
watch(
  () => props.working,
  () => {
    paths.value = []
  }
)
watch([operation, target], () => {
  feedback.value = ''
  name.value = ''
})
function request(): RevisionEdit | undefined {
  const { head, branch } = props.working
  if (blocked.value || (operation.value === 'rename' && !branch)) return
  const parsed = safeParse(revisionEdit, {
    head,
    branch,
    operation: operation.value,
    name: name.value,
    target: target.value,
    paths: [...paths.value]
  })
  return parsed.success ? parsed.output : undefined
}
const edit = computed(request)
async function run(value: RevisionEdit | undefined) {
  if (!value || actions.running) return
  feedback.value = ''
  const result = await actions.run({ kind: 'revision', edit: value })
  feedback.value = result.ok
    ? words.value.done
    : [messages.value.gitActions.reasons[result.reason], result.gitMessage].filter(Boolean).join(' · ')
  if (result.ok) name.value = ''
  emit('refresh')
}
async function resume(step: 'continue' | 'abort' | 'skip') {
  const process = current.value
  const existing = openConflictOperation(process)
  if (existing && step !== 'skip') {
    const execute = step === 'abort' ? conflicts.abort : conflicts.continueOperation
    const done = await execute(existing, conflictCount.value)
    feedback.value = conflicts.failure ? messages.value.gitActions.reasons[conflicts.failure.reason] : ''
    if (done) emit('refresh')
    return
  }
  const { head, branch } = props.working
  if (process && process !== 'bisect' && head) void run({ operation: 'resume', process, step, head, branch })
}
const canEdit = computed(() => (current.value ? null : target.value))
const stashFiles = computed(() => (operation.value === 'stash-files' ? choices.value : []))
const recovery = computed(() => (current.value === 'bisect' ? null : current.value))
const disabled = computed(() => !edit.value || !!actions.running)
</script>
<template>
  <div class="edit">
    <GitRebasePause v-if="current === 'rebase'" :working="working" @refresh="emit('refresh')" />
    <div v-if="recovery" class="recovery">
      <strong>{{ messages.gitBar.changes.operation[recovery] }}</strong>
      <button class="button small" :disabled="cannotContinue" @click="resume('continue')">
        {{ words.continue }}
      </button>
      <button v-if="current !== 'merge'" class="button small" :disabled="!!actions.running" @click="resume('skip')">
        {{ words.skip }}
      </button>
      <button class="button small" :disabled="!!actions.running" @click="resume('abort')">{{ words.abort }}</button>
    </div>
    <details v-else-if="canEdit">
      <summary>{{ words.command }} · {{ shortHash(canEdit) }}</summary>
      <form @submit.prevent="run(edit)">
        <select v-model="operation" :aria-label="words.command">
          <option v-for="key in options" :key="key" :value="key">{{ words[key] }}</option>
        </select>
        <small>{{ words.hints[operation] }}</small>
        <input v-if="named" v-model.trim="name" :placeholder="words.name" :aria-label="words.name" required />
        <div class="paths">
          <label v-for="file in stashFiles" :key="file.path"
            ><input type="checkbox" v-model="paths" :value="file.path" />{{ file.path }}</label
          >
        </div>
        <small v-if="blocked">{{ words.clean }}</small>
        <button class="button small" :disabled="disabled">{{ words[operation] }}</button>
      </form>
    </details>
    <small v-if="actions.running" role="status">{{ messages.gitBar.loading }}</small>
    <small v-else-if="feedback" role="status">{{ feedback }}</small>
  </div>
</template>
<style scoped>
.edit {
  border-bottom: 1px solid var(--line);
  margin-bottom: 6px;
  overflow-wrap: anywhere;
}
.edit summary {
  border: 0;
}
form,
.recovery {
  display: grid;
  gap: 6px;
  padding: 8px 12px;
}
form > input,
select {
  min-width: 0;
  width: 100%;
  padding: 5px;
  border: 1px solid var(--field-line);
  color: var(--text);
  background: var(--inset);
  font: inherit;
}
.paths {
  max-height: 160px;
  overflow: auto;
}
.edit > small {
  padding: 6px 12px;
}
</style>
