<script setup lang="ts">
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { usePrMessages } from '../../composables/use-pr-messages'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import PrSchedule from './PrSchedule.vue'
import PrAutomation from './PrAutomation.vue'
import { computed } from 'vue'
import { active } from '../../pull-requests/list'
import type { PullRequest } from '../../../../shared/pull-requests'
const emit = defineEmits<{ prepare: [text: string] }>()
const props = defineProps<{ pr: PullRequest }>()
const workflow = useWorkflowStateStore()
const actions = useSidebarActions()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const paths = computed(() =>
  props.pr.tickets.map((path) => ({ path, ticket: workflow.tickets.find((t) => t.path === path) }))
)
</script>
<template>
  <section>
    <h2>{{ m.worktree }}</h2>
    <button class="button quiet" v-if="pr.worktree" @click="actions.openWorktree(pr.worktree)">{{ pr.worktree }}</button
    ><span v-else>{{ m.unavailable }}</span>
    <h2>{{ m.reviewPlan }} · {{ paths.length }}</h2>
    <div v-for="{ path, ticket } in paths" :key="path">
      <button class="pr-entry" v-if="ticket" @click="actions.openTicket(ticket.path)">
        {{ ticket.title }}<small>{{ path }} · {{ ticket.stage || ticket.status }}</small>
      </button>
      <span v-else>{{ path }}</span>
    </div>
    <PrSchedule :pr="pr" />
    <PrAutomation v-if="active(pr)" :pr="pr" @prepare="emit('prepare', $event)" />
  </section>
</template>
