import { isDeepStrictEqual } from 'node:util'
import type { ReviewProfile } from '../ports/review-profile'
import type { BoardWrite } from './board'
import { createPointEvidence } from './point-evidence'
import { copyOfTicket } from './worktree-board'
import { reviewBugs } from '../../shared/workflow/review-bug'
import { bugReference, type Handoff } from '../../shared/workflow/review-handoff'
import { ticketTarget } from '../../shared/workflow/board-folders'

/** Eine Auswahl ist kein Leserecht. Jeder Verweis wird gegen die ursprüngliche Quelle dieses Tickets geprüft. */
export async function confirmedHandoff(write: BoardWrite, data: ReviewProfile, path: string, scope: Handoff) {
  const { environmentPath, files, state, config } = write
  if (!ticketTarget(config.root, path)) return false
  if (scope.bugs.length) {
    const base = (await copyOfTicket(state, files, environmentPath, path)) ?? environmentPath
    const tickets = await state.readWorkflow(files, base, config.root)
    const valid = reviewBugs(tickets.tickets, path).map(bugReference)
    if (!subset(scope.bugs, valid)) return false
  }
  if (!scope.proofs.length && !scope.assets.length) return true
  const evidence = createPointEvidence(data, files, state, environmentPath, config.root)
  const saved = evidence.read(path)
  if ('reason' in saved) return false
  if (
    !subset(
      scope.proofs,
      saved.entries.map(({ files: _files, ...proof }) => proof)
    )
  )
    return false
  if (
    !subset(
      scope.assets,
      saved.entries.flatMap((entry) => entry.files)
    )
  )
    return false
  for (const file of scope.assets) if ('reason' in (await evidence.asset(path, file.id))) return false
  return true
}
function subset<T>(selected: T[], valid: T[]) {
  const remaining = new Set(valid)
  for (const item of selected) {
    const found = [...remaining].find((value) => isDeepStrictEqual(value, item))
    if (found === undefined) return false
    remaining.delete(found)
  }
  return true
}
