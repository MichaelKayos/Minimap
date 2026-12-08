<script setup lang="ts">
/**
 * Der Stand eines Tickets und was es als Nächstes anbietet, auf der Karte im
 * Board wie in der Zeile der Liste. Links ein Wort: archiviert, erledigt,
 * blockiert, der Zustand der Session oder der Status als Wort (der
 * Tracker-Wert im Tooltip). Rechts die Knöpfe: die Session öffnen und der
 * nächste Start als Split-Button, benannt nach der Standard-Vorlage der Karte
 * (session-templates/05); die Phase („Triagieren“ …) steht im Tooltip.
 * Läuft am Ticket schon eine Session, fragt der Start erst nach
 * (`workflow.requestStart`, session-templates/11). Alt+Klick öffnet statt
 * des Starts den Dialog „Neue Session“ mit der Standard-Vorlage.
 * Startet eine Session im Hintergrund (workflow-board/39), steht statt des
 * Starts leise „Session startet …“, bis sie am Ticket hängt.
 */
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { blockerLabel, isArchived, isClosed, type Blocker } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../i18n'
import { statusClass, statusHint, sessionStatusWord } from '../../status'
import { useSessionsStore } from '../../stores/sessions'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import { ticketStateWord } from './ticket-state'
import TicketBlocker from './TicketBlocker.vue'
import TicketStateActions from './TicketStateActions.vue'

const props = defineProps<{
  ticket: Ticket
  /** Offene Abhängigkeiten. */
  blockers: readonly Blocker[]
}>()

const workflow = useWorkflowStore()
const sessions = useSessionsStore()
const t = useMessages()

const done = computed(() => isClosed(props.ticket) || isArchived(props.ticket))
const next = computed(() => workflow.nextStart(props.ticket))
/** Die verknüpfte Session, die am dringendsten ist, als volle Session zum Öffnen. */
const session = computed<Session | undefined>(() => {
  const linked = next.value?.session
  return linked && sessions.sessions?.find((one) => one.id === linked.id)
})
/** Braucht dich oder läuft: Dann ist Öffnen die Handlung, kein neuer Start. */
const preferOpen = computed(() => !done.value && !!session.value && !!next.value?.preferOpen)
const showSession = computed(() => !done.value && !!session.value)
/** Gestartet, noch nicht verknüpft: kein zweiter Start, nur das Wort. */
const starting = computed(() => !done.value && !session.value && workflow.isStarting(props.ticket.path))
const canStart = computed(() => !!next.value?.canStart && !preferOpen.value && !starting.value)

/** Das Wort links; siehe `ticketStateWord`. */
const word = computed(() => ticketStateWord({
  archived: isArchived(props.ticket),
  closed: isClosed(props.ticket),
  starting: starting.value,
  preferOpen: preferOpen.value,
  showSession: showSession.value,
  blocked: props.blockers.length > 0,
  hasStatus: !!props.ticket.status
}))
/** Die Session als Wort, wenn das Wort sie zeigt. */
const sessionWord = computed(() => {
  const shown = word.value === 'session' ? session.value : undefined
  return shown && { className: statusClass(shown.status), hint: statusHint(shown.status), text: sessionStatusWord(shown.status) }
})
/** Die Abhängigkeiten als Knopf (mit Ticket) oder als Wort; zwischen ihnen ein Komma. */
const blockerItems = computed(() => props.blockers.map((blocker, index) => ({
  id: blocker.id,
  label: blockerLabel(blocker),
  ticket: blocker.ticket,
  last: index === props.blockers.length - 1
})))
const hasActions = computed(() => showSession.value || canStart.value)
/** Die Session für „Öffnen“, wenn es sie zu zeigen gibt. */
const shownSession = computed(() => (showSession.value ? session.value : undefined))
</script>

<template>
  <span class="ticket-state">
    <span v-if="word === 'archived'" class="state archived" :title="workflow.statusTitle('archived')">
      <AppIcon name="archive" /> {{ workflow.statusLabel('archived') }}
    </span>
    <span v-else-if="word === 'closed'" class="state closed" :title="workflow.statusTitle('resolved')">
      <AppIcon name="check" /> {{ workflow.statusLabel('resolved') }}
    </span>
    <span v-else-if="word === 'starting'" class="state starting">
      <AppIcon name="terminal" /> {{ t.workflow.startingSession.label }}
    </span>
    <span v-else-if="sessionWord" class="state session" :class="sessionWord.className" :title="sessionWord.hint">
      <span class="status-dot" aria-hidden="true"></span> {{ sessionWord.text }}
    </span>
    <span v-else-if="word === 'blocked'" class="state blocked">
      <AppIcon name="lock" /> {{ t.workflow.board.blockedWord }} ·
      <template v-for="blocker in blockerItems" :key="blocker.id">
        <TicketBlocker :label="blocker.label" :ticket="blocker.ticket" />
        <template v-if="!blocker.last">, </template>
      </template>
    </span>
    <span v-else-if="word === 'status'" class="state status" :title="workflow.statusTitle(ticket.status)">{{ workflow.statusLabel(ticket.status) }}</span>
    <span v-else class="state none">{{ t.workflow.board.noStatus }}</span>
  </span>
  <TicketStateActions
    v-if="hasActions"
    :ticket="ticket"
    :next="next"
    :session="shownSession"
    :prefer-open="preferOpen"
    :can-start="canStart"
  />
</template>

<style scoped>
.ticket-state {
  display: inline-flex;
  min-width: 0;
}

/* Eine Zeile mit Symbol und Wort. Farbe nur für den Zustand einer Session. */
.state {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.state .ui-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.state.archived { color: var(--hidden); }

.state.session {
  color: var(--status-color, var(--muted));
  font-weight: 600;
}

.state .status-dot {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border-radius: var(--radius-round);
  background: var(--status-color, var(--muted));
}

.state.starting {
  color: var(--text);
}

.state.none {
  color: var(--hidden);
  font-style: italic;
}

/* Die Nummer einer Abhängigkeit öffnet sie. */
.blocker {
  padding: 0;
  font: inherit;
  font-family: var(--mono);
  color: var(--text);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
  text-decoration: underline;
  text-decoration-color: var(--line-hover);
  text-underline-offset: 3px;
}

.blocker:hover {
  color: var(--accent);
  text-decoration-color: currentColor;
}

.blocker.missing {
  color: var(--muted);
  text-decoration: none;
  cursor: default;
}

@media (forced-colors: active) {
  .state .status-dot {
    border: 1px solid CanvasText;
  }
}
</style>
