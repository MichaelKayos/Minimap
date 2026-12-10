<script setup lang="ts">
/**
 * Ein eingestelltes Feature: ein gerahmter Hinweis mit dem einen Weg hinaus, dem
 * Wiederbeleben, auf Wunsch samt Tickets. Ohne Einstellen nichts; die Wahl
 * „samt Tickets“ bleibt dabei bis zum Wechsel des Features stehen.
 */
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'

const board = useWorkflowStateStore()
const writes = useWorkflowWritesStore()
const t = useMessages()

const sunset = computed(() => !!board.feature?.sunset)
const restorable = computed(() => (board.featureId ? board.restorableOf(board.featureId).length : 0))
const restoreTickets = ref(true)
const reviving = ref(false)
const reviveError = ref<string>()
watch(
  () => board.featureId,
  () => {
    restoreTickets.value = true
    reviveError.value = undefined
  }
)
async function revive(): Promise<void> {
  const id = board.featureId
  if (!id || reviving.value) return
  reviving.value = true
  reviveError.value = undefined
  const result = await writes.revive(id, { restoreTickets: restoreTickets.value && restorable.value > 0 })
  reviving.value = false
  if (!result.ok) reviveError.value = result.message
}
</script>

<template>
  <section v-if="sunset" class="board-notice sunset" aria-labelledby="sunset-title">
    <p id="sunset-title" class="sunset-title">
      {{ t.workflow.board.sunsetNotice(board.feature?.sunsetReason ?? '') }}
    </p>
    <p class="sunset-hint">{{ t.workflow.board.sunsetHint }}</p>
    <div class="sunset-actions">
      <button type="button" class="button" :class="{ primary: !board.ticketPath }" :disabled="reviving" @click="revive">
        {{ reviving ? t.workflow.restore.busy : t.workflow.board.revive }}
      </button>
      <label v-if="restorable" class="check"
        ><input v-model="restoreTickets" type="checkbox" :disabled="reviving" />
        {{ t.workflow.restore.option(restorable) }}</label
      >
    </div>
    <p v-if="reviveError" class="sunset-error" role="alert">{{ reviveError }}</p>
  </section>
</template>

<style scoped>
/* Eingestellt: ein gerahmter Hinweis mit dem einen Weg hinaus. */
.board-page .board-notice.sunset {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.sunset-title {
  margin: 0;
  color: var(--text);
  font-weight: 650;
  overflow-wrap: anywhere;
}

.sunset-hint {
  margin: 0;
}

.sunset-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: 8px;
}

.check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--text);
  cursor: pointer;
}

.check input {
  margin: 0;
}

.sunset-error {
  margin: 4px 0 0;
  color: var(--red);
}
</style>
