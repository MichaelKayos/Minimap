/**
 * Die Liste der Erweiterungen auf der Seite Einstellungen (erweiterungen/07, Q11, Q18): die Einträge der
 * Kern-Erweiterungen mit Zustand und Einstellungen (`coreEntries`), der Schalter ohne Neustart (`usePluginStates`)
 * und das Speichern einer Einstellung: nur ein Wert nach dem Schema (`settingChange`), app-weit in den Nutzerdaten
 * wie jede Einstellung. Dazu die Nutzer-Erweiterungen aus Nutzerdaten und Ordner (erweiterungen/10, Store
 * `user-extensions`): gelesen, sobald die Liste erscheint; ihre Einstellungen speichert die API v1 nach dem Manifest.
 * Vertrauen erfragen und zurücknehmen geht an den Store `extension-trust` (erweiterungen/11), der abgesicherte Start
 * und „Normal neu starten“ an den Store `user-extensions` (erweiterungen/12). Eine, die bei einer Fähigkeit hinter
 * einer früheren steht, zeigt „steht zurück“ (erweiterungen/26, Store `capabilities`); eine, deren Endungen eine
 * frühere laufende schon zeigt, nennt sie („.count vergeben“, erweiterungen/24).
 */
import { computed, type ComputedRef } from 'vue'
import { corePlugins } from '../../../shared/plugins'
import { paneKindConflicts } from '../../../shared/plugins/registry'
import type { ExtensionPlace } from '../../../shared/extension-api/discover'
import { nameIn } from '../../../shared/plugins/define'
import { settingChange, type SettingValue, type WindowSettingKey } from '../../../shared/settings'
import { coreEntries } from '../extensions/core-entries'
import {
  EXTENSION_ORIGINS,
  withEndingsTaken,
  withStandingBy,
  type ExtensionEntry,
  type ExtensionOrigin
} from '../extensions/extension-view'
import { useCapabilitiesStore } from '../stores/capabilities'
import { useExtensionTrustStore } from '../stores/extension-trust'
import { usePluginRegisterStore } from '../stores/plugin-register'
import { usePluginFailuresStore } from '../stores/plugin-failures'
import { useSettingsStore } from '../stores/settings'
import { useUserExtensionsStore } from '../stores/user-extensions'
import { useWindowReloadStore } from '../stores/window-reload'
import { currentLanguage } from './use-i18n'
import { usePluginStates } from './use-plugin-states'

interface ExtensionList {
  entries: ComputedRef<ExtensionEntry[]>
  /** Die Orte mit eigenem Abschnitt: eingebaut, für alle Ordner, aus diesem Ordner (Q16). */
  origins: readonly ExtensionOrigin[]
  /**
   * Schaltet ohne Neustart. Vor dem Abschalten fragen in jedem Fenster Felder mit Dateien ihrer Inhaltsarten und
   * Ungespeichertem wie beim Schließen einer geänderten Datei, dann ihre laufende Arbeit wie beim Beenden
   * (`app.switchPlugin`); nach „Abbrechen“ bleibt sie an (erweiterungen/08). Fertig, wenn entschieden.
   */
  toggle(id: string, on: boolean): Promise<void>
  /** Ein Wert, der nicht zum Schema passt, wird nicht gespeichert; das Feld zeigt danach wieder, was gilt. */
  setting(id: string, key: string, value: boolean | string | number): void
  /** „Vertrauen…“: stellt die Vertrauensfrage für den Ordner oder die Nutzerdaten (erweiterungen/11, 97). */
  trust(place: ExtensionPlace): void
  /** „Vertrauen zurücknehmen“: fragt nach Ungespeichertem und lädt das Fenster neu, für die Nutzerdaten jedes (erweiterungen/96, 97). */
  revokeTrust(place: ExtensionPlace): Promise<void>
  /** Abgesicherter Start (erweiterungen/12, Q23): Von Nutzern läuft nichts. */
  safeMode: ComputedRef<boolean>
  /** „Normal neu starten“: mit Erweiterungen, über die Rückfrage zum Beenden. */
  restart(): void
  /** „Neu laden“ im Entwicklermodus (erweiterungen/13): Liste neu, das Bündel lädt beim nächsten Gebrauch frisch. */
  reload(id: string): void
  /** „Fenster neu laden“ an einer, die aus ist, deren Code dieses Fenster aber geladen hat (erweiterungen/96). */
  reloadWindow(): void
}

export function useExtensionList(): ExtensionList {
  const settings = useSettingsStore()
  const { states, failures, running } = usePluginStates()
  const users = useUserExtensionsStore()
  const trusts = useExtensionTrustStore()
  const capabilities = useCapabilitiesStore()
  const register = usePluginRegisterStore()
  /** Wessen Endungen eine frühere laufende schon zeigt (erweiterungen/24: die frühere unter den laufenden gilt). */
  const conflicts = computed(() => paneKindConflicts(register.plugins.filter(({ id }) => running.value.has(id))))
  const core = usePluginFailuresStore()
  core.follow()
  void core.load()
  void users.load()
  void users.loadMode()
  return {
    // Wer bei einer Fähigkeit hinter einer früheren steht, zeigt „steht zurück“ (erweiterungen/26).
    entries: computed(() =>
      [
        ...coreEntries(corePlugins, states.value, settings.values, currentLanguage(), failures.value, core.lifecycle),
        ...users.entries(currentLanguage())
      ].map((entry) => withEndingsTaken(withStandingBy(entry, capabilities.standingBy), conflicts.value))
    ),
    origins: EXTENSION_ORIGINS,
    toggle: register.setEnabled,
    setting(id, key, value) {
      if (users.list.some((one) => one.id === id)) return void users.setSetting(id, key, value)
      const plugin = corePlugins.find((one) => one.id === id)
      const change = plugin && settingChange(nameIn(plugin, key), value)
      if (change) settings.set(change.key as WindowSettingKey, change.value as SettingValue<WindowSettingKey>)
    },
    trust: (place) => trusts.ask(place),
    revokeTrust: (place) => trusts.revoke(place),
    safeMode: computed(() => users.safeMode),
    restart: () => void users.restart(false),
    reload: (id) => void users.reload(id),
    reloadWindow: () => void useWindowReloadStore().reload()
  }
}
