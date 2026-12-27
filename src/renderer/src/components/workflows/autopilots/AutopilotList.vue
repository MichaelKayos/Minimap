<script setup lang="ts">
import { githubOf } from '../../../../../shared/pr-platform'
import { computed, onMounted, ref, shallowRef } from 'vue'
import type { AutopilotSubject } from '../../../composables/use-autopilot-form'
import { useAutopilotTemplates } from '../../../composables/use-autopilot-templates'
import { useFollowers } from '../../../composables/use-followers'
import { useMessages } from '../../../composables/use-i18n'
import { useLaneUntil } from '../../../composables/use-lane-until'
import { useNow } from '../../../composables/use-now'
import { useProjectChoices } from '../../../composables/use-project-choices'
import { usePluginSlotsStore } from '../../../stores/plugin-slots'
import { usePullRequestsStore } from '../../../stores/pull-requests'
import { useViewStore } from '../../../stores/view'
import { useWorkflowAutopilotsStore } from '../../../stores/workflow-autopilots'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import { detailsOf, problemText, triggerLine } from '../../../workflows/autopilots/lines'
import type { Autopilot } from '../../../../../shared/workflows/autopilots/list'
import { texts } from '../../../workflows/autopilots/texts'
import AppIcon from '../../ui/AppIcon.vue'
import AutopilotDialog from './AutopilotDialog.vue'
import AutopilotGithub from './AutopilotGithub.vue'
import AutopilotProposalRow from './AutopilotProposalRow.vue'
import AutopilotRow from './AutopilotRow.vue'
import AutopilotTemplates from './AutopilotTemplates.vue'
import TicketAutopilotRow from './TicketAutopilotRow.vue'

/** Der Reiter „Autopiloten“ (workflows/76): der Autopilot der Tickets, Vorschläge der Agenten, je Autopilot eine Zeile, darunter der Stapel einer Erweiterung und die Vorlagen. */
defineEmits<{ definitions: [] }>()
const store = useWorkflowAutopilotsStore()
const view = useViewStore()
const requests = usePullRequestsStore()
const slots = usePluginSlotsStore()
const runs = useWorkflowRunsStore()
useFollowers([{ follow: () => store.follow() }])
onMounted(() => void runs.loadTriggers())
const t = useMessages()
const l = computed(texts)
const now = useNow()
const until = useLaneUntil()
const project = useProjectChoices(() => '')
const templates = useAutopilotTemplates()
const editing = shallowRef<AutopilotSubject>()
const problem = ref<string>()
// Ein Name gibt es je Projekt einmal: Eine eingerichtete Vorlage steht nicht noch einmal da.
const open = computed(() => templates.value.filter(({ name }) => !store.rows.some((row) => row.entry.name === name)))
const lines = computed(() =>
  store.rows.map((row) => {
    const title = requests.items.find(
      (item) => row.run?.pull !== undefined && githubOf(item)?.number === row.run.pull
    )?.title
    return {
      row,
      trigger: triggerLine(row.trigger, project.value, t.value.workflows.monitor.triggers),
      details: detailsOf(row, { title, until: until.value }, now.value, t.value.workflows.monitor)
    }
  })
)
const proposals = computed(() =>
  store.proposals.map((proposal) => {
    const { source } = proposal
    const template = source.kind === 'template' ? templates.value.find(({ id }) => id === source.id) : undefined
    const trigger = triggerLine(proposal.trigger, project.value, t.value.workflows.monitor.triggers)
    return { trigger, subject: { proposal, ...(template && { template }) } }
  })
)
/** Ausschalten wirkt sofort. Einschalten zeigt erst, was der Autopilot darf. */
async function toggle(autopilot: Autopilot, on: boolean) {
  problem.value = undefined
  if (on) {
    editing.value = { autopilot }
    return
  }
  const outcome = await store.disable(autopilot)
  if (!outcome.ok) problem.value = problemText(outcome.problem, t.value.workflows)
}
</script>
<template>
  <div class="bar">
    <AutopilotGithub />
    <button type="button" class="button" data-action="own-autopilot" @click="editing = {}">
      <AppIcon name="plus" />{{ l.own }}
    </button>
  </div>
  <p v-if="problem" class="notice problem" role="alert">{{ problem }}</p>
  <div class="autopilots">
    <ul class="rows" :aria-label="l.title">
      <TicketAutopilotRow @problem="problem = $event" />
      <AutopilotProposalRow
        v-for="{ subject, trigger } in proposals"
        :key="subject.proposal.id"
        :data-proposal="subject.proposal.id"
        :name="subject.proposal.name"
        :trigger="trigger"
        :proposer="subject.proposal.proposer"
        @open="editing = subject"
      />
      <AutopilotRow
        v-for="{ row, trigger, details } in lines"
        :key="row.id"
        :data-autopilot="row.id"
        :name="row.entry.name"
        :trigger="trigger"
        :state="row.state"
        :reason="row.reason"
        :details="details"
        :held="row.run?.phase === 'needs-you'"
        :busy="store.busy"
        @open="editing = { autopilot: row }"
        @run="row.run && view.navigate({ type: 'workflows', run: row.run.id })"
        @toggle="toggle(row, $event)"
      />
    </ul>
    <component :is="slots.autopilotStack" v-if="slots.autopilotStack" />
    <AutopilotTemplates
      v-if="open.length"
      :templates="open"
      :project="project"
      @choose="editing = { template: $event }"
    />
  </div>
  <AutopilotDialog v-if="editing" :subject="editing" @close="editing = undefined" @definitions="$emit('definitions')" />
</template>
<style scoped>
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin: 16px 0;
}
.problem {
  color: var(--red);
}
.autopilots {
  container-type: inline-size;
}
.rows {
  margin: 0 0 24px;
  padding: 0;
  list-style: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--surface);
  overflow: hidden;
}
</style>
