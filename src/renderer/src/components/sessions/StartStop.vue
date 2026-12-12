<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import { cancellable } from '../../sessions/start-cancel'
import type { Build, StartStep as Step } from '../../sessions/start-steps'
import { useNewSessionStore } from '../../stores/new-session'

/**
 * Abbrechen in StartSteps.vue (worktree-management/19): am laufenden Schritt
 * „Worktree anlegen“, „Dateien kopieren“ oder „Vorbereiten“ „Abbrechen“; am
 * abgebrochenen nach Kopieren oder Vorbereiten (`anyway`, der Worktree bleibt)
 * „Abbrechen“ und „Ohne Vorbereitung starten“, nach dem Anlegen „Erneut versuchen“.
 */
defineProps<{
  step: Step
  build: Build
  /** Der Worktree steht: „Ohne Vorbereitung starten“ statt eines neuen Versuchs. */
  anyway: boolean
}>()
const t = useMessages()
const newSessions = useNewSessionStore()
</script>

<template>
  <div v-if="cancellable(step, build)" class="stop-actions">
    <button type="button" class="button" @click="newSessions.cancelStart()">{{ t.start.steps.cancel }}</button>
  </div>
  <div v-else-if="step.state === 'cancelled'" class="cancelled-actions">
    <template v-if="anyway">
      <button type="button" class="button" @click="newSessions.cancelNewSession()">{{ t.start.steps.cancel }}</button>
      <button type="button" class="button primary" @click="newSessions.startAnyway()">
        {{ t.start.steps.withoutSetup }}
      </button>
    </template>
    <button v-else type="button" class="button primary" @click="newSessions.retryNewSession()">
      {{ t.start.steps.retry }}
    </button>
  </div>
</template>

<style scoped>
.stop-actions,
.cancelled-actions {
  grid-column: 2 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 4px 0 12px;
  font-family: var(--sans);
}
</style>
