import type { SavedDraft } from '../../../shared/sessions/native-draft'
import { isUnattended } from '../../../shared/sessions/native-values'
import type { Draft } from './native-queue'

export function emptyComposer(draft: Draft) {
  return (
    !draft.mail &&
    !draft.text &&
    !draft.references.length &&
    !draft.quote &&
    !draft.collisions.length &&
    !draft.attachments.length
  )
}
/** Ein Profil ohne Einzelfreigabe überdauert das Schließen nicht: Der gespeicherte Entwurf liest dann nur. */
function savedOptions({ model, effort, profile, shell }: NonNullable<Draft['options']>): SavedDraft['options'] {
  if (isUnattended(profile)) return { model, effort, profile: 'read-only' }
  return { model, effort, profile, ...(shell && { shell }) }
}
export function snapshotDraft(draft: Draft): Omit<SavedDraft, 'revision'> {
  const { text, quote, references, options, queue, review } = draft
  return {
    text,
    ...(draft.mail ? { mail: { ...draft.mail, targets: draft.mail.targets.map((x) => ({ ...x })) } } : {}),
    quote,
    ...(review
      ? {
          review: {
            path: review.path,
            version: review.version,
            notes: review.notes.map((note) => ({ ...note })),
            expected: review.expected,
            sequence: review.sequence,
            ...(review.commandId ? { commandId: review.commandId } : {})
          }
        }
      : {}),
    ...(draft.plan ? { plan: { ...draft.plan, steps: draft.plan.steps.map((step) => ({ ...step })) } } : {}),
    ...(draft.planning ? { planning: true } : {}),
    references: references.map((item) => ({ ...item })),
    ...(options ? { options: savedOptions(options) } : {}),
    items: queue.items.map(({ text, quote, references, id, options }) => ({
      id,
      text,
      quote,
      options: { ...options },
      references: references.map((item) => ({ ...item }))
    }))
  }
}

// Die nachgeladene Modellauswahl allein macht den Entwurf nicht zu einer neuen Fassung.
export function draftContent({
  text,
  quote,
  references,
  items,
  plan,
  planning,
  review,
  mail
}: Omit<SavedDraft, 'revision'>) {
  return JSON.stringify([
    text,
    quote,
    references,
    items.map((row) => [row.id, row.text, row.quote, row.references, row.options]),
    plan,
    planning,
    review,
    mail
  ])
}
export function restoreComposer(draft: Draft, data: SavedDraft, accepted?: Set<string>) {
  if (data.review) {
    const id = data.review.commandId
    draft.review = { ...data.review, source: '', state: !id ? 'restored' : accepted?.has(id) ? 'sent' : 'unclear' }
  }
  draft.mail = undefined
  draft.text = data.text
  draft.quote = data.quote
  draft.mail = data.mail
  draft.references = data.references
  draft.attachments = []
  draft.collisions = []
  if (data.options) draft.options = { ...data.options }
}
export function restoreDraft(draft: Draft, data: SavedDraft, sent: Set<string>, accepted?: Set<string>) {
  const local = draft.queue.items.filter((item) => !sent.has(item.id))
  const ids = new Set(local.map((item) => item.id))
  draft.queue.items = [
    ...local,
    ...data.items
      .filter((item) => !ids.has(item.id) && !sent.has(item.id))
      .map((item) => ({ ...item, attachments: [] }))
  ]
  draft.queue.waiting = null
  draft.plan = data.plan
  draft.planning = !!data.planning && !data.plan
  if (emptyComposer(draft) && !draft.review) {
    restoreComposer(draft, data, accepted)
    return false
  }
  if (!data.mail && !data.review && !data.text && !data.quote && !data.references.length) return false
  if (data.review || draft.review) return draftContent(snapshotDraft(draft)) !== draftContent(data)
  return (
    draft.text !== data.text ||
    JSON.stringify(draft.mail) !== JSON.stringify(data.mail) ||
    draft.quote !== data.quote ||
    JSON.stringify(draft.references) !== JSON.stringify(data.references)
  )
}
