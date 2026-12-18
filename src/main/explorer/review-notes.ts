import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { parseDocument, stringify } from 'yaml'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { splitHead } from '../../shared/frontmatter'
import { isRecord } from '../../shared/util/as-object'
import {
  reviewReference,
  reviewNote,
  reviewChange,
  type ReviewNote,
  type ReviewChange,
  type ReviewSaved,
  type SavedReview,
  type ReviewList
} from '../../shared/review-notes'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'

interface ReviewStorage {
  files: EnvironmentFiles
  appData: AppData
}

const completions = APP_FILES.reviewCompletions
const keyOf = (root: AbsolutePath, id: string) => JSON.stringify([root, id])

/** Das Projekt darf eine Prüfung anfordern. Den Abschluss kennt nur dieses lokale Profil. */
function confirmedNotes(data: AppData, root: AbsolutePath, notes: SavedReview[]) {
  const local = data.inspect(completions)
  for (const entry of notes) {
    if (entry.note.status !== 'done') continue
    const id = entry.note.id
    const raw = local.kind === 'read' ? local.value[keyOf(root, id)] : undefined
    const proof = v.safeParse(reviewReference, raw)
    if (!proof.success || proof.output.id !== id || proof.output.version !== entry.version) entry.note.status = 'review'
  }
  return notes
}

/** Nur nach erfolgreichem Versionsvergleich schreiben. Wiederöffnen widerruft auch für eine spätere Rückkopie. */
function recordStatus(data: AppData, root: AbsolutePath, note: ReviewNote, version: string): ReviewSaved {
  const id = note.id
  const key = keyOf(root, id)
  const proof = note.status === 'done' ? { id, version } : undefined
  const current = data.inspect(completions)
  if (current.kind === 'unavailable') return { reason: 'failed' }
  if (proof || (current.kind === 'read' && current.value[key] !== undefined)) {
    try {
      data.setKey(completions, key, proof)
    } catch {
      return { reason: 'failed' }
    }
  }
  return { note, version }
}

const base = childEntry(ROOT_ENTRY, '.minimap')
const reviews = childEntry(base, 'reviews')
const folder = childEntry(reviews, 'notes')
const invalid = { reason: 'invalid' } as const
const outside = { reason: 'outside' } as const

/** Auch ein Verweis innerhalb der Umgebung darf die Ablage nicht auf das Original umlenken. */
async function prepare(files: EnvironmentFiles, root: AbsolutePath, create: boolean) {
  for (const path of [base, reviews, folder]) {
    if (create) {
      const result = await files.makeFolder(root, path)
      if (typeof result !== 'string') return result
    }
    const kind = await files.kind(root, path, { follow: false })
    if (typeof kind !== 'string') return kind
    if (kind !== 'folder') return outside
  }
  return undefined
}

function markdown({ body, ...fields }: ReviewNote): string {
  return `---\n${stringify({ schema_version: 1, ...fields })}---\n${body}\n`
}

function decode(source: string, name: string): ReviewNote | undefined {
  const head = splitHead(source)
  if (!head) return undefined
  try {
    const doc = parseDocument(head.yaml)
    if (doc.errors.length || doc.warnings.length) return undefined
    const data: unknown = doc.toJS({ maxAliasCount: 0 })
    if (!isRecord(data) || data['schema_version'] !== 1) return undefined
    const { schema_version: _, ...fields } = data
    const parsed = v.safeParse(reviewNote, { ...fields, body: head.body.replace(/\r?\n$/, '') })
    if (parsed.success && parsed.output.id + '.md' === name) return parsed.output
  } catch {
    return undefined
  }
  return undefined
}

export async function readReviewNotes(
  { files, appData }: ReviewStorage,
  root: AbsolutePath,
  path: string
): Promise<ReviewList> {
  const problem = await prepare(files, root, false)
  if (problem) return problem.reason === 'missing' ? { notes: [], invalid: 0 } : problem
  const entries = await files.list(root, folder)
  if (!Array.isArray(entries)) return entries
  const notes = []
  let bad = 0
  for (const { kind, name } of entries) {
    if (kind !== 'file' || !name.endsWith('.md')) continue
    const entry = childEntry(folder, name)
    if (!entry) continue
    const read = await files.readText(root, entry)
    if ('reason' in read) {
      bad++
      continue
    }
    const note = decode(read.text, name)
    if (!note) bad++
    else if (note.path === path) notes.push({ note, version: read.version })
  }
  return { notes: confirmedNotes(appData, root, notes), invalid: bad }
}

async function createNote(
  files: EnvironmentFiles,
  root: AbsolutePath,
  change: Extract<ReviewChange, { action: 'create' }>
): Promise<ReviewSaved> {
  const { action: _, ...fields } = change
  const note: ReviewNote = { ...fields, id: randomUUID(), kind: change.kind ?? 'comment', status: 'open' }
  const entry = childEntry(folder, note.id + '.md')
  if (!entry) return invalid
  const saved = await files.createExclusive(root, entry, markdown(note))
  return 'reason' in saved ? saved : { note, version: saved.version }
}

async function changeNote(
  { files, appData }: ReviewStorage,
  root: AbsolutePath,
  entry: EntryPath,
  change: Exclude<ReviewChange, { action: 'create' }>
): Promise<ReviewSaved> {
  const kind = await files.kind(root, entry, { follow: false })
  if (typeof kind !== 'string') return kind
  if (kind !== 'file') return outside
  if (appData.inspect(completions).kind === 'unavailable') return { reason: 'failed' }
  let note: ReviewNote | undefined
  const saved = await files.update(
    root,
    entry,
    (text) => {
      const current = decode(text, change.id + '.md')
      if (!current) return undefined
      if (change.action === 'reanchor' && change.path !== current.path) return undefined
      note =
        change.action === 'status'
          ? { ...current, status: change.status }
          : { ...current, anchor: change.anchor, status: current.status === 'done' ? 'review' : current.status }
      if (change.action === 'status' && current.status === change.status) return undefined
      return markdown(note)
    },
    { expect: { version: change.version } }
  )
  if ('reason' in saved) return saved
  return note ? recordStatus(appData, root, note, saved.version) : invalid
}

/** Die Rolle kommt vom Aufrufer im Hauptprozess, nie aus der Rückmeldung. */
export async function saveReviewNote(
  storage: ReviewStorage,
  root: AbsolutePath,
  change: ReviewChange,
  actor: 'user' | 'agent'
): Promise<ReviewSaved> {
  const { files } = storage
  if (!v.is(reviewChange, change)) return invalid
  if (actor !== 'user' && (change.action !== 'status' || change.status !== 'review')) return { reason: 'forbidden' }
  const problem = await prepare(files, root, change.action === 'create')
  if (problem) return problem
  if (change.action === 'create') return createNote(files, root, change)
  const entry = childEntry(folder, change.id + '.md')
  return entry ? changeNote(storage, root, entry, change) : invalid
}
