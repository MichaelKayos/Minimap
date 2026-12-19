<script setup lang="ts">
/**
 * Gruppe „Allgemein“ der Seite Einstellungen (app-rahmen/75), für alle Ordner: Sprache,
 * Knopf Schließen und Automatisch speichern, beide folgen auch der Wahl im Menü (Entscheidung 21),
 * und welche Bereiche das Ribbon zeigt, in seiner Reihenfolge (app-rahmen/77).
 */
import { computed, onBeforeUnmount, ref, useId } from 'vue'
import { followValue } from '../../../../shared/contract/follow-value'
import { CLOSE_BUTTONS, type CloseButton } from '../../../../shared/settings'
import { LANGUAGES, languageNames, type LanguageSetting } from '../../../../shared/i18n'
import { api } from '../../app/api'
import { reportError } from '../../errors/report-error'
import { useMessages } from '../../composables/use-i18n'
import { areaName } from '../../frame/ribbon'
import { shownCloseButton } from '../../settings/close-button'
import { useRibbonLayout } from '../../composables/use-ribbon-layout'
import { useSettingsStore } from '../../stores/settings'
import { withThreshold } from '../../../../shared/sessions/native-context-usage'

const t = useMessages()
const settings = useSettingsStore()
const { order, isHidden, setHidden } = useRibbonLayout()

/** Die Sprache geht über den Hauptprozess, wie im Menü (`settings.setLanguage`). */
const language = computed({
  get: () => settings.values.language,
  set: (value: LanguageSetting) => settings.setLanguage(value)
})
const autoSave = computed({
  get: () => settings.values.autoSave,
  set: (value: boolean) => settings.set('autoSave', value)
})
/** Eine ungültige Reihe (nicht aufsteigend, außerhalb 1–99) wird nicht gespeichert, das Feld zeigt wieder den Wert. */
function setThreshold(index: number, input: HTMLInputElement) {
  const current = settings.values.contextThresholds
  const next = withThreshold(current, index, input.valueAsNumber)
  if (next) settings.set('contextThresholds', next)
  else input.value = String(current[index])
}

/** „Knopf Schließen“: das Fenster in den Tray verbergen oder beenden (app-rahmen/80). */
const trayAvailable = ref(true)
/** Der Grund ohne Tray beschreibt die Auswahl, gehört aber nicht zu ihrem Namen. */
const unavailableId = useId()
// Unter Linux kommt das Symbol erst nach der Antwort über DBus (app-rahmen/81): dann folgt die Seite.
const stopTray = followValue(
  api.app.onTrayAvailableChanged,
  () => api.app.trayAvailable(),
  (available) => (trayAvailable.value = available),
  { onError: (error) => reportError('Tray prüfen', error) }
)
onBeforeUnmount(stopTray)
const closeButton = computed({
  get: () => shownCloseButton(settings.values.closeButton, trayAvailable.value),
  set: (value: CloseButton) => settings.set('closeButton', value)
})
/** Die Namen der Sprachen stehen in ihrer eigenen Sprache. */
const languages = computed(() => [
  { value: 'system' as const, label: t.value.language.system },
  ...LANGUAGES.map((value) => ({ value, label: languageNames[value] }))
])
</script>

<template>
  <div class="settings-fields">
    <label
      >{{ t.language.menu }}
      <select v-model="language" name="language">
        <option v-for="option in languages" :key="option.value" :value="option.value">{{ option.label }}</option>
      </select>
    </label>
    <label
      >{{ t.settingsPage.closeButton.label }}
      <select v-model="closeButton" name="close-button" :aria-describedby="trayAvailable ? undefined : unavailableId">
        <option
          v-for="option in CLOSE_BUTTONS"
          :key="option"
          :value="option"
          :disabled="option === 'tray' && !trayAvailable"
        >
          {{ t.settingsPage.closeButton[option] }}
        </option>
      </select>
    </label>
    <small v-if="!trayAvailable" :id="unavailableId" class="field-hint" role="status">{{
      t.settingsPage.closeButton.unavailable
    }}</small>
    <label class="check"><input v-model="autoSave" type="checkbox" name="auto-save" />{{ t.menu.file.autoSave }}</label>
  </div>
  <h3 id="settings-ribbon-areas">{{ t.settingsPage.ribbonAreas }}</h3>
  <div class="settings-fields" role="group" aria-labelledby="settings-ribbon-areas">
    <label v-for="area in order" :key="area" class="check"
      ><input
        type="checkbox"
        :name="`ribbon-${area}`"
        :checked="!isHidden(area)"
        @change="setHidden(area, !($event.target as HTMLInputElement).checked)"
      />{{ areaName(t.sidebar.ribbon.areas, area) }}</label
    >
  </div>
  <h3 id="settings-context-hints">{{ t.settingsPage.contextHints }}</h3>
  <div class="settings-fields" role="group" aria-labelledby="settings-context-hints">
    <label v-for="(value, index) in settings.values.contextThresholds" :key="index"
      >{{ t.settingsPage.contextHint[index as 0 | 1 | 2] }}
      <input
        type="number"
        min="1"
        max="99"
        step="1"
        :name="`context-threshold-${index}`"
        :value="value"
        @change="setThreshold(index, $event.target as HTMLInputElement)"
    /></label>
  </div>
</template>
