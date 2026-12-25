<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue'
import type { PrPlatform } from '../../../../shared/pr-platform'
import type { WorkflowRequest, WorkflowRun } from '../../../../shared/pr-actions'
import { useGithubMessages } from '../../composables/use-github-messages'
import { useDialogsStore } from '../../stores/dialogs'
import { requestClient } from '../../pull-requests/client'
import { api } from '../../app/api'
const props = defineProps<{ remote: PrPlatform; login: string }>()
const dialogs = useDialogsStore()
const messages = useGithubMessages()
const c = computed(() => messages.value.githubCenter)
const runs = ref<WorkflowRun[]>()
const more = ref(false)
const busy = ref(false)
const notice = ref('')
const log = ref('')
const chosen = ref<number>()
const queued = ref(new Set<number>())
let alive = true
onBeforeUnmount(() => {
  alive = false
})
function title(run: WorkflowRun) {
  return (run.name || run.event) + ' #' + run.run_number + ' · ' + c.value.attempt + ' ' + run.run_attempt
}
function target() {
  const { repository, number, head } = props.remote
  return { repository, number, head, login: props.login }
}
async function send(input: WorkflowRequest) {
  if (busy.value || !alive) return
  busy.value = true
  notice.value = ''
  log.value = ''
  try {
    const result = await requestClient(api).workflows(input)
    if ('reason' in result) {
      notice.value = c.value.runError
      return
    }
    const data = result.value
    if (data.kind === 'runs') {
      runs.value = data.runs
      more.value = data.more
      queued.value.clear()
    }
    if (data.kind === 'logs') {
      log.value = data.text || c.value.noLogs
      if (data.truncated) notice.value = c.value.tail
    }
    if (data.kind === 'queued' && input.op !== 'list') {
      queued.value.add(input.run)
      notice.value = c.value.queued
    }
  } catch {
    notice.value = c.value.runError
  } finally {
    busy.value = false
  }
}
async function inspect(run: WorkflowRun, op: 'logs' | 'rerun' | 'failed') {
  const request = { ...target(), run: run.id, attempt: run.run_attempt, op }
  const action = op === 'failed' ? c.value.failedOnly : c.value.rerun
  if (
    op !== 'logs' &&
    !(await dialogs.confirm({
      title: action,
      action,
      preferCancel: true,
      body: [request.repository, props.login, title(run), request.head, c.value.warning].join('\n')
    }))
  )
    return
  chosen.value = run.id
  await send(request)
}
</script>
<template>
  <details class="runs">
    <summary>{{ c.actions }}</summary>
    <button class="button small" :disabled="busy" @click="send({ ...target(), op: 'list' })">{{ c.loadRuns }}</button>
    <p v-if="runs && !runs.length">{{ c.noRuns }}</p>
    <p v-if="more">{{ c.runLimit }}</p>
    <p role="status">{{ notice }}</p>
    <article v-for="run in runs" :key="run.id">
      <strong>{{ title(run) }}</strong>
      <p>{{ run.conclusion ?? run.status }} · {{ run.event }} · {{ new Date(run.created_at).toLocaleString() }}</p>
      <div v-if="run.status === 'completed'">
        <button class="button small" :disabled="busy" @click="inspect(run, 'logs')">{{ c.logs }}</button>
        <button
          v-if="run.conclusion === 'failure'"
          class="button small"
          :disabled="busy || queued.has(run.id)"
          @click="inspect(run, 'failed')"
        >
          {{ c.failedOnly }}
        </button>
        <button class="button small" :disabled="busy || queued.has(run.id)" @click="inspect(run, 'rerun')">
          {{ c.rerun }}
        </button>
      </div>
      <pre v-if="chosen === run.id && log">{{ log }}</pre>
    </article>
  </details>
</template>
<style scoped>
.runs {
  margin: 12px 0;
  overflow-wrap: anywhere;
}
summary {
  cursor: pointer;
  font-weight: 600;
  padding: 8px 0;
}
article {
  border-top: 1px solid var(--line);
  padding: 10px 0;
}
p {
  margin: 6px 0;
  color: var(--muted);
}
article div {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
pre {
  max-height: 300px;
  overflow: auto;
  white-space: pre-wrap;
  user-select: text;
  background: var(--inset);
  padding: 10px;
}
</style>
