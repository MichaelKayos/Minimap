import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { ticketLocation } from '../../shared/workflow/markdown'
import { relativePath } from '../../shared/workflow/paths'
import {
  reviewNoteChange,
  type ReviewNote,
  type ReviewNotes,
  type ReviewNoteChange,
  type reviewNotesReply
} from '../../shared/workflow/review-notes'
import type { ReviewProfile } from '../ports/review-profile'

type Reply = v.InferOutput<typeof reviewNotesReply>
type Actor = 'human' | 'agent'
const invalid = { reason: 'invalid' } as const
function transition(
  note: ReviewNote,
  change: Exclude<ReviewNoteChange, { kind: 'create' }>
): ReviewNote | null | undefined {
  const next = { ...note, version: note.version + 1 }
  switch (change.kind) {
    case 'remove':
      return null
    case 'edit':
      return { ...next, text: change.text, status: 'open' }
    case 'publish':
      return note.kind === 'draft' ? { ...next, kind: change.as } : undefined
    case 'withdraw':
      return note.kind === 'objection' ? { ...next, kind: 'note' } : undefined
    case 'undoConfirm':
      return note.status === 'done' ? { ...next, status: 'ready' } : undefined
    case 'begin':
    case 'confirm':
    case 'correct':
    case 'handoff':
      return changeStatus(next, change.kind)
  }
}

function changeStatus(next: ReviewNote, action: 'handoff' | 'begin' | 'correct' | 'confirm'): ReviewNote | undefined {
  switch (action) {
    case 'handoff':
      return { ...next, kind: next.kind === 'draft' ? 'note' : next.kind, status: 'handedOff' }
    case 'begin':
      return next.status === 'handedOff' ? { ...next, status: 'inProgress' } : undefined
    case 'correct':
      return ['inProgress', 'handedOff'].includes(next.status) ? { ...next, status: 'ready' } : undefined
    case 'confirm':
      return next.status === 'ready' ? { ...next, status: 'done' } : undefined
  }
}

function record(state: ReviewNotes, note: ReviewNote) {
  if (note.kind !== 'draft') state.journal.push({ key: note.id + ':' + note.version, note, at: Date.now() })
}

function rememberConfirmation(state: ReviewNotes, change: ReviewNoteChange, notes: ReadonlyMap<string, ReviewNote>) {
  if (change.kind === 'confirm') {
    state.lastConfirmation = change.targets.map(({ id, version }) => ({ id, version: version + 1 }))
    return
  }
  if (
    change.kind === 'handoff' ||
    state.lastConfirmation?.some(({ id, version }) => notes.get(id)?.version !== version)
  )
    delete state.lastConfirmation
}

/** Eine schon vergebene ID legt nichts doppelt an: Ein wiederholter Auftrag findet seine Notiz vor. */
function createNote(state: ReviewNotes, change: Extract<ReviewNoteChange, { kind: 'create' }>) {
  const id = change.id ?? randomUUID()
  if (state.notes.some((item) => item.id === id) || state.journal.some((item) => item.note.id === id)) return state
  const note: ReviewNote = { ...change.note, id, version: 1, status: 'open' }
  state.notes.push(note)
  record(state, note)
  return state
}

/** Änderungen einer Auswahl gelingen gemeinsam oder gar nicht. decode liefert
 * eine eigene Kopie, die erst nach der letzten erfolgreichen Änderung geschrieben wird. */
export function applyNoteChange(state: ReviewNotes, change: ReviewNoteChange): Reply {
  if (change.kind === 'create') return createNote(state, change)
  const notes = new Map(state.notes.map((note) => [note.id, note]))
  if (change.kind === 'undoConfirm' && JSON.stringify(state.lastConfirmation) !== JSON.stringify(change.targets))
    return { reason: 'changed' }
  for (const { id, version } of 'targets' in change ? change.targets : [change]) {
    const previous = notes.get(id)
    if (previous?.version !== version) return { reason: 'changed' }
    const next = transition(previous, change)
    if (next === undefined) return invalid
    if (next === null) notes.delete(id)
    else {
      notes.set(id, next)
      record(state, next)
    }
  }
  rememberConfirmation(state, change, notes)
  return { ...state, notes: [...notes.values()] }
}

export function createReviewNotes(data: ReviewProfile) {
  function access(root: AbsolutePath, path: string, change?: ReviewNoteChange): Reply {
    if (relativePath(path) !== path || !ticketLocation(path)) return invalid
    return data.documents.notes(root, path, change ? (state) => applyNoteChange(state, change) : undefined)
  }
  return {
    read: (root: AbsolutePath, path: string) => access(root, path),
    journals: (root: AbsolutePath) => data.documents.journals(root),
    change(root: AbsolutePath, path: string, change: ReviewNoteChange, actor: Actor): Reply {
      const parsed = v.safeParse(reviewNoteChange, change)
      if (!parsed.success) return invalid
      if (actor !== 'human' && !['begin', 'correct'].includes(parsed.output.kind)) return invalid
      return access(root, path, parsed.output)
    }
  }
}
