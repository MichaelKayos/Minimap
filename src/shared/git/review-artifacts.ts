/**
 * Minimaps eigene Prüfartefakte im Worktree (Spec Q3, Q73): Prüfen schreibt
 * das Urteil und die Rückgabe ins Ticket, Belegbilder unter `issues/assets/`,
 * Review-Bugs als neue Tickets und das Runbook unter `issues/runbooks/`. Diese
 * offenen Änderungen gehören zum regulären Projekt-Commit und dürfen Abnahme,
 * Wiederholung und Rückgabe-Snapshot nicht als „nicht committet“ sperren.
 * Alles andere bleibt offen: Konflikte, Löschungen, Umbenennungen aus anderen Pfaden,
 * ganze neue `issues/`- oder Bereichsordner und Dateien außerhalb der Ticketablage.
 */
import { ISSUE_FILE } from '../workflow/markdown'
import { TICKET_ASSETS } from '../workflow/images'
import type { UncommittedFile } from './worktree-details'

const RUNBOOKS = 'runbooks'
const RUNBOOK_FILE = /^\d+\.json$/
const plain = (name: string | undefined) => !!name && name !== '.' && name !== '..' && !name.includes('\\')

/** Die Ticketablage aus dem Ticketpfad (`<ablage>/<bereich>/issues/<datei>`); ohne sie nichts. */
function ticketRoot(ticketPath: string) {
  const parts = ticketPath.split('/')
  if (parts.length < 4 || parts.at(-2) !== 'issues') return
  const root = parts.slice(0, -3)
  return root.every(plain) ? root : undefined
}

/** Was unter `issues/` des Bereichs liegt: die Ticketdatei, ein Beleg, ein Runbook oder ihr neuer Ordner. */
function artifactInIssues(rest: string[], folder: boolean) {
  const [first, second, ...more] = rest
  if (!plain(first) || more.length) return false
  if (second === undefined) return folder ? first === TICKET_ASSETS || first === RUNBOOKS : ISSUE_FILE.test(first!)
  if (folder || !plain(second)) return false
  return first === TICKET_ASSETS || (first === RUNBOOKS && RUNBOOK_FILE.test(second))
}

function artifactPath(path: string, root: string[]) {
  const folder = path.endsWith('/')
  const parts = (folder ? path.slice(0, -1) : path).split('/')
  if (parts.length < root.length + 3 || root.some((name, index) => parts[index] !== name)) return false
  const [feature, issues, ...rest] = parts.slice(root.length)
  return plain(feature) && issues === 'issues' && artifactInIssues(rest, folder)
}

/**
 * Ist die offene Änderung `file` ein Prüfartefakt in der Ticketablage des
 * Tickets `ticketPath`? Konflikte und Löschungen nie; bei Umbenennung müssen beide Pfade passen.
 */
export function isReviewArtifact(file: Pick<UncommittedFile, 'path' | 'from' | 'change'>, ticketPath: string) {
  const root = ticketRoot(ticketPath)
  if (!root || file.change === 'conflict' || file.change === 'deleted') return false
  return artifactPath(file.path, root) && (file.from === null || artifactPath(file.from, root))
}

/** Die offenen Änderungen ohne Minimaps Prüfartefakte; `null` bleibt unlesbar. */
export function withoutReviewArtifacts<T extends { uncommitted: UncommittedFile[] | null }>(
  details: T,
  ticketPath: string
): T {
  if (!details.uncommitted) return details
  return { ...details, uncommitted: details.uncommitted.filter((file) => !isReviewArtifact(file, ticketPath)) }
}
