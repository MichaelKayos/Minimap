/**
 * Was Konflikte und Vorschläge im Editor teilen (M15, Tickets 55 und 61): die Bezeichnung eines
 * Eintrags und der Fokus nach einer Entscheidung.
 */
import type { WorkContext } from '../../../shared/work-contexts/model'

type Entry = WorkContext['entries'][number]

/** Die Wörter des Editors, die eine Bezeichnung braucht. */
interface EditorWords {
  sections: Record<string, string | undefined>
  entry: (section: string, index: number) => string
}

/** Abschnitt (Name aus dem Katalog, sonst sein Schlüssel) und Stelle des Eintrags darin; ohne Eintrag nur der Abschnitt. */
export function entryLabel(
  entries: readonly Entry[],
  entry: Entry | undefined,
  key: string,
  words: EditorWords
): string {
  const section = words.sections[key] ?? key
  if (!entry) return section
  return words.entry(section, entries.filter((item) => item.section === entry.section).indexOf(entry) + 1)
}

/** Der Prüfschritt an Stelle `at`, nach der letzten Entscheidung der letzte davor. */
export const nearest = <T>(items: readonly T[], at: number): T | undefined =>
  items[Math.min(Math.max(at, 0), items.length - 1)]

/** Fokus auf das erste passende Element unter `root`; sagt, ob es eines gab. */
export function focusIn(root: ParentNode | null | undefined, selector: string): boolean {
  const target = root?.querySelector<HTMLElement>(selector)
  target?.focus()
  return !!target
}

/** Ohne weiteren Prüfschritt: die Überschrift der Seite, wie beim Öffnen des Stands. */
export function focusHeading(page: Element | null | undefined): void {
  const heading = page?.querySelector<HTMLElement>('h1')
  if (!heading) return
  heading.tabIndex = -1
  heading.focus({ preventScroll: true })
}
