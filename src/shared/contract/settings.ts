/**
 * Vertrag für die Einstellungen der App (app-rahmen/50): alle lesen, eine setzen,
 * eine Änderung an alle Fenster. Die Schemas kommen aus der Liste `SETTINGS`; ein
 * neuer Schlüssel dort steht ohne weitere Zeile auch hier.
 */
import * as v from 'valibot'
import { SETTING_KEYS, SETTINGS, settingsSchema, type SettingChange } from '../settings'
import { event, message, none, request } from './define'

/**
 * Schlüssel und Wert nach dem Schema des Schlüssels. Aus der Liste gebaut, darum
 * ohne `schemaOf`: Der Typ `SettingChange` entsteht aus denselben Schemas, und
 * `tests/unit/shared/contract/settings.test.ts` prüft jeden Schlüssel.
 */
const settingChange = v.variant(
  'key',
  SETTING_KEYS.map((key) => v.object({ key: v.literal(key), value: SETTINGS[key] }))
) as unknown as v.GenericSchema<SettingChange, SettingChange>

export const settings = {
  /** Alle Einstellungen; was nicht gesetzt ist, mit Vorgabe. */
  all: request('settings.all', { in: none, out: settingsSchema, reads: true }),
  /** Der Nutzer hat eine Einstellung geändert. */
  set: message('settings.set', { in: settingChange }),
  /** Eine Einstellung hat sich geändert, auch in einem anderen Fenster oder im Menü. Geht an alle Fenster. */
  changed: event('settings.changed', settingChange, { role: 'state' })
}
