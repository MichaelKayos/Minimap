<script setup lang="ts">
/**
 * Der Untertitel des Dialogs „Autopilot“ (always-on-agents/08): dieselbe
 * Formel wie der Knopf. *aus*; *angehalten* rot mit Grund; sonst *an*, was
 * läuft (im Ton „läuft“; läuft nichts, entfällt es, Q46) und die Warteschlange.
 */
import type { AutopilotSummary } from '../../autopilot/autopilot-view'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ summary: AutopilotSummary }>()
const t = useMessages()
</script>

<template>
  <p class="subtitle">
    <template v-if="summary.tone === 'off'">{{ summary.reason ?? t.autopilot.off }}</template>
    <template v-else-if="summary.tone === 'paused'"
      ><span class="status-failed"><span class="status-word">{{ t.autopilot.paused }}</span></span> ·
      {{ summary.reason }}</template
    >
    <template v-else>
      <span class="on-word">{{ t.autopilot.on }}</span>
      <template v-if="summary.running">
        ·
        <span class="status-running"><span class="status-word">{{ summary.running }}</span></span></template
      ><template v-if="summary.queue"> · {{ summary.queue }}</template>
    </template>
  </p>
</template>
