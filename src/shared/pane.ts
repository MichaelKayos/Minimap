/**
 * Die ID eines Feldes im Hauptbereich (app-rahmen/37, Begriff **Feld** in `GLOSSARY.md`).
 * Jedes Feld behält seine ID, solange es lebt. Daran hängen Vorschau- und
 * Canvas-Slot im Hauptprozess, die Rückfragen und der Fokus. Die Oberfläche
 * vergibt sie fortlaufend: `p1`, `p2`, …; eine neue ID hat eine höhere Nummer
 * als alle davor im selben Fenster.
 */
export type PaneId = string

/** So sieht eine Feld-ID aus. Der Hauptprozess nimmt nichts anderes an. */
export const PANE_ID = /^p[1-9]\d{0,8}$/

/** Die längste Feld-ID nach `PANE_ID`. */
export const MAX_PANE_ID = 10

/** Die Feld-ID mit der Nummer `n`. */
export const paneIdOf = (n: number): PaneId => `p${n}`

/** Die Nummer einer Feld-ID: Ein später entstandenes Feld hat eine höhere. */
export const paneNumber = (id: PaneId): number => Number(id.slice(1))

/** Ordnet Feld-IDs nach ihrem Entstehen, das älteste zuerst. */
export const byAge = (a: PaneId, b: PaneId): number => paneNumber(a) - paneNumber(b)

/** Welche Felder ein Weg verlässt: einzelne oder alle (`'all'`), etwa zurück ins Raster. */
export type PaneScope = 'all' | readonly PaneId[]

/** Die Felder im Bereich `scope`; bei `'all'` alle aus `registered`. Das älteste zuerst. */
export function inScope(registered: Iterable<PaneId>, scope: PaneScope): PaneId[] {
  return (scope === 'all' ? [...registered] : [...scope]).toSorted(byAge)
}
