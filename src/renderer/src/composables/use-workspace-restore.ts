import { watch } from 'vue'
import type { StoredLayout } from '../../../shared/contract/stored-layout'
import { api } from '../app/api'
import { resolveWith, type Resolve } from '../frame/layout-memory'
import { workspaceReferences } from '../frame/workspace-plan'
import { useSessionsStore } from '../stores/sessions'
import { useShellsStore } from '../stores/shells'
import { isReadOnly, useTerminalsStore } from '../stores/terminals'

/** Die Ressourcen eines Arbeitsstands werden geprüft, bevor er sichtbar wird. */
export function useWorkspaceRestore() {
  const sessions = useSessionsStore()
  const shells = useShellsStore()
  const terminals = useTerminalsStore()

  function sessionFacts(): Promise<void> {
    if (sessions.sessions || sessions.failure) return Promise.resolve()
    return new Promise((resolve) =>
      watch([() => sessions.sessions, () => sessions.failure], () => resolve(), { once: true })
    )
  }

  return async (layout: StoredLayout): Promise<Resolve> => {
    const { files, hasSession } = workspaceReferences(layout)
    const [missing] = await Promise.all([
      files.length ? api.app.missingFiles(files).catch(() => files) : [],
      shells.restore(),
      hasSession ? sessionFacts() : undefined
    ])
    return resolveWith(
      sessions.sessions ?? [],
      (session) => isReadOnly(session) || !terminals.openIds.includes(session.id),
      { missing: new Set<string>(missing ?? files), shells: shells.ids }
    )
  }
}
