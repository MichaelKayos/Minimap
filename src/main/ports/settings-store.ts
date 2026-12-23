import type { SettingChange, SettingKey, SettingValues } from '../../shared/settings'

type Failure = { reason: 'io' | 'corrupt' | 'unsupported-version' }
type Saved = Failure | undefined

/** Ein bereits geladener Stand genügt für den synchronen Sprach- und Menüstart.
 * Jede Änderung gilt genau einem Schlüssel. Erst nach Bestätigung folgt die nächste. */
export interface SettingsStore {
  load(): { values: SettingValues; invalid: readonly SettingKey[] } | Failure
  save(change: SettingChange): Saved | Promise<Saved>
}
