/**
 * Das Filterfeld der Seite „Einstellungen“ (app-rahmen/84, Entscheidung 7; Critique Runde 2, F7): Es findet
 * Einstellungen nach der Beschriftung ihrer Zeile und springt zu Abschnitt und Zeile. Enter öffnet den ersten Treffer,
 * Pfeil runter springt in die Treffer, Esc leert erst den Filter. Reine Logik ohne Vue.
 */
import type { SettingsPageMessages } from '../../../shared/i18n/de/settings-page'
import { groupOf, type SectionId } from './settings-sections'

/** Eine Einstellung für den Filter: ihre Beschriftung, ihr Abschnitt und ihre Zeile (`data-setting`). */
export interface SettingEntry {
  label: string
  section: SectionId
  setting: string
  /** Die Kern-Erweiterung, die die Zeile mitbringt: Nur solange sie läuft, ist der Eintrag ein Treffer. */
  plugin?: string
}

/** Treffer: Beschriftung, Abschnitt oder Gruppe enthalten jedes Wort der Eingabe. */
export function matches(entries: readonly SettingEntry[], words: SettingsPageMessages, query: string): SettingEntry[] {
  const parts = query.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (!parts.length) return []
  return entries.filter((entry) => {
    const text = [entry.label, words.sections[entry.section], words.groups[groupOf(entry.section)]]
      .join(' ')
      .toLocaleLowerCase()
    return parts.every((part) => text.includes(part))
  })
}

/** Was eine Taste im Filterfeld tut; `undefined` lässt sie durch. */
type FilterKeyAction = 'pick-first' | 'into-hits' | 'clear'

export function filterKey(key: string, query: string, hits: number): FilterKeyAction | undefined {
  if (key === 'Escape') return query ? 'clear' : undefined
  if (!hits) return undefined
  if (key === 'Enter') return 'pick-first'
  if (key === 'ArrowDown') return 'into-hits'
  return undefined
}

/** In den Treffern: der nächste mit den Pfeilen; über dem ersten zurück ins Feld, am Ende bleibt es beim letzten. */
export function stepHit(index: number, key: 'ArrowDown' | 'ArrowUp', count: number): number | 'field' {
  const next = index + (key === 'ArrowDown' ? 1 : -1)
  return next < 0 ? 'field' : Math.min(next, count - 1)
}
