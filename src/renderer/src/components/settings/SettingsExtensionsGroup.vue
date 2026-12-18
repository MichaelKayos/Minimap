<script setup lang="ts">
/**
 * Gruppe „Erweiterungen“ der Seite Einstellungen, am Ende (erweiterungen/07, Abnahme 06): verbindet die Liste
 * (`SettingsExtensions.vue`) mit dem Schalter und den Einstellungen der Erweiterungen (`use-extension-list.ts`), dazu
 * Vertrauen erfragen und zurücknehmen für den Ordner (erweiterungen/11), im abgesicherten Start die Zeile mit
 * „Normal neu starten“ (erweiterungen/12) und den Abschnitt „Entwicklung“ mit Entwicklermodus, Entwicklungsordner,
 * „Neu laden“ und der Vorlage „Neue Erweiterung…“ (erweiterungen/13, Store `extension-development`).
 */
import { useExtensionList } from '../../composables/use-extension-list'
import { useExtensionDevelopmentStore } from '../../stores/extension-development'
import SettingsExtensions from '../extensions/SettingsExtensions.vue'

const { entries, origins, toggle, setting, trust, revokeTrust, safeMode, restart, reload } = useExtensionList()
const development = useExtensionDevelopmentStore()
void development.load()
</script>

<template>
  <SettingsExtensions
    :entries="entries"
    :origins="origins"
    :safe-mode="safeMode"
    with-developer
    :developer="development.state.on"
    :developer-folder="development.state.folder"
    :here="development.state.here"
    @toggle="toggle"
    @setting="setting"
    @reload="reload"
    @trust="trust"
    @revoke-trust="revokeTrust"
    @restart="restart"
    @update:developer="development.setOn"
    @choose-folder="development.chooseFolder"
    @new-extension="development.newExtension"
  />
</template>
