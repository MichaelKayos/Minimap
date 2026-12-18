import type { Session } from '../session'
import { containsPath, sameFolder, type PathPlatform } from '../path-containment'

export type Occupancy = false | 'blocked' | { ids: string[]; labels: string[] }

type Activity = Pick<Session, 'id' | 'cwd' | 'worktree' | 'location' | 'title'> & {
  resuming: boolean
  stopping: boolean
}

/** Unklare Übergänge sind nicht überstimmbar. Nur die eigene Wiederverwendung ist ausgenommen. */
export function terminalOccupancy(
  platform: PathPlatform,
  path: string,
  rows: Activity[],
  starting: boolean,
  reuse?: string
): Occupancy {
  if (starting) return 'blocked'
  const present = rows.filter(
    (item) =>
      item.id !== reuse &&
      (item.worktree ? sameFolder(item.worktree, path, platform) : containsPath(path, item.cwd, platform)) &&
      (item.location !== 'nowhere' || item.resuming)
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
