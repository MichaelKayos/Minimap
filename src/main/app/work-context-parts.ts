/**
 * Die Arbeitsstände im Zusammenbau (M15, Tickets 49 und 69): der Dienst und der optionale lokale
 * MCP-Zugang, der dieselben Werkzeuge und dieselbe Prüfung nutzt. Eine Terminal-Session trägt MCP,
 * wenn sie eine Claude-Session dieses Ordners ist und keine native; ihre Herkunft prüft die PID
 * laut `claude agents`. Ohne lesbare PID gibt es keinen Nachweis und damit keine Bindung.
 */
import { randomBytes, randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { sessionIdFrom, type AbsolutePath } from '../../shared/brands'
import { workContextMcp as mcpEntries } from '../../shared/contract/work-context-mcp'
import { pathPlatformFor } from '../../shared/path-containment'
import type { AppFiles } from '../host'
import type { Broadcast } from '../page/publish'
import type { ClaudeCli } from '../ports/claude-cli'
import type { AppParts } from './app-parts'
import type { NativeSessions, Sessions } from '../sessions'
import { createMcpAccess, createWorkContexts } from '../work-contexts'
import type { createLifecycle } from './lifecycle'

interface WorkContextSources {
  own: ReturnType<typeof createLifecycle>['own']
  parts: Pick<AppParts, 'workContexts' | 'workContextMcp'>
  appFiles: AppFiles
  gitFiles: AppParts['gitFiles']
  /** Die Dateien der Umgebungen, für den Export der Austauschfassung (Ticket 67). */
  files: Parameters<typeof createWorkContexts>[3]
  platform: { id: string }
  cli: Pick<ClaudeCli, 'listAgents'>
  sessions: Pick<Sessions, 'cwdInEnvironment'>
  nativeSessions: Pick<NativeSessions, 'find'>
  broadcast: Broadcast
}

export function workContextStorage(
  sources: Pick<WorkContextSources, 'own' | 'parts' | 'appFiles' | 'gitFiles' | 'files'>
) {
  const { own, parts, appFiles } = sources
  return own(
    createWorkContexts(parts.workContexts(appFiles.file), sources.gitFiles, Date.now, sources.files, [
      // Profil, Nutzerdaten und Protokolle: Pfade darin verlassen den Bestand nie (Ticket 67.2).
      homedir(),
      appFiles.file(),
      appFiles.logFolder()
    ])
  )
}
export function workContextParts(
  sources: Omit<WorkContextSources, 'gitFiles' | 'files'> & { workContexts: ReturnType<typeof workContextStorage> }
) {
  const { workContexts, own, parts, appFiles, cli, sessions, nativeSessions, broadcast } = sources
  async function terminalOf(environment: AbsolutePath, session: string) {
    const id = sessionIdFrom(session)
    if (!id || 'value' in nativeSessions.find(environment, id)) return undefined
    const cwd = await sessions.cwdInEnvironment(environment, id)
    return cwd && { instance: 'claude', cwd }
  }
  const workContextMcp = own(
    createMcpAccess({
      contexts: workContexts,
      host: parts.workContextMcp?.(appFiles),
      broadcast,
      now: Date.now,
      token: () => randomBytes(32).toString('hex'),
      id: randomUUID,
      platform: pathPlatformFor(sources.platform.id),
      terminalOf,
      async verify(session, ppid) {
        const listed = (await cli.listAgents()).find(({ sessionId }) => sessionId === session)
        return typeof listed?.pid === 'number' && listed.pid === ppid
      },
      changed: () => broadcast(mcpEntries.changed, { at: Date.now() })
    })
  )
  return { workContexts, workContextMcp }
}
