/**
 * Stashes in der Git-Leiste (git-integration/10, I15): Anzeige von Nachricht,
 * Branch, Dateien eines Stashes als Zeilen mit ihrem Diff-Ziel, und Texte für
 * Rückfragen bei Sessions (I4) und Ergebnis-Gründe als Wort. Reines Modul ohne
 * `vue` und ohne Store.
 */
import type { GitActionReason } from '../../../shared/git/git-actions'
import type { FolderSession } from '../../../shared/git/main-folder-sessions'
import type { Stash, StashFile } from '../../../shared/git/stashes'
import { m } from '../composables/use-i18n'
import { splitPath, type GitFileRow } from './file-rows'

/** Die Nachricht eines Stashes; ohne eigene Nachricht „WIP auf <Branch>“ bzw. „WIP“. */
export function stashLabel(stash: Pick<Stash, 'message' | 'branch'>): string {
  const text = stash.message?.trim()
  return text ? text : m().gitStashes.wip(stash.branch)
}

/** Der Branch eines Stashes oder „losgelöst“ bei losgelöstem HEAD. */
export function stashBranchLabel(stash: Pick<Stash, 'branch'>): string {
  return stash.branch ?? m().gitStashes.detached
}

/**
 * Die Dateien eines Stashes als Zeilen für `GitFileRow`. Verfolgte Dateien
 * zeigen ihren Diff am Stash-Commit, nicht verfolgte (`-u`) an seinem dritten
 * Elter (`untracked`).
 */
export function stashFileRows(
  stash: Pick<Stash, 'index' | 'hash' | 'untracked'>,
  files: readonly StashFile[]
): GitFileRow[] {
  return files.map((file) => {
    const hash = file.untracked && stash.untracked ? stash.untracked : stash.hash
    return {
      key: `${stash.hash}:${file.untracked ? 'u' : 't'}:${file.path}`,
      path: file.path,
      ...splitPath(file.path),
      change: file.change,
      lines: { added: file.added, deleted: file.deleted },
      target: { kind: 'stash', index: stash.index, hash, path: file.path, from: file.from }
    }
  })
}

/** Der Hinweis auf laufende Sessions im Hauptordner für die Rückfrage (I4). */
export function sessionsGuardText(sessions: readonly FolderSession[]): string {
  const { gitActions, gitStashes } = m()
  const names = sessions.map((session) => (session.title ?? '').trim() || gitStashes.unnamedSession).join(', ')
  return gitStashes.sessionsNamed(gitActions.sessionsWorking(sessions.length), names)
}

/** Der Grund einer fehlgeschlagenen Stash-Aktion als Wort, etwa „Stash: Konflikte“. */
export function stashOutcomeText(reason: GitActionReason): string {
  const { gitActions, gitStashes } = m()
  return gitStashes.outcome(gitActions.reasons[reason])
}

/** Optionale Stash-Nachricht: leer oder nur Leerzeichen zählt als keine Nachricht. */
export function normalizeStashMessage(raw: string): string | undefined {
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export function canRemoveStash(stash: { proof?: string }, busy: boolean) {
  return !!stash.proof && !busy
}
