<script setup lang="ts">
/** Ein Feature ohne Tickets: ein Hinweis mit dem ersten Schritt statt leerer Spalten; eingestellt nur der Hinweis. */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../frame/AppIcon.vue'

const workflow = useWorkflowStore()
const t = useMessages()

const sunset = computed(() => !!workflow.feature?.sunset)
const fallbackTitle = computed(() => (workflow.config ? workflow.columnTitle(workflow.config.fallback) : ''))
</script>

<template>
  <div class="board-empty">
    <template v-if="!sunset">
      <p class="empty-title">{{ t.workflow.board.empty }}</p>
      <p class="empty-hint">{{ t.workflow.board.emptyHint(fallbackTitle) }}</p>
      <button type="button" class="button" @click="workflow.newTicketOpen = true">
        <AppIcon name="plus" /> {{ t.workflow.board.firstTicket }}
      </button>
    </template>
    <p v-else class="empty-hint">{{ t.workflow.board.empty }}</p>
  </div>
</template>

<style scoped>
/* Ein Feature ohne Tickets: ein Hinweis mit dem ersten Schritt statt leerer Spalten. */
.board-empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  margin: 4px var(--page-x) 16px;
  padding: 24px;
  border: 1px dashed var(--line);
  border-radius: var(--radius-l);
}

.empty-title {
  margin: 0;
  color: var(--text);
  font-weight: 650;
}

.empty-hint {
  margin: 0 0 8px;
  color: var(--muted);
}

.board-empty > .empty-hint:only-child {
  margin: 0;
}
</style>
