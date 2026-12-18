import * as v from 'valibot'
import { verdictWords, type ReviewVerdict } from './review-verdict'
import type { ChangeFacts } from './apply-change'
import type { Language } from '../i18n'
import { messagesFor } from '../i18n'
import { canMove, columnOf, isArchived, isClosed, isReviewColumn, openBlockers } from './board'
import { handoff, type Handoff } from './review-handoff'
import { appendComment, resolveTicket, setField } from './markdown'
import type { Ticket, WorkflowConfig } from './model'
import type { ReviewNote } from './review-notes'

const id = v.pipe(v.string(), v.uuid())
export const decisionAction = v.variant('kind', [
  v.strictObject({ kind: v.literal('accept') }),
  v.strictObject({
    kind: v.literal('return'),
    task: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(50000)),
    handoff: v.optional(handoff),
    selected: v.pipe(v.array(id), v.maxLength(1000))
  })
])
export const noteVersions = v.array(v.object({ id, version: v.pipe(v.number(), v.safeInteger(), v.minValue(1)) }))
export type DecisionAction = v.InferOutput<typeof decisionAction>
export interface ReviewChange {
  kind: 'review'
  action: DecisionAction | { kind: 'recommend'; verdict: ReviewVerdict }
  date: string
  notes: ReviewNote[]
  snapshotId?: string
}

export function noteLabel({ anchor, revision }: ReviewNote, language: Language) {
  const words = messagesFor(language).workflow.ticketNotes
  if (anchor.kind === 'ticket') return words.ticket
  if (anchor.kind !== 'lines') return words[anchor.kind] + ' · ' + anchor.key + ' · ' + revision
  const range = anchor.start === anchor.end ? String(anchor.start) : anchor.start + '–' + anchor.end
  return anchor.path + ':' + range + ' (' + words[anchor.side] + ')'
}

function references(scope: Handoff | undefined, language: Language, id?: string) {
  if (!scope) return []
  const words = messagesFor(language).workflow.handoff
  const bugs = scope.bugs.map(
    (bug) => '[#' + bug.number + '](' + encodeURIComponent(bug.path.split('/').at(-1)!) + ') — ' + bug.title
  )
  const proofs = scope.proofs.map(
    (proof) => words.proof + ' · ' + proof.anchorKey + ' · ' + proof.revision + ' — ' + proof.text
  )
  const assets = scope.assets.map((file) => '[' + file.name.replace(/[[\]\\]/g, '') + '](' + file.src + ')')
  const link = scope.chat && id ? ['[' + words.chat + '](minimap-review:' + id + ')'] : []
  return [...bugs, ...proofs, ...assets, ...link]
}
interface Context {
  ticket: Ticket
  text: string
  config: WorkflowConfig
  language: Language
  facts: ChangeFacts
}
function addRecommendation(text: string, { date, verdict, reason }: ReviewVerdict) {
  const label = verdictWords[verdict]
  const result = appendComment(text, date + ', Review: ' + label + ' — ' + reason)
  return limited(result)
}

function limited(result: string) {
  return new TextEncoder().encode(result).length > 1000000 ? ({ refused: 'limit' } as const) : { text: result }
}
export function reviewWrite(
  { ticket, text, config, language, facts }: Context,
  { action, date, notes, snapshotId }: ReviewChange
) {
  if (isClosed(ticket) || isArchived(ticket)) return { refused: 'closed' } as const
  if (facts.featureSunset) return { refused: 'sunset' } as const
  if (!isReviewColumn(columnOf(ticket, config), config)) return { refused: 'column' } as const
  if (action.kind === 'recommend') return addRecommendation(text, action.verdict)
  if (action.kind === 'accept') {
    if (openBlockers(ticket, facts.boardTickets ?? [], facts.boardDoneInMain ?? []).length)
      return { refused: 'blocked' } as const
    return { text: resolveTicket(text, ticket.statusText || ticket.status) }
  }
  const stage = config.sessionTarget || config.mapping.claimed
  if (!canMove(ticket, stage, config) || isReviewColumn(stage, config)) return { refused: 'column' } as const
  const label = messagesFor(language).workflow.delivery.returned
  const notesText = notes.map(
    (note) => noteLabel(note, language) + ' — ' + note.text + ' · ' + note.id + '@' + note.version
  )
  const comment = [
    date + ', ' + label + ' — ' + action.task,
    ...notesText,
    ...references(action.handoff, language, snapshotId)
  ].join(' · ')
  const result = appendComment(setField(text, 'stage', stage), comment)
  return limited(result)
}
