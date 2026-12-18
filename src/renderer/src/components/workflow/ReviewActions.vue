<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useDecisionAvailable } from '../../composables/use-decision-available'
import { useReviewActions, type ReviewContext } from '../../composables/use-review-actions'
import { useReviewActionsStore } from '../../stores/review-actions'
import { useMessages } from '../../composables/use-i18n'
import ReviewReceipt from './ReviewReceipt.vue'
import { reviewStand } from '../../workflow/review-actions'
import ReviewDecisionDialog from './ReviewDecisionDialog.vue'

// Der geteilte Reiterkontext enthält auch Navigation für die geführte Prüfung.
defineOptions({ inheritAttrs: false })
const props = defineProps<ReviewContext>()
const store = useReviewActionsStore()
const t = useMessages()
const words = computed(() => t.value.workflow.delivery)
const dialog = ref<'accept' | 'return'>()
const preparing = ref(false)
const inconclusive = ref(false)
const failed = ref(false)
const busy = computed(() => preparing.value || store.busy.has(props.ticket.path))
const receipt = computed(() => store.receipts.get(props.ticket.path))
const available = useDecisionAvailable(() => props.ticket)
watch(
  available,
  (show) => {
    if (show) store.receipts.delete(props.ticket.path)
  },
  { immediate: true }
)
const { running, quickRequest } = useReviewActions(props)
const acceptFirst = computed(
  () =>
    props.tab === 'overview' && props.decision.next === 'accept' && !props.notes.notes.some((n) => n.status !== 'done')
)
/** Ein Abschluss ohne Dialog darf nur für den beim Klick sichtbaren Stand gelten. */
async function tryQuick(seen: ReturnType<typeof quickRequest>) {
  const current = quickRequest()
  if (!seen || !current || JSON.stringify(seen) !== JSON.stringify(current)) {
    inconclusive.value = !!seen
    return false
  }
  const saved = await store.quick(seen, reviewStand(props))
  inconclusive.value = !saved
  return saved
}

async function prepareNotes() {
  const notes = props.notes
  let ready = await notes.flush()
  const editing = notes.editor
  if (ready && editing?.existing && editing.existing.kind !== 'draft' && editing.text !== editing.existing.text)
    ready = await notes.save()
  if (ready || !editing) ready = await notes.reload()
  return ready
}
async function open(kind: 'accept' | 'return') {
  if (busy.value || dialog.value) return
  preparing.value = true
  const seen = kind === 'accept' ? quickRequest() : undefined
  const ready = await prepareNotes()
  failed.value = !ready
  inconclusive.value = false
  const saved = ready && kind === 'accept' && (await tryQuick(seen))
  preparing.value = false
  if (ready && !saved) dialog.value = kind
}
</script>
<template>
  <ReviewReceipt v-if="receipt" :ticket="ticket" :receipt="receipt" />
  <div v-else-if="available" class="ticket-decisions">
    <p v-if="failed" role="alert">{{ t.workflow.ticketNotes.error }}</p>
    <span v-if="running">{{ words.running }}</span>
    <button
      type="button"
      class="button return-ticket"
      :class="{
        primary: (decision.next === 'return' || (decision.next === 'accept' && !acceptFirst)) && tab === 'overview'
      }"
      :disabled="busy"
      @click="open('return')"
    >
      {{ words.giveBack }}
    </button>
    <button
      type="button"
      class="button accept-ticket"
      :class="{ primary: acceptFirst }"
      :disabled="busy || running"
      @click="open('accept')"
    >
      {{ tab === 'changes' ? words.acceptTicket : t.workflow.review.accept }}
    </button>
  </div>
  <ReviewDecisionDialog
    v-if="dialog"
    :inconclusive="inconclusive"
    :context="props"
    :kind="dialog"
    :running="running"
    @close="dialog = undefined"
  />
</template>
<style scoped>
.ticket-decisions,
.decision-result {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  padding-block: 12px;
  flex: none;
  overflow-wrap: anywhere;
}
.ticket-decisions {
  justify-content: flex-end;
}
.review-page > .ticket-decisions,
.review-page > .decision-result {
  padding-inline: var(--page-inline);
  border-top: 1px solid var(--line);
}
.decision-result {
  color: var(--muted);
  font-size: var(--text-m);
}
p {
  color: var(--red);
  margin: 0 auto 0 0;
}
</style>
