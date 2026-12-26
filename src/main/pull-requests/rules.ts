/** Was mit einem Pull Request geht und was eine Änderung an ihm setzt. Ohne Dateien, Git und Netz. */
import type { PrAction, PrReason, PullRequest } from '../../shared/pull-requests'
import type { PrWrite } from '../ports/pull-request-git'
import type { ProjectState } from './state'
import { open } from './workspace'

export function setSelection(state: ProjectState, p: PullRequest, paths: string[]): PrReason | undefined {
  if (!p.local || !open(p) || !p.branch || !p.contextId) return 'unsupported'
  if (paths.some((path) => !p.tickets.includes(path))) return 'invalid'
  state.selections[p.id] = {
    contextId: p.contextId,
    branch: p.branch,
    paths: [...new Set(paths)],
    managed: [...p.tickets]
  }
}

export function hasBlockers(p: PullRequest) {
  return !open(p) || p.notes.some((note) => !note.resolved) || p.blockers.length > 0
}

export function reviewed(p: PullRequest, action: PrWrite) {
  return p.approval === action.head + ':' + action.base && !p.notes.some((note) => !note.resolved)
}

export function editable(p: PullRequest, action: PrAction) {
  if (action.kind === 'edit') {
    p.title = action.title
    p.description = action.description
    p.tickets = action.tickets
  } else if (action.kind === 'stage') p.stage = action.stage
  else if (action.kind === 'assign') {
    p.assignments = [...(p.assignments ?? []), { from: p.contextId, to: action.contextId, at: Date.now() }]
    p.contextId = action.contextId
  } else return false
  p.approval = null
  return true
}
