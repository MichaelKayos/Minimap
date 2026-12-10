/**
 * Was die Rückfragen „Aufräumen“ und „Eintrag entfernen …“ nennen
 * (worktree-management/11, Q18, Q25, Q30). Reine Funktionen.
 */
import type { Session } from '../../../shared/session'
import { titleOf } from './status'

/** So viele ignorierte Dateien stehen in der Rückfrage; den Rest nennt eine Zahl. */
const IGNORED_SHOWN = 8

/**
 * Die Sessions, die sich nach dem Aufräumen nicht mehr fortsetzen lassen
 * (Q18): alle im Worktree, auch archivierte, mit ihrem Titel.
 */
export function lostSessions(sessions: readonly Session[] | undefined, path: string): string[] {
  return (sessions ?? []).filter((session) => session.worktree === path).map((session) => titleOf(session))
}

/** Die ersten ignorierten Dateien und wie viele danach noch kommen. */
export function ignoredPreview(ignored: readonly string[]): { shown: string[]; more: number } {
  const shown = ignored.slice(0, IGNORED_SHOWN)
  return { shown, more: ignored.length - shown.length }
}

/** Die Branches, die beim Entfernen verwaister Einträge bleiben (Q30), ohne Einträge ohne Branch, jeder einmal. */
export function keptBranches(entries: readonly { branch: string | null }[]): string[] {
  return [...new Set(entries.flatMap(({ branch }) => (branch ? [branch] : [])))]
}
