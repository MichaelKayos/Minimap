import { effectScope, onMounted, onScopeDispose, watch } from 'vue'
import { useProjectStartStore } from '../stores/project-start'
import { useSessionsStore } from '../stores/sessions'
import { useExplorerStore } from '../stores/explorer'
import { useWorkspaceLibraryStore } from '../stores/workspace-library'
import { reportError } from '../errors/report-error'
import type { Follower } from './use-followers'

type ProjectTask = 'shells' | 'sessions' | 'workspace' | 'files'

/** Die Anmeldung gehört auch nach einem await zum Scope des Projektfensters. */
export function useProjectStart(restoreShells: () => Promise<boolean>) {
  const project = useProjectStartStore()
  const sessions = useSessionsStore()
  const workspace = useWorkspaceLibraryStore()
  const explorer = useExplorerStore()
  const scope = effectScope()
  const abort = new AbortController()
  const signal = abort.signal
  onScopeDispose(() => abort.abort())
  function follow(store: Follower, ready: () => boolean, ok: () => boolean) {
    return new Promise<boolean>((resolve) => {
      scope.run(() => {
        store.follow()
        if (ready()) return resolve(ok())
        const stop = watch(ready, (done) => {
          if (!done) return
          stop()
          resolve(ok())
        })
        onScopeDispose(() => resolve(false))
      })
    })
  }
  async function run(id: ProjectTask, work: () => Promise<boolean>) {
    if (!scope.active) return
    project.begin(id)
    const settled = work()
      .catch((error) => {
        reportError('Projektstart: ' + id, error)
        return false
      })
      .then((success) => {
        if (scope.active) project.end(id, success ? 'done' : 'limited')
      })
    if (!signal.aborted)
      await Promise.race([
        settled,
        new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }))
      ])
  }
  onMounted(async () => {
    project.end('view')
    await run('shells', restoreShells)
    await run('sessions', () =>
      follow(
        sessions,
        () => !sessions.loadingLists,
        () => !sessions.failure
      )
    )
    await run('workspace', () =>
      follow(
        workspace,
        () => workspace.ready,
        () => !workspace.loadFailure
      )
    )
    await run('files', () =>
      follow(
        explorer,
        () => explorer.complete,
        () => !explorer.rows.some((row) => row.kind === 'note' && row.note === 'unreadable')
      )
    )
  })
  function background() {
    project.hidden = true
    abort.abort()
  }
  return { project, background }
}
