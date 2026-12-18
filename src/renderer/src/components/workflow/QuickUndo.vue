<script setup lang="ts">
import { useReviewActionsStore } from '../../stores/review-actions'
import { useMessages } from '../../composables/use-i18n'
const store = useReviewActionsStore()
const t = useMessages()
</script>
<template>
  <div v-if="store.undoable" class="quick-result" role="status">
    <span>{{ t.workflow.quickAccept.accepted }} · {{ store.undoable.title }}</span>
    <button type="button" class="button quiet undo-quick" :disabled="store.undoing" @click="store.undoQuick()">
      {{ t.workflow.quickAccept.undo }}
    </button>
  </div>
  <p v-else-if="store.undoReason" class="quick-result" role="alert">
    {{ t.workflow.quickAccept.reason[store.undoReason] }}
  </p>
</template>
<style scoped>
.quick-result {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin: 0;
  padding: 8px var(--page-inline, 16px);
  background: var(--sidebar);
  color: var(--text);
  border-bottom: 1px solid var(--line);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
.quick-result[role='alert'] {
  color: var(--red);
}
</style>
