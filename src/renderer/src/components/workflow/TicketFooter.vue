<script setup lang="ts">
/**
 * Die Aktionen unten in den Ticket-Details, in einer Zeile; darüber, was der
 * Hauptknopf bewirkt. Schließen fragt immer nach, Archivieren bei einem
 * offenen Ticket (`ask`); die Rückfrage zeigen die Details.
 */
import { computed, toRef } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { api } from '../../app/api'
import { useMessages } from '../../i18n'
import { shortcutsFor } from '../../shortcuts'
import { useWorkflowStore } from '../../stores/workflow'
import { useStartupStore } from '../../stores/startup'
import AppIcon from '../AppIcon.vue'
import { useTicketNextStep } from './ticket-next-step'
import { archiveNeedsConfirmation } from './ticket-view'
import TemplateSplitButton from './TemplateSplitButton.vue'

const props = defineProps<{ ticket: Ticket; busy: boolean; archived: boolean; closed: boolean; reopenable: boolean }>()
const emit = defineEmits<{ ask: [kind: 'resolve' | 'archive'] }>()
const workflow = useWorkflowStore()
const t = useMessages()
const shortcut = shortcutsFor(api.host)

const { refusal, next, openFirst, entry, template, footerHint, primary } = useTicketNextStep(toRef(props, 'ticket'), {
  closed: toRef(props, 'closed'),
  reopenable: toRef(props, 'reopenable'),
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
  if (!current?.step.canStart) return undefined
  const picker = t.value.workflow.templates.picker
  return `${picker.startWith(current.template.name)}. ${workflow.phaseExplain(current.step.phase)} (${shortcut.label('Enter')}). ${picker.altHint}`
})
const hintDescribedBy = computed(() => (footerHint.value ? 'ticket-footer-hint' : undefined))

function archive(): void {
  if (archiveNeedsConfirmation(props.ticket)) return emit('ask', 'archive')
  void workflow.archiveTicket(props.ticket.path)
}
</script>

<template>
  <footer>
    <p v-if="footerHint" id="ticket-footer-hint" class="hint">{{ footerHint }}</p>
    <div class="actions">
      <button v-if="archived" type="button" class="button" :disabled="busy" @click="workflow.restoreTicket(ticket.path)">
        <AppIcon name="history" /> {{ t.workflow.ticket.restore }}
      </button>
      <button v-else type="button" class="button quiet archive-action" :disabled="busy" @click="archive">
        {{ t.workflow.ticket.archive }}
      </button>
      <button v-if="reopenable" type="button" class="button" :disabled="busy" @click="workflow.reopenTicket(ticket.path)">
        <AppIcon name="history" /> {{ t.workflow.reopen.action }}
      </button>
      <template v-if="!closed">
        <span class="close-wrap" :title="refusalText">
          <button
            type="button"
            class="button"
            :disabled="closeDisabled"
            :aria-describedby="closeDescribedBy"
            @click="emit('ask', 'resolve')"
          >
            {{ t.workflow.ticket.resolve }}
          </button>
        </span>
        <span v-if="refusal" id="ticket-close-refusal" class="visually-hidden">{{ refusalText }}</span>
      </template>
      <button
        v-if="openFirst"
        type="button"
        class="button primary"
        :title="`${t.workflow.ticketDetails.openSession} (${shortcut.label('Enter')})`"
        @click="primary()"
      >
        <AppIcon name="terminal" /> {{ t.workflow.ticketDetails.openSession }}
      </button>
      <TemplateSplitButton
        v-else-if="start"
        :entry="entry"
        :subject="() => workflow.ticketSubject(ticket)"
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
          :aria-describedby="hintDescribedBy"
          @click="(event: MouseEvent) => primary(event.altKey)"
        >
          <AppIcon name="play" /> {{ start.template.name }}
        </button>
      </TemplateSplitButton>
    </div>
  </footer>
</template>

<style scoped>
/* Aktionen unten fest, in einer Zeile; darüber, was der Hauptknopf bewirkt. */
footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line);
}

.hint {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.close-wrap {
  display: inline-flex;
}

/* Seltener und folgenreicher als Schließen und Starten: abgesetzt links. */
.archive-action {
  margin-inline-end: auto;
  padding-inline: 8px;
}

/* Sehr schmal: die Knöpfe teilen sich die Breite, höchstens zwei Zeilen. */
@container details (max-width: 360px) {
  .actions > *,
  .close-wrap .button {
    flex: 1 1 auto;
  }

  .archive-action {
    margin-inline-end: 0;
  }
}
</style>
