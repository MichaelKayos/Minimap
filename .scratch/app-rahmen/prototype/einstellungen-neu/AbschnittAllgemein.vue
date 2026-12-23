<script setup lang="ts">
/**
 * Abschnitt „Allgemein“ (app-rahmen/83): Sprache, Fenster schließen, Automatisch speichern, dazu das Ribbon mit
 * Sichtbarkeit und Reihenfolge je Bereich (Schalter und Nach oben/Nach unten). Alles gilt für alle Ordner und sofort.
 */
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { computed, onBeforeUnmount, ref } from 'vue'
import { followValue } from '@src/shared/contract/follow-value'
import { CLOSE_BUTTONS, type CloseButton } from '@src/shared/settings'
import { LANGUAGES, languageNames, type LanguageSetting } from '@src/shared/i18n'
import type { RibbonArea } from '@src/shared/ribbon-areas'
import { api } from '@src/renderer/src/app/api'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useRibbonLayout } from '@src/renderer/src/composables/use-ribbon-layout'
import { areaName } from '@src/renderer/src/frame/ribbon'
import { shownCloseButton } from '@src/renderer/src/settings/close-button'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import SettingsRow from './SettingsRow.vue'
import { words } from './texte'

const plugins = usePluginSlotsStore()
const t = useMessages()
const w = computed(() => words())
const settings = useSettingsStore()
const { order, visible, isHidden, setHidden, place } = useRibbonLayout()

const language = computed({
  get: () => settings.values.language,
  set: (value: LanguageSetting) => settings.setLanguage(value)
})
const autoSave = computed({
  get: () => settings.values.autoSave,
  set: (value: boolean) => settings.set('autoSave', value)
})
const trayAvailable = ref(true)
const stopTray = followValue(
  api.app.onTrayAvailableChanged,
  () => api.app.trayAvailable(),
  (available) => (trayAvailable.value = available),
  { onError: () => {} }
)
onBeforeUnmount(stopTray)
const closeButton = computed({
  get: () => shownCloseButton(settings.values.closeButton, trayAvailable.value),
  set: (value: CloseButton) => settings.set('closeButton', value)
})
const languages = computed(() => [
  { value: 'system' as const, label: t.value.language.system },
  ...LANGUAGES.map((value) => ({ value, label: languageNames[value] }))
])

const name = (area: RibbonArea): string => areaName(t.value.sidebar.ribbon.areas, area)
const slotOf = (area: RibbonArea): number => visible.value.indexOf(area)
</script>

<template>
  <SettingsRow :label="t.language.menu" setting="language">
    <select v-model="language" name="language">
      <option v-for="option in languages" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
  </SettingsRow>
  <SettingsRow :label="w.closeButton" setting="close-button">
    <span v-if="!trayAvailable" class="state">{{ w.trayMissing }}</span>
    <select v-model="closeButton" name="close-button">
      <option
        v-for="option in CLOSE_BUTTONS"
        :key="option"
        :value="option"
        :disabled="option === 'tray' && !trayAvailable"
      >
        {{ w.closeButtons[option] }}
      </option>
    </select>
  </SettingsRow>
  <SettingsRow :label="t.menu.file.autoSave" setting="auto-save">
    <input v-model="autoSave" type="checkbox" name="auto-save" />
  </SettingsRow>

  <h2 data-setting="ribbon">{{ w.ribbon }}</h2>
  <SettingsRow v-for="area in order" :key="area" :label="name(area)" :setting="`ribbon-${area}`" group>
    <button
      type="button"
      class="button quiet icon"
      :disabled="isHidden(area) || slotOf(area) <= 0"
      :aria-label="w.moveUp(name(area))"
      @click="place(area, slotOf(area) - 1)"
    >
      <AppIcon name="down" class="up" />
    </button>
    <button
      type="button"
      class="button quiet icon"
      :disabled="isHidden(area) || slotOf(area) >= visible.length - 1"
      :aria-label="w.moveDown(name(area))"
      @click="place(area, slotOf(area) + 2)"
    >
      <AppIcon name="down" />
    </button>
    <span v-if="isHidden(area)" class="state">{{ w.hiddenArea }}</span>
    <input
      type="checkbox"
      :name="`ribbon-${area}`"
      :checked="!isHidden(area)"
      :aria-label="name(area)"
      @change="setHidden(area, !($event.target as HTMLInputElement).checked)"
    />
  </SettingsRow>

  <component v-if="plugins.panes.inboxExchange" :is="plugins.panes.inboxExchange" />
</template>
