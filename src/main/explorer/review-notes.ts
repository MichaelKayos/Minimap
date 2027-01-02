import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { stringify } from 'yaml'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { splitHead } from '../../shared/frontmatter'
import { isRecord } from '../../shared/util/as-object'
import {
  reviewNote,
  reviewChange,
  type ReviewNote,
  type ReviewChange,
  type ReviewSaved,
  type SavedReview,
  type ReviewList
} from '../../shared/review-notes'
import { readYamlHead } from '../../shared/yaml-head'
import type { EditorProfile } from '../ports/editor-profile'
import type { EnvironmentFiles } from '../ports/environment-files'

interface ReviewStorage {
  files: EnvironmentFiles
  editor: EditorProfile
}

/** Nur dieses Profil kann einen Abschluss für genau diese Version bestätigen. */
function confirmedNotes(editor: Pick<EditorProfile, 'confirmations'>, root: AbsolutePath, notes: SavedReview[]) {
  const confirmed = editor.confirmations(root)
  for (const entry of notes) {
    if (entry.note.status === 'done' && !confirmed?.(entry.note.id, entry.version)) entry.note.status = 'review'
  }
  return notes
}

function recordStatus(editor: EditorProfile, root: AbsolutePath, note: ReviewNote, version: string): ReviewSaved {
  const proof = note.status === 'done' ? version : undefined
  return editor.confirm(root, note.id, proof) ? { note, version } : { reason: 'failed' }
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

/**
 * So lang kann der Kopf werden, den Minimap schreibt, in Zeichen: Pfad, Zitat, Überschriften, Umfeld und Fassung
 * dürfen zusammen 46.224 Zeichen haben. YAML macht aus einem Zeichen höchstens sechs (`\ud800`) oder einen Umbruch mit
 * Leerzeile und Einrückung, git daraus CRLF; gemessen sind höchstens 325.748, gerechnet ist mit acht je Zeichen.
 */
const MAX_HEAD = 370_000

function markdown({ body, ...fields }: ReviewNote): string {
  return `---\n${stringify({ schema_version: 1, ...fields })}---\n${body}\n`
}

function decode(source: string, name: string): ReviewNote | undefined {
  const head = splitHead(source)
  if (!head) return undefined
  const data = readYamlHead(head.yaml, { maxLength: MAX_HEAD })?.data
  if (!isRecord(data) || data['schema_version'] !== 1) return undefined
  const { schema_version: _, ...fields } = data
  const parsed = v.safeParse(reviewNote, { ...fields, body: head.body.replace(/\r?\n$/, '') })
  return parsed.success && parsed.output.id + '.md' === name ? parsed.output : undefined
}

export async function readReviewNotes(
  { files, editor }: { files: EnvironmentFiles; editor: Pick<EditorProfile, 'confirmations'> },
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
  return { notes: confirmedNotes(editor, root, notes), invalid: bad }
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
  { files, editor }: ReviewStorage,
  root: AbsolutePath,
  entry: EntryPath,
  change: Exclude<ReviewChange, { action: 'create' }>
): Promise<ReviewSaved> {
  const kind = await files.kind(root, entry, { follow: false })
  if (typeof kind !== 'string') return kind
  if (kind !== 'file') return outside
  if (!editor.confirmations(root)) return { reason: 'failed' }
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
  return note ? recordStatus(editor, root, note, saved.version) : invalid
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
