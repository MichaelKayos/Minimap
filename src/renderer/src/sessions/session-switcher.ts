import { sessionRank, sessionStatuses, unknownRank, type Session, type SessionStatus } from '../../../shared/session'
import { isComplete, type Build } from './start-steps'
import { canOpen } from './session-facts'
import type { SessionId } from '../../../shared/brands'

/**
 * Dieselbe Reihenfolge wie im Raster und in den Zählern (app-rahmen/21, F5),
 * aus `sessionRank`. Ohne bekannten Status steht eine Session nach `unknownRank`,
 * vor den beendeten, wie im Raster.
 */
const statusOrder: readonly (SessionStatus | undefined)[] = [
  ...sessionStatuses.map((status) => ({ status, rank: sessionRank[status] })),
  { status: undefined, rank: unknownRank }
]
  .sort((a, b) => a.rank - b.rank)
  .map(({ status }) => status)

interface SwitcherGroup {
  status: SessionStatus | undefined
  sessions: Session[]
}

/** Was der Umschalter anbietet: nicht archiviert, Ort bekannt und öffenbar. */
export function availableSessions(sessions: readonly Session[]): Session[] {
  return sessions.filter((session) => !session.archived && session.location !== 'nowhere' && canOpen(session))
}

/** Nach Status gruppiert in der Reihenfolge von `statusOrder`; leere Gruppen fehlen. */
export function groupByStatus(sessions: readonly Session[]): SwitcherGroup[] {
  return statusOrder.flatMap((status) => {
    const group = sessions.filter((session) => session.status === status)
    return group.length ? [{ status, sessions: group }] : []
  })
}

/** Die Sessions aller Gruppen hintereinander, ohne die aktive. */
export function othersOf(groups: readonly SwitcherGroup[], activeId: string | undefined): Session[] {
  return groups.flatMap(({ sessions }) => sessions).filter(({ id }) => id !== activeId)
}

/**
 * Eine neue Session, die noch startet, steht nicht kurz mit „unbekannt“ oben
 * rechts (T7). `build` ist ihr Start, `newSessionRunning`: Es läuft gerade ein Start.
 */
export function startsFresh(
  session: Pick<Session, 'status'>,
  build: Build | undefined,
  newSessionRunning: boolean
): boolean {
  if (build?.fresh) return !isComplete(build) || !session.status
  // Die Erkennung kann sie finden, bevor der Start ihre ID kennt, und sie
  // schon im Hintergrund anhängen.
  return newSessionRunning && !session.status
}

/**
 * Was die Zahl am Knopf sagt (F24): die wartenden Sessions, die kein Chip
 * daneben zeigt, amber; sonst wie viele es gibt. `chips` ist, wie viele Chips
 * bei dieser Breite stehen.
 */
export function badgeFor(
  chips: number,
  state: { shortcuts: readonly Pick<Session, 'status'>[]; waiting: number; available: number },
  needsYou: (count: number) => string
): { attention: boolean; text: string } {
  const shown = state.shortcuts.slice(0, chips).filter(({ status }) => status === 'needs-you').length
  const rest = state.waiting - shown
  if (!rest) return { attention: false, text: String(state.available) }
  const words = needsYou(rest)
  return { attention: true, text: shown ? `+${words}` : words }
}

/** „Name · Status · Nebenan geöffnet“ für Schnellziele. */
export function shortcutLabel(name: string, status: string, isBeside: boolean, besideLabel: string): string {
  return [name, status, isBeside && besideLabel].filter(Boolean).join(' · ')
}

/** Was am Ende eines Eintrags steht: „Aktuell“, „Nebenan geöffnet“ oder (`undefined`) ein Pfeil. */
export function openMarker(
  sessionId: SessionId,
  activeId: string | undefined,
  besideId: string | undefined
): 'current' | 'beside' | undefined {
  if (sessionId === activeId) return 'current'
  return sessionId === besideId ? 'beside' : undefined
}

/** Der Anfang eines Gruppennamens groß. */
export function capitalized(label: string): string {
  return label ? label[0]!.toUpperCase() + label.slice(1) : label
}

/**
 * Welche Zeile eine Taste in der Liste ansteuert, oder `undefined`. `current`
 * ist die Zeile mit dem Fokus (`-1`: keine). Pfeile laufen im Kreis.
 */
export function rowAfterKey(key: string, current: number, count: number): number | undefined {
  if (!count) return undefined
  switch (key) {
    case 'Home':
      return 0
    case 'End':
      return count - 1
    case 'ArrowDown':
      return (current + 1) % count
    case 'ArrowUp':
      return (current < 0 ? count - 1 : current + count - 1) % count
    default:
      return undefined
  }
}
