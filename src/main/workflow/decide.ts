import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { DecisionAction } from '../../shared/workflow/review-write'
import type { ReviewNote } from '../../shared/workflow/review-notes'
import type { BoardWrite } from './board'
import type { createReviewNotes } from './review-notes'
import { createPointEvidence } from './point-evidence'
import { confirmedHandoff } from './handoff'
import { linkedChatMatches } from '../../shared/workflow/review-handoff'
import { updateTicket } from './write-ticket'
import { randomUUID } from 'node:crypto'
import type { ReturnSnapshot, ReviewSelection } from '../../shared/workflow/return-history'
import type { Ticket } from '../../shared/workflow/model'
import type { ReviewProfile } from '../ports/review-profile'
import { currentTicket, returnArchive, returnMarker } from './return-history'
import { isReviewArtifact } from '../../shared/git/review-artifacts'
interface Capture {
  data: ReviewProfile
  codeOf: (item: Ticket, selection: ReviewSelection) => Promise<ReturnSnapshot['code']>
  sources: (
    ticket: Ticket,
    selection: ReviewSelection | undefined
  ) => Promise<Pick<ReturnSnapshot, 'checks' | 'code' | 'missing' | 'independent' | 'chat'>>
}
interface Decision {
  confirmed?: number[] | undefined
  review?: ReviewSelection | undefined
  path: EntryPath
  hash: string
  action: DecisionAction
  notes: Pick<ReviewNote, 'id' | 'version'>[]
}
const refused = { write: { kind: 'refused', reason: 'gone' }, handedOff: false } as const

/** Die Oberfläche wählt IDs. Text, Bezug und Stand stammen ausschließlich aus der bestätigten lokalen Fassung. */
function selection(input: Decision, all: ReviewNote[]) {
  const active = all.filter((note) => note.status !== 'done')
  const versions = new Map(input.notes.map((note) => [note.id, note.version]))
  if (versions.size !== active.length || active.some((note) => versions.get(note.id) !== note.version)) return
  if (input.action.kind === 'accept') return []
  const wanted = new Set(input.action.selected)
  const result = active.filter((note) => wanted.has(note.id))
  return result.length === wanted.size ? result : undefined
}

function matches(selection: ReviewSelection | undefined, code: ReturnSnapshot['code']) {
  if (!selection?.head) return !selection || !code?.head
  return (
    code?.worktree === selection.worktree &&
    code.head === selection.head &&
    code.fingerprint === selection.fingerprint &&
    code.partialFingerprint === selection.partialFingerprint
  )
}

/** Bestätigt wird nur ein Stand mit Commit und ohne offenen Code; Prüfartefakte zählen nicht (Q73). */
function cleanCode(code: ReturnSnapshot['code'], path: string) {
  return !!code?.head && code.open.every((file) => isReviewArtifact(file, path))
}

/** Die verknüpfte Unterhaltung ist gelesen, ohne offene Frage und dieselbe wie bei der Übergabe. */
function chatReady(link: Parameters<typeof linkedChatMatches>[0], chat: ReturnSnapshot['chat']) {
  return !!chat?.messages && !chat.pending && linkedChatMatches(link, { ...chat, messages: chat.messages })
}

function localProofs(board: BoardWrite, data: ReviewProfile, path: EntryPath, missing: ReturnSnapshot['missing']) {
  const saved = createPointEvidence(data, board.files, board.state, board.environmentPath, board.config.root).read(path)
  if ('entries' in saved) return saved.entries
  missing.push('evidence')
  return []
}

/** Bei einer inzwischen veränderten Ticketdatei bleiben alle Entwürfe unberührt. */
export async function decideTicket(
  board: BoardWrite,
  root: AbsolutePath | undefined,
  notes: ReturnType<typeof createReviewNotes>,
  input: Decision,
  capture: Capture
) {
  if (!root) return refused
  const { path, hash, action } = input
  const archive = returnArchive(capture.data, root, path)
  // Eine liegengebliebene Rückgabe (Abbruch, Fehler beim Abschluss) wird zuerst aufgelöst;
  // sie sperrt keine neue Entscheidung, und ihre Notizübergabe gilt vor der Auswahl.
  await archive.settle(currentTicket(board.state, board.files, board.environmentPath, path))
  const saved = notes.read(root, path)
  if ('reason' in saved) return refused
  const selected = selection(input, saved.notes)
  if (!selected) return refused
  const date = new Date().toISOString().slice(0, 10)
  let revisionChanged = false
  function current(code: ReturnSnapshot['code']) {
    revisionChanged = !matches(input.review, code)
    return !revisionChanged
  }
  const change = { kind: 'review' as const, action, date, notes: selected }
  if (action.kind === 'accept') {
    const write = await updateTicket(board, path, hash, change, async (ticket) => {
      if (!input.review) return true
      return current(await capture.codeOf(ticket, input.review))
    })
    return { write, handedOff: write.kind === 'saved', revisionChanged }
  }
  if (action.handoff && !(await confirmedHandoff(board, capture.data, path, action.handoff))) return refused
  const id = randomUUID()
  let prepared = false
  let chatPending = false
  const write = await updateTicket(board, path, hash, { ...change, snapshotId: id }, async (ticket, next, previous) => {
    const sources = await capture.sources(ticket, input.review)
    if (!current(sources.code)) return false
    const link = action.handoff?.chat
    const chat = sources.chat
    // Eine noch nicht zugestellte Frage im Prüfchat hat ihren eigenen Grund (Q53: der Weg führt zum Chat).
    chatPending = !!link && !!chat?.pending
    if (link && !chatReady(link, chat)) return false
    const original = board.state.assignments?.read(board.environmentPath, path) ?? null
    if (!original) sources.missing.push('assignment')
    const entry = {
      ...sources,
      confirmed: (input.confirmed ?? []).filter(
        (index) => ticket.criteria[index]?.checked && cleanCode(sources.code, path)
      ),
      evidence: localProofs(board, capture.data, path, sources.missing),
      ...saved,
      id,
      at: Date.now(),
      ticket,
      original,
      action,
      returnedHash: board.files.hash.sha256OfText(next)
    }
    prepared = archive.prepare(entry, returnMarker(previous, next))
    return prepared
  })
  if (!prepared) return { write, handedOff: false, revisionChanged, ...(chatPending ? { chatPending } : {}) }
  const { handedOver } = archive.finish(id, write.kind === 'saved')
  return { write, handedOff: handedOver && write.kind === 'saved' }
}
