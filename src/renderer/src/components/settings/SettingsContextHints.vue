<script setup lang="ts">
/**
 * Unterabschnitt „Kontexthinweise“ in Allgemein (M15, D41): die drei Schwellen in Prozent, ab denen der native Chat
 * dezent, mit dem Angebot einer Übergabe und deutlich auf den vollen Kontext hinweist. Gilt sofort für alle Ordner.
 * Eine ungültige Reihe (nicht aufsteigend, außerhalb 1–99) wird nicht gespeichert; das Feld zeigt wieder den Wert.
 */
import { useMessages } from '../../composables/use-i18n'
import { useSettingsStore } from '../../stores/settings'
import { withThreshold } from '../../../../shared/sessions/native-context-usage'
import SettingsRow from './SettingsRow.vue'

const t = useMessages()
const settings = useSettingsStore()

function setThreshold(index: number, input: HTMLInputElement) {
  const current = settings.values.contextThresholds
  const next = withThreshold(current, index, input.valueAsNumber)
  if (next) settings.set('contextThresholds', next)
  else input.value = String(current[index])
}
</script>

<template>
  <h2 data-setting="context-hints">{{ t.settingsPage.contextHints }}</h2>
  <SettingsRow
    v-for="(value, index) in settings.values.contextThresholds"
    :key="index"
    :label="t.settingsPage.contextHint[index as 0 | 1 | 2]"
    :setting="`context-threshold-${index}`"
  >
    <input
      type="number"
      inputmode="numeric"
      min="1"
      max="99"
      step="1"
      :name="`context-threshold-${index}`"
      :value="value"
      @change="setThreshold(index, $event.target as HTMLInputElement)"
    />
  </SettingsRow>
</template>
