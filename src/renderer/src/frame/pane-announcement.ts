/**
 * Die Ansage beim Wechsel des aktiven Feldes (app-rahmen/41): „Feld 2 von 4:
 * Session X, braucht dich“. Gezählt wird in Lesereihenfolge, wie `panes` sie
 * liefert (oben links nach unten rechts). Reine Entscheidung ohne Vue; Titel
 * und Status holt der Aufrufer.
 */
import { entryName } from '../../../shared/explorer'
import { worktreeName } from '../../../shared/git/worktrees'
import type { PaneId } from '../../../shared/pane'
import type { Session } from '../../../shared/session'
import { m } from '../composables/use-i18n'
import { startTitle } from '../sessions/session-facts'
import type { Build } from '../sessions/start-steps'
import { sessionStatusWord } from '../sessions/status'
import { shellStateWord } from '../terminal/shell-facts'
import type { Content, Pane } from './layout'
import type { SessionId } from '../../../shared/brands'

/** Titel und Statuswort eines Feldes; das Wort ist leer, wo es keins gibt (eine Datei). */
export interface PaneFacts {
  title: string
  status: string
}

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
  if (content?.kind === 'workflowRun') return { title: content.title, status: '' }
  if (content?.kind === 'file') return { title: entryName(content.path), status: '' }
  if (content?.kind === 'gitDiff' || content?.kind === 'worktreeDiff')
    return { title: entryName(content.target.path), status: '' }
  if (content?.kind === 'gitRemoteBranches') return { title: m().gitBranches.remote.title, status: '' }
  if (content?.kind === 'ticketCopy' || content?.kind === 'worktreeFile')
    return { title: entryName(content.path), status: worktree(content.worktree) }
  if (content?.kind === 'session') return session(content.id)
  if (content?.kind === 'shell') return shell(content.shell)
  return { title: empty, status: '' }
}

/** Was `paneFactsFrom` über Sessions und Terminals nachschlägt; die Anordnung reicht Stores herein. */
export interface PaneSources {
  sessions: readonly Session[]
  build: (id: SessionId) => Build | undefined
  /** Der Shell-Store: Zustand und Name eines Terminals. */
  shells: {
    byId: (id: string) => Parameters<typeof shellStateWord>[0] | undefined
    titleOf: (id: string) => string
  }
}

/**
 * Titel und Status eines Feldes aus den Stores (infrastructure/27, aus `use-pane-announcer.ts`): eine
 * Session mit ihrem Starttitel und Statuswort, ein Terminal mit Namen und Zustand (ohne Eintrag
 * beendet), ein Worktree mit seinem Namen.
 */
export function paneFactsFrom({ content }: Pane, sources: PaneSources): PaneFacts {
  const words = m()
  return paneFacts(
    content,
    {
      session: (id) => {
        const session = sources.sessions.find((candidate) => candidate.id === id)
        return { title: startTitle(session, sources.build(id), false), status: sessionStatusWord(session?.status) }
      },
      shell: (id) => {
        const shell = sources.shells.byId(id) ?? { state: 'ended' as const }
        return { title: sources.shells.titleOf(id), status: shellStateWord(shell, words.environment.shell) }
      },
      worktree: (path) => words.workflow.board.inWorktreeLabel(worktreeName(path))
    },
    words.environment.pane.empty
  )
}

/**
 * Sagt ein anderes aktives Feld oder seine Position nach dem Verschieben an.
 * Beim Öffnen der Anordnung und bei nur einem Feld bleibt die Ansage aus.
 */
export function paneAnnouncement(
  input: { panes: readonly Pane[]; active: PaneId | undefined; previous: PaneId | undefined; moved?: boolean },
  facts: (pane: Pane) => PaneFacts,
  say: (number: number, count: number, title: string, status: string) => string
): string | undefined {
  const { panes, active, previous, moved } = input
  if (active === undefined || panes.length < 2) return undefined
  if (!moved && (previous === undefined || active === previous)) return undefined
  const index = panes.findIndex(({ id }) => id === active)
  if (index < 0) return undefined
  const { title, status } = facts(panes[index]!)
  return say(index + 1, panes.length, title, status)
}
