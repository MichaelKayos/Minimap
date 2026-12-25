<script setup lang="ts">
/**
 * Der Reiter „Tickets“ im Dialog „Autopilot“ (always-on-agents/08, Q13, Q33,
 * Q36, Q45): was dich braucht, zuerst. Hängengeblieben mit Ursache als Wort, Zeit,
 * Worktree, aufklappbarer Ausgabe und „Erneut starten“ („Startet …“), dazu
 * „Worktree fehlt“ ohne Knopf (aufräumen im Reiter „Worktrees“, Q37); In Arbeit
 * mit *braucht dich* zuerst, ohne Zeit, nur „gerade“ für ein frisch abgeholtes Ticket; Als Nächstes aus der Auslöserspalte in der Folge
 * des Wächters; Blockiert zugeklappt; die letzten abgeschlossenen Läufe, die
 * oben nicht schon stehen. Eine Zeile ist keine Aktion, nur ihr Knopf.
 */
import { computed, ref } from 'vue'
import type { RunQuestion } from '../../../../shared/autopilot/run-waits'
import type { Session } from '../../../../shared/session'
import { ticketSections, columnTitleOf } from '../../autopilot/autopilot-view'
import { useMessages } from '../../composables/use-i18n'
import { useNow } from '../../composables/use-now'
import { useAutopilotStore } from '../../stores/autopilot'
import { useSessionsStore } from '../../stores/sessions'
import { useWorkflowRunsStore } from '../../stores/workflow-runs'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import AutopilotRemoteGroup from './AutopilotRemoteGroup.vue'
import AutopilotBlockedGroup from './AutopilotBlockedGroup.vue'
import AutopilotNextGroup from './AutopilotNextGroup.vue'
import AutopilotRecentRow from './AutopilotRecentRow.vue'
import AutopilotStuckGroup from './AutopilotStuckGroup.vue'
import AutopilotTicketGroup from './AutopilotTicketGroup.vue'
import AutopilotWorkingRow from './AutopilotWorkingRow.vue'

const emit = defineEmits<{ open: [session: Session]; question: [question: RunQuestion] }>()

const autopilot = useAutopilotStore()
const board = useWorkflowStateStore()
const sessions = useSessionsStore()
const runs = useWorkflowRunsStore()
const t = useMessages()

/** Die Uhr für „gerade“ unter „In Arbeit“ (Q45): Das Wort geht auch ohne neuen Stand weg. */
const now = useNow()
const sections = computed(() =>
  autopilot.view
    ? ticketSections(autopilot.view, board.tickets, sessions.sessions ?? [], {
        now: now.value,
        halted: runs.stack?.haltedTickets,
        doneInMain: board.snapshot?.doneInMain
      })
    : undefined
)
const column = computed(() => {
  const trigger = autopilot.view?.trigger
  return trigger && trigger.kind !== 'none' ? columnTitleOf(trigger.column, board.config?.columns ?? []) : ''
})

/** Die aufgeklappten Ausgaben, je Ticket. */
const outputs = ref<readonly string[]>([])
const toggleOutput = (path: string): void => {
  outputs.value = outputs.value.includes(path) ? outputs.value.filter((one) => one !== path) : [...outputs.value, path]
}
</script>

<template>
  <template v-if="sections">
    <AutopilotStuckGroup
      v-if="sections.stuck.length + sections.missing.length"
      :stuck="sections.stuck"
      :missing="sections.missing"
      :expanded="outputs"
      @toggle="toggleOutput"
    />

    <AutopilotRemoteGroup />

    <AutopilotTicketGroup
      class="working"
      name="working"
      :title="t.autopilot.tickets.working"
      :count="sections.working.length"
      :rows="sections.working.length"
      :empty="t.autopilot.tickets.none"
    >
      <AutopilotWorkingRow
        v-for="row in sections.working"
        :key="row.label.path"
        :row="row"
        @open="(session) => emit('open', session)"
        @question="(question) => emit('question', question)"
      />
    </AutopilotTicketGroup>

    <AutopilotNextGroup v-if="column" :column="column" :next="sections.next" :held="sections.heldByWorkflow" />

    <AutopilotBlockedGroup v-if="sections.blocked.length" :rows="sections.blocked" />

    <AutopilotTicketGroup
      name="recent"
      :title="t.autopilot.tickets.recent"
      :rows="sections.recent.length"
      :empty="t.autopilot.tickets.none"
    >
      <AutopilotRecentRow v-for="row in sections.recent" :key="`${row.label.path}-${row.start}`" :row="row" />
    </AutopilotTicketGroup>
  </template>
</template>
