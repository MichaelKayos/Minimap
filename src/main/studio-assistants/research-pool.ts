import type { ResearchProfile } from '../ports/research-profile'
import { randomUUID } from 'node:crypto'
import type { AbsolutePath } from '../../shared/brands'
import {
  type InsightDraft,
  type ResearchLink,
  type ResearchNote,
  type ResearchDraft,
  type ResearchResult
} from '../../shared/contract/research-pool'

import type { collection } from '../ports/research-profile'
import type * as v from 'valibot'

function apply(notes: ResearchNote[], change: ResearchDraft | ResearchLink) {
  if ('noteId' in change) {
    const note = notes.find((n) => n.id === change.noteId)
    if (!note) return false
    const ids = new Set(note.personaIds)
    if (change.linked) ids.add(change.personaId)
    else ids.delete(change.personaId)
    note.personaIds = [...ids]
  } else {
    const { personaId, ...fields } = change
    notes.unshift({
      ...fields,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      personaIds: personaId ? [personaId] : []
    })
  }
  return true
}

type Collection = v.InferOutput<typeof collection>
function changePool(own: Collection, draft: ResearchDraft | ResearchLink | InsightDraft) {
  if (!('noteIds' in draft)) return apply(own.notes, draft)
  const ids = new Set(own.notes.map((note) => note.id))
  if (!draft.noteIds.every((id) => ids.has(id))) return false
  own.insights ??= []
  own.insights.unshift({ ...draft, id: randomUUID() })
  return true
}
function snapshot({ notes, insights }: Collection) {
  return insights ? { notes, insights } : { notes }
}

/** Nur eine fehlende Datei ist ein leerer Pool. Vor dem Schreiben alle Umgebungen prüfen. */
export function accessResearchPool(
  data: ResearchProfile,
  path: AbsolutePath,
  draft?: ResearchDraft | ResearchLink | InsightDraft
): ResearchResult {
  const read = data.research()
  if ('reason' in read) return read
  const { environments } = read.value
  const own = environments.find((item) => item.path === path) ?? { path, notes: [] }
  if (!draft) return snapshot(own)
  if (!environments.includes(own)) environments.push(own)
  if (!changePool(own, draft)) return { reason: 'failed' }
  return read.save() === 'saved' ? snapshot(own) : { reason: 'failed' }
}
