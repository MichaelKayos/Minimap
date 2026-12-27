import * as v from 'valibot'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { returnSnapshot, type ReturnSnapshot } from '../../shared/workflow/return-history'
import type { ReviewNotes } from '../../shared/workflow/review-notes'
import type { ReviewProfile } from '../ports/review-profile'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { BoardState } from './board'
import { applyNoteChange } from './review-notes'
import { copyOfTicket } from './worktree-board'

import type { ReturnMarker } from '../ports/review-profile'
const unavailable = { reason: 'unavailable' } as const
const linesOf = (text: string) => text.split(/\r?\n/)

/**
 * Woran die Rückgabe im Ticket wiederzuerkennen ist: ihre neuen Kommentarzeilen
 * (`- …`), mit ihrer Anzahl im geschriebenen Text. Anders als der Hash des
 * ganzen Tickets übersteht das spätere Änderungen, etwa die Spalte der Nacharbeit.
 */
export function returnMarker(previous: string, next: string): ReturnMarker {
  const before = new Map<string, number>()
  for (const line of linesOf(previous)) before.set(line, (before.get(line) ?? 0) + 1)
  const added = new Map<string, number>()
  for (const line of linesOf(next)) {
    const left = before.get(line) ?? 0
    if (left) before.set(line, left - 1)
    else if (line.startsWith('- ')) added.set(line, 0)
  }
  const all = linesOf(next)
  return [...added.keys()].map((line) => ({ line, count: all.filter((one) => one === line).length }))
}

/** Steht die Rückgabe im Ticket? Ohne Kommentarzeilen entscheidet der Hash des geschriebenen Texts. */
function written(entry: ReturnSnapshot, marks: ReturnMarker | undefined, current: { text: string; hash: string }) {
  if (current.hash === entry.returnedHash) return true
  if (!marks?.length) return false
  const lines = linesOf(current.text)
  return marks.every(({ line, count }) => lines.filter((one) => one === line).length >= count)
}

/** Übergibt die ausgewählten Notizen, wenn ihre Fassungen noch gelten; sonst bleiben sie, wie sie sind. */
function handOver(notes: ReviewNotes | undefined, entry: ReturnSnapshot) {
  const selected = entry.action.selected
  const targets = entry.notes.filter((note) => selected.includes(note.id))
  if (!targets.length) return true
  if (!notes) return false
  const next = applyNoteChange(notes, { kind: 'handoff', targets })
  if ('reason' in next) return false
  Object.assign(notes, next)
  return true
}

/** Der Text des Tickets dort, wohin die Rückgabe schreibt (Ticketkopie im Worktree oder Umgebung). */
export function currentTicket(
  state: Pick<BoardState, 'worktreesOf'>,
  files: EnvironmentFiles,
  environment: AbsolutePath,
  path: EntryPath
) {
  return async () => {
    const base = await copyOfTicket(state, files, environment, path)
    const read = await files.readText(base ?? environment, path)
    return 'text' in read ? { text: read.text, hash: files.hash.sha256OfText(read.text) } : undefined
  }
}

export function returnArchive(data: ReviewProfile, root: AbsolutePath, path: string) {
  const read = () => data.documents.history(root, path)
  const update = (change: Parameters<typeof data.documents.changeHistory>[2]) =>
    data.documents.changeHistory(root, path, change)
  function prepare(entry: ReturnSnapshot, marks: ReturnMarker = []) {
    const parsed = v.safeParse(returnSnapshot, entry)
    if (!parsed.success) return false
    return update((history, notes) => {
      if (history.pending) return false
      if (!notes || JSON.stringify(notes.notes) !== JSON.stringify(entry.notes)) return false
      history.pending = parsed.output
      history.marker = marks
      return true
    })
  }
  /**
   * Schließt die vorgemerkte Rückgabe ab. Eine geschriebene Rückgabe kommt immer
   * in den Verlauf, auch wenn die Notizen inzwischen eine andere Fassung haben;
   * `handedOver` sagt, ob sie übergeben wurden.
   */
  function finish(token: string, success: boolean) {
    let handedOver = false
    const recorded = update((history, notes) => {
      const entry = history.pending
      if (entry?.id !== token) return false
      delete history.pending
      delete history.marker
      if (!success) return true
      handedOver = handOver(notes, entry)
      history.entries.push(entry)
      return true
    })
    return { recorded, handedOver: recorded && handedOver }
  }
  /**
   * Löst eine liegengebliebene Vormerkung auf (Abbruch oder Fehler zwischen
   * Dateiaustausch und Bestätigung): Steht die Rückgabe im Ticket, kommt sie in
   * den Verlauf, sonst verfällt sie. `false`, wenn das Ticket nicht lesbar ist.
   */
  async function settle(current: () => Promise<{ text: string; hash: string } | undefined>) {
    const saved = read()
    if (!saved) return false
    const pending = saved.pending
    if (!pending) return true
    const text = await current()
    if (!text) return false
    finish(pending.id, written(pending, saved.marker, text))
    return !read()?.pending
  }
  async function history(current: () => Promise<{ text: string; hash: string } | undefined>) {
    if (!(await settle(current))) return unavailable
    const recovered = read()
    return recovered && !recovered.pending ? { entries: recovered.entries } : unavailable
  }
  return { prepare, finish, settle, history }
}
