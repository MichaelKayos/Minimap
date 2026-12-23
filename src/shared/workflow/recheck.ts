import type { ReturnSnapshot } from './return-history'
import type { ReviewNote } from './review-notes'
import { REVIEW_OWNER, type ReviewMessage } from './review-thread'
import type { ReviewOverview } from './review-overview'
import { reviewDecision } from './review-decision'
import { repeatOptions } from './repeat-check'
import { ticketPart } from './ticket-body'
import { withoutReviewArtifacts } from '../git/review-artifacts'

/** Die ID allein reicht nicht: Nach einer weiteren Rückgabe darf eine alte
 * Korrekturmeldung die neue Fassung derselben Notiz nicht vorziehen. */
function reports(comments: string) {
  const found = new Map<string, string>()
  for (const line of ticketPart(comments).split('\n')) {
    const match = /^- Korrektur: ([0-9a-f-]{36}@[1-9]\d*) · (.+)$/.exec(line)
    if (match?.[2]?.trim()) found.set(match[1]!, match[2].trim())
  }
  return found
}

export function correctionRows(history: ReturnSnapshot[], notes: ReviewNote[], comments: string) {
  const sent = new Map<string, ReviewNote>()
  for (const snapshot of history) {
    const selected = new Set(snapshot.action.selected)
    for (const note of snapshot.notes) if (selected.has(note.id)) sent.set(note.id, note)
  }
  const details = reports(comments)
  return notes
    .filter((note) => note.kind === 'objection' || (note.status !== 'open' && sent.has(note.id)))
    .map((note) => {
      const original = sent.get(note.id) ?? note
      const detail = details.get(original.id + '@' + original.version)
      const report = !!detail && ['handedOff', 'inProgress'].includes(note.status)
      return { original, note, detail, report }
    })
}

export function newAnswers<M extends ReviewMessage>(previous: ReturnSnapshot, messages: M[]) {
  const known = new Set(previous.chat?.messages?.map((item) => item.id))
  return messages.filter(
    (item) =>
      item.from !== REVIEW_OWNER &&
      !known.has(item.id) &&
      (!!previous.chat?.messages || Date.parse(item.createdAt) > previous.at)
  )
}

/** Verglichen werden zwei eigenständig geprüfte Stände. Das frühere Urteil
 * erzeugt selbst keinen Beleg am neuen Stand. */
export function retainedProofs(previous: ReturnSnapshot, decision: ReviewOverview['decision']) {
  if (!previous.code?.complete) return []
  const { ticket, checks, code } = previous
  const old = reviewDecision(
    ticket.criteria,
    withoutReviewArtifacts({ head: code.head, uncommitted: code.open }, ticket.path),
    repeatOptions(ticket, checks)
  )
  return decision.rows.flatMap(({ criterion, verdict }, index) => {
    const prior = old.rows[index]
    if (verdict !== 'verified' || prior?.verdict !== 'verified' || prior.criterion.label !== criterion.label) return []
    return JSON.stringify(prior.criterion.plan) === JSON.stringify(criterion.plan) ? [criterion.label] : []
  })
}
