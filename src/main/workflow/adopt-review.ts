import type { ReviewAdoption } from '../../shared/contract/workflow-review'
import { independentAdopted } from '../../shared/workflow/independent-review'
import type { BoardWrite } from './board'
import type { ReviewParts } from './review-parts'
import { updateTicket } from './write-ticket'

/** Die Empfehlung der unabhängigen Review übernehmen: nur ein vollständiger Bericht genau dieser Fassung und Session. */
export async function adoptReview(
  board: BoardWrite,
  { automaticReview }: Pick<ReviewParts, 'automaticReview'>,
  { path, hash, revision, sessionId }: ReviewAdoption,
  stillHere: () => boolean
) {
  const state = await automaticReview?.read(board.environmentPath, path)
  const report = state?.report
  if (
    state?.state !== 'complete' ||
    report?.sessionId !== sessionId ||
    report.revision !== revision ||
    report.unchecked.length ||
    !stillHere()
  )
    return { kind: 'refused', reason: 'gone' } as const
  const { verdict } = report
  return updateTicket(
    board,
    path,
    hash,
    { kind: 'review', action: { kind: 'recommend', verdict }, date: verdict.date, notes: [] },
    async (ticket) => !independentAdopted(ticket, verdict)
  )
}
