<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { api } from '../../app/api'
import { useGitWorkingStore } from '../../stores/git-working'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { maxPlan, steps, validOrder, type RebaseRow } from '../../../../shared/git/rebase-plan'
import type { LineCommit } from '../../../../shared/git/history'
import { shortHash } from '../../git-bar/commit-labels'
import { latest } from '../../util/latest'
const props = defineProps<{ hash: string }>()
const emit = defineEmits<{ done: [] }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const working = useGitWorkingStore()
const actions = useGitActionsStore()
const history = ref<LineCommit[]>([])
const rows = ref<RebaseRow[]>([])
const base = ref('')
const start = ref('')
const head = ref('')
const branch = ref('')
const problem = ref('')
const checking = ref(false)
const next = latest()
const subjects = computed(() => new Map(history.value.map((item) => [item.hash, item.subject])))
const candidates = computed(() => {
  const list = []
  for (const commit of history.value) {
    if (commit.parents.length !== 1) break
    list.push(commit)
  }
  return list
})
function move(i: number, by: number) {
  const item = rows.value[i]
  if (!item || !rows.value[i + by]) return
  rows.value.splice(i, 1)
  rows.value.splice(i + by, 0, item)
}
const changed = computed(() =>
  rows.value.some((row, i) => row.step !== 'pick' || row.hash !== candidates.value[rows.value.length - 1 - i]?.hash)
)
const ready = computed(
  () => !checking.value && !problem.value && !actions.running && changed.value && validOrder(rows.value)
)
async function range() {
  const ticket = next()
  const count = candidates.value.findIndex((row) => row.hash === start.value) + 1
  const oldest = candidates.value[count - 1]
  rows.value = []
  if (!oldest) {
    problem.value = c.value.planLimit
    return
  }
  base.value = oldest.parents[0]!
  checking.value = true
  problem.value = ''
  try {
    const result = await api.gitBar.inspect({ kind: 'published', hash: oldest.hash })
    if (!ticket()) return
    if (!result.ok) {
      problem.value = c.value.notAvailable
      return
    }
    if (result.text) {
      problem.value = c.value.planPublished
      return
    }
    rows.value = candidates.value
      .slice(0, count)
      .reverse()
      .map(({ hash }) => ({ hash, step: 'pick', message: '' }))
  } catch {
    if (ticket()) problem.value = c.value.notAvailable
  } finally {
    if (ticket()) checking.value = false
  }
}
async function load() {
  const state = working.read.kind === 'read' ? working.read.state : undefined
  if (!state?.head || !state.branch || state.changes.length) {
    problem.value = c.value.planClean
    return
  }
  head.value = state.head
  branch.value = state.branch
  try {
    const result = await api.gitBar.history({
      count: maxPlan,
      scope: { ref: 'HEAD', firstParent: true, path: '', author: '', subject: '', since: '', until: '' }
    })
    if (!result.ok || result.line[0]?.hash !== head.value) {
      problem.value = c.value.notAvailable
      return
    }
    history.value = result.line
    start.value = props.hash
    await range()
  } catch {
    problem.value = c.value.notAvailable
  }
}
async function execute() {
  if (!ready.value) return
  const result = await actions.run({
    kind: 'interactive-rebase',
    edit: {
      mode: 'plan',
      head: head.value,
      branch: branch.value,
      base: base.value,
      rows: rows.value.map((row) => ({ ...row }))
    }
  })
  if (result.ok || (!result.ok && result.reason === 'conflict')) {
    emit('done')
    return
  }
  if (result.reason !== 'cancelled') problem.value = messages.value.gitActions.reasons[result.reason]
}
onMounted(load)
</script>
<template>
  <div class="plan">
    <p>{{ c.planHint }}</p>
    <label
      >{{ c.range }}
      <select v-model="start" @change="range">
        <option v-for="item in candidates" :key="item.hash" :value="item.hash">
          {{ shortHash(item.hash) }} · {{ item.subject }}
        </option>
      </select></label
    >
    <small>{{ c.planRemote }}</small>
    <p role="alert" v-if="problem">{{ problem }}</p>
    <p v-if="checking">{{ messages.gitBar.loading }}</p>
    <ol>
      <li v-for="(row, i) in rows" :key="row.hash">
        <div class="line">
          <select v-model="row.step" :aria-label="shortHash(row.hash)">
            <option v-for="step in steps" :key="step" :value="step">
              {{ step === 'edit' ? c.editCommit : c[step] }}
            </option>
          </select>
          <button class="button small" :disabled="i === 0" @click="move(i, -1)">{{ c.up }}</button>
          <button class="button small" :disabled="i === rows.length - 1" @click="move(i, 1)">{{ c.down }}</button>
        </div>
        <span :class="{ dropped: row.step === 'drop' }">{{ shortHash(row.hash) }} · {{ subjects.get(row.hash) }}</span>
        <textarea
          v-if="row.step === 'reword'"
          v-model="row.message"
          :aria-label="c.message"
          :placeholder="c.message"
          maxlength="8192"
        />
      </li>
    </ol>
    <p v-if="rows.length && !validOrder(rows)" role="status">{{ c.planInvalid }}</p>
    <small>{{ c.planPause }}</small>
    <button class="button primary" :disabled="!ready" @click="execute">{{ c.startPlan }}</button>
  </div>
</template>
<style scoped>
.plan {
  padding: 0 12px 20px;
  overflow: auto;
  min-height: 0;
}
.plan label,
ol {
  padding: 0;
  margin: 6px 0;
}
li {
  list-style: none;
  padding: 10px 0;
  border-top: 1px solid var(--line);
}
.line {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  margin-bottom: 4px;
}
select,
textarea {
  padding: 6px;
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--field-line);
  max-width: 100%;
  font: inherit;
}
textarea,
.plan label select {
  width: 100%;
}
.dropped {
  text-decoration: line-through;
  color: var(--muted);
}
.plan small {
  margin-block: 8px;
  line-height: 1.55;
}
</style>
