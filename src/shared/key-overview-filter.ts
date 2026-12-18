/**
 * Der Filter der Übersicht der Tastenkürzel (hotkeys-anzeigen/02): findet nach
 * Aktion, Ort, Bereich und Taste (auch nach ihrem Namen), ohne Groß- und Kleinschreibung. Er sagt, wo der
 * Treffer steht, damit der Dialog (hotkeys-anzeigen/03) ihn markieren kann, ohne
 * selbst zu suchen.
 */
import type { OverviewArea, OverviewRow } from './key-overview'

/** Die Stelle eines Treffers im Text: `text.slice(start, end)`. */
export interface TextRange {
  start: number
  end: number
}

export interface FoundRow extends OverviewRow {
  found: {
    action?: TextRange
    where?: TextRange
    /** Die Stellen in `keys`, deren Beschriftung passt. */
    keys: readonly number[]
  }
}

export interface FoundArea extends Omit<OverviewArea, 'rows'> {
  /** Der Suchtext steht in der Überschrift: Dann gehört der ganze Bereich dazu. */
  titleFound?: TextRange
  rows: readonly FoundRow[]
}

function rangeIn(text: string, query: string): TextRange | undefined {
  const start = text.toLowerCase().indexOf(query)
  return start < 0 ? undefined : { start, end: start + query.length }
}

const compact = (text: string): string => text.toLowerCase().replace(/\s+/g, '')

function findInRow(row: OverviewRow, query: string): FoundRow['found'] {
  const action = rangeIn(row.action, query)
  const where = row.where === undefined ? undefined : rangeIn(row.where, query)
  const keyQuery = compact(query)
  // Auch nach dem Namen der Taste: „pfeil links“ findet „←“, „home“ findet „Pos1“.
  const keys = row.keys.flatMap((key, index) =>
    [key, row.keyNames[index] ?? ''].some((text) => compact(text).includes(keyQuery)) ? [index] : []
  )
  return { ...(action && { action }), ...(where && { where }), keys }
}

const hasHit = ({ action, where, keys }: FoundRow['found']): boolean => !!action || !!where || keys.length > 0

/**
 * Die Bereiche mit den Zeilen, die zum Suchtext passen; leere Bereiche fallen weg.
 * Leerer Suchtext: alles, ohne Treffer. Text sucht in Aktion, Ort und Überschrift;
 * Tasten ohne Leerzeichen („cmd + k“ findet „Cmd+K“).
 */
export function filterOverview(areas: readonly OverviewArea[], query: string): FoundArea[] {
  const text = query.trim().toLowerCase()
  if (text === '')
    return areas.map((area) => ({ ...area, rows: area.rows.map((row) => ({ ...row, found: { keys: [] } })) }))
  return areas.flatMap((area) => {
    const titleFound = rangeIn(area.title, text)
    const rows = area.rows
      .map((row) => ({ ...row, found: findInRow(row, text) }))
      .filter((row) => titleFound || hasHit(row.found))
    if (rows.length === 0) return []
    return [{ ...area, rows, ...(titleFound && { titleFound }) }]
  })
}
