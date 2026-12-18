/**
 * Was der Kopf der Ansicht und das Menü ⋯ an einem Worktree tun
 * (worktree-management/28): dieselben Einträge aus dem Register mit dem Wort,
 * warum einer gesperrt ist, der eine Schritt darunter und was jeder auslöst.
 * Beim Hauptordner nur die Werkzeuge (worktree-management/31). Die Einträge
 * baut `sessions/worktree-offers`; hier nur die Stores und was die Einträge auslösen.
 */
import type { Handlers } from '../../../shared/commands'
import type { WorktreeMenuCommandId } from '../../../shared/worktree-menu-commands'
import type { WorktreeView } from '../../../shared/git/worktrees'
import { api } from '../app/api'
import {
  mainFolderTools,
  worktreeActions,
  type WorktreeActions,
  type WorktreeMenuSources
} from '../sessions/worktree-offers'
import { useSessionsStore } from '../stores/sessions'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorktreePreparationStore } from '../stores/worktree-preparation'
import { useWorktreeManagementStore } from '../stores/worktree-management'
import { useWorktreesStore } from '../stores/worktrees'
import { useMessages } from './use-i18n'

/** Was die Einträge auslösen; beim Hauptordner nur die Werkzeuge. */
type Runs = Handlers<WorktreeMenuCommandId, void>
type ToolId = 'worktree-open-folder' | 'worktree-open-terminal' | 'worktree-copy-path'

export function useWorktreeActions(): {
  actionsOf: (worktree: WorktreeView) => WorktreeActions
  runsOf: (path: string) => { readonly [id in WorktreeMenuCommandId]: () => void }
  mainFolderTools: () => WorktreeActions['tools']
  mainFolderRuns: (environmentPath: string) => Runs
} {
  const t = useMessages()
  const store = useWorktreesStore()
  const management = useWorktreeManagementStore()
  const sessions = useSessionsStore()
  const preparation = useWorktreePreparationStore()
  const workflow = useWorkflowStateStore()
  const sources = (): WorktreeMenuSources => ({ messages: t.value, host: api.host.id, features: store.offers })

  /** Die Werkzeuge an `folder`; das Terminal startet in `shellIn` (`null`: im Hauptordner). */
  const toolRuns = (folder: string, shellIn: string | null): { readonly [id in ToolId]: () => void } => ({
    'worktree-open-folder': () => void management.openFolder(folder),
    'worktree-open-terminal': () => store.openShell(shellIn),
    'worktree-copy-path': () => store.copyPath(folder)
  })

  return {
    actionsOf: (worktree) =>
      worktreeActions(
        worktree,
        {
          inRaster: sessions.inRaster,
          openShells: store.openShellsIn(worktree.path),
          progress: workflow.ticketProgressOf(worktree.owner)
        },
        sources()
      ),
    runsOf: (path) => ({
      ...toolRuns(path, path),
      'worktree-merge': () => store.merge(path),
      'worktree-clean-up': () => management.cleanUp(path),
      'worktree-remove-entry': () => management.removeEntry(path),
      'worktree-remove': () => management.removeWorktree(path),
      'worktree-prepare': () => void preparation.open(path)
    }),
    mainFolderTools: () => mainFolderTools(sources()),
    mainFolderRuns: (environmentPath) => toolRuns(environmentPath, null)
  }
}
