/**
 * Die Einstellungen der App im Hauptprozess (app-rahmen/50): der einzige Schreiber
 * von `userData/settings.json`. Welche es gibt, mit Schema und Vorgabe, sagt die
 * Liste `SETTINGS` (`src/shared/settings.ts`). Gilt für alle Fenster und bleibt
 * über einen Neustart; jede Änderung geht als `settings.changed` an alle Fenster.
 */
import { settings as settingsContract } from '../../shared/contract/settings'
import {
  readSettings,
  settingDefaults,
  type SettingChange,
  type SettingKey,
  type SettingValue,
  type SettingValues
} from '../../shared/settings'
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Broadcast } from '../page/publish'
import type { Logger } from '../ports/logger'

/** Zwei Werte einer Einstellung sind gleich, wenn sie als JSON gleich sind (Listen, Objekte je Ordner). */
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Die Einstellungen, einmal im Zusammenbau angelegt. Sie lesen die Datei erst, wenn jemand fragt. */
export function createSettings({
  appData,
  broadcast,
  log
}: {
  appData: AppData
  broadcast: Broadcast
  log: Pick<Logger, 'error' | 'info'>
}) {
  let current: SettingValues | undefined
  const listeners = new Set<(key: SettingKey) => void>()

  /** Liest die Datei einmal; ein Wert außerhalb des Schemas gilt als Vorgabe und steht im Protokoll. */
  function values(): SettingValues {
    if (current) return current
    try {
      const read = readSettings(asObject(appData.read(APP_FILES.settings)))
      if (read.invalid.length > 0) log.info('settings.invalid', { keys: read.invalid })
      current = read.values
    } catch (error) {
      log.error('settings.read', error)
      current = settingDefaults()
    }
    return current
  }

  /** Alle Einstellungen, für ein Fenster. */
  function all(): SettingValues {
    return { ...values() }
  }

  function get<K extends SettingKey>(key: K): SettingValue<K> {
    return values()[key]
  }

  /**
   * Merkt eine Änderung, schreibt sie und sagt es allen Fenstern. Die übrigen
   * Schlüssel der Datei bleiben. Wer sich mit `onSet` anmeldet, hört jedes Setzen,
   * auch ohne Änderung (das Häkchen im Menü hat Electron beim Klick schon umgelegt).
   */
  function change(next: SettingChange): void {
    // Beim Beenden melden mehrere Fenster gleichzeitig ihren letzten Besuch.
    if (next.key === 'projectVisits') {
      const visits = { ...values().projectVisits }
      for (const [path, time] of Object.entries(next.value)) visits[path] = Math.max(visits[path] ?? 0, time)
      next = { key: next.key, value: visits }
    }
    const changed = !same(values()[next.key], next.value)
    current = { ...values(), [next.key]: next.value }
    if (changed) {
      try {
        appData.setKey(APP_FILES.settings, next.key, next.value)
      } catch (error) {
        // Bis zum Beenden gilt die Wahl trotzdem.
        log.error('settings.write', error)
      }
    }
    for (const listener of [...listeners]) listener(next.key)
    if (changed) broadcast(settingsContract.changed, next)
  }

  function set<K extends SettingKey>(key: K, value: SettingValue<K>): void {
    change({ key, value } as SettingChange)
  }

  /** Hört jedes `set`, mit dem Schlüssel. Gibt das Abmelden zurück. */
  function onSet(listener: (key: SettingKey) => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  return { all, get, set, change, onSet }
}

/** Die Einstellungen, wie `createSettings` sie anlegt. */
export type Settings = ReturnType<typeof createSettings>
