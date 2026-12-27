<script setup lang="ts">
import { computed, useTemplateRef, watchPostEffect } from 'vue'
import { isClosed } from '../../../../shared/workflow/board'
import { runningReview } from '../../../../shared/workflow/repeat-check'
import { latestReviewVerdict } from '../../../../shared/workflow/review-verdict'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { focusNextEntry } from '../../menus/roving-focus'
import { useGuideStore } from '../../stores/guide'
import { useReviewActionsStore } from '../../stores/review-actions'
import { useWorkflowRunsStore } from '../../stores/workflow-runs'
import { useWorkflowStateStore } from '../../stores/workflow-state'

const props = defineProps<{ path: string }>()
defineEmits<{ open: [path: string] }>()
const board = useWorkflowStateStore()
const actions = useReviewActionsStore()
const guide = useGuideStore()
const runs = useWorkflowRunsStore()
const t = useMessages()
const words = computed(() => t.value.workflow.reviewList)
const list = useTemplateRef('list')
const titles = computed(() => new Map(board.features.map((f) => [f.id, f.title])))
const waiting = computed(() => board.reviewTickets)
const remaining = computed(() => new Set<string>(waiting.value.map((ticket) => ticket.path)))
// Nach einer Entscheidung bleibt das geöffnete Ticket sichtbar, zählt aber nicht mehr als offen.
const current = computed(() =>
  remaining.value.has(props.path) ? undefined : board.tickets.find((t) => t.path === props.path)
)

function outcome(ticket: Ticket) {
  const receipt = actions.receipts.get(ticket.path)
  if (receipt?.kind === 'accept' || isClosed(ticket)) return t.value.workflow.delivery.accepted
  if (receipt?.kind === 'return') return t.value.workflow.delivery.returned
  return words.value.outside
}
function activeCheck(ticket: Ticket) {
  return (
    runs.items.some(({ run }) => runningReview(run, ticket.path)) ||
    runs.background.some((item) => item.path === ticket.path && item.hash === ticket.hash && item.state === 'pending')
  )
}
function status(ticket: Ticket) {
  if (!remaining.value.has(ticket.path)) return outcome(ticket)
  if (activeCheck(ticket)) return words.value.running
  const progress = guideStatus(ticket.path)
  if (progress) return progress
  const verdict = latestReviewVerdict(ticket)
  return verdict ? words.value.recommendation(t.value.workflow.review[verdict.verdict]) : words.value.waiting
}
function guideStatus(path: string) {
  const record = guide.lookup(path)
  if (record?.paused) return t.value.workflow.guide.paused
  const progress = guide.progress
  if (progress?.path === path && progress.verified) return words.value.progress(progress.verified, progress.total)
  if (record?.started) return words.value.started
}
const rows = computed(() => (current.value ? [current.value, ...waiting.value] : waiting.value))
const selected = () => list.value?.querySelector<HTMLButtonElement>('[aria-current="page"]')
function focusList() {
  const target = selected() ?? list.value?.querySelector('button')
  target?.focus()
}
function move(event: KeyboardEvent) {
  if (!list.value || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  focusNextEntry(event, [...list.value.querySelectorAll('button')], event.target as HTMLElement)
}
watchPostEffect(() => {
  if (props.path && rows.value.length) selected()?.scrollIntoView({ block: 'nearest' })
})
defineExpose({ focusList })
</script>
<template>
  <nav ref="list" class="review-queue" :aria-label="words.title" @keydown="move">
    <template v-for="ticket in rows" :key="ticket.path">
      <h3 v-if="ticket.path === waiting[0]?.path" class="queue-label">
        {{ words.title }} <span>{{ waiting.length }}</span>
      </h3>
      <button
        type="button"
        class="queue-item"
        :title="ticket.title"
        :aria-current="path === ticket.path ? 'page' : undefined"
        :tabindex="path === ticket.path ? 0 : -1"
        @click="$emit('open', ticket.path)"
      >
        <span class="feature truncate"
          ><span class="number">#{{ ticket.number }}</span> {{ titles.get(ticket.feature) ?? ticket.feature }}</span
        >
        <strong>{{ ticket.title }}</strong>
        <span class="queue-status" :class="{ accepted: isClosed(ticket) }">{{ status(ticket) }}</span>
      </button>
    </template>
    <p v-if="!waiting.length">{{ words.empty }}</p>
  </nav>
</template>
<style scoped>
.review-queue {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 6px 8px 12px;
}
.queue-label {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 6px 8px 10px;
  font-size: var(--text-base);
  font-weight: 650;
}
.queue-label span,
.feature,
.queue-status,
.review-queue p {
  font-size: var(--text-s);
  color: var(--muted);
  font-weight: 400;
}
.review-queue p {
  margin-inline: 8px;
}
.queue-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 3px;
  position: relative;
  margin-bottom: 4px;
  padding: 10px 12px;
  width: 100%;
  text-align: left;
  color: var(--text);
  font: inherit;
  background: none;
  border: none;
  border-radius: var(--radius-m);
  cursor: pointer;
  outline-offset: -2px;
}
.queue-item:hover {
  background: var(--hover);
}
.queue-item[aria-current] {
  background: var(--selected);
}
.queue-item[aria-current]::before {
  content: '';
  position: absolute;
  inset: 12px auto 12px 0;
  width: 3px;
  background: var(--accent);
  border-radius: var(--radius-round);
}
.number {
  font-family: var(--mono);
  margin-right: 4px;
}
.queue-item strong {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: var(--text-m);
  line-height: 1.4;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.queue-status.accepted {
  color: var(--green);
}
</style>
