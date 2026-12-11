<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'

/**
 * Die Befehle der Vorbereitung aus dem Repo, die noch auf Zustimmung warten
 * (Q34), mit „Ohne Vorbereitung starten“ und „Ausführen“. Steht im Schritt der
 * Vorbereitung in StartSteps.vue.
 */
defineProps<{
  /** Die Befehle, eine Zeile je Befehl. */
  commands?: string | undefined
}>()
const emit = defineEmits<{ anyway: []; run: [] }>()
const t = useMessages()
</script>

<template>
  <div class="approval">
    <pre class="commands">{{ commands }}</pre>
    <div class="actions">
      <button type="button" class="button" @click="emit('anyway')">{{ t.start.steps.withoutSetup }}</button>
      <button type="button" class="button primary" @click="emit('run')">{{ t.start.steps.runSetup }}</button>
    </div>
  </div>
</template>

<style scoped>
.approval {
  grid-column: 2 / -1;
  max-width: 70ch;
  margin: 4px 0 12px;
  font-family: var(--sans);
}

.commands {
  margin: 6px 0 10px;
  padding: 8px 10px;
  overflow: auto;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  font: var(--text-s) / 1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
