<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PullRequest, PrReason } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { useAutopilotStore } from '../../stores/autopilot'
import { useWorkflowStateStore } from '../../stores/workflow-state'
const props = defineProps<{ pr: PullRequest; compact?: boolean }>()
const prs = usePullRequestsStore()
const pilot = useAutopilotStore()
const workflow = useWorkflowStateStore()
const messages = usePrMessages()
const words = computed(() => messages.value.pullRequests)
const problem = ref<PrReason>()
const available = computed(() => props.pr.local && props.pr.contextId && !props.pr.closed && !props.pr.merged)
const current = computed(() => prs.items.find((item) => item.id === props.pr.id) ?? props.pr)
const tickets = computed(() => [...new Set(current.value.tickets)])
const marked = computed(() => new Set(current.value.scheduledTickets))
const all = computed(() => marked.value.size > 0 && marked.value.size === tickets.value.length)
const busy = computed(() => prs.loading || prs.saving)
const status = computed(() => {
  if (!marked.value.size) return ''
  if (!current.value.worktree || current.value.blockers.length) return words.value.filters.blocked
  return pilot.view?.on && !pilot.view.paused ? words.value.scheduled : words.value.queued
})
const title = (path: string) => workflow.tickets.find((t) => t.path === path)?.title ?? path
async function select(paths: string[]) {
  problem.value = undefined
  if (!(await prs.change({ kind: 'schedule', id: props.pr.id, tickets: paths })))
    problem.value = prs.problem ?? 'unavailable'
}
function toggle(path: string) {
  const next = new Set(marked.value)
  if (next.has(path)) next.delete(path)
  else next.add(path)
  void select([...next])
}
</script>
<template>
  <section v-if="available" class="pr-schedule">
    <label :title="words.scheduleHint">
      <input
        type="checkbox"
        :checked="all"
        :indeterminate="!!marked.size && !all"
        :disabled="busy || !tickets.length"
        :aria-label="words.schedule + ' · ' + pr.title"
        @change="select(all ? [] : [...tickets])"
      />
      {{ words.schedule }} · {{ marked.size }}/{{ tickets.length }}
    </label>
    <small v-if="status" role="status">{{ status }}</small>
    <details v-if="!compact && tickets.length">
      <summary>{{ words.chooseTickets }}</summary>
      <label v-for="path in tickets" :key="path" :title="path">
        <input type="checkbox" :disabled="busy" :checked="marked.has(path)" @change="toggle(path)" />
        {{ title(path) }}
      </label>
    </details>
    <p v-if="problem" role="alert">{{ words.errors[problem] }}</p>
  </section>
</template>
<style scoped>
.pr-schedule {
  display: grid;
  gap: 4px;
  min-width: 0;
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
label {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
summary {
  cursor: pointer;
  color: var(--accent);
}
small {
  font-size: inherit;
  color: var(--muted);
}
details label {
  padding-block: 4px;
}
</style>
