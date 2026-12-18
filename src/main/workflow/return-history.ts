import * as v from 'valibot'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { asObject } from '../../shared/util/as-object'
import { returnSnapshot, type ReturnSnapshot } from '../../shared/workflow/return-history'
import { reviewNotes } from '../../shared/workflow/review-notes'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { BoardState } from './board'
import { applyNoteChange } from './review-notes'
import { copyOfTicket } from './worktree-board'

// Derselbe atomare Austausch veröffentlicht die Rückgabe und, wenn ihre Fassungen
// noch gelten, die ausgewählten Notizen.
const file = APP_FILES.reviewNotes
/** Die Kommentarzeilen, die die Rückgabe ins Ticket schreibt, mit ihrer Anzahl im geschriebenen Text. */
const marker = v.array(v.object({ line: v.string(), count: v.pipe(v.number(), v.safeInteger(), v.minValue(1)) }))
const ledger = v.object({
  entries: v.array(returnSnapshot),
  pending: v.optional(returnSnapshot),
  marker: v.optional(marker)
})
type Ledger = v.InferOutput<typeof ledger>
type ReturnMarker = v.InferOutput<typeof marker>
const unavailable = { reason: 'unavailable' } as const
const empty = { notes: [], journal: [] }
const historyKey = (root: string, path: string) => JSON.stringify([root, path, 'returns'])
const linesOf = (text: string) => text.split(/\r?\n/)

function decode(raw: unknown, path: string) {
  const parsed = v.safeParse(ledger, raw === undefined ? { entries: [] } : raw)
  if (!parsed.success) return
  const { entries, pending } = parsed.output
  if (pending && pending.ticket.path !== path) return
  if (entries.every((entry) => entry.ticket.path === path)) return parsed.output
  return
}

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
function handOver(all: Record<string, unknown>, notesKey: string, entry: ReturnSnapshot) {
  const selected = entry.action.selected
  const targets = entry.notes.filter((note) => selected.includes(note.id))
  if (!targets.length) return true
  const saved = v.safeParse(reviewNotes, all[notesKey])
  if (!saved.success) return false
  const next = applyNoteChange(saved.output, { kind: 'handoff', targets })
  if ('reason' in next) return false
  all[notesKey] = next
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

export function returnArchive(data: AppData, root: AbsolutePath, path: string) {
  const id = historyKey(root, path)
  const notesKey = JSON.stringify([root, path])
  function read() {
    const stored = data.readChecked(file)
    if (!stored.ok) return
    return decode(stored.value?.[id], path)
  }
  function update(change: (history: Ledger, all: Record<string, unknown>) => boolean) {
    let written = false
    try {
      if (!data.readChecked(file).ok) return false
      data.update(file, (current) => {
        const all = asObject(current)
        const history = decode(all[id], path)
        if (!history || !change(history, all)) return undefined
        written = true
        return { ...all, [id]: history }
      })
      return written
    } catch {
      return false
    }
  }
  function prepare(entry: ReturnSnapshot, marks: ReturnMarker = []) {
    const parsed = v.safeParse(returnSnapshot, entry)
    if (!parsed.success) return false
    return update((history, all) => {
      if (history.pending) return false
      const current = v.safeParse(reviewNotes, all[notesKey] ?? empty)
      if (!current.success || JSON.stringify(current.output.notes) !== JSON.stringify(entry.notes)) return false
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
    const recorded = update((history, all) => {
      const entry = history.pending
      if (entry?.id !== token) return false
      delete history.pending
      delete history.marker
      if (!success) return true
      handedOver = handOver(all, notesKey, entry)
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
