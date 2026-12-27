<script setup lang="ts">
import { useReviewChatStore } from '../../stores/review-chat'
import ReviewWaiting from './ReviewWaiting.vue'
import { computed, ref, shallowRef, nextTick, watch, onBeforeUnmount, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import ReviewDecisionStand from './ReviewDecisionStand.vue'
import { useReviewActionsStore } from '../../stores/review-actions'
import type { ReviewContext } from '../../composables/use-review-actions'
import { acceptanceWarnings, reviewStand } from '../../workflow/review-actions'
import { useTicketHandoff } from '../../composables/use-ticket-handoff'
import ReviewHandoff from './ReviewHandoff.vue'
import WorkflowDialog from './WorkflowDialog.vue'
const props = defineProps<{
  context: ReviewContext
  kind: 'accept' | 'return'
  running: boolean
  inconclusive?: boolean
}>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.delivery)
const store = useReviewActionsStore()
const returning = props.kind === 'return'
const chat = useReviewChatStore()
const paused = ref(false)
const taskArea = useTemplateRef('taskArea')
let selection: [number, number] = [0, 0]
function openQuestion(id: string) {
  const area = taskArea.value
  if (area) selection = [area.selectionStart, area.selectionEnd]
  paused.value = chat.paused = true
  chat.open(props.context.ticket.path, id)
}
watch(
  () => chat.selected,
  async (current) => {
    if (current || !paused.value) return
    paused.value = chat.paused = false
    await nextTick()
    taskArea.value?.setSelectionRange(...selection)
  }
)
onBeforeUnmount(() => {
  if (paused.value) chat.paused = false
})
const waiting = computed(() => chat.waiting(props.context.ticket.path).length > 0)
const start = ref(true)
const message = ref('')
const committing = ref(false)
const ticket = shallowRef(props.context.ticket)
const stand = ref(reviewStand(props.context))
function selected({ changes }: ReviewContext) {
  return changes.selected
    ? {
        worktree: changes.selected.path,
        head: changes.details?.head ?? null,
        fingerprint: changes.fingerprint,
        partialFingerprint: changes.partialFingerprint
      }
    : undefined
}
const review = shallowRef(selected(props.context))
const options = computed(() => props.context.notes.notes.filter((note) => note.status !== 'done'))
const handoff = useTicketHandoff(ticket.value.path, () => options.value, returning)
const task = computed({
  get: () => handoff.task,
  set: (text: string) => {
    handoff.task = text
  }
})
const warnings = computed(() => {
  const list = acceptanceWarnings(props.context.decision, options.value)
  if (props.context.changes.partial) list.push(words.value.partial)
  if (props.inconclusive) list.push(t.value.workflow.quickAccept.reason.confirm)
  return list
})
const loading = computed(
  () => 'reason' in props.context.changes.summary && props.context.changes.summary.reason === 'loading'
)
const blocked = computed(
  () => loading.value || committing.value || (returning ? handoff.loading || !task.value.trim() : props.running)
)
const title = computed(() =>
  returning ? words.value.returnTitle : warnings.value.length ? words.value.confirm : words.value.acceptTitle
)
const confirm = computed(() =>
  returning ? (start.value ? words.value.send : words.value.returnTitle) : t.value.workflow.review.accept
)

const cancelLabel = computed(() => (waiting.value ? t.value.workflow.reviewChat.wait : t.value.workflow.cancel))
const confirmLabel = computed(() =>
  waiting.value ? t.value.workflow.reviewChat.continue + ' · ' + confirm.value : confirm.value
)
async function showFailure(context: ReviewContext, failure: string) {
  message.value = failure
  await nextTick()
  ticket.value = context.ticket
  if (failure === words.value.stateChanged) context.changes.refresh()
  if (failure === words.value.overlap) {
    await context.notes.reload()
    handoff.reconcile()
  }
}
async function submit() {
  if (blocked.value) return
  const context = props.context
  const live = reviewStand(context)
  const current = selected(context)
  if (live !== stand.value || JSON.stringify(current) !== JSON.stringify(review.value)) {
    review.value = current
    stand.value = live
    message.value = words.value.stateChanged
    return
  }
  committing.value = true
  try {
    const action = returning ? handoff.action() : { kind: 'accept' as const }
    const failure = await store.submit({
      review: review.value,
      confirmed: context.decision.rows.flatMap((row, index) =>
        row.evidence.some((e) => e.source === 'human' && e.outcome === 'passed' && e.status === 'current')
          ? [index]
          : []
      ),
      ticket: ticket.value,
      action,
      start: start.value,
      stand: stand.value,
      notes: options.value,
      warnings: warnings.value
    })
    if (failure) {
      await showFailure(context, failure)
      return
    }
    if (returning) {
      context.notes.close()
      await context.notes.reload()
    }
    emit('close')
  } finally {
    committing.value = false
  }
}
</script>
<template>
  <WorkflowDialog v-if="!paused" :title="title" :busy="committing" @close="emit('close')" @submit="submit">
    <div class="decision-body">
      <strong>#{{ ticket.number }} {{ ticket.title }}</strong>
      <ReviewDecisionStand :stand="stand" :context="context" :head="review?.head" />
      <ReviewWaiting :path="ticket.path" @open="openQuestion" />
      <template v-if="returning">
        <p v-if="context.changes.partial" role="status">{{ words.partial }}</p>
        <label class="field"
          ><span class="caption">{{ words.task }} ({{ t.workflow.handoff.required }})</span>
          <textarea
            ref="taskArea"
            v-model="task"
            class="rework-task"
            rows="4"
            maxlength="50000"
            required
            autofocus
            :disabled="committing"
          />
        </label>
        <ReviewHandoff :model="handoff" :path="ticket.path" :disabled="committing" />
        <label class="item"
          ><input v-model="start" type="checkbox" class="start-rework" :disabled="committing" /><span
            >{{ words.start }} · {{ t.workflow.templates.builtin.nacharbeit.name }}</span
          ></label
        >
      </template>
      <ul v-else-if="warnings.length">
        <li v-for="warning in warnings" :key="warning">{{ warning }}</li>
      </ul>
      <p role="alert" v-if="message">{{ message }}</p>
    </div>
    <template #actions>
      <button
        type="button"
        class="button quiet cancel-decision"
        :disabled="committing"
        :autofocus="!returning"
        @click="emit('close')"
      >
        {{ cancelLabel }}
      </button>
      <button type="submit" class="button primary confirm-decision" :disabled="blocked">
        {{ confirmLabel }}
      </button>
    </template>
  </WorkflowDialog>
</template>
<style scoped>
.decision-body {
  display: grid;
  gap: 12px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding-block: 5px;
}

p {
  margin: 0;
  color: var(--red);
}
.confirm-decision {
  white-space: normal;
}
</style>
