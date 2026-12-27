<script setup lang="ts">
/**
 * Gruppe „Erweiterungen“ der Seite Einstellungen, am Ende (erweiterungen/07, Abnahme 06): verbindet die Liste
 * (`SettingsExtensions.vue`) mit dem Schalter und den Einstellungen der Erweiterungen (`use-extension-list.ts`), dazu
 * Vertrauen erfragen und zurücknehmen für den Ordner (erweiterungen/11), im abgesicherten Start die Zeile mit
 * „Normal neu starten“ (erweiterungen/12) und „Neu laden“ einer Erweiterung im Entwicklungsordner (erweiterungen/13).
 * Den Entwicklermodus selbst bringt die Kern-Erweiterung „Erweiterungs-Entwicklung“ als Abschnitt unter ihrer Zeile
 * (erweiterungen/32); „Neue Erweiterung…“ klappt ihn über `expand` auf.
 */
import { useExtensionList } from '../../composables/use-extension-list'
import { useSettingsPageStore } from '../../stores/settings-page'
import SettingsExtensions from '../extensions/SettingsExtensions.vue'

const { entries, origins, toggle, setting, trust, revokeTrust, safeMode, restart, reload } = useExtensionList()
const page = useSettingsPageStore()
</script>

<template>
  <SettingsExtensions
    :entries="entries"
    :origins="origins"
    :safe-mode="safeMode"
    :expand="page.expand"
    @toggle="toggle"
    @setting="setting"
    @reload="reload"
    @trust="trust"
    @revoke-trust="revokeTrust"
    @restart="restart"
  />
</template>
