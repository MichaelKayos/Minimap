/**
 * Haupt-Teil der Kern-Erweiterung Worktrees (erweiterungen/08, nur die Verwaltung): Er meldet den Bereich
 * `worktrees` mit den alten Kanälen an. Die Worktrees der Umgebungen (`parts.worktrees`) und was sie hält
 * (`worktreeHeld`, mit einer laufenden Vorbereitung) bleiben Dienste des Kerns: Sessions und Autopilot legen
 * Worktrees auch ohne die Erweiterung an. Abgeschaltet enden ihre Routen.
 */
import { worktreesPlugin } from '../../../../shared/plugins/worktrees'
import { routeWorktrees, type WorktreeManagementParts } from '../../routes/worktrees'
import { defineMainPlugin } from '../define'

/** Was der Teil aus dem Zusammenbau braucht; `routeAll` prüft beim Übersetzen, dass es da ist. */
interface WorktreesParts {
  worktrees: WorktreeManagementParts['worktrees']
  registry: WorktreeManagementParts['registry']
  system: { shell: WorktreeManagementParts['shell'] }
  worktreeHeld: WorktreeManagementParts['held']
}

export const worktreesMain = defineMainPlugin(worktreesPlugin, {
  routes: (router, parts: WorktreesParts) => ({
    worktrees: routeWorktrees(router, {
      worktrees: parts.worktrees,
      registry: parts.registry,
      shell: parts.system.shell,
      held: parts.worktreeHeld
    })
  })
})
