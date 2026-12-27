/**
 * Reine Regeln und Texte für Pull bei Divergenz und Konflikte nach Merge oder
 * Rebase in der Git-Leiste (git-integration/09, I4, I8, I9, I23). Ohne Vue,
 * Pinia und Store; Sprache über `m()`.
 */
import type { CheckoutOperation } from '../../../shared/git/checkout-status'
import type { OpenOperation } from '../../../shared/git/git-actions'
import type { FolderSession } from '../../../shared/git/main-folder-sessions'
import type { WorkingChange, WorkingState } from '../../../shared/git/working-changes'
import type { NewSessionRequest } from '../../../shared/new-session'
import { m } from '../composables/use-i18n'
import { sessionGuardBody } from './sync-rules'

/** Nur Merge und Rebase haben Konflikt-Aktionen in der Leiste (I9, I23). */
export function openConflictOperation(operation: CheckoutOperation | null | undefined): OpenOperation | null {
  return operation === 'merge' || operation === 'rebase' ? operation : null
}

/** Die Pfade der noch offenen Konflikte unter „Änderungen“. */
export function conflictPaths(changes: readonly WorkingChange[]): string[] {
  return changes.filter(({ change }) => change === 'conflict').map(({ path }) => path)
}

/** Überschrift über den Dateigruppen: bei Merge/Rebase mit Konfliktzahl, sonst nur das Wort. */
export function operationHeading(operation: CheckoutOperation, conflictCount: number): string {
  const open = openConflictOperation(operation)
  if (open) return m().gitConflicts.operationStatus(open, conflictCount)
  return m().gitBar.changes.operation[operation]
}

/** „Fortsetzen“ ist erst aktiv, wenn keine Konflikte mehr offen sind und nichts läuft (I9). */
export function canContinueOperation(openConflicts: number, busy: boolean): boolean {
  return !busy && openConflicts === 0
}

/** „Mit Claude lösen“ ist nur aktiv, solange mindestens ein Konflikt offen ist und nichts läuft. */
export function canSolveWithClaude(openConflicts: number, busy: boolean): boolean {
  return !busy && openConflicts > 0
}

/** Text der destruktiven Rückfrage vor `merge --abort` / `rebase --abort`, inkl. laufender Sessions (I4, I9). */
export function abortConfirmBody(
  operation: OpenOperation,
  openConflicts: number,
  sessions: readonly FolderSession[]
): string {
  const base = m().gitConflicts.abortConfirm.body(operation, openConflicts)
  if (sessions.length === 0) return base
  return `${base}\n\n${sessionGuardBody(sessions)}`
}

/** Session-Auftrag für „Mit Claude lösen“ im Hauptordner (`folder: ''`, ohne Worktree, I9, I12). */
export function claudeConflictRequest(
  operation: OpenOperation,
  paths: readonly string[],
  branch: string | null,
  upstream: string | null
): NewSessionRequest | undefined {
  if (paths.length === 0) return undefined
  const texts = m().gitConflicts.claude
  return {
    folder: '',
    name: texts.sessionName,
    prompt: texts.prompt(operation, paths, branch, upstream)
  }
}

export function mergeCaption(state: WorkingState) {
  return state.mergeSubject ?? m().gitConflicts.dock.mergeMessage(state.branch, state.upstream)
}
export function unresolved(listed: number, observed?: number) {
  return Math.max(listed, observed ?? 0)
}
