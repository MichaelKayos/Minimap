/**
 * Die Ansage beim Wechsel des aktiven Feldes (app-rahmen/41): „Feld 2 von 4:
 * Session X, braucht dich“. Gezählt wird in Lesereihenfolge, wie `panes` sie
 * liefert (oben links nach unten rechts). Reine Entscheidung ohne Vue; Titel
 * und Status holt der Aufrufer.
 */
import type { PaneId } from '../../../shared/pane'
import type { Content, Pane } from './layout'
import type { SessionId } from '../../../shared/brands'

/** Titel und Statuswort eines Feldes; das Wort ist leer, wo es keins gibt (eine Datei). */
export interface PaneFacts {
  title: string
  status: string
}

/** Der Name einer Datei ohne Pfad. */
const fileName = (path: string): string => path.split('/').pop() || path

/**
 * Titel und Status des Feldes, wie seine Kopfzeile sie zeigt: bei einer Datei
 * der Name ohne Pfad, bei der Worktree-Kopie eines Tickets dazu ihr Worktree
 * (`worktree`, worktree-management/23), bei einer Session oder Shell ihr Titel
 * und ihr Statuswort, bei einem leeren Feld sein Name `empty`.
 */
export function paneFacts(
  content: Content | undefined,
  {
    session,
    shell,
    worktree
  }: { session: (id: SessionId) => PaneFacts; shell: (id: string) => PaneFacts; worktree: (path: string) => string },
  empty: string
): PaneFacts {
  if (content?.kind === 'file') return { title: fileName(content.path), status: '' }
  if (content?.kind === 'ticketCopy' || content?.kind === 'worktreeFile')
    return { title: fileName(content.path), status: worktree(content.worktree) }
  if (content?.kind === 'session') return session(content.id)
  if (content?.kind === 'shell') return shell(content.shell)
  return { title: empty, status: '' }
}

/**
 * Was angesagt wird, wenn `active` aktiv geworden ist, oder nichts: bei nur
 * einem Feld, ohne Vorgänger (die Anordnung ist erst aufgegangen) und wenn das
 * Feld dasselbe blieb.
 */
export function paneAnnouncement(
  input: { panes: readonly Pane[]; active: PaneId | undefined; previous: PaneId | undefined },
  facts: (pane: Pane) => PaneFacts,
  say: (number: number, count: number, title: string, status: string) => string
): string | undefined {
  const { panes, active, previous } = input
  if (active === undefined || previous === undefined || active === previous || panes.length < 2) return undefined
  const index = panes.findIndex(({ id }) => id === active)
  if (index < 0) return undefined
  const { title, status } = facts(panes[index]!)
  return say(index + 1, panes.length, title, status)
}
