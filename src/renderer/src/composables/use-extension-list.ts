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
import { nameIn } from '../../../shared/plugins/define'
import { settingChange, type SettingKey, type SettingValue } from '../../../shared/settings'
import { api } from '../app/api'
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
import { currentLanguage } from './use-i18n'
import { usePluginStates } from './use-plugin-states'

interface ExtensionList {
  entries: ComputedRef<ExtensionEntry[]>
  /** Die Orte mit eigenem Abschnitt: eingebaut, für alle Ordner, aus diesem Ordner (Q16). */
  origins: readonly ExtensionOrigin[]
  /**
   * Schaltet ohne Neustart. Vor dem Abschalten fragen in jedem Fenster Felder mit Dateien ihrer Inhaltsarten und
   * Ungespeichertem wie beim Schließen einer geänderten Datei, dann ihre laufende Arbeit wie beim Beenden
   * (`app.mayDisablePlugin`); nach „Abbrechen“ bleibt sie an (erweiterungen/08). Fertig, wenn entschieden.
   */
  toggle(id: string, on: boolean): Promise<void>
  /** Ein Wert, der nicht zum Schema passt, wird nicht gespeichert; das Feld zeigt danach wieder, was gilt. */
  setting(id: string, key: string, value: boolean | string | number): void
  /** „Vertrauen…“: stellt die Vertrauensfrage für den Ordner (erweiterungen/11). */
  trust(): void
  /** „Vertrauen zurücknehmen“: Die Erweiterungen des Ordners hören auf. */
  revokeTrust(): Promise<void>
  /** Abgesicherter Start (erweiterungen/12, Q23): Von Nutzern läuft nichts. */
  safeMode: ComputedRef<boolean>
  /** „Normal neu starten“: mit Erweiterungen, über die Rückfrage zum Beenden. */
  restart(): void
  /** „Neu laden“ im Entwicklermodus (erweiterungen/13): Liste neu, das Bündel lädt beim nächsten Gebrauch frisch. */
  reload(id: string): void
}

export function useExtensionList(): ExtensionList {
  const settings = useSettingsStore()
  const { states, failures, running, setEnabled } = usePluginStates()
  const users = useUserExtensionsStore()
  const trusts = useExtensionTrustStore()
  const capabilities = useCapabilitiesStore()
  const register = usePluginRegisterStore()
  /** Wessen Endungen eine frühere laufende schon zeigt (erweiterungen/24: die frühere unter den laufenden gilt). */
  const conflicts = computed(() => paneKindConflicts(register.plugins.filter(({ id }) => running.value.has(id))))
  void usePluginFailuresStore().load()
  void users.load()
  void users.loadMode()
  return {
    // Wer bei einer Fähigkeit hinter einer früheren steht, zeigt „steht zurück“ (erweiterungen/26).
    entries: computed(() =>
      [
        ...coreEntries(corePlugins, states.value, settings.values, currentLanguage(), failures.value),
        ...users.entries(currentLanguage())
      ].map((entry) => withEndingsTaken(withStandingBy(entry, capabilities.standingBy), conflicts.value))
    ),
    origins: EXTENSION_ORIGINS,
    async toggle(id, on) {
      // Schlug ihr Start fehl, versucht es erst Aus, dann Ein im Hauptprozess neu (`switchMainPlugins`).
      if (on && failures.value.has(id)) setEnabled(id, false)
      if (on) return setEnabled(id, true)
      // Erst nach den Antworten aller Fenster und nur, solange sie noch läuft.
      if ((await api.app.mayDisablePlugin({ id })) && running.value.has(id)) setEnabled(id, false)
    },
    setting(id, key, value) {
      if (users.list.some((one) => one.id === id)) return void users.setSetting(id, key, value)
      const plugin = corePlugins.find((one) => one.id === id)
      const change = plugin && settingChange(nameIn(plugin, key), value)
      if (change) settings.set(change.key as SettingKey, change.value as SettingValue<SettingKey>)
    },
    trust: () => trusts.ask(),
    revokeTrust: () => trusts.revoke(),
    safeMode: computed(() => users.safeMode),
    restart: () => void users.restart(false),
    reload: (id) => void users.reload(id)
  }
}
