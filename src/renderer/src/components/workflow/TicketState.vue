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
import { ticketEntry } from '../../../../shared/workflow/templates'
import { statusClass, statusHint, sessionStatusWord } from '../../status'
import { useSessionsStore } from '../../stores/sessions'
import { canOpen, useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import TemplateSplitButton from './TemplateSplitButton.vue'

const props = defineProps<{
  ticket: Ticket
  /** Offene Abhängigkeiten. */
  blockers: readonly Blocker[]
}>()

const workflow = useWorkflowStore()
const sessions = useSessionsStore()
const terminals = useTerminalsStore()
const t = useMessages()

const id = computed(() => `#${props.ticket.number}`)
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
const entry = computed(() => ticketEntry(props.ticket))
const template = computed(() => workflow.defaultTemplate(entry.value))
/** Nur der Bau eines fertig beschriebenen Tickets bekommt den Akzent. */
const accent = computed(() => next.value?.phase === 'build' && props.ticket.status === 'ready-for-agent')

function openSession(): void {
  if (session.value && canOpen(session.value)) terminals.openSession(session.value)
}
</script>

<template>
  <span class="ticket-state">
    <span v-if="isArchived(ticket)" class="state archived" :title="workflow.statusTitle('archived')">
      <AppIcon name="archive" /> {{ workflow.statusLabel('archived') }}
    </span>
    <span v-else-if="isClosed(ticket)" class="state closed" :title="workflow.statusTitle('resolved')">
      <AppIcon name="check" /> {{ workflow.statusLabel('resolved') }}
    </span>
    <span v-else-if="starting" class="state starting">
      <AppIcon name="terminal" /> {{ t.workflow.startingSession.label }}
    </span>
    <span v-else-if="preferOpen && session" class="state session" :class="statusClass(session.status)" :title="statusHint(session.status)">
      <span class="status-dot" aria-hidden="true"></span> {{ sessionStatusWord(session.status) }}
    </span>
    <span v-else-if="blockers.length" class="state blocked">
      <AppIcon name="lock" /> {{ t.workflow.board.blockedWord }} ·
      <template v-for="(blocker, index) in blockers" :key="blocker.id">
        <button
          v-if="blocker.ticket"
          type="button"
          class="blocker"
          :aria-label="t.workflow.board.blockerOpen(blockerLabel(blocker))"
          :title="blocker.ticket.title"
          @click="workflow.openTicket(blocker.ticket.path)"
        >{{ blockerLabel(blocker) }}</button>
        <span v-else class="blocker missing">{{ blockerLabel(blocker) }}</span>
        <template v-if="index < blockers.length - 1">, </template>
      </template>
    </span>
    <span v-else-if="showSession && session" class="state session" :class="statusClass(session.status)" :title="statusHint(session.status)">
      <span class="status-dot" aria-hidden="true"></span> {{ sessionStatusWord(session.status) }}
    </span>
    <span v-else-if="ticket.status" class="state status" :title="workflow.statusTitle(ticket.status)">{{ workflow.statusLabel(ticket.status) }}</span>
    <span v-else class="state none">{{ t.workflow.board.noStatus }}</span>
  </span>
  <span v-if="showSession || canStart" class="state-actions">
    <button
      v-if="showSession && session"
      type="button"
      class="state-button open"
      :class="{ labelled: preferOpen }"
      :aria-label="t.workflow.board.openSession(id)"
      :title="t.workflow.board.openSession(id)"
      @click="openSession"
    >
      <AppIcon name="terminal" /><span v-if="preferOpen">{{ t.workflow.board.openShort }}</span>
    </button>
    <TemplateSplitButton
      v-if="canStart && template"
      :entry="entry"
      :subject="() => workflow.ticketSubject(ticket)"
      :arrow-class="accent ? 'state-button accent' : 'state-button'"
      :context="t.workflow.templates.picker.forTicket(id, ticket.title)"
      @start="(choice) => workflow.startSession(ticket.path, choice)"
    >
      <button
        type="button"
        class="state-button start labelled main"
        :class="{ accent }"
        :aria-label="t.workflow.templates.picker.startTicket(template.name, id)"
        :title="next ? `${t.workflow.templates.picker.startWith(template.name)}. ${workflow.phaseExplain(next.phase)}. ${t.workflow.templates.picker.altHint}` : undefined"
        @click="(event: MouseEvent) => workflow.requestStart(ticket.path, event.altKey)"
      >
        <AppIcon name="play" /><span class="start-name">{{ template.name }}</span>
      </button>
    </TemplateSplitButton>
  </span>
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

.state-actions {
  display: inline-flex;
  flex-shrink: 0;
  gap: 6px;
  margin-left: auto;
}

/* Klein, aber mit 30 px gut zu treffen; das Wort sagt, was der Start tut. */
.state-actions :deep(.state-button) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  box-sizing: border-box;
  min-width: 30px;
  height: 30px;
  padding: 0;
  font: inherit;
  font-size: var(--text-s);
  font-weight: 600;
  color: var(--muted);
  white-space: nowrap;
  background: transparent;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.state-actions :deep(.state-button.labelled) {
  padding: 0 10px 0 8px;
}

.state-actions :deep(.state-button .ui-icon) {
  width: 14px;
  height: 14px;
}

.state-actions :deep(.state-button:hover) {
  color: var(--text);
  background: var(--hover);
  border-color: var(--line-hover);
}

.state-actions :deep(.state-button.open.labelled) {
  color: var(--text);
}

/* Bereit für einen Agenten: der Start, um den es geht. */
.state-actions :deep(.state-button.accent) {
  color: var(--accent);
  border-color: var(--line-accent);
}

.state-actions :deep(.state-button.accent:hover) {
  background: var(--accent-bg);
}

/* Lange Namen von Vorlagen kürzen; der volle steht im zugänglichen Namen. */
.start-name {
  max-width: 14em;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (forced-colors: active) {
  .state .status-dot {
    border: 1px solid CanvasText;
  }
}
</style>
