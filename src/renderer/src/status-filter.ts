/**
 * Die Zähler über dem Raster und ihr Filter (U6, F14): je Status die Zahl der
 * Sessions; ein Klick zeigt nur Sessions mit diesem Status, ein zweiter wieder
 * alle. Ausgeblendete Kacheln bleiben im Raster, damit ihre Terminals angehängt
 * bleiben. Der Filter gilt je Fenster. Reine Funktionen und ein Composable für
 * den Zustand; Fokus und DOM bleiben in `EnvironmentView.vue`.
 */
import { ref, watch, type Ref } from 'vue'
import { sessionStatuses, type Session, type SessionStatus } from '../../shared/session'
import { m } from './i18n'

export interface StatusCount {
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
 * Je Status die Zahl der Sessions im Raster, ohne bekannten Stand ohne Zahl.
 * Die beendeten stehen hinter ihrem eigenen Knopf.
 */
export function statusCounts(all: readonly Session[] | undefined, inRaster: readonly Session[] | undefined): StatusCount[] {
  const known = isStateKnown(all)
  return sessionStatuses.filter((status) => status !== 'ended').map((status) => ({
    status,
    count: known ? inRaster?.filter((session) => session.status === status).length : undefined
  }))
}

/** Ohne Sessions oder bekannten Stand keine Zeile aus Nullen und Strichen (L7). */
export function countsShown(inRaster: readonly Session[] | undefined, counts: readonly StatusCount[]): boolean {
  return !!inRaster?.length && counts.every(({ count }) => count !== undefined)
}

/** Ein Klick filtert nach dem Status, ein zweiter auf denselben hebt den Filter auf. */
export function toggledFilter(current: SessionStatus | undefined, status: SessionStatus): SessionStatus | undefined {
  return current === status ? undefined : status
}

/** Hat keine Session mehr den gefilterten Status, zeigt das Raster wieder alle. */
export function filterAfterCounts(
  current: SessionStatus | undefined,
  counts: readonly StatusCount[]
): SessionStatus | undefined {
  if (!current) return undefined
  return counts.find(({ status }) => status === current)?.count ? current : undefined
}

/** Ausgeblendet; eine neue Session, deren Status noch fehlt, bleibt immer sichtbar. */
export function isFilteredOut(filter: SessionStatus | undefined, session: { status?: SessionStatus | undefined }): boolean {
  return !!filter && !!session.status && session.status !== filter
}

/** Ein Zähler ohne Sessions filtert nicht, außer er hebt seinen eigenen Filter auf. */
export function countDisabled(filter: SessionStatus | undefined, { status, count }: StatusCount): boolean {
  return !count && filter !== status
}

/** Der Tooltip eines Zählers; „braucht dich“ nennt das Kürzel zur nächsten wartenden Session. */
export function countTitle(status: SessionStatus, nextNeedsYou: string): string {
  const words = m().environment.view
  return status === 'needs-you' ? words.filterHintNext(nextNeedsYou) : words.filterHint
}

/** Esc im Raster hebt einen Filter auf (F14). Ohne Filter oder schon behandelt geht Esc weiter. */
export function clearsFilterOn(event: Pick<KeyboardEvent, 'key' | 'defaultPrevented'>, filter: SessionStatus | undefined): boolean {
  return event.key === 'Escape' && !event.defaultPrevented && !!filter
}

/**
 * Der Filter eines Fensters zu den Zählern `counts`. Er hebt sich selbst auf,
 * sobald keine Session mehr seinen Status hat.
 */
export function useStatusFilter(counts: () => readonly StatusCount[]): {
  filter: Ref<SessionStatus | undefined>
  toggle: (status: SessionStatus) => void
  clear: () => SessionStatus | undefined
  filteredOut: (session: { status?: SessionStatus | undefined }) => boolean
} {
  const filter = ref<SessionStatus>()
  watch(counts, (latest) => {
    filter.value = filterAfterCounts(filter.value, latest)
  })
  return {
    filter,
    toggle: (status) => {
      filter.value = toggledFilter(filter.value, status)
    },
    /** Hebt den Filter auf und sagt, welcher es war. */
    clear: () => {
      const before = filter.value
      filter.value = undefined
      return before
    },
    filteredOut: (session) => isFilteredOut(filter.value, session)
  }
}
