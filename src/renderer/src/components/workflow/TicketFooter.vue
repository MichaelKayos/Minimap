<script setup lang="ts">
import { usePrEntry } from '../../composables/use-pr-entry'
/**
 * Die Aktionen unten in den Ticket-Details, in einer Zeile. Was ein Knopf
 * bewirkt oder warum er nicht geht, steht in seinem Tooltip. Schließen fragt immer nach, Archivieren bei einem
 * offenen Ticket (`ask`); die Rückfrage zeigen die Details.
 */
import { computed, toRef } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { statusLineWord as trackerStatus } from '../../../../shared/workflow/markdown'
import { api } from '../../app/api'
import { usePrMessages } from '../../composables/use-pr-messages'
import { shortcutsFor } from '../../menus/shortcuts'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import { useStartupStore } from '../../stores/startup'
import { phaseExplain } from '../../workflow/ticket-words'
import AppIcon from '../ui/AppIcon.vue'
import { useTicketNextStep } from '../../composables/use-ticket-next-step'
import { archiveNeedsConfirmation } from '../../workflow/ticket-view'
import TemplateSplitButton from './TemplateSplitButton.vue'
import WorktreeSwitch from '../sessions/WorktreeSwitch.vue'

const props = defineProps<{ ticket: Ticket; busy: boolean; archived: boolean; closed: boolean; reopenable: boolean }>()
const emit = defineEmits<{ ask: [kind: 'resolve' | 'archive'] }>()
const workflowTemplates = useWorkflowTemplatesStore()
const writes = useWorkflowWritesStore()
const workflow = useWorkflowBoardStore()
const prEntry = usePrEntry()
const t = usePrMessages()
const shortcut = shortcutsFor(api.host)

const { refusal, next, openFirst, entry, template, primary } = useTicketNextStep(toRef(props, 'ticket'), {
  closed: toRef(props, 'closed'),
  busy: toRef(props, 'busy')
})

/** Warum Schließen nicht geht, als Tooltip und für Bildschirmleser. */
const refusalText = computed(() => (refusal.value ? t.value.workflow.ticket.resolveHint[refusal.value] : undefined))
const closeDisabled = computed(() => !!refusal.value || props.busy)
const closeDescribedBy = computed(() => (refusal.value ? 'ticket-close-refusal' : undefined))
/** Der nächste Start, wenn es ihn mit einer Vorlage gibt. */
const start = computed(() => {
  const step = next.value
  return step && template.value ? { step, template: template.value } : undefined
})
/** Solange Claude Code nicht bereit ist, ist der Start aus und sagt warum (app-rahmen/32). */
const startup = useStartupStore()
const startDisabled = computed(() => !next.value?.canStart || props.busy || !!startup.sessionBlock)
const startTitle = computed(() => {
  if (startup.sessionBlockText) return startup.sessionBlockText
  const current = start.value
  if (!current?.step.canStart)
    return current?.step.reason ? t.value.workflow.startRefusal[current.step.reason] : undefined
  const picker = t.value.workflow.templates.picker
  return `${picker.startWith(current.template.name)}. ${phaseExplain(current.step.phase)} (${shortcut.label('Enter')}). ${picker.altHint}`
})
/** „Wieder öffnen“ sagt im Tooltip, welchen Status es zurückholt. */
const reopenTitle = computed(() => t.value.workflow.reopen.hint(trackerStatus(props.ticket.resolvedFrom)))

function archive(): void {
  if (archiveNeedsConfirmation(props.ticket)) return emit('ask', 'archive')
  void writes.archiveTicket(props.ticket.path)
}
</script>

<template>
  <footer>
    <div class="actions">
      <button v-if="archived" type="button" class="button" :disabled="busy" @click="writes.restoreTicket(ticket.path)">
        <AppIcon name="history" class="small" /> {{ t.workflow.ticket.restore }}
      </button>
      <button
        v-else
        type="button"
        class="button quiet archive-action"
        :disabled="busy"
        :title="t.workflow.ticket.archive"
        @click="archive"
      >
        <AppIcon name="archive" class="small" /><span class="archive-label">{{ t.workflow.ticket.archive }}</span>
      </button>
      <button
        v-if="reopenable"
        type="button"
        class="button"
        :title="reopenTitle"
        :disabled="busy"
        @click="writes.reopenTicket(ticket.path)"
      >
        <AppIcon name="history" class="small" /> {{ t.workflow.reopen.action }}
      </button>
      <button
        v-if="prEntry.available() && !closed && !archived"
        type="button"
        class="button quiet"
        :disabled="busy"
        @click="
          prEntry.begin({
            title: ticket.title,
            prompt: ticket.title + '\n' + ticket.description,
            tickets: [ticket.path],
            links: [{ kind: 'ticket', ref: ticket.path }]
          })
        "
      >
        {{ t.pullRequests.newWorkContext }}
      </button>
      <template v-if="!closed">
        <!-- Gesperrt bleibt der Knopf erreichbar (`aria-disabled`): Tastatur und Vorleser erfahren den Grund. -->
        <button
          type="button"
          class="button resolve-action"
          :aria-disabled="closeDisabled ? 'true' : undefined"
          :title="refusalText"
          :aria-describedby="closeDescribedBy"
          @click="closeDisabled || emit('ask', 'resolve')"
        >
          {{ t.workflow.ticket.resolve }}
        </button>
        <span v-if="refusal" id="ticket-close-refusal" class="visually-hidden">{{ refusalText }}</span>
      </template>
      <button
        v-if="openFirst"
        type="button"
        class="button primary"
        :title="`${t.workflow.ticketDetails.openSession} (${shortcut.label('Enter')})`"
        @click="primary()"
      >
        <AppIcon name="terminal" class="small" /> {{ t.workflow.ticketDetails.openSession }}
      </button>
      <div v-else-if="start" class="start-group">
        <!-- Neben dem Start, nicht auf der Karte (worktree-management/05, Q26); bricht es um, dann beide zusammen. -->
        <WorktreeSwitch :subject="{ ticket: ticket.path, feature: ticket.feature }" :disabled="startDisabled" />
        <TemplateSplitButton
          :entry="entry"
          :subject="() => workflowTemplates.ticketSubject(ticket)"
          arrow-class="button primary"
          :disabled="startDisabled"
          :context="t.workflow.templates.picker.forTicket(`#${ticket.number}`, ticket.title)"
          @start="(choice) => workflow.startSession(ticket.path, choice)"
        >
          <button
            type="button"
            class="button primary main"
            :disabled="startDisabled"
            :title="startTitle"
            @click="(event: MouseEvent) => primary(event.altKey)"
          >
            <AppIcon name="play" class="small" /> {{ start.template.name }}
          </button>
        </TemplateSplitButton>
      </div>
    </div>
  </footer>
</template>

<style scoped>
/* Aktionen unten fest, in einer Zeile. */
footer {
  padding: 12px 20px;
  background: var(--surface);
  border-top: 1px solid var(--line);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

/* Schalter und Start bleiben beieinander, auch wenn die Zeile umbricht. */
.start-group {
  display: flex;
  gap: 8px;
  min-width: 0;
}

/* Seltener und folgenreicher als Schließen und Starten: abgesetzt links, leise. */
.archive-action {
  margin-inline-start: -8px;
  margin-inline-end: auto;
  padding-inline: 8px;
}

/* Schließen geht noch nicht: sichtbar zurückgenommen, aber fokussierbar, der Grund im Tooltip. */
.resolve-action[aria-disabled='true'] {
  color: var(--muted);
  opacity: 0.6;
  cursor: default;
}

.resolve-action[aria-disabled='true']:hover {
  background: var(--surface);
  border-color: var(--line);
}

/*
 * Schmales Panel: Archivieren nur als Symbol (Name im Tooltip und für Vorleser),
 * damit Schließen und Start in eine Zeile passen.
 */
@container details (max-width: 520px) {
  .archive-action {
    width: 34px;
    padding-inline: 0;
  }

  .archive-label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}

/* Sehr schmal: die Knöpfe teilen sich die Breite, höchstens zwei Zeilen. */
@container details (max-width: 360px) {
  .actions > * {
    flex: 1 1 auto;
  }

  .archive-action {
    margin-inline: 0;
  }
}
</style>
