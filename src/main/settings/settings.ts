/**
 * Die Einstellungen der App im Hauptprozess (app-rahmen/50): der einzige Schreiber
 * der gespeicherten Einstellungen. Welche es gibt, mit Schema und Vorgabe, sagt die
 * Liste `SETTINGS` (`src/shared/settings.ts`). Gilt für alle Fenster und bleibt
 * über einen Neustart; jede Änderung geht als `settings.changed` an alle Fenster.
 */
import { settings as settingsContract } from '../../shared/contract/settings'
import {
  settingDefaults,
  type SettingChange,
  type SettingKey,
  type SettingValue,
  type SettingValues
} from '../../shared/settings'
import type { SettingsStore } from '../ports/settings-store'
import { settingsWrites } from './writes'
import type { Broadcast } from '../page/publish'
import type { Logger } from '../ports/logger'

/** Zwei Werte einer Einstellung sind gleich, wenn sie als JSON gleich sind (Listen, Objekte je Ordner). */
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Die Einstellungen, einmal im Zusammenbau angelegt. Sie lesen den Stand erst, wenn jemand fragt. */
export function createSettings({
  store,
  broadcast,
  log
}: {
  store: SettingsStore
  broadcast: Broadcast
  log: Pick<Logger, 'error' | 'info'>
}) {
  const writes = settingsWrites(store, log)
  let current: SettingValues | undefined
  const listeners = new Set<(key: SettingKey) => void>()

  /** Liest den Stand einmal; ein Wert außerhalb des Schemas gilt als Vorgabe und steht im Protokoll. */
  function values(): SettingValues {
    if (current) return current
    const read = store.load()
    if ('reason' in read) {
      log.error('settings.read', read.reason)
      current = settingDefaults()
    } else {
      if (read.invalid.length > 0) log.info('settings.invalid', { keys: read.invalid })
      current = read.values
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
    const changed = !same(values()[next.key], next.value)
    current = { ...values(), [next.key]: next.value }
    if (changed) writes.write(next)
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

  return { all, get, set, change, onSet, shutdown: writes.shutdown }
}

/** Die Einstellungen, wie `createSettings` sie anlegt. */
export type Settings = Omit<ReturnType<typeof createSettings>, 'shutdown'>
