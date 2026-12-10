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
 */
import { computed, toRef } from 'vue'
import { blockerLabel, type Blocker } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { statusClass, statusHint, sessionStatusWord } from '../../sessions/status'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../ui/AppIcon.vue'
import { useNextSession } from '../../composables/use-ticket-next-step'
import { cardState } from '../../workflow/ticket-view'
import TicketBlocker from './TicketBlocker.vue'
import TicketStateActions from './TicketStateActions.vue'

const props = defineProps<{
  ticket: Ticket
  /** Offene Abhängigkeiten. */
  blockers: readonly Blocker[]
}>()

const workflow = useWorkflowStore()
const t = useMessages()

const { next, session: linked } = useNextSession(toRef(props, 'ticket'))
/** Wort, Session und Knöpfe der Karte (`cardState`, das Wort aus `ticketStateWord`); die Session ist die dringendste verknüpfte. */
const state = computed(() =>
  cardState(props.ticket, {
    next: next.value,
    session: linked.value,
    blocked: props.blockers.length > 0
  })
)
const word = computed(() => state.value.word)
const session = computed(() => state.value.session)
const preferOpen = computed(() => state.value.preferOpen)
const showSession = computed(() => state.value.showSession)
const canStart = computed(() => state.value.canStart)
/** Die Session als Wort, wenn das Wort sie zeigt. */
const sessionWord = computed(() => {
  const shown = word.value === 'session' ? session.value : undefined
  return (
    shown && {
      className: statusClass(shown.status),
      hint: statusHint(shown.status),
      text: sessionStatusWord(shown.status)
    }
  )
})
/** Die Abhängigkeiten als Knopf (mit Ticket) oder als Wort; zwischen ihnen ein Komma. */
const blockerItems = computed(() =>
  props.blockers.map((blocker, index) => ({
    id: blocker.id,
    label: blockerLabel(blocker),
    ticket: blocker.ticket,
    last: index === props.blockers.length - 1
  }))
)
const hasActions = computed(() => showSession.value || canStart.value)
/** Die Session für „Öffnen“, wenn es sie zu zeigen gibt. */
const shownSession = computed(() => (showSession.value ? session.value : undefined))
</script>

<template>
  <span class="ticket-state">
    <span v-if="word === 'archived'" class="state archived" :title="workflow.statusTitle('archived')">
      <AppIcon name="archive" class="small" /> {{ workflow.statusLabel('archived') }}
    </span>
    <span v-else-if="word === 'closed'" class="state closed" :title="workflow.statusTitle('resolved')">
      <AppIcon name="check" class="small" /> {{ workflow.statusLabel('resolved') }}
    </span>
    <span v-else-if="sessionWord" class="state session" :class="sessionWord.className" :title="sessionWord.hint">
      <span class="status-dot" aria-hidden="true"></span> {{ sessionWord.text }}
    </span>
    <span v-else-if="word === 'blocked'" class="state blocked">
      <AppIcon name="lock" class="small" /> {{ t.workflow.board.blockedWord }} ·
      <template v-for="blocker in blockerItems" :key="blocker.id">
        <TicketBlocker :label="blocker.label" :ticket="blocker.ticket" />
        <template v-if="!blocker.last">, </template>
      </template>
    </span>
    <span v-else-if="word === 'status'" class="state status" :title="workflow.statusTitle(ticket.status)">{{
      workflow.statusLabel(ticket.status)
    }}</span>
    <span v-else class="state none">{{ t.workflow.board.noStatus }}</span>
  </span>
  <TicketStateActions
    v-if="hasActions"
    :ticket="ticket"
    :next="next"
    :session="shownSession"
    :prefer-open="preferOpen"
    :can-start="canStart"
    :accent="state.accent"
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
  flex-shrink: 0;
}

.state.archived {
  color: var(--hidden);
}

/* Der Status als Wort: eine ruhige Marke ohne Statusfarbe (Farbe gehört den Sessions). */
.state.status,
.state.none {
  padding: 1px 8px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
  white-space: nowrap;
}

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

.state.none {
  color: var(--hidden);
  border-style: dashed;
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
