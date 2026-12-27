import type { FakeTransport } from '../support/fake-transport'
import { preview } from '../../src/shared/contract/preview'
import type { ReviewChange, ReviewNote, ReviewSaved } from '../../src/shared/review-notes'

/** Je Browserfenster flüchtig. Keine Projektdateien und keine Session. */
export function sampleReviews({ answer }: FakeTransport) {
  const notes = new Map<string, { note: ReviewNote; version: string }>()
  let revision = 0
  function save(change: ReviewChange): ReviewSaved {
    let note: ReviewNote
    if (change.action === 'create') {
      note = {
        id: crypto.randomUUID(),
        path: change.path,
        kind: change.kind ?? 'comment',
        body: change.body,
        anchor: change.anchor,
        status: 'open'
      }
    } else {
      const current = notes.get(change.id)
      if (!current || current.version !== change.version) return { reason: 'changed' }
      note =
        change.action === 'status'
          ? { ...current.note, status: change.status }
          : { ...current.note, anchor: change.anchor }
    }
    const saved = { note, version: String(++revision) }
    notes.set(note.id, saved)
    return saved
  }
  answer(preview.reviewNotes, (path) => ({
    notes: [...notes.values()].filter((item) => item.note.path === path),
    invalid: 0
  }))
  answer(preview.saveReviewNote, save)
  return save
}
