<script setup lang="ts">
/**
 * Die Knöpfe rechts im Stand eines Tickets (`TicketState`): die Session öffnen
 * und der nächste Start als Split-Button, benannt nach der Standard-Vorlage der
 * Karte (session-templates/05). Alt+Klick öffnet statt des Starts den Dialog
 * „Neue Session“. `session`: die verknüpfte Session, wenn es sie zu zeigen gibt.
 */
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import type { NextStart } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { ticketEntry } from '../../../../shared/workflow/templates'
import { useMessages } from '../../composables/use-i18n'
import { useTerminalsStore } from '../../stores/terminals'
import { canOpen } from '../../sessions/session-facts'
import { useStartupStore } from '../../stores/startup'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import { phaseExplain } from '../../workflow/ticket-words'
import AppIcon from '../ui/AppIcon.vue'
import TemplateSplitButton from './TemplateSplitButton.vue'

const props = defineProps<{
  ticket: Ticket
  next?: NextStart | undefined
  session?: Session | undefined
  /** Braucht dich oder läuft: Öffnen bekommt ein Wort. */
  preferOpen: boolean
  canStart: boolean
  /** Nur der Bau eines fertig beschriebenen Tickets bekommt den Akzent (`cardState`). */
  accent: boolean
}>()

const workflowTemplates = useWorkflowTemplatesStore()
const workflow = useWorkflowBoardStore()
const terminals = useTerminalsStore()
const t = useMessages()

const id = computed(() => `#${props.ticket.number}`)
const entry = computed(() => ticketEntry(props.ticket))
/** Die Vorlage des Starts, wenn es einen gibt. */
const template = computed(() => (props.canStart ? workflowTemplates.defaultTemplate(entry.value) : undefined))
const arrowClass = computed(() => (props.accent ? 'state-button accent' : 'state-button'))
/** Solange Claude Code nicht bereit ist, ist der Start aus und sagt warum (app-rahmen/32). */
const startup = useStartupStore()
const startTitle = computed(() => {
  if (startup.sessionBlockText) return startup.sessionBlockText
  const current = props.next
  const picker = t.value.workflow.templates.picker
  return current && template.value
    ? `${picker.startWith(template.value.name)}. ${phaseExplain(current.phase)}. ${picker.altHint}`
    : undefined
})

function openSession(): void {
  if (props.session && canOpen(props.session)) void terminals.openSession(props.session)
}
</script>

<template>
  <span class="state-actions">
    <button
      v-if="session"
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
      v-if="template"
      :entry="entry"
      :subject="() => workflowTemplates.ticketSubject(ticket)"
      :arrow-class="arrowClass"
      :context="t.workflow.templates.picker.forTicket(id, ticket.title)"
      :disabled="!!startup.sessionBlock"
      @start="(choice) => workflow.startSession(ticket.path, choice)"
    >
      <button
        type="button"
        class="state-button start labelled main"
        :class="{ accent }"
        :aria-label="t.workflow.templates.picker.startTicket(template.name, id)"
        :title="startTitle"
        :disabled="!!startup.sessionBlock"
        @click="(event: MouseEvent) => workflow.requestStart(ticket.path, event.altKey)"
      >
        <AppIcon name="play" /><span class="start-name">{{ template.name }}</span>
      </button>
    </TemplateSplitButton>
  </span>
</template>

<style scoped>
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

/* Bereit für einen Agenten: der Start, um den es geht. Ruhig getönt, kein zweites Licht neben dem Hauptknopf. */
.state-actions :deep(.state-button.accent) {
  color: var(--text);
  background: var(--accent-bg);
  border-color: var(--line-accent);
}

.state-actions :deep(.state-button.accent .ui-icon) {
  color: var(--accent);
}

.state-actions :deep(.state-button.accent:hover) {
  background: var(--selected);
  border-color: var(--accent);
}

/*
 * Split-Button: Hauptteil und Pfeil teilen sich eine Kante. Die Regel oben setzt
 * die Ecken für alle Knöpfe; hier gezielter, sonst blieben innen runde Ecken stehen.
 */
.state-actions :deep(.template-split > .main.state-button) {
  border-start-end-radius: 0;
  border-end-end-radius: 0;
}

.state-actions :deep(.template-split > .arrow.state-button) {
  border-start-start-radius: 0;
  border-end-start-radius: 0;
}

.state-actions :deep(.template-split > .arrow.state-button.accent) {
  border-left-color: color-mix(in srgb, var(--line-accent) 55%, transparent);
}

.state-actions :deep(.template-split > .state-button:hover) {
  position: relative;
  z-index: 1;
}

/* Lange Namen von Vorlagen kürzen; der volle steht im zugänglichen Namen. */
.start-name {
  max-width: 14em;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
