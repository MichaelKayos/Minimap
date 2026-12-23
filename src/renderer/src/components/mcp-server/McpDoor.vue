<script setup lang="ts">
/**
 * Zeile „Lokale Tür“ im Abschnitt *Endpunkt* (agenten-zugriff/16): der Zustand der Tür der CLI als Wort, unabhängig
 * vom Endpunkt. Öffnet und offen stehen ruhig da; geschlossen kräftiger, mit dem Grund als kurzem Wort, ohne Farbe
 * der Warnung: CLI und stdio-Server `minimap` antworten dann `app-not-running`. Ohne `role="status"`: Den einen
 * Status des Abschnitts hat der Zustand des Endpunkts (E2E `16-minimap-einstellen`).
 */
import { computed } from 'vue'
import type { AgentDoorState } from '../../../../shared/agent-api/door-state'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ door: AgentDoorState }>()

const t = useMessages()
const words = computed(() => t.value.mcpServer.door)
const word = computed(() => {
  const { door } = props
  const state = words.value.states[door.state]
  return door.state === 'closed' ? `${state} · ${words.value.reasons[door.reason]}` : state
})
</script>

<template>
  <div class="settings-fields door-field">
    <div class="settings-line" data-setting="agent-door">
      <span>{{ words.label }}</span>
      <span
        class="door"
        aria-live="polite"
        :data-state="door.state"
        :data-reason="door.state === 'closed' ? door.reason : undefined"
        >{{ word }}</span
      >
    </div>
  </div>
</template>

<style scoped>
/* Unter den Feldern des Endpunkts, im selben Abstand wie zwischen ihnen. */
.door-field {
  margin-top: 12px;
}

.door {
  color: var(--muted);
}

.door[data-state='closed'] {
  color: var(--text);
  font-weight: 600;
}
</style>
