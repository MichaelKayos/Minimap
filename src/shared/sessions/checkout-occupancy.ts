import type { Session } from '../session'
import { containsPath, sameFolder, type PathPlatform } from '../path-containment'

export type Occupancy = false | 'blocked' | { ids: string[]; labels: string[] }

type Activity = Pick<Session, 'id' | 'cwd' | 'worktree' | 'location' | 'title' | 'status' | 'lastActivity'> & {
  lastMessageAt?: number | undefined
  resuming: boolean
  stopping: boolean
}
/** Sessions früherer Läufe und seit wann ihr Schritt abgeschlossen ist (`settledSessions`, workflows/74). */
type SettledSessions = ReadonlyMap<string, number>

/**
 * Sie ruht, und seit dem Ende ihres Schritts sprach in ihr niemand: Sonst schrieb ein Mensch hinein. Die Änderungszeit der
 * Datei zählt nur, wenn die des letzten Beitrags fehlt: Claude Code fasst eine ruhende Session nach drei Minuten von
 * selbst zusammen (`away_summary`).
 */
function restsSince(item: Activity, settled: SettledSessions | undefined) {
  const at = settled?.get(item.id)
  if (at === undefined || item.status !== 'free' || item.resuming || item.stopping) return false
  return (item.lastMessageAt ?? item.lastActivity) <= at
}

/**
 * Unklare Übergänge sind nicht überstimmbar. Ausgenommen sind nur die eigene Wiederverwendung und, wenn der Aufrufer
 * `settled` nennt, die ruhenden Sessions abgeschlossener Läufe.
 */
export function terminalOccupancy(
  platform: PathPlatform,
  path: string,
  rows: Activity[],
  starting: boolean,
  reuse?: string,
  settled?: SettledSessions
): Occupancy {
  if (starting) return 'blocked'
  const present = rows.filter(
    (item) =>
      item.id !== reuse &&
      (item.worktree ? sameFolder(item.worktree, path, platform) : containsPath(path, item.cwd, platform)) &&
      (item.location !== 'nowhere' || item.resuming) &&
      !(item.location && restsSince(item, settled))
  )
  if (present.some((item) => !item.location || item.stopping || item.resuming)) return 'blocked'
  if (!present.length) return false
  return {
    ids: present.map((item) => item.id),
    labels: present.map(({ id, title }) => (title ? `${title} (${id})` : id))
  }
}

/** Die Zustimmung umfasst nur die tatsächlich angezeigten Schreiber. */
export function coveredByConsent(previous: Occupancy, current: Occupancy) {
  if (!current) return true
  if (!previous || previous === 'blocked' || current === 'blocked') return false
  return current.ids.every((id) => previous.ids.includes(id))
}
