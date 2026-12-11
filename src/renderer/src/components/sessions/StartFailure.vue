<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'

/**
 * Ein gescheiterter Schritt in StartSteps.vue: der Grund und „Erneut
 * versuchen“; braucht Claude Code eine Bestätigung, auch „In Minimap
 * bestätigen“. Scheitert die Vorbereitung eines Worktrees, stattdessen
 * „Abbrechen“ und „Trotzdem starten“ (worktree-management/06).
 */
defineProps<{
  /** Der Grund, wie der Schritt ihn nennt. */
  reason?: string | undefined
  /** „In Minimap bestätigen“ hilft: Claude Code fragt dann im Terminal der App. */
  confirms: boolean
  /** „Trotzdem starten“ statt eines neuen Versuchs. */
  anyway: boolean
}>()
const emit = defineEmits<{ retry: []; confirm: []; anyway: []; cancel: [] }>()
const t = useMessages()
</script>

<template>
  <div class="failure">
    <p class="reason">{{ reason }}</p>
    <section v-if="confirms" aria-labelledby="confirm-title">
      <h2 id="confirm-title">{{ t.start.steps.confirmTitle }}</h2>
      <p>{{ t.start.steps.confirmText }}</p>
    </section>
    <div v-if="anyway" class="actions">
      <button type="button" class="button" @click="emit('cancel')">{{ t.start.steps.cancel }}</button>
      <button type="button" class="button primary" @click="emit('anyway')">
        {{ t.start.steps.startAnyway }}
      </button>
    </div>
    <div v-else class="actions">
      <button v-if="confirms" type="button" class="button primary" @click="emit('confirm')">
        {{ t.start.steps.confirmTitle }}
      </button>
      <button type="button" class="button" :class="{ primary: !confirms }" @click="emit('retry')">
        {{ t.start.steps.retry }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.failure {
  grid-column: 2 / -1;
  max-width: 70ch;
  margin: 4px 0 12px;
  font-family: var(--sans);
}

.failure p {
  margin: 6px 0 10px;
  overflow-wrap: anywhere;
  /* Der Grund aus dem Terminal kommt in Zeilen (T8). */
  white-space: pre-line;
}

.failure h2 {
  margin: 14px 0 0;
  color: var(--text);
  font-size: var(--text-base);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
