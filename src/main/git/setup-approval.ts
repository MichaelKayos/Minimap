/**
 * Welche Befehle der Vorbereitung der Nutzer je Ordner zugelassen hat (Spec
 * Q34): lokal in `userData/worktree-setup.json`, nie im Repo, ein Schlüssel je
 * Umgebung mit genau der zugelassenen Liste. Ändert sich die Liste, gilt sie
 * nicht mehr (`sameCommands`). Ungültige Teile gelten als nicht zugelassen.
 * „Workflow konfigurieren › Worktrees“ zeigt die Liste und entzieht sie
 * (worktree-management/19).
 */
import { sameCommands } from '../../shared/git/worktree-setup'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import type { WorktreeProfile } from '../ports/worktree-profile'
import type { Logger } from '../ports/logger'

/** Ein Ordner als Schlüssel: unter Windows `\` als `/` und ohne Groß und klein, wie in `worktrees.json`. */

/** Die Zustimmungen, einmal im Zusammenbau angelegt. Gelesen wird bei jeder Frage: Die Datei ist klein. */
export function createSetupApprovals(profile: WorktreeProfile, log: Pick<Logger, 'error'>, platform: PathPlatform) {
  /** Die zugelassene Liste des Ordners; `undefined` ohne gültigen Eintrag oder wenn die Datei nicht lesbar ist. */
  function approvedOf(environmentPath: string): string[] | undefined {
    const stored = profile.commands(folderKey(environmentPath, platform))
    if (stored !== 'unavailable') return stored
    log.error('worktree-setup.read', 'io')
    return undefined
  }

  function set(path: string, commands?: readonly string[]) {
    const ok = profile.approve(folderKey(path, platform), commands)
    if (!ok) log.error('worktree-setup.write', 'io')
    return ok
  }

  return {
    /** Hat der Nutzer genau diese Befehle für den Ordner zugelassen? */
    approved: (environmentPath: string, commands: readonly string[]): boolean =>
      sameCommands(approvedOf(environmentPath), commands),
    /** Die zugelassene Liste des Ordners, für „Workflow konfigurieren › Worktrees“ (worktree-management/19). */
    commandsOf: approvedOf,
    /**
     * „Zustimmung entziehen“ (worktree-management/19): Der Eintrag des Ordners
     * geht; danach fragt Minimap wieder. `false`, wenn das Schreiben scheiterte.
     */
    revoke(environmentPath: string): boolean {
      return set(environmentPath)
    },
    /** Merkt die Zustimmung; scheitert das Schreiben, fragt Minimap beim nächsten Mal wieder. */
    approve(environmentPath: string, commands: readonly string[]): void {
      set(environmentPath, commands)
    }
  }
}

export type SetupApprovals = ReturnType<typeof createSetupApprovals>
