<script setup lang="ts">
/**
 * Die Brücke von einer Session zum Board, an Kachel und Kopf:
 * - verknüpft: der Chip „Alpha #02“ springt zum Ticket;
 * - Verknüpfung gescheitert: „#04 nicht verknüpft“ mit „Erneut verknüpfen“, bis es klappt oder verworfen ist;
 * - sonst, wenn es offene Tickets gibt: „Verknüpfen …“ öffnet die Auswahl.
 */
import { computed, ref } from 'vue'
import { isOpenWork, ticketOfSession } from '../../../../shared/workflow/board'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import LinkTicketDialog from './LinkTicketDialog.vue'

const props = defineProps<{ sessionId: string | undefined }>()

const workflow = useWorkflowStore()
const t = useMessages()
const picking = ref(false)

const featureTitle = (id: string): string => workflow.features.find((feature) => feature.id === id)?.title ?? id

const ticket = computed(() => (props.sessionId ? ticketOfSession(workflow.tickets, props.sessionId) : undefined))
/** Die gescheiterte Verknüpfung dieser Session, mit dem Ticket, falls es noch da ist. */
const failed = computed(() => {
  if (!props.sessionId || ticket.value) return undefined
  const link = workflow.failedLinks.find(({ sessionId }) => sessionId === props.sessionId)
  if (!link) return undefined
  const target = workflow.tickets.find(({ path }) => path === link.path)
  return { label: target ? `${featureTitle(target.feature)} #${target.number}` : link.path }
})
/** Verknüpfen lohnt nur, wenn es ein offenes Ticket in einem aktiven Feature gibt. */
const canLink = computed(() => !!props.sessionId && !ticket.value && !failed.value &&
  workflow.tickets.some((one) => isOpenWork(one) &&
    !workflow.features.find(({ id }) => id === one.feature)?.sunset))
</script>

<template>
  <button
    v-if="ticket && sessionId"
    type="button"
    class="ticket-link"
    :title="t.workflow.session.ticketIn(featureTitle(ticket.feature), `#${ticket.number}`, ticket.title)"
    :aria-label="t.workflow.session.openTicketIn(featureTitle(ticket.feature), `#${ticket.number}`)"
    @click.stop="workflow.openTicketOfSession(sessionId)"
  >
    <AppIcon name="board" />
    <span class="feature">{{ featureTitle(ticket.feature) }}</span>
    <span class="number">#{{ ticket.number }}</span>
  </button>
  <span
    v-else-if="failed && sessionId"
    class="link-failed"
    role="status"
    :title="t.workflow.links.failedTitle(failed.label)"
    @click.stop
  >
    <span class="failed-word">{{ t.workflow.links.failed(failed.label) }}</span>
    <button type="button" class="link-action" @click="workflow.retryLink(sessionId)">
      {{ t.workflow.ticket.retryLink }}
    </button>
    <button
      type="button"
      class="link-action icon"
      :title="t.workflow.links.discard"
      :aria-label="t.workflow.links.discard"
      @click="workflow.discardLink(sessionId)"
    >
      <AppIcon name="close" />
    </button>
  </span>
  <button
    v-else-if="canLink"
    type="button"
    class="link-offer"
    :title="t.workflow.links.linkToTicket"
    :aria-label="t.workflow.links.linkToTicket"
    @click.stop="picking = true"
  >
    <AppIcon name="link" /> <span>{{ t.workflow.links.link }}</span>
  </button>
  <!-- Im Body: Klicks im Dialog sollen die Kachel nicht öffnen. -->
  <Teleport v-if="picking && sessionId" to="body">
    <LinkTicketDialog :session-id="sessionId" @close="picking = false" />
  </Teleport>
</template>

<style scoped>
.ticket-link,
.link-offer {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
  min-height: 20px;
  padding: 0 5px;
  font: inherit;
  font-size: var(--text-s);
  color: var(--muted);
  background: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  cursor: pointer;
}

.ticket-link :deep(svg),
.link-offer :deep(svg),
.link-action :deep(svg) {
  flex: none;
  width: 13px;
  height: 13px;
}

/* Der Feature-Name kürzt sich, die Nummer bleibt ganz; der Tooltip nennt beides. */
.feature {
  min-width: 0;
  max-width: 14ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.number {
  flex: none;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.ticket-link:hover,
.link-offer:hover {
  color: var(--accent);
  border-color: var(--line-hover);
}

.ticket-link:focus-visible,
.link-offer:focus-visible,
.link-action:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

/* Kein Rahmen: ein Angebot, kein Zustand. */
.link-offer {
  border-color: transparent;
}

.link-failed {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  min-width: 0;
  font-size: var(--text-s);
  cursor: default;
}

/* Rot heißt Fehler; das Wort steht dabei. */
.failed-word {
  color: var(--red);
}

.link-action {
  display: inline-flex;
  align-items: center;
  min-height: 20px;
  padding: 0 4px;
  font: inherit;
  color: var(--accent);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.link-action:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.link-action.icon {
  color: var(--muted);
}

.link-action.icon:hover {
  color: var(--text);
}
</style>
