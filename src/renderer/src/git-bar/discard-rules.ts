/**
 * Regeln für „Änderungen verwerfen“ in der Git-Leiste (git-integration/06, I4, I5):
 * Trennung in verfolgte (`restore`) und nicht verfolgte (gesperrt) Dateien,
 * Titel, Sessions-Hinweis und Fehlergrund als Wort. Reines Modul ohne `vue` und ohne Store.
 */
import type { GitActionReason } from '../../../shared/git/git-actions'
import type { FolderSession } from '../../../shared/git/main-folder-sessions'
import { m } from '../composables/use-i18n'
import type { GitFileRow } from './file-rows'

/** Die Dateien, die eine Verwerfen-Rückfrage nennt und an `discard` übergibt. */
export interface DiscardSelection {
  rows: GitFileRow[]
  tracked: string[]
  untracked: string[]
}

/**
 * Trennt Zeilen in verfolgte (`tracked`) und nicht verfolgte (`untracked`) Pfade,
 * dedupliziert nach Pfad und lässt Konflikte aus (die verwirft die Leiste nicht).
 */
export function discardSelection(input: readonly GitFileRow[]): DiscardSelection {
  const seen = new Set<string>()
  const rows: GitFileRow[] = []
  const tracked: string[] = []
  const untracked: string[] = []
  for (const row of input) {
    if (row.change === 'conflict' || seen.has(row.path)) continue
    seen.add(row.path)
    rows.push(row)
    if (row.change === 'untracked') untracked.push(row.path)
    else tracked.push(row.path)
  }
  return { rows, tracked, untracked }
}

/** Titel der Rückfrage: bei einer Datei ihr Name, bei mehreren die Anzahl (I5). */
export function discardTitle(rows: readonly Pick<GitFileRow, 'name'>[]): string {
  const texts = m().gitDiscard
  return rows.length === 1 ? texts.titleOne(rows[0]!.name) : texts.titleMany(rows.length)
}

/** Hinweis auf laufende Sessions im Hauptordner für die Rückfrage (I4), sonst `undefined`. */
export function discardSessionsText(sessions: readonly FolderSession[]): string | undefined {
  if (sessions.length === 0) return undefined
  const { gitActions, gitDiscard } = m()
  const names = sessions.map((session) => (session.title ?? '').trim() || gitDiscard.unnamedSession).join(', ')
  return gitDiscard.sessionsNamed(gitActions.sessionsWorking(sessions.length), names)
}

/** Grund einer fehlgeschlagenen Verwerfen-Aktion als Wort (`gitActions.reasons`), optional mit Git's erster Zeile. */
export function discardOutcomeText(reason: GitActionReason, gitMessage?: string): string {
  const { gitActions, gitDiscard } = m()
  const word = gitDiscard.outcome(gitActions.reasons[reason])
  return gitMessage ? `${word} — ${gitMessage}` : word
}

export function canConfirmDiscard(selection: { untracked: string[]; proof?: string } | undefined, busy: boolean) {
  return !!selection && !busy && (!selection.untracked.length || !!selection.proof)
}
