/**
 * Die Zähler über dem Raster und ihr Filter (U6, F14): je Status die Zahl der
 * Sessions, die zu Anbieter, Art und Konto passen; ein Klick zeigt nur Sessions mit
 * diesem Status, ein zweiter wieder alle. Ausgeblendete Kacheln bleiben im Raster,
 * damit ihre Terminals angehängt bleiben. Der Status ist derselbe wie im Menü „Filtern“
 * der Seitenleiste (app-rahmen/74, Entscheidung 18). Reine Funktionen; der Zustand steht
 * in `stores/session-filters.ts`, Fokus und DOM bleiben in `components/sessions/SessionOverview.vue`.
 */
import { sessionStatuses, type Session, type SessionStatus } from '../../../shared/session'
import { m } from '../composables/use-i18n'
import type { StatusChoice } from './session-identity'

interface StatusCount {
  status: SessionStatus
  /** Fehlt, solange der Stand nicht bekannt ist. */
  count: number | undefined
}

/**
 * Ob die Abfrage der Sessions gelang: Ohne sie fehlen bei allen Sessions Status
 * und Ort. Den Ort *App* kennt die App auch ohne Abfrage. `all`: alle Sessions,
 * auch archivierte; auch ihr Status zeigt, dass die Abfrage gelang.
 */
export function isStateKnown(all: readonly Session[] | undefined): boolean {
  if (!all) return false
  return !all.length || all.some((s) => s.status || (s.location && s.location !== 'app'))
}

/**
 * Je Status die Zahl der Sessions im Raster, die `matches` passen, ohne bekannten Stand
 * ohne Zahl. Die beendeten stehen hinter ihrem eigenen Knopf.
 */
export function statusCounts(
  all: readonly Session[] | undefined,
  inRaster: readonly Session[] | undefined,
  matches: (session: Session) => boolean = () => true
): StatusCount[] {
  const known = isStateKnown(all)
  const counted = inRaster?.filter(matches)
  return sessionStatuses
    .filter((status) => status !== 'ended')
    .map((status) => ({
      status,
      count: known ? counted?.filter((session) => session.status === status).length : undefined
    }))
}

/** Ohne Sessions oder bekannten Stand keine Zeile aus Nullen und Strichen (L7). */
export function countsShown(inRaster: readonly Session[] | undefined, counts: readonly StatusCount[]): boolean {
  return !!inRaster?.length && counts.every(({ count }) => count !== undefined)
}

/**
 * Ein Klick setzt genau diesen Status (Entscheidung 18), auch wenn das Menü mehrere hält;
 * nur ein Zähler, dessen Status allein gesetzt ist, hebt ihn wieder auf.
 */
export function pickedStatus(current: readonly StatusChoice[], status: SessionStatus): StatusChoice[] {
  return current.length === 1 && current[0] === status ? [] : [status]
}

/** Ausgeblendet vom Status; eine neue Session, deren Status noch fehlt, bleibt immer sichtbar. */
export function isFilteredOut(
  statuses: readonly StatusChoice[],
  session: { status?: SessionStatus | undefined }
): boolean {
  return !!statuses.length && !!session.status && !statuses.includes(session.status)
}

/** Ein Zähler ohne Sessions filtert nicht, außer er hebt seinen eigenen Filter auf. */
export function countDisabled(statuses: readonly StatusChoice[], { status, count }: StatusCount): boolean {
  return !count && !statuses.includes(status)
}

/** Der Tooltip eines Zählers; „braucht dich“ nennt das Kürzel zur nächsten wartenden Session. */
export function countTitle(status: SessionStatus, nextNeedsYou: string): string {
  const words = m().environment.view
  return status === 'needs-you' ? words.filterHintNext(nextNeedsYou) : words.filterHint
}

/** Esc im Raster hebt den Statusfilter auf (F14). Ohne ihn oder schon behandelt geht Esc weiter. */
export function clearsFilterOn(
  event: Pick<KeyboardEvent, 'key' | 'defaultPrevented'>,
  statuses: readonly StatusChoice[]
): boolean {
  return event.key === 'Escape' && !event.defaultPrevented && !!statuses.length
}
