/**
 * Die Aufbewahrung der Lokalen Historie als Formular (app-rahmen/75, Entscheidung 21): im
 * Dialog „Lokale Historie“ und auf der Seite Einstellungen. Reine Logik ohne Vue: Beide
 * folgen einem anderswo geänderten `markdownHistory`, solange sie keine ungespeicherte
 * Eingabe haben.
 */
import type { SettingValue } from '../../../shared/settings'

type HistoryPolicy = SettingValue<'markdownHistory'>

const samePolicy = (a: HistoryPolicy, b: HistoryPolicy): boolean =>
  a.enabled === b.enabled && a.days === b.days && a.perFile === b.perFile && a.mib === b.mib

/**
 * Was das Formular zeigt, wenn sich der gespeicherte Stand ändert: Gleicht die Eingabe dem
 * zuletzt übernommenen Stand (`synced`), den neuen; sonst bleibt die Eingabe.
 */
export function followedPolicy(draft: HistoryPolicy, synced: HistoryPolicy, stored: HistoryPolicy): HistoryPolicy {
  return samePolicy(draft, synced) ? { ...stored } : draft
}
