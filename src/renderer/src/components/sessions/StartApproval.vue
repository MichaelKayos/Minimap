<script setup lang="ts">
import { computed } from 'vue'
import type { SetupOrigin } from '../../../../shared/git/worktree-setup'
import { useMessages } from '../../composables/use-i18n'
import { setupOriginLine } from '../../sessions/setup-origins'

/**
 * Die Befehle der Vorbereitung aus dem Repo, die noch auf Zustimmung warten
 * (Q34), mit „Abbrechen“, „Ohne Vorbereitung starten“ und „Ausführen“; über
 * ihnen, woher sie kommen (worktree-management/19). Steht im Schritt der
 * Vorbereitung in StartSteps.vue.
 */
const props = defineProps<{
  /** Die Befehle, eine Zeile je Befehl. */
  commands?: string | undefined
  /** Woher sie kommen: `.minimap/worktree.json` oder je Befehl seine Lockdatei. */
  origins?: SetupOrigin[] | undefined
  /** Ohne Start dahinter, bei „Vorbereiten“ (worktree-management/20): kein „Ohne Vorbereitung starten“. */
  noStart?: boolean | undefined
}>()
const emit = defineEmits<{ anyway: []; run: []; cancel: [] }>()
const t = useMessages()
const origin = computed(() => setupOriginLine(props.origins))
</script>

<template>
  <div class="approval">
    <p v-if="origin" class="origin">{{ origin }}</p>
    <pre class="commands">{{ commands }}</pre>
    <div class="actions">
      <button type="button" class="button" @click="emit('cancel')">{{ t.start.steps.cancel }}</button>
      <button v-if="!noStart" type="button" class="button" @click="emit('anyway')">
        {{ t.start.steps.withoutSetup }}
      </button>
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

.origin {
  margin: 6px 0 0;
  color: var(--muted);
  font: var(--text-s) / 1.5 var(--mono);
  overflow-wrap: anywhere;
}

.origin + .commands {
  margin-top: 4px;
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
