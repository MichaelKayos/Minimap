/**
 * Welche Befehle der Vorbereitung der Nutzer je Ordner zugelassen hat (Spec
 * Q34): lokal in `userData/worktree-setup.json`, nie im Repo, ein Schlüssel je
 * Umgebung mit genau der zugelassenen Liste. Ändert sich die Liste, gilt sie
 * nicht mehr (`sameCommands`). Ungültige Teile gelten als nicht zugelassen.
 * „Workflow konfigurieren › Worktrees“ zeigt die Liste und entzieht sie
 * (worktree-management/19).
 */
import * as v from 'valibot'
import { sameCommands } from '../../shared/git/worktree-setup'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Logger } from '../ports/logger'

const approval = v.object({ commands: v.array(v.string()) })

/** Ein Ordner als Schlüssel: unter Windows `\` als `/` und ohne Groß und klein, wie in `worktrees.json`. */

/** Die Zustimmungen, einmal im Zusammenbau angelegt. Gelesen wird bei jeder Frage: Die Datei ist klein. */
export function createSetupApprovals(appData: AppData, log: Pick<Logger, 'error'>, platform: PathPlatform) {
  /** Die zugelassene Liste des Ordners; `undefined` ohne gültigen Eintrag oder wenn die Datei nicht lesbar ist. */
  function approvedOf(environmentPath: string): string[] | undefined {
    try {
      const stored = asObject(appData.read(APP_FILES.worktreeSetup))[folderKey(environmentPath, platform)]
      const parsed = v.safeParse(approval, stored)
      return parsed.success ? parsed.output.commands : undefined
    } catch (error) {
      log.error('worktree-setup.read', error)
      return undefined
    }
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
      try {
        appData.setKey(APP_FILES.worktreeSetup, folderKey(environmentPath, platform), undefined)
        return true
      } catch (error) {
        log.error('worktree-setup.write', error)
        return false
      }
    },
    /** Merkt die Zustimmung; scheitert das Schreiben, fragt Minimap beim nächsten Mal wieder. */
    approve(environmentPath: string, commands: readonly string[]): void {
      try {
        appData.setKey(APP_FILES.worktreeSetup, folderKey(environmentPath, platform), { commands: [...commands] })
      } catch (error) {
        log.error('worktree-setup.write', error)
      }
    }
  }
}

export type SetupApprovals = ReturnType<typeof createSetupApprovals>
