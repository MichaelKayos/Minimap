<script setup lang="ts">
import type { Ticket } from '../../../../shared/workflow/model'
import { isClosed, columnOf, isReviewColumn } from '../../../../shared/workflow/board'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
defineProps<{ ticket: Ticket }>()
const showBook = defineModel<boolean>({ required: true })
const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const workflowBoard = useWorkflowBoardStore()
const t = useMessages()
</script>
<template>
  <div class="tools">
    <button
      v-if="isClosed(ticket)"
      type="button"
      class="button quiet runbook-link"
      :aria-expanded="showBook"
      @click="showBook = !showBook"
    >
      {{ t.workflow.runbook.title }}
    </button>
    <button
      v-if="board.config && isReviewColumn(columnOf(ticket, board.config), board.config)"
      class="button quiet review-link"
      type="button"
      @click="navigation.openReview(ticket.path)"
    >
      {{ t.workflow.review.open }}
    </button>
    <button
      type="button"
      class="button quiet open-file"
      :title="t.workflow.ticket.openFile(ticket.path)"
      @click="workflowBoard.openTicketFile(ticket)"
    >
      <AppIcon name="file" /> {{ t.workflow.ticket.openAsFile }}
    </button>
  </div>
</template>
<style scoped>
/* Unter dem Kopf: die Ticketdatei selbst, in der Vorschau. */
.tools {
  padding: 0 20px 12px;
  border-bottom: 1px solid var(--line);
}

/* Ein leiser Knopf: das Symbol bündig mit dem Titel darüber. */
.tools .open-file:first-child {
  margin-left: -12px;
}
</style>
