<script setup lang="ts">
import { computed } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import type { ReviewOverview } from '../../../../shared/workflow/review-overview'
import type { ExtraChange } from '../../../../shared/workflow/extra-changes'
import { useReviewChatStore } from '../../stores/review-chat'
import type { useReviewOverview } from '../../composables/use-review-overview'
import { useMessages } from '../../composables/use-i18n'
import { useSessionPanesStore } from '../../stores/session-panes'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'

const props = defineProps<{ ticket: Ticket; state: ReturnType<typeof useReviewOverview>; actions: boolean }>()
const emit = defineEmits<{
  compare: []
  verdict: []
  correction: []
  diff: [item: ExtraChange]
  revision: []
  inspect: [index: number | undefined]
}>()
const { scope, changes, model, waiting, question, extras, recheck } = props.state
const chat = useReviewChatStore()
const nav = useWorkflowNavigationStore()
const sessionPanes = useSessionPanesStore()
const t = useMessages()
const words = computed(() => t.value.workflow.review)

type Group = ReviewOverview['groups'][number]
const questionTarget = computed(() => (question.value ? 'showQuestion' : waiting.value ? 'showSession' : undefined))
const targets = computed<Partial<Record<Group['reason'], keyof typeof visits | undefined>>>(
  () =>
    ({
      unknown: recheck.latest && !recheck.files ? 'showRecheck' : undefined,
      independentReturn: 'showVerdict',
      independentRequired: 'showVerdict',
      unassigned: extras.open.length ? 'inspectChanges' : undefined,
      changedScope: scope.value?.original ? 'compare' : undefined,
      question: questionTarget.value,
      correction: recheck.latest ? 'showCorrection' : model.value.verdict ? 'showVerdict' : undefined,
      stale: changes.details ? 'showState' : undefined,
      open: 'showOpen',
      missing: 'showMissing'
    }) as const
)
function target(group: Group) {
  const key = group.reason
  const special = targets.value[key]
  return special ?? (group.rows.length ? 'inspect' : 'inspectTicket')
}
const visits = {
  showQuestion: () => chat.open(props.ticket.path, question.value?.id),
  inspectChanges: () => {
    const first = extras.open[0]
    if (first) emit('diff', first)
  },
  showSession: () => waiting.value && sessionPanes.openSession(waiting.value),
  compare: () => emit('compare'),
  showVerdict: () => emit('verdict'),
  showRecheck: () => emit('correction'),
  showCorrection: () => emit('correction'),
  showState: () => emit('revision'),
  showOpen: inspect,
  showMissing: inspect,
  inspect,
  inspectTicket: () => nav.openTicket(props.ticket.path)
}
function inspect(group: Group) {
  emit('inspect', group.rows[0]?.index)
}
function visit(group: Group) {
  return visits[target(group)](group)
}
</script>
<template>
  <section v-if="model.groups.length">
    <h2 class="section-head">
      {{ words.findings }}
      <small v-if="model.open.length && model.groups.length > 1"> · {{ words.affected(model.open.length) }}</small>
    </h2>
    <div class="finding" v-for="(group, i) in model.groups" :key="group.reason">
      <span>{{ words.reason[group.reason] }} <small v-if="group.rows.length">· {{ group.rows.length }}</small></span>
      <button
        type="button"
        class="button"
        :class="i === 0 && !(actions && model.decision.next === 'return') ? 'primary' : 'quiet'"
        @click="visit(group)"
      >
        {{ words[target(group)] }}
      </button>
    </div>
  </section>
</template>
<style scoped>
small {
  font-size: var(--text-s);
  font-weight: 400;
  color: var(--muted);
}
.finding {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px 14px;
  flex-wrap: wrap;
  padding-block: 8px;
  border-bottom: 1px solid var(--line);
}
.finding button {
  white-space: normal;
  min-height: 30px;
  font-size: var(--text-m);
}
</style>
