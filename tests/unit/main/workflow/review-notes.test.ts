import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, afterEach, expect, it } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { APP_FILES } from '@src/main/ports/app-data'
import { createReviewNotes } from '@src/main/workflow/review-notes'
import { absolutePath } from '@src/shared/brands'
import { pendingReviewEntries, type ReviewNoteChange, type ReviewNotes } from '@src/shared/workflow/review-notes'

const root = absolutePath('/app')
const path = '.scratch/demo/issues/03-dialog.md'
const note = { kind: 'draft', revision: 'v1', anchor: { kind: 'ticket' }, text: 'Bitte prüfen' } as const
const create = { kind: 'create', note } as const
let folder: string
const profile = () => createAppData((name) => join(folder, name))
const restart = () => createReviewNotes(jsonReviews(profile()))
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-notes-'))
})
afterEach(async () => rm(folder, { recursive: true, force: true }))

function change(input: ReviewNoteChange, actor: 'human' | 'agent' = 'human'): ReviewNotes {
  const result = restart().change(root, path, input, actor)
  expect(result).not.toHaveProperty('reason')
  if ('reason' in result) return { notes: [], journal: [] }
  return result
}

it('trennt Umgebungen und Tickets über Neustarts und übernimmt nur ausgewählte Entwürfe', async () => {
  const first = change(create).notes[0]!
  const second = change(create)
  expect(second.journal).toEqual([])
  expect(second.notes[1]?.id).not.toBe(first.id)
  const saved = change({ kind: 'handoff', targets: [first] })
  expect(saved.notes).toMatchObject([{ ...note, kind: 'note', status: 'handedOff', id: first.id, version: 2 }, note])
  expect(restart().read(root, path)).toEqual(saved)
  expect(restart().read(absolutePath('/other'), path)).toEqual({ notes: [], journal: [] })
  expect(restart().read(root, path.replace('03', '04'))).toEqual({ notes: [], journal: [] })
  expect(await readdir(folder)).toEqual([APP_FILES.reviewNotes])
})

it('verhindert verlorene Änderungen zwischen zwei Fenstern und behält gespeicherte Fassungen nach Entfernung', () => {
  const left = restart()
  const first = change(create).notes[0]!
  const { id, version } = first
  const saved = change({ kind: 'publish', id, version, as: 'objection' }).notes[0]!
  expect(left.change(root, path, { kind: 'remove', id, version }, 'human')).toEqual({ reason: 'changed' })
  const edited = change({ kind: 'edit', id, version: saved.version, text: 'Neu' }).notes[0]!
  const withdrawn = change({ kind: 'withdraw', id, version: edited.version }).notes[0]!
  expect(withdrawn.kind).toBe('note')
  const result = change({ kind: 'remove', id, version: withdrawn.version })
  expect(result.notes).toEqual([])
  expect(result.journal.map((entry) => entry.note)).toEqual([saved, edited, withdrawn])
  expect(pendingReviewEntries(result.journal, new Set([result.journal[0]!.key]))).toEqual(result.journal.slice(1))
  expect(left.read(root, path)).toEqual(result)
})

it('erlaubt dem Agenten eine Korrekturmeldung und nur dem Menschen den gemeinsamen Abschluss', () => {
  change({ kind: 'create', note: { ...note, kind: 'note' } })
  const opened = change({ kind: 'create', note: { ...note, kind: 'objection' } })
  const handed = change({ kind: 'handoff', targets: opened.notes })
  const working = change({ kind: 'begin', targets: handed.notes }, 'agent')
  expect(working.notes.map((item) => item.status)).toEqual(['inProgress', 'inProgress'])
  const ready = change({ kind: 'correct', targets: working.notes }, 'agent')
  expect(ready.notes.map((item) => item.status)).toEqual(['ready', 'ready'])
  const confirm = { kind: 'confirm', targets: ready.notes } as const
  expect(restart().change(root, path, confirm, 'agent')).toEqual({ reason: 'invalid' })
  expect(restart().change(root, path, { ...confirm, targets: [ready.notes[0]!, working.notes[1]!] }, 'human')).toEqual({
    reason: 'changed'
  })
  expect(restart().read(root, path)).toEqual(ready)
  expect(change(confirm).notes.map((item) => item.status)).toEqual(['done', 'done'])
})

it('nimmt nur die jüngste Bestätigung nach einem Neustart zurück und lässt frühere Erledigungen stehen', () => {
  for (let i = 0; i < 3; i++) change({ kind: 'create', note: { ...note, kind: 'objection', text: String(i) } })
  const saved = restart().read(root, path)
  if ('reason' in saved) throw Error(saved.reason)
  const sent = change({ kind: 'handoff', targets: saved.notes })
  const ready = change({ kind: 'correct', targets: sent.notes }, 'agent')
  const one = change({ kind: 'confirm', targets: [ready.notes[0]!] })
  const all = change({ kind: 'confirm', targets: one.notes.slice(1) })
  const undo = { kind: 'undoConfirm' as const, targets: all.notes.slice(1) }
  expect(restart().change(root, path, undo, 'agent')).toEqual({ reason: 'invalid' })
  expect(restart().change(root, path, { ...undo, targets: all.notes }, 'human')).toEqual({ reason: 'changed' })
  const undone = change(undo)
  expect(undone.notes.map((item) => item.status)).toEqual(['done', 'ready', 'ready'])
  expect(undone.lastConfirmation).toBeUndefined()
  expect(restart().change(root, path, undo, 'human')).toEqual({ reason: 'changed' })
})
it('behält beim Korrigieren der Notiz beide Seiten und den ursprünglichen Zeilentext', () => {
  const anchor = { kind: 'lines', path: 'x.ts', start: 3, end: 4, side: 'old', text: 'a\nb' } as const
  const left = change({ kind: 'create', note: { ...note, anchor } }).notes[0]!
  const right = change({ kind: 'create', note: { ...note, anchor: { ...anchor, side: 'new' } } }).notes[1]!
  const result = change({ kind: 'edit', id: left.id, version: left.version, text: 'Neu' })
  expect(result.notes).toEqual([{ ...left, version: 2, text: 'Neu' }, right])
  expect(result.journal).toEqual([])
  expect(restart().change(root, path, { kind: 'confirm', targets: [right] }, 'human')).toEqual({ reason: 'invalid' })
})

it('überschreibt weder eine beschädigte Datei noch ungültige Einträge', async () => {
  const key = JSON.stringify([root, path])
  profile().setKey(APP_FILES.reviewNotes, key, { notes: [note], journal: [] })
  expect(restart().read(root, path)).toEqual({ reason: 'invalid' })
  expect(restart().change(root, path, create, 'human')).toEqual({ reason: 'invalid' })
  await writeFile(join(folder, APP_FILES.reviewNotes), '{')
  expect(restart().change(root, path, create, 'human')).toEqual({ reason: 'unavailable' })
  expect(restart().read(root, path)).toEqual({ reason: 'unavailable' })
})

it('lässt einen kaputten Eintrag in der Übersicht aus, ohne die anderen Tickets zu sperren oder ihn zu überschreiben', async () => {
  const other = path.replace('03', '04')
  change({ kind: 'handoff', targets: [change({ ...create, note: { ...note, kind: 'note' } }).notes[0]!] })
  const broken = JSON.stringify([root, other])
  profile().setKey(APP_FILES.reviewNotes, broken, { notes: 'kaputt' })
  const result = restart().journals(root)
  expect(result).toHaveProperty('entries')
  if ('reason' in result) return
  expect(result.entries.map((entry) => entry.path)).toEqual([path])
  expect(restart().change(root, other, create, 'human')).toEqual({ reason: 'invalid' })
  expect(profile().read(APP_FILES.reviewNotes)).toMatchObject({ ok: true, value: { [broken]: { notes: 'kaputt' } } })
})

it('legt eine Notiz mit derselben ID auch bei wiederholtem Anlegen nur einmal an', () => {
  const id = '6f1c2a4e-3b7d-4c8e-9a1f-2b3c4d5e6f70'
  const once = change({ ...create, id, note: { ...note, kind: 'note' } })
  const twice = change({ ...create, id, note: { ...note, kind: 'note', text: 'Anders' } })
  expect(twice).toEqual(once)
  expect(twice.notes).toMatchObject([{ id, text: note.text }])
  const removed = change({ kind: 'remove', id, version: 1 })
  expect(change({ ...create, id, note: { ...note, kind: 'note' } })).toEqual(removed)
})
