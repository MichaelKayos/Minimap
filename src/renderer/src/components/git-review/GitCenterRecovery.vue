<script setup lang="ts">
import { computed, ref } from 'vue'
import { api } from '../../app/api'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { useGitActionsStore } from '../../stores/git-actions'
import { isFullHash } from '../../../../shared/git/history'
import { isSafeRefName } from '../../../../shared/git/ref-name'
import type { WorkingState } from '../../../../shared/git/working-changes'
import { shortHash } from '../../git-bar/commit-labels'
const props = defineProps<{ working: WorkingState }>()
const emit = defineEmits<{ browse: [hash: string]; refresh: [] }>()
const actions = useGitActionsStore()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const text = ref('')
const selected = ref('')
const name = ref('')
const status = ref('')
const loading = ref(false)
const rows = computed(() =>
  text.value.split('\n').flatMap((line) => {
    const [hash, when, ...subject] = line.split('\t')
    if (!hash || !isFullHash(hash)) return []
    return [{ hash, when, subject: subject.join(' ') }]
  })
)
async function read() {
  if (loading.value) return
  loading.value = true
  selected.value = ''
  text.value = ''
  try {
    const result = await api.gitBar.inspect({ kind: 'reflog' })
    if (result.ok) text.value = result.text
    status.value = rows.value.length ? '' : c.value.noHistory
  } catch {
    status.value = c.value.notAvailable
  } finally {
    loading.value = false
  }
}
function toggle(event: Event) {
  if (event.target instanceof HTMLDetailsElement && event.target.open) void read()
}
function choose(hash: string) {
  selected.value = hash
  emit('browse', hash)
}
const allowed = computed(
  () => !!selected.value && isSafeRefName(name.value) && !!props.working.head && !actions.running
)
async function restore() {
  const { head, branch } = props.working
  if (!head || !allowed.value) return
  const result = await actions.run({
    kind: 'revision',
    edit: { operation: 'branch', target: selected.value, name: name.value, head, branch }
  })
  status.value = result.ok ? messages.value.gitActions.revision.done : messages.value.gitActions.reasons[result.reason]
  if (result.ok) {
    name.value = ''
    emit('refresh')
  }
}
</script>
<template>
  <details @toggle="toggle">
    <summary>{{ c.recoveryLog }}</summary>
    <p>{{ c.recoveryHint }}</p>
    <button class="button small" :disabled="loading" @click="read">{{ c.refresh }}</button>
    <div class="log-entries">
      <button
        v-for="(row, i) in rows"
        :key="i"
        class="row"
        :aria-pressed="selected === row.hash"
        @click="choose(row.hash)"
      >
        {{ shortHash(row.hash) }} · {{ row.subject }}<small>{{ row.when }}</small>
      </button>
    </div>
    <form v-if="selected" @submit.prevent="restore">
      <label
        >{{ c.branchName }} · {{ shortHash(selected) }}<input v-model.trim="name" maxlength="1024" required
      /></label>
      <button class="button small" :disabled="!allowed">{{ c.recoverBranch }}</button>
    </form>
    <p role="status">{{ status }}</p>
  </details>
</template>
<style scoped>
.log-entries {
  max-height: 270px;
  overflow: auto;
}
.button {
  margin: 4px 12px;
  max-width: calc(100% - 24px);
  white-space: normal;
  height: auto;
}
[aria-pressed='true'] {
  background: var(--selected);
}
input {
  box-sizing: border-box;
  width: 100%;
  margin: 7px 0;
  padding: 5px;
  background: var(--inset);
  color: inherit;
  border: 1px solid var(--field-line);
}
</style>
