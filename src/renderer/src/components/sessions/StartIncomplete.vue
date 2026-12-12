<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import { useNewSessionStore } from '../../stores/new-session'

/**
 * Der halb angelegte Worktree in StartSteps.vue (worktree-management/17): der
 * Grund, „Entfernen“ und „Erneut anlegen“. Beides entfernt erst den halben
 * Worktree; „Erneut anlegen“ startet danach dasselbe noch einmal.
 */
defineProps<{
  /** Der Grund, wie der Schritt ihn nennt. */
  reason?: string | undefined
}>()
const t = useMessages()
const newSessions = useNewSessionStore()
</script>

<template>
  <div class="incomplete-actions">
    <p class="reason">{{ reason }}</p>
    <div class="actions">
      <button type="button" class="button" @click="newSessions.removeIncomplete(false)">
        {{ t.start.steps.removeIncomplete }}
      </button>
      <button type="button" class="button primary" @click="newSessions.removeIncomplete(true)">
        {{ t.start.steps.recreate }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.incomplete-actions {
  grid-column: 2 / -1;
  max-width: 70ch;
  margin: 4px 0 12px;
  font-family: var(--sans);
}

.incomplete-actions p {
  margin: 6px 0 10px;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
