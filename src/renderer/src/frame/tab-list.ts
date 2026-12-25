/**
 * Die Liste „Alle Tabs“ (app-rahmen/99, Plan `.scratch/app-rahmen/specs/tabs.md`, Entscheidung 11) als reine Logik:
 * welche Tabs die Suche trifft und wohin die Markierung mit ↑/↓ wandert. Die Liste selbst ist
 * `components/frame/TabAllList.vue`.
 */

/**
 * Die Tabs, deren Titel die Suche enthält, in der Folge der Leiste; ohne Rücksicht auf Groß und Klein in der
 * Sprache `locale`. Eine leere Suche trifft alle.
 */
export function tabHits<Row extends { title: string }>(rows: readonly Row[], query: string, locale: string): Row[] {
  const phrase = query.trim().toLocaleLowerCase(locale)
  return rows.filter(({ title }) => title.toLocaleLowerCase(locale).includes(phrase))
}

/** Die Markierung nach ↑ (`-1`) oder ↓ (`1`) unter `count` Treffern, im Kreis. */
export function cycleHit(at: number, step: -1 | 1, count: number): number {
  return count === 0 ? 0 : (at + step + count) % count
}
