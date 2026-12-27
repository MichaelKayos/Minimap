<script setup lang="ts">
/**
 * Die Brücke von einer Session zum Board, an Kachel und Kopf:
 * - verknüpft: der Chip „Alpha #02“ springt zum Ticket;
 * - am Feature selbst (sessions/54): der Chip „Alpha“ öffnet sein Board;
 * - Verknüpfung gescheitert: „#04 nicht verknüpft“ mit „Erneut verknüpfen“, bis es klappt oder verworfen ist;
 * - sonst, wenn es ein laufendes Feature gibt: „Verknüpfen …“ öffnet die Auswahl.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import AppIcon from '../ui/AppIcon.vue'
import LinkTicketDialog from './LinkTicketDialog.vue'
import { featureTitle as titleOf, sessionTicket } from '../../workflow/ticket-view'
import type { SessionStatus } from '../../../../shared/session'
import type { SessionId } from '../../../../shared/brands'

const props = defineProps<{ sessionId: SessionId | undefined; status?: SessionStatus | undefined }>()

const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const writes = useWorkflowWritesStore()
const t = useMessages()
const picking = ref(false)

const featureTitle = (id: string): string => titleOf(board.features, id)

/** Verknüpft, am Feature, gescheitert oder das Angebot (`sessionTicket`); verknüpfen lohnt nur mit laufendem Feature. */
const state = computed(() => sessionTicket(props.sessionId, board.tickets, board.features, writes.failedLinks))
const ticket = computed(() => (state.value?.kind === 'linked' ? state.value.ticket : undefined))
const feature = computed(() => (state.value?.kind === 'feature' ? state.value.feature : undefined))
const failed = computed(() => (state.value?.kind === 'failed' ? state.value : undefined))
const canLink = computed(() => state.value?.kind === 'offer')
</script>

<template>
  <button
    v-if="ticket && sessionId"
    type="button"
    class="chip-button ticket-link"
    :title="t.workflow.session.ticketIn(featureTitle(ticket.feature), `#${ticket.number}`, ticket.title)"
    :aria-label="t.workflow.session.openTicketIn(featureTitle(ticket.feature), `#${ticket.number}`)"
    @click.stop="navigation.openTicketOfSession(sessionId)"
  >
    <AppIcon name="board" />
    <span class="feature truncate">{{ featureTitle(ticket.feature) }}</span>
    <span class="number">#{{ ticket.number }}</span>
  </button>
  <button
    v-else-if="feature"
    type="button"
    class="chip-button ticket-link"
    :title="t.workflow.session.featureOf(feature.title)"
    :aria-label="t.workflow.session.openFeature(feature.title)"
    @click.stop="navigation.showBoard(feature.id)"
  >
    <AppIcon name="board" />
    <span class="feature truncate">{{ feature.title }}</span>
  </button>
  <span v-if="ticket && status !== 'ended' && board.reviewTickets.includes(ticket)" class="review-chip">{{
    t.workflow.reviewList.chip
  }}</span>
  <!-- Vertan? Die Verknüpfung lässt sich ändern oder lösen (sessions/55). -->
  <button
    v-if="(ticket || feature) && sessionId"
    type="button"
    class="link-action icon change-link"
    :title="t.workflow.links.change"
    :aria-label="t.workflow.links.change"
    @click.stop="picking = true"
  >
    <AppIcon name="link" />
  </button>
  <span
    v-else-if="failed && sessionId"
    class="link-failed"
    role="status"
    :title="t.workflow.links.failedTitle(failed.label)"
    @click.stop
  >
    <span class="failed-word">{{ t.workflow.links.failed(failed.label) }}</span>
    <button type="button" class="link-action" @click="writes.retryLink(sessionId)">
      {{ t.workflow.ticket.retryLink }}
    </button>
    <button
      type="button"
      class="link-action icon"
      :title="t.workflow.links.discard"
      :aria-label="t.workflow.links.discard"
      @click="writes.discardLink(sessionId)"
    >
      <AppIcon name="close" />
    </button>
  </span>
  <button
    v-else-if="canLink"
    type="button"
    class="chip-button link-offer"
    :title="t.workflow.links.linkTo"
    :aria-label="t.workflow.links.linkTo"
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
/* Grundform aus `.chip-button` (styles/buttons.css). */
.ticket-link,
.link-offer {
  gap: 4px;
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
}

.number {
  flex: none;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.review-chip {
  flex: none;
  padding-inline: 5px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 18px;
  white-space: nowrap;
}

.link-action:focus-visible {
  outline-offset: 1px;
}

/* Kein Rahmen: ein Angebot, kein Zustand; beim Darüberfahren wie der Chip. */
.link-offer {
  border-color: transparent;
}

.link-offer:hover {
  border-color: var(--line-hover);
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
