import { watch } from 'vue'
import type { StoredLayout } from '../../../shared/contract/stored-layout'
import type { Session } from '../../../shared/session'
import { api } from '../app/api'
import { resolveWith } from '../frame/layout-memory'
import { workspaceReferences } from '../frame/workspace-plan'
import { useSessionsStore } from '../stores/sessions'
import { useShellsStore } from '../stores/shells'
import { isReadOnly, useTerminalsStore } from '../stores/terminals'

/** Wartet auf die Session-Liste oder ihren Ladefehler. */
export function useWorkspaceSessionList(): (needed: boolean) => Promise<Session[] | undefined> {
  const sessions = useSessionsStore()
  return async (needed) => {
    if (!needed) return []
    if (!sessions.sessions && !sessions.failure) {
      await new Promise<void>((resolve) =>
        watch([() => sessions.sessions, () => sessions.failure], () => resolve(), { once: true })
      )
    }
    return sessions.sessions
  }
}

/** Die Ressourcen eines Arbeitsstands werden geprüft, bevor er sichtbar wird. */
export function useWorkspaceRestore() {
  const sessionList = useWorkspaceSessionList()
  const shells = useShellsStore()
  const terminals = useTerminalsStore()
  return async (layout: StoredLayout) => {
    const { files, hasSession } = workspaceReferences(layout)
    const [missing, sessions] = await Promise.all([
      files.length ? api.app.missingFiles(files).catch(() => files) : [],
      sessionList(hasSession),
      shells.restore()
    ])
    const resolve = resolveWith(
      sessions ?? [],
      (session) => isReadOnly(session) || !terminals.openIds.includes(session.id),
      { missing: new Set<string>(missing ?? files), shells: shells.ids }
    )
    return { resolve, sessionListFailed: sessions === undefined }
  }
}
