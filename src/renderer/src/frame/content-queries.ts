/**
 * Was ein Inhalt ist und welche Inhalte ein Schritt gehen lässt: Abfragen an `Content` und `Layout`, reine Logik ohne
 * Vue. Aus `main-view.ts` gelöst (oberflaechen-architektur/04), damit Stores und Komponenten für eine Abfrage nicht
 * den Reducer laden. Je Art eine Abfrage; fragt ein Feld ohne Inhalt oder mit einer anderen Art, ist die Antwort leer.
 */
import type { SessionId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'
import { panes, sameContent, sameThing, type Content, type Layout } from './layout'

/** Die Felder von `before`, die gehen: Ihr Inhalt steht danach in keinem Feld von `after` mehr. */
export function leavingOf(before: readonly Layout[], after: readonly Layout[]): PaneId[] {
  const kept = after.flatMap(panes).flatMap(({ content }) => content ?? [])
  return before
    .flatMap(panes)
    .filter(({ content }) => !content || !kept.some((one) => sameThing(one, content)))
    .map(({ id }) => id)
}

/** Was die montierten Anordnungen verlassen hat: Inhalte von `before`, die in `after` nicht mehr stehen. */
export function leftContents(before: readonly Layout[], after: readonly Layout[]): Content[] {
  const kept = after.flatMap(panes).flatMap(({ content }) => content ?? [])
  return before
    .flatMap(panes)
    .flatMap(({ content }) => (content && !kept.some((one) => sameContent(one, content)) ? [content] : []))
}

/** Die Session im Terminal eines Feldes, nicht in der Leseansicht. */
export function terminalOf(content: Content | undefined): SessionId | undefined {
  return content?.kind === 'session' && !content.reading ? content.id : undefined
}

/** Die Session in der Leseansicht eines Feldes. */
export function readingOf(content: Content | undefined): SessionId | undefined {
  return content?.kind === 'session' && content.reading ? content.id : undefined
}

/** Die Shell eines Feldes (terminal/42). */
export function shellOf(content: Content | undefined): string | undefined {
  return content?.kind === 'shell' ? content.shell : undefined
}

/** Die Worktree-Kopie eines Tickets in einem Feld (worktree-management/23). */
export function ticketCopyOf(content: Content | undefined): Extract<Content, { kind: 'ticketCopy' }> | undefined {
  return content?.kind === 'ticketCopy' ? content : undefined
}

/** Die Datei eines Worktrees neben dem Ordner in einem Feld, nur zum Lesen (worktree-management/16). */
export function worktreeFileOf(content: Content | undefined): Extract<Content, { kind: 'worktreeFile' }> | undefined {
  return content?.kind === 'worktreeFile' ? content : undefined
}

/** Der Diff einer Datei aus der Git-Leiste in einem Feld (git/06). */
export function gitDiffOf(content: Content | undefined): Extract<Content, { kind: 'gitDiff' }> | undefined {
  return content?.kind === 'gitDiff' ? content : undefined
}

/** Der Diff einer Datei aus der Ansicht eines Worktrees in einem Feld (worktree-management/30). */
export function worktreeDiffOf(content: Content | undefined): Extract<Content, { kind: 'worktreeDiff' }> | undefined {
  return content?.kind === 'worktreeDiff' ? content : undefined
}

/** Die Tabelle der Remote-Branches auf `origin` in einem Feld (git-integration/11, I18). */
export function gitRemoteBranchesOf(content: Content | undefined): boolean {
  return content?.kind === 'gitRemoteBranches'
}

/** Die Datei eines Feldes. */
export function fileOf(content: Content | undefined): string | undefined {
  return content?.kind === 'file' ? content.path : undefined
}
