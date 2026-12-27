/**
 * Was der Kern einem Hinweis an einem Ticket gibt (`ticketHints`, erweiterungen/26, Entscheidung 7): eine allgemeine
 * Beschreibung statt einer Prop nach Maß einer Erweiterung. Pfad wie im Hauptordner, die gezeigte Fassung als
 * absoluter Pfad, Bereich, Nummer und der Ort (`board`, `details`, `copy`). Eine Erweiterung leitet daraus selbst ab,
 * was sie zeigt; die Worktrees etwa die Wurzel der gezeigten Fassung (`shownRoot`).
 *
 * Ohne Node und Vue.
 */
import { ticketLocation } from './markdown'

export interface TicketRef {
  /** Relativ zur Umgebung, wie im Hauptordner, mit `/`. */
  readonly path: string
  /** Absolut: die gezeigte Fassung, `<Wurzel>/<path>` (Hauptordner oder Worktree). */
  readonly shown: string
  readonly feature: string
  readonly number: string
  readonly place: 'board' | 'details' | 'copy'
}

/** Ohne Trennzeichen am Ende, damit `shown` genau einmal `/` vor `path` hat. */
const trimmed = (root: string): string => root.replace(/[\\/]+$/, '')

/** Der Verweis auf das Ticket `path`, dessen gezeigte Fassung unter `root` liegt. */
export function ticketRef(path: string, root: string, place: TicketRef['place']): TicketRef {
  const location = ticketLocation(path)
  return {
    path,
    shown: `${trimmed(root)}/${path}`,
    feature: location?.feature ?? '',
    number: location?.number ?? '',
    place
  }
}

/** Die Wurzel der gezeigten Fassung: `shown` ohne `/<path>` am Ende. */
export const shownRoot = (ref: Pick<TicketRef, 'path' | 'shown'>): string =>
  ref.shown.slice(0, ref.shown.length - ref.path.length - 1)
