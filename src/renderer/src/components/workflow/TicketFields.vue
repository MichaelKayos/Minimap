<script setup lang="ts">
/**
 * Was zum offenen Ticket als Nächstes zu entscheiden ist, oben in den Details:
 * Spalte, Status, Blocker und verknüpfte Sessions. `readOnly`: geschlossen,
 * archiviert oder im eingestellten Feature; dann gibt es nur Wörter, keine Felder.
 */
import { computed } from 'vue'
import { columnFromStage, columnOf, inTriage, isArchived, openBlockers } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { statusLineWord as trackerStatus } from '../../../../shared/workflow/markdown'
import { useMessages } from '../../composables/use-i18n'
import { useSessionsStore } from '../../stores/sessions'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import { statusLabel, statusTitle as statusMeaning } from '../../workflow/ticket-words'
import { columnChoices as columnChoicesOf } from '../../workflow/board-view'
import { statusComment as statusCommentOf } from '../../workflow/ticket-view'
import TicketBlockerItem from './TicketBlockerItem.vue'
import TicketColumnSelect from './TicketColumnSelect.vue'
import TicketSessionItem from './TicketSessionItem.vue'
import TicketStatusMenu from './TicketStatusMenu.vue'

const props = defineProps<{ ticket: Ticket; readOnly: boolean; busy: boolean }>()
const board = useWorkflowStateStore()
const writes = useWorkflowWritesStore()
const sessions = useSessionsStore()
const t = useMessages()

const config = computed(() => board.config)
const column = computed(() => (config.value ? columnOf(props.ticket, config.value) : ''))
const columnChoices = computed(() => {
  const settings = config.value
  if (!settings) return []
  return columnChoicesOf(settings, column.value, (id) => board.moveRefusalOf(props.ticket, id))
})
/** Archiviert oder nur zu lesen: die Spalte als Wort statt als Feld. */
const fixedColumn = computed((): string | undefined => {
  if (isArchived(props.ticket)) return t.value.workflow.ticket.archivedNotice(trackerStatus(props.ticket.archivedFrom))
  return props.readOnly ? board.columnTitle(column.value) : undefined
})
/** Ungeklärt oder wartet auf Angaben: Die Spalte folgt dem Status, verschoben wird über das Status-Menü (workflow-board/44). */
const columnByStatus = computed(() => inTriage(props.ticket))
const columnHint = computed(() =>
  config.value && columnFromStage(props.ticket, config.value)
    ? t.value.workflow.ticket.fromStage
    : t.value.workflow.ticket.fromStatus
)

/** Das Statuswort eines Tickets, das nur zu lesen ist; im eingestellten Feature ohne den Hinweis zum Menü. */
const statusTitle = computed(() => {
  const title = statusMeaning(props.ticket.status)
  return board.isSunset(props.ticket.feature) ? title : `${title}\n${t.value.workflow.statusMenu.closedHint}`
})
/** Der Tracker-Wert daneben, wenn das Wort ihn nicht schon zeigt. */
const showToken = computed(() => !!props.ticket.status && statusLabel(props.ticket.status) !== props.ticket.status)
/** Die Statuszeile ohne das Wort vorn, falls dahinter ein Kommentar steht. */
const statusComment = computed(() => statusCommentOf(props.ticket.statusText))

const blockers = computed(() => (props.readOnly ? [] : openBlockers(props.ticket, board.tickets, board.doneInMain)))
const linked = computed(() =>
  props.ticket.sessions.map((id) => ({
    id,
    session: sessions.sessions?.find((session) => session.id === id)
  }))
)

/* Scheitert das Speichern, zeigt das Feld wieder, was in der Datei steht. */
async function setColumn(event: Event): Promise<void> {
  const select = event.target as HTMLSelectElement
  await writes.moveTicket(props.ticket.path, select.value)
  select.value = column.value
}
</script>

<template>
  <dl class="fields">
    <div>
      <dt><label for="ticket-column">{{ t.workflow.ticket.column }}</label></dt>
      <dd>
        <span v-if="fixedColumn !== undefined" class="value">{{ fixedColumn }}</span>
        <template v-else-if="columnByStatus">
          <span class="value" :title="t.workflow.ticket.columnByStatus">{{ board.columnTitle(column) }}</span>
        </template>
        <TicketColumnSelect
          v-else
          id="ticket-column"
          :choices="columnChoices"
          :value="column"
          :disabled="busy"
          :title="columnHint"
          @change="setColumn"
        />
      </dd>
    </div>
    <div>
      <dt>{{ t.workflow.ticket.status }}</dt>
      <dd>
        <!-- Offen: das Wort ist ein Menü (workflow-board/43). Geschlossen, archiviert, eingestellt: nur das Wort. -->
        <TicketStatusMenu v-if="!readOnly" :path="ticket.path" :status="ticket.status" :busy="busy" />
        <span v-else-if="ticket.status" class="status-word" :title="statusTitle">{{ statusLabel(ticket.status) }}</span>
        <span v-else class="muted">{{ t.workflow.ticket.noStatus }}</span>
        <code v-if="showToken" class="token">{{ ticket.status }}</code>
        <small v-if="statusComment" class="status-comment">{{ statusComment }}</small>
      </dd>
    </div>
    <div v-if="blockers.length">
      <dt>{{ t.workflow.ticket.blockedBy }}</dt>
      <dd class="blockers">
        <ul class="plain">
          <TicketBlockerItem v-for="blocker in blockers" :key="blocker.id" :blocker="blocker" />
        </ul>
      </dd>
    </div>
    <div>
      <dt>{{ t.workflow.ticket.sessions }}</dt>
      <dd>
        <span v-if="!linked.length" class="muted">{{ t.workflow.ticket.noSessions }}</span>
        <ul v-else class="plain sessions">
          <TicketSessionItem v-for="{ id, session } in linked" :id="id" :key="id" :session="session" />
        </ul>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
/* Der Stand: Name links, Wert rechts, in einer eingelassenen Fläche. */
.fields {
  display: grid;
  grid-template-columns: minmax(80px, max-content) minmax(0, 1fr);
  align-items: baseline;
  gap: 12px 16px;
  margin: 0 0 16px;
  padding: 12px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.fields > div {
  display: contents;
}

.fields dt {
  color: var(--muted);
  font-size: var(--text-s);
}

.fields dd {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
  margin: 0;
}

.fields select {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;
}

.fields .value {
  overflow-wrap: anywhere;
}

.status-comment {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

/* Status als Wort; der Tracker-Wert klein daneben, wie er in der Datei steht. */
.status-word {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.token {
  padding: 0 5px;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
  line-height: 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  overflow-wrap: anywhere;
}

.plain {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.plain li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}

.sessions li {
  align-items: center;
  justify-content: space-between;
}
</style>
