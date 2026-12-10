<script setup lang="ts">
/**
 * Hinweise zum offenen Ticket unter den Reitern: die letzte Meldung, eine nicht
 * gespeicherte Änderung und gescheiterte Verknüpfungen. Erfolge und Hinweise
 * zur Eingabe sind neutral, Fehler rot und werden angesagt (workflow-board/26).
 * Ohne etwas zum offenen Ticket gibt es keinen Kasten (workflow-board/27).
 */
import { computed } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useNoticesStore } from '../../stores/notices'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import { noticeTone, showsNotices } from '../../workflow/workflow-notices'
import AppIcon from '../ui/AppIcon.vue'
import { pendingText as pendingTextOf } from '../../workflow/ticket-view'

const props = defineProps<{ ticket: Ticket; busy: boolean }>()

const board = useWorkflowStateStore()
const boardNotices = useWorkflowNoticesStore()
const writes = useWorkflowWritesStore()
const workflowBoard = useWorkflowBoardStore()
const notices = useNoticesStore()
const t = useMessages()

/** Die nicht gespeicherte Änderung dieses Tickets, auch wenn sie entstand, während ein anderes offen war. */
const pending = computed(() => board.pending.get(props.ticket.path))
const pendingText = computed(() => pendingTextOf(pending.value, t.value.workflow))
/** Die Meldung, außer sie sagt nur, was der Kasten zur Änderung ohnehin sagt. */
const notice = computed(() => {
  const current = boardNotices.ticketNotice
  return current && current.text !== pendingText.value ? current : undefined
})
const tone = computed(() => (notice.value ? noticeTone(notice.value) : 'success'))
const failedLinks = computed(() => writes.failedLinksOf(props.ticket.path))
const visible = computed(() =>
  showsNotices({
    ticketPath: props.ticket.path,
    notice: notice.value,
    conflictPath: pending.value?.path,
    failedLinks: failedLinks.value.length
  })
)
/** Der Knopf zur Änderung: neu anwenden nach einer Änderung von außen, sonst noch einmal versuchen. */
const retryLabel = computed(() =>
  pending.value?.reason === 'changed' ? t.value.workflow.pending.reapply : t.value.workflow.pending.retry
)
/** „Datei ansehen“ nur bei einer Änderung von außen. */
const showViewFile = computed(() => pending.value?.reason === 'changed')
const noticeRole = computed(() => (tone.value === 'error' ? 'alert' : 'status'))
</script>

<template>
  <div v-if="visible" class="notices">
    <div v-if="pending" class="ticket-notice error" role="alert">
      <p>{{ pendingText }}</p>
      <div class="notice-actions">
        <button type="button" class="button" :disabled="busy" @click="writes.reapply(ticket.path)">
          {{ retryLabel }}
        </button>
        <button type="button" class="button quiet" @click="writes.discardConflict(ticket.path)">
          {{ t.workflow.pending.discard }}
        </button>
        <button v-if="showViewFile" type="button" class="text-button" @click="workflowBoard.openTicketFile(ticket)">
          {{ t.workflow.ticketDetails.viewFile }}
        </button>
      </div>
    </div>
    <div v-for="link in failedLinks" :key="link.sessionId" class="ticket-notice error" role="alert">
      <p>{{ t.workflow.ticket.linkFailed }}</p>
      <div class="notice-actions">
        <button type="button" class="button" @click="writes.retryLink(link.sessionId)">
          {{ t.workflow.ticket.retryLink }}
        </button>
        <button type="button" class="button quiet" @click="writes.discardLink(link.sessionId)">
          {{ t.workflow.ticketDetails.discardLink }}
        </button>
      </div>
    </div>
    <!-- Eigener Bereich je Art: Ein Fehler wird sofort angesagt, ein Erfolg höflich. -->
    <div
      v-if="notice"
      class="ticket-notice"
      :class="tone"
      :role="noticeRole"
      @mouseenter="notices.hold('pointer', true)"
      @mouseleave="notices.hold('pointer', false)"
      @focusin="notices.hold('focus', true)"
      @focusout="notices.hold('focus', false)"
    >
      <p>{{ notice.text }}</p>
      <button v-if="notice.action" type="button" class="text-button notice-action" @click="notice.action.run()">
        {{ notice.action.label }}
      </button>
      <button
        type="button"
        class="icon-button dismiss"
        :aria-label="t.workflow.ticketDetails.dismiss"
        :title="t.workflow.ticketDetails.dismiss"
        @click="boardNotices.dismissNotice()"
      >
        <AppIcon name="close" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.notices {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px 0;
}

/* Neutral für Erfolg und Hinweise, rot nur für echte Fehler. Nie bernstein: das heißt „braucht dich“. */
.ticket-notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 8px 8px 8px 12px;
  font-size: var(--text-m);
  line-height: 1.5;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.ticket-notice.hint {
  border-color: var(--line-strong);
}

.ticket-notice.error {
  padding-right: 12px;
  color: var(--text);
  background: var(--red-bg);
  border-color: var(--red-line);
}

.ticket-notice.error p {
  color: var(--red);
}

.ticket-notice p {
  flex: 1 1 200px;
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}

.notice-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}

.ticket-notice .button {
  min-height: 28px;
  padding: 4px 12px;
}

.notice-action {
  font-weight: 600;
}

.dismiss {
  flex: none;
  margin-left: auto;
  color: var(--muted);
}
</style>
