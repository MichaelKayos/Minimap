import type { AbsolutePath } from '../../../shared/brands'
import type { WorkContexts } from '../../work-contexts'
import type { BoardConfig } from '../../ports/board-config'
import { workflowConfigOf, type Board } from '../../workflow'
import type { PrParts } from '../../pull-requests'
export interface PackageSources extends Pick<PrParts, 'files'> {
  board: Pick<Board, 'read'>
  boardConfig: BoardConfig
  workContexts: PrParts['workContexts'] & Pick<WorkContexts, 'links'>
}
/** Die Freigabe stammt nur aus der Schnittmenge der Paketverweise und des tatsächlich gelesenen Boards. */
export async function packageTickets(parts: PackageSources, root: AbsolutePath, target: AbsolutePath, id: string) {
  const context = await parts.workContexts.as({ kind: 'user' }).read(root, id)
  if (!('value' in context) || context.value.purpose !== 'package' || context.value.state !== 'active') return
  const assigned = await parts.workContexts.assignments(root)
  if (!('value' in assigned)) return
  if (!assigned.value.some((row) => row.contextId === id && row.path === target && row.status === 'present')) return
  return readTickets(parts, root, id)
}
async function readTickets(parts: PackageSources, root: AbsolutePath, id: string) {
  const config = await workflowConfigOf(parts, root)
  const board = await parts.board.read(root, config.root)
  if (board.problem) return
  const links = await parts.workContexts.links(root, id)
  if (!('value' in links)) return
  const current = new Set(
    links.value
      .filter((link) => link.kind === 'ticket' && link.here && link.status === 'current')
      .map((link) => link.ref)
  )
  return new Map<string, string>(board.tickets.filter((t) => current.has(t.path)).map((t) => [t.path, t.hash]))
}
