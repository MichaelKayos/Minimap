/**
 * Der Gesprächsbaum aus den Zeilen der Liste (remote-control/69, 71): Jede nennt, woraus sie entstand. Ein
 * zusammengeführter Chat hat mehrere Vorgänger und steht im Baum des ersten.
 */
import type { RemoteRow } from '../../../../shared/remote'
import type { SessionStatus } from '../../../../shared/session'

export interface ChatTree {
  root: RemoteRow
  /** Der Chat, der dich am ehesten braucht; von gleichen der jüngste. */
  front: RemoteRow
  /** Alle samt der Wurzel, in der Folge ihrer Entstehung. */
  members: RemoteRow[]
}

const order: readonly SessionStatus[] = ['needs-you', 'running', 'free']
const isIn = (rows: readonly RemoteRow[]) => {
  const ids = new Set(rows.map(({ id }) => id))
  return (id: string): boolean => ids.has(id)
}
/** Die Vorgänger, die es in der Liste noch gibt. */
const originsIn = ({ origins }: RemoteRow, known: (id: string) => boolean): string[] =>
  [...new Set(origins?.map(({ session }) => session))].filter(known)

/** Die Bäume in der Folge der Liste; eine Session ohne Zweige ist ihr eigener. */
export function treesOf(rows: readonly RemoteRow[]): ChatTree[] {
  const known = isIn(rows)
  const byId = new Map(rows.map((row) => [row.id, row]))
  function rootOf(row: RemoteRow): RemoteRow {
    const passed = new Set<string>()
    let root = row
    while (!passed.has(root.id)) {
      passed.add(root.id)
      const above = byId.get(originsIn(root, known)[0] ?? '')
      if (!above) return root
      root = above
    }
    return row
  }
  const trees = new Map<string, RemoteRow[]>()
  for (const row of rows) {
    const { id } = rootOf(row)
    trees.set(id, [...(trees.get(id) ?? []), row])
  }
  return [...trees].flatMap(([id, found]) => {
    const root = byId.get(id)
    const front = order.flatMap((status) => found.filter((row) => row.status === status))[0]
    if (!root || !front) return []
    const last = Number.MAX_SAFE_INTEGER
    return [{ root, front, members: found.toSorted((a, b) => (a.nth ?? last) - (b.nth ?? last)) }]
  })
}

export const treeOf = (rows: readonly RemoteRow[], id: string): ChatTree | undefined =>
  treesOf(rows).find(({ members }) => members.some((row) => row.id === id))

/** Was aus diesem Chat abzweigte, mit der Stelle; Zusammengeführtes steht für sich. */
export function branchesOf(rows: readonly RemoteRow[], id: string): { row: RemoteRow; turn: string | undefined }[] {
  return rows.flatMap((row) => {
    const [origin, ...more] = row.origins ?? []
    return origin?.session === id && !more.length ? [{ row, turn: origin.turn }] : []
  })
}

/** Der Chat und alles, woraus er entstand. */
export function pathTo(rows: readonly RemoteRow[], id: string): Set<string> {
  const path = new Set<string>()
  const add = (at: string): void => {
    if (path.has(at)) return
    path.add(at)
    rows.find((row) => row.id === at)?.origins?.forEach(({ session }) => add(session))
  }
  add(id)
  return path
}

/** Was mit einem Chat ins Archiv geht: er selbst und seine Zweige, aber kein Konzept daraus. */
export function withBranches(rows: readonly RemoteRow[], id: string): string[] {
  const ids = [id]
  for (const at of ids)
    ids.push(...branchesOf(rows, at).flatMap(({ row }) => (row.idea || ids.includes(row.id) ? [] : [row.id])))
  return ids
}

/** Die Knoten für `mindmap.ts`. */
export const nodesOf = (members: readonly RemoteRow[]): { id: string; from: string[] }[] => {
  const known = isIn(members)
  return members.map((row) => ({ id: row.id, from: originsIn(row, known) }))
}
