<script setup lang="ts">
/**
 * Abschnitt „Allgemein“ der Seite Einstellungen (app-rahmen/85, Entwurf aus app-rahmen/83), für alle Ordner und
 * sofort: Sprache, Fenster schließen und Automatisch speichern, die alle der Wahl im Menü folgen; darunter das Ribbon
 * (`SettingsRibbonRows.vue`), die Kontexthinweise des nativen Chats (`SettingsContextHints.vue`, M15, D41) und,
 * solange die Inbox läuft, „Austausch und globale Vorlagen“ (Entscheidung 14).
 */
import { computed, onBeforeUnmount, ref, useId } from 'vue'
import { followValue } from '../../../../shared/contract/follow-value'
import { CLOSE_BUTTONS, type CloseButton } from '../../../../shared/settings'
import { LANGUAGES, languageNames, type LanguageSetting } from '../../../../shared/i18n'
import { api } from '../../app/api'
import { reportError } from '../../errors/report-error'
import { useMessages } from '../../composables/use-i18n'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { shownCloseButton } from '../../settings/close-button'
import { useSettingsStore } from '../../stores/settings'
import SettingsRibbonRows from './SettingsRibbonRows.vue'
import SettingsContextHints from './SettingsContextHints.vue'
import SettingsRow from './SettingsRow.vue'

const t = useMessages()
const words = computed(() => t.value.settingsPage)
const settings = useSettingsStore()
const plugins = usePluginSlotsStore()

/** Die Sprache geht über den Hauptprozess, wie im Menü (`settings.setLanguage`). */
const language = computed({
  get: () => settings.values.language,
  set: (value: LanguageSetting) => settings.setLanguage(value)
})
/** Die Namen der Sprachen stehen in ihrer eigenen Sprache. */
const languages = computed(() => [
  { value: 'system' as const, label: t.value.language.system },
  ...LANGUAGES.map((value) => ({ value, label: languageNames[value] }))
])
const autoSave = computed({
  get: () => settings.values.autoSave,
  set: (value: boolean) => settings.set('autoSave', value)
})

/** „Fenster schließen“: in den Tray verbergen oder die App beenden (ADR 0025, app-rahmen/80). */
const trayAvailable = ref(true)
/** „Kein Tray“ beschreibt die Auswahl, gehört aber nicht zu ihrem Namen. */
const trayMissingId = useId()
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
</script>

<template>
  <SettingsRow :label="t.language.menu" setting="language">
    <select v-model="language" name="language">
      <option v-for="option in languages" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
  </SettingsRow>
  <SettingsRow :label="words.closeWindow" setting="close-button" group>
    <span v-if="!trayAvailable" :id="trayMissingId" class="state" role="status">{{ words.trayMissing }}</span>
    <select
      v-model="closeButton"
      name="close-button"
      :aria-label="words.closeWindow"
      :aria-describedby="trayAvailable ? undefined : trayMissingId"
    >
      <option
        v-for="option in CLOSE_BUTTONS"
        :key="option"
        :value="option"
        :disabled="option === 'tray' && !trayAvailable"
      >
        {{ words.closeChoices[option] }}
      </option>
    </select>
  </SettingsRow>
  <SettingsRow :label="t.menu.file.autoSave" setting="auto-save">
    <input v-model="autoSave" type="checkbox" name="auto-save" />
  </SettingsRow>

  <SettingsRibbonRows />

  <SettingsContextHints />

  <component v-if="plugins.panes.inboxExchange" :is="plugins.panes.inboxExchange" />
</template>
