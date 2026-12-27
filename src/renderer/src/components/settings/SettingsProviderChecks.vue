<script setup lang="ts">
/**
 * Abschnitt „Anbieter › Verbindungen und Diagnose“ (app-rahmen/86, Entscheidungen 8 und 9): Anmeldung, CLI-Status,
 * Programmpfad, Chat-Verbindungen und Diagnose, getrennt von den Vorgaben. Sie prüfen und melden ab, ohne etwas an den
 * Vorgaben zu speichern; ohne erklärende Sätze. Der gespeicherte Stand nennt Programmpfad und Installationen.
 */
import { onMounted } from 'vue'
import { reportError } from '../../errors/report-error'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import ProviderConnections from './ProviderConnections.vue'
import ProviderDiagnostics from './ProviderDiagnostics.vue'

const store = useProviderSettingsStore()
onMounted(() => {
  // Scheitert das Laden, fehlen nur Pfad und Installationen; die Prüfungen gehen trotzdem.
  store.load().catch((error: unknown) => reportError('Vorgaben der Anbieter laden', error))
})
</script>

<template>
  <div class="settings-checks" data-setting="cli">
    <ProviderConnections />
    <ProviderDiagnostics />
  </div>
</template>

<style scoped>
.settings-checks {
  display: grid;
  gap: 10px;
}
</style>
