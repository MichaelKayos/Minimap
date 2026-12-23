<script setup lang="ts">
import RunPendingActions from './RunPendingActions.vue'
import { compensations } from '../../../../../shared/workflows/compensation'
import { computed } from 'vue'
import { restartedFrom, type WorkflowRun, type WorkflowCheckpoint } from '../../../../../shared/workflows/journal'
import type { RunControl } from '../../../../../shared/contract/workflow-runs'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import { useViewStore } from '../../../stores/view'
import { useDialogsStore } from '../../../stores/dialogs'
import { useMessages } from '../../../composables/use-i18n'
const props = defineProps<{ run: WorkflowRun; point: WorkflowCheckpoint }>()
const store = useWorkflowRunsStore()
const view = useViewStore()
const dialogs = useDialogsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor)
const live = computed(() => props.run.checkpoints.length === props.point.sequence)
const ended = computed(() => ['completed', 'stopped', 'cancelled'].includes(props.point.state.status))
const repeat = computed(() => ended.value || ['failed', 'rejected'].includes(props.point.state.status))
const reference = computed(() => ({ runId: props.run.runId, sequence: props.point.sequence }))
const restarted = computed(() => store.items.some(({ run }) => restartedFrom(run, reference.value)))
const singleTask = computed(() => 'testNodeId' in props.run && !!props.run.testNodeId)
const offers = computed(() =>
  live.value && !singleTask.value ? compensations(props.run.definition, props.point.state) : []
)
const commands = computed(() => {
  const list: Array<'pause' | 'resume' | 'stop' | 'cancel' | 'restart' | 'fork'> = []
  if (live.value && !ended.value)
    list.push(props.point.state.status === 'paused' ? 'resume' : 'pause', 'stop', 'cancel')
  if (singleTask.value) return list
  if (live.value && repeat.value && !restarted.value) list.push('restart')
  list.push('fork')
  return list
})
/**
 * Hielt ein ausgefallener Eingreifer den Lauf oder eine Aufgabe an (architecture/136): wer ausfiel. „Erneut prüfen“
 * fragt die Kette noch einmal, „<Eingreifer> überspringen“ ohne ihn; beides steht im Journal.
 */
const failure = computed(() => {
  if (!live.value || ended.value) return undefined
  const held = props.point.kind === 'intercepted' || props.point.blockedBy === 'interceptor'
  return held ? props.point.interventions?.findLast((one) => one.result === 'failed') : undefined
})
const failedBy = computed(() => failure.value?.interceptor)
const needsPermission = computed(() => failure.value?.failure === 'permission')
/** Die offenen Aufgaben mit ihren Aktionen; die angehaltene bietet statt „Erneut versuchen“ die Knöpfe oben. */
const actionable = computed(() =>
  props.point.state.pending.filter((one) => !failedBy.value || one.invocationId !== props.point.invocationId)
)
async function recheck(skip?: string) {
  const authorize = !skip && needsPermission.value && failedBy.value
  await store.change({ ...reference.value, kind: 'intercept', ...(skip && { skip }), ...(authorize && { authorize }) })
}
async function ask(input: RunControl) {
  if (input.kind === 'answer' || input.kind === 'intercept') return
  const labels = l.value
  const action =
    input.kind === 'reconcile'
      ? input.outcome === 'completed'
        ? labels.succeeded
        : labels.failed
      : labels.kinds[input.kind]
  const body =
    labels.source +
    ' ' +
    props.run.definition.version +
    ' · ' +
    labels.snapshot +
    ' ' +
    input.sequence +
    '\n' +
    labels.impacts[input.kind] +
    (input.kind === 'compensate' ? ' · ' + input.targetId : '')
  if (
    !(await dialogs.confirm({
      title: action,
      action,
      body,
      destructive: ['stop', 'cancel', 'restart', 'retry'].includes(input.kind)
    }))
  )
    return
  const next = await store.change(input)
  if (next && next !== input.runId) await view.navigate({ type: 'workflows', run: next })
}
async function revoke() {
  const plan = props.run.approved
  if (!plan) return
  const labels = l.value
  if (
    await dialogs.confirm({
      title: labels.revoke,
      body: labels.source + ' ' + plan.version + '\n' + labels.impacts.revoke,
      action: labels.revoke,
      destructive: true
    })
  )
    await store.revoke(plan.file)
}
</script>
<template>
  <div class="commands" role="group" :aria-label="l.controls">
    <button
      v-for="kind in commands"
      :key="kind"
      class="button"
      type="button"
      :disabled="store.busy"
      @click="ask({ ...reference, kind })"
    >
      {{ l.kinds[kind] }}
    </button>
    <button
      v-for="offer in offers"
      :key="offer.targetId"
      type="button"
      class="button"
      :disabled="store.busy"
      data-action="compensate"
      @click="ask({ ...reference, kind: 'compensate', targetId: offer.targetId })"
    >
      {{ l.kinds.compensate }} · {{ offer.sourceId }} → {{ offer.name }}
    </button>
    <button v-if="run.approved" type="button" class="button quiet" :disabled="store.busy" @click="revoke">
      {{ l.revoke }}
    </button>
  </div>
  <p v-if="needsPermission">{{ l.interventions.permission }}</p>
  <div v-if="failedBy" class="commands" data-action="intercept">
    <button type="button" class="button" :disabled="store.busy" @click="recheck()">
      {{ needsPermission ? l.interventions.authorize(failedBy) : l.interventions.check }}
    </button>
    <button type="button" class="button" :disabled="store.busy" @click="recheck(failedBy)">
      {{ l.interventions.skip(failedBy) }}
    </button>
  </div>
  <template v-if="live"
    ><RunPendingActions
      v-for="pending in actionable"
      :key="pending.invocationId"
      :pending="pending"
      :node="run.definition.nodes.find((n) => n.id === pending.nodeId)"
      :ended="ended"
      :source="reference"
      @ask="ask"
  /></template>
</template>
<style scoped>
.commands {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
</style>
