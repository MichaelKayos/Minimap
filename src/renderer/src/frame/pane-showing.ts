/**
 * Welches Feld einen Inhalt schon zeigt (aus `layout.ts` gelöst, dort wären es
 * zu viele Zeilen), mit den Feldarten der Worktrees (worktree-management/16, 23).
 */
import { sameDiffTarget } from '../../../shared/git/git-bar'
import { sameWorktreeDiff } from '../../../shared/git/worktree-diff'
import { findPane, panes, paneOfFile, paneOfSession, paneOfShell, type Content, type Layout, type Pane } from './layout'

/** Das Feld mit der Kopie des Tickets `path` aus dem Worktree `worktree`. */
function paneOfTicketCopy(layout: Layout, path: string, worktree: string): Pane | undefined {
  return findPane(
    layout,
    (content) => content.kind === 'ticketCopy' && content.path === path && content.worktree === worktree
  )
}

/** Das Feld mit der Datei `path` des Worktrees `worktree` (worktree-management/16). */
function paneOfWorktreeFile(
  layout: Layout,
  { path, worktree, review }: Extract<Content, { kind: 'worktreeFile' }>
): Pane | undefined {
  return findPane(
    layout,
    (content) =>
      content.kind === 'worktreeFile' &&
      content.path === path &&
      content.worktree === worktree &&
      content.review === review
  )
}

/**
 * Das Feld, in dem `content` schon steht: dieselbe Datei, dieselbe Shell, dieselbe
 * Worktree-Datei, derselbe Diff oder dieselbe Session, als Terminal oder Leseansicht. Jede steht
 * in höchstens einem Feld (app-rahmen/39, terminal/42).
 */
export function paneShowing(layout: Layout, content: Content): Pane | undefined {
  if (content.kind === 'workflowRun')
    return findPane(layout, (item) => item.kind === 'workflowRun' && item.runId === content.runId)
  if (content.kind === 'file') return paneOfFile(layout, content.path)
  if (content.kind === 'shell') return paneOfShell(layout, content.shell)
  if (content.kind === 'ticketCopy') return paneOfTicketCopy(layout, content.path, content.worktree)
  if (content.kind === 'worktreeFile') return paneOfWorktreeFile(layout, content)
  if (content.kind === 'gitDiff')
    return findPane(layout, (shown) => shown.kind === 'gitDiff' && sameDiffTarget(shown.target, content.target))
  if (content.kind === 'worktreeDiff')
    return findPane(layout, (shown) => shown.kind === 'worktreeDiff' && sameWorktreeDiff(shown.target, content.target))
  if (content.kind === 'gitRemoteBranches') return findPane(layout, (shown) => shown.kind === 'gitRemoteBranches')
  return paneOfSession(layout, content.id)
}

/** Ein freier Platz (leer, nicht gesperrt) in Lesereihenfolge, vom Ausgangsfeld bis zum Ende und dann ab dem Anfang. */
export function freeSlot(layout: Layout, anchor = layout.active): Pane | undefined {
  const slots = panes(layout)
  const at = Math.max(
    slots.findIndex(({ id }) => id === anchor),
    0
  )
  return [...slots.slice(at), ...slots.slice(0, at)].find(({ content, locked }) => !content && !locked)
}
