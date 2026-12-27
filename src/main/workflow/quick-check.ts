import type { AbsolutePath } from '../../shared/brands'
import type { IndependentState } from '../../shared/workflow/independent-review'
import type { QuickRequest } from '../../shared/contract/workflow-review'
import { isFullHash } from '../../shared/git/history'
import { changeSummary, ticketWorktrees } from '../../shared/git/ticket-changes'
import { withoutReviewArtifacts } from '../../shared/git/review-artifacts'
import { sessionLookup, ticketSessionState } from '../../shared/workflow/board'
import { compareAssignment, type Assignment } from '../../shared/workflow/assignment'
import { extraChanges } from '../../shared/workflow/extra-changes'
import { independentClear, quickRuns } from '../../shared/workflow/quick-accept'
import { correctionRows } from '../../shared/workflow/recheck'
import { repeatOptions, repetitions, runningReview } from '../../shared/workflow/repeat-check'
import { reviewOverview } from '../../shared/workflow/review-overview'
import { openQuestions } from '../../shared/workflow/review-thread'
import type { ReviewNote } from '../../shared/workflow/review-notes'
import type { CommittedFile } from '../../shared/git/worktree-details'
import type { Ticket } from '../../shared/workflow/model'
import type { Connection } from '../ports/connection'
import { createWorkflowRuns } from '../workflows'
import type { BoardWrite } from './board'
import type { createReviewNotes } from './review-notes'
import type { ReviewParts } from './review-parts'
import { changedSinceReturn, readReturns } from './return-sources'
import { createReviewThreads } from './review-threads'

type Notes = ReturnType<typeof createReviewNotes>
interface Verification {
  parts: ReviewParts
  board: BoardWrite
  sender: Connection
  root: AbsolutePath
  input: QuickRequest
  ticket: Ticket
}

async function chatClear({ parts, sender, root, ticket }: Verification) {
  // Ohne Anbieter ist die Abnahme nicht frei: Ein Verweis mit offener Frage bliebe sonst ungesehen (erweiterungen/27).
  const threads = parts.reviewThreads?.()
  if (!threads) return false
  const reply = await createReviewThreads(parts.registry, parts.reviewProfile, threads).reviewThread(
    { path: ticket.path },
    sender
  )
  if ('reason' in reply) return reply.reason === 'missing'
  if (reply.thread.pending) return false
  if (!reply.thread.chatId) return true
  const read = await threads
    .messages({ root, chatId: reply.thread.chatId })
    .catch(() => ({ reason: 'unavailable' as const }))
  const messages = 'value' in read ? read.value : null
  if (!messages) return false
  const recipients = new Set(messages.flatMap((row) => row.to))
  return [...recipients].every((recipient) => !openQuestions(messages, recipient).length)
}

async function historyClear(state: Verification, notes: ReviewNote[]) {
  const { parts, board, root, ticket, input } = state
  const history = await readReturns(parts, root, board.environmentPath, ticket.path)
  if ('reason' in history) return false
  const last = history.entries.at(-1)
  if (!last) return true
  if (
    last.code?.worktree !== input.worktree ||
    correctionRows(history.entries, notes, ticket.comments).some((row) => row.note.status !== 'done')
  )
    return false
  return (await changedSinceReturn(parts.returnSources, board.environmentPath, last, input.head)) !== null
}

async function scopeClear(state: Verification, original: Assignment, notes: ReviewNote[]) {
  const { parts, board, input, ticket } = state
  const sources = parts.returnSources
  if (!sources) return false
  const { worktree, head } = input
  const read = await sources.trees.details(board.environmentPath, worktree)
  if (!read.ok) return false
  // Minimaps eigene Prüfartefakte (Urteil, Belege, Review-Bugs) sperren die Abnahme nicht.
  const details = withoutReviewArtifacts(read, ticket.path)
  if (details.head !== head || details.uncommitted?.length !== 0 || 'reason' in changeSummary(details)) return false
  return extrasClear(state, details.files ?? [], original, notes)
}

async function extrasClear(
  { parts, board, ticket, input }: Verification,
  files: CommittedFile[],
  original: Assignment,
  notes: ReviewNote[]
) {
  const { worktree, head } = input
  const environment = board.environmentPath
  const sources = parts.returnSources
  if (!sources) return false
  const extra = extraChanges(
    files.map((file) => ({ ...file, source: 'committed' as const })),
    original,
    notes,
    ticket.comments
  )
  const accepted = parts.reviewProfile.extras.list(environment, {
    ticket: ticket.path,
    worktree,
    head,
    assignment: original.hash
  })
  for (const file of extra.items) {
    const saved = accepted.find(
      (row) => row.path === file.path && row.source === 'committed' && row.decision === 'accept'
    )
    if (!saved) return false
    const patch = await sources.trees.reviewDiff(environment, { path: worktree, file: file.path, source: 'committed' })
    if ('reason' in patch || saved.stamp !== patch.stamp) return false
  }
  return true
}

function runsClear({ parts, board, ticket, input }: Verification, independent: IndependentState | undefined) {
  const data = createWorkflowRuns(parts.workflows, board.environmentPath).list()
  if ('reason' in data || data.runs.some((run) => runningReview(run, ticket.path))) return false
  const rows = repetitions(
    ticket,
    data.runs.reverse().map((run) => ({ run }))
  )
  const review = reviewOverview(
    ticket,
    { head: input.head, uncommitted: [] },
    false,
    repeatOptions(ticket, rows.values(), { independent })
  )
  const ids = quickRuns(review.decision)
  return ids && ids.length === input.runs.length && ids.every((id, i) => input.runs[i] === id)
}

async function prerequisites(state: Verification) {
  const { parts, board, ticket, input } = state
  if (!parts.returnSources || !isFullHash(input.head)) return
  const environment = board.environmentPath
  const sessions = await parts.returnSources.sessions(environment)
  const lookup = sessionLookup(sessions)
  if (ticketSessionState(ticket, lookup) === 'needs-you') return
  const candidates = ticketWorktrees(ticket, parts.returnSources.trees.viewsOf(environment), lookup)
  if (candidates.length !== 1 || candidates[0]?.path !== input.worktree || !candidates[0].base) return
  return checkedAssignment(state)
}

async function checkedAssignment({ board, ticket }: Verification) {
  const environment = board.environmentPath
  const assignment = await board.state.assignments?.view(board.state, environment, board.config, ticket.path)
  if (!assignment?.original || !assignment.current || compareAssignment(assignment.original, assignment.current).length)
    return
  return assignment.original
}

/** Die Oberfläche liefert nur den gesehenen Stand. Unmittelbar vor dem
 * versionierten Schreiben prüft der Hauptprozess die Belege und Quellen neu. */
export async function verifiedQuick(state: Verification, notes: Notes) {
  const { root, ticket } = state
  const initial = notes.read(root, ticket.path)
  if ('reason' in initial || initial.notes.some((n) => n.status !== 'done')) return false
  const original = await prerequisites(state)
  if (!original || !(await historyClear(state, initial.notes)) || !(await scopeClear(state, original, initial.notes)))
    return false
  if (!(await outcomesClear(state))) return false
  return stillCurrent(state)
}

async function outcomesClear(state: Verification) {
  const independent = await state.parts.automaticReview?.read(state.board.environmentPath, state.ticket.path)
  return (
    independentClear(independent, state.input.head) &&
    (await chatClear(state)) &&
    !!runsClear(state, independent) &&
    !(await state.parts.reviewBusy?.(state.board.environmentPath, state.ticket.path))
  )
}
function currentWindow({ sender, parts, board }: Verification) {
  return !sender.isClosed() && parts.registry.environmentOf(sender)?.path === board.environmentPath
}
async function stillCurrent(state: Verification) {
  const { parts, board, ticket, input } = state
  const after = await parts.returnSources?.trees.details(board.environmentPath, input.worktree)
  if ((await parts.reviewBusy?.(board.environmentPath, ticket.path)) || !after?.ok) return false
  const clean = withoutReviewArtifacts(after, ticket.path).uncommitted?.length === 0
  return after.head === input.head && clean && currentWindow(state)
}
