import type { CoreFields } from '../core-fields'
/**
 * Haupt-Teil der Kern-Erweiterung Worktrees (erweiterungen/08, nur die Verwaltung): Er meldet den Bereich
 * `worktrees` mit den alten Kanälen an. Die Worktrees der Umgebungen (`core.worktrees`) und was sie hält
 * (`worktreeHolds`, mit einer laufenden Vorbereitung, geteilt mit der Erweiterung Git) bleiben Dienste des Kerns:
 * Sessions und Autopilot legen Worktrees auch ohne die Erweiterung an. Sie startet nach Git (`uses` in den Daten).
 * Abgeschaltet enden ihre Routen.
 *
 * `worktrees.added` und `worktrees.removed` (architecture/127) entstehen in `./events.ts` aus der Liste der Wächter
 * des Kerns; abgeschaltet hört sie nicht zu und meldet nichts. Ein offener Ordner startet sie (`environmentOpened`).
 */
import { routeWorktrees, type WorktreeManagementParts } from '../../routes/worktrees'
import type { CoreContext } from '../core-context'
import { worktreesWithContract } from '../../../../shared/plugins/worktrees/contract'
import { defineMainPlugin } from '../define'
import { createWorktreeEvents, type WorktreeGitFiles, type WorktreeLists } from './events'

/** Was der Teil aus dem Zusammenbau braucht; `routeAll` prüft beim Übersetzen, dass es da ist. */
interface WorktreesCore {
  worktrees: WorktreeManagementParts['worktrees'] & WorktreeLists
  /** Ob der Ordner der Umgebung da ist. */
  gitFiles: WorktreeGitFiles['files']
  /** Die Kennung eines Worktrees, für `worktrees.*` (wie `git.*`), aus dem Port `Git` (architecture/134). */
  git: { checkout: WorktreeGitFiles['checkout'] }
  registry: WorktreeManagementParts['registry']
  system: { shell: WorktreeManagementParts['shell'] }
  /** Was Worktrees hält, geteilt mit dem Bereich Git der Erweiterung Git (architecture/130). */
  worktreeHolds: { held: WorktreeManagementParts['held'] }
}

export const worktreesMain = defineMainPlugin(worktreesWithContract, {
  fields: {
    worktrees: true,
    gitFiles: true,
    git: { checkout: true },
    registry: true,
    system: { shell: true },
    worktreeHolds: { held: true }
  } satisfies CoreFields<WorktreesCore>,
  provides: (context: CoreContext<WorktreesCore, Record<never, never>, typeof worktreesWithContract>) => {
    const { core } = context
    // Der Port Git erst beim Aufruf gelesen (architecture/134).
    const checkout: WorktreeGitFiles['checkout'] = {
      idOfWorktree: (...args) => core.git.checkout.idOfWorktree(...args)
    }
    return createWorktreeEvents(core.worktrees, { files: core.gitFiles, checkout }, context)
  },
  routes: (router, { core }) => ({
    worktrees: routeWorktrees(router, {
      worktrees: core.worktrees,
      registry: core.registry,
      shell: core.system.shell,
      held: core.worktreeHolds.held
    })
  }),
  contributes: {
    environmentOpened({ provided }, root) {
      provided.seed(root)
      return { dispose: () => undefined }
    }
  }
})
