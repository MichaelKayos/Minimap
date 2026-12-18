/**
 * Bereitet einen Lauf für den MCP-Server `minimap-interactions` vor
 * (agent-driven-interactions/02, Q75): nur für eine ausdrücklich aktivierte
 * Umgebung und nur, wenn dieser Build den MCP-Prozess starten kann. Die
 * Umgebung ergibt sich aus dem Arbeitsordner wie im Fenster (`environment-of.ts`):
 * auch ein Worktree oder Unterordner gehört zu ihr, und ihre Fragen liegen unter
 * ihrem Pfad, gleich in welcher Schreibung der Lauf startet. Dann ein Token je
 * Lauf, die Datei für `--mcp-config` (0600) und beim Ende des Laufs Widerruf und
 * Löschen. Die Pipe geht beim ersten Lauf auf und bleibt offen; scheitert sie,
 * versucht der nächste Lauf es wieder. Reste früherer Programmläufe (etwa nach
 * einem Absturz) räumt der Start weg, bevor die erste Datei entsteht.
 */
import type { AbsolutePath } from '../../shared/brands'
import { interactionsMcpConfig } from '../../shared/interactions/mcp'
import type { InteractionLaunch, InteractionRun } from '../ports/interaction-launch'
import type { Logger } from '../ports/logger'
import type { StudioPipeListener, LocalToolHost } from '../ports/studio-tool'
import type { InteractionGateway } from './gateway'

interface InteractionLaunchParts {
  /** Die Umgebung des Arbeitsordners, mit dem Pfad, unter dem die App sie kennt. */
  environmentOf(cwd: AbsolutePath): AbsolutePath | undefined
  /** Ist diese Umgebung aktiviert? */
  enabled(environmentPath: AbsolutePath): boolean
  host: LocalToolHost
  gateway: InteractionGateway
  /** Wer aufruft; für native Claude-Läufe `claude`. */
  principal: string
  log: Pick<Logger, 'error'>
}

export function createInteractionLaunch(parts: InteractionLaunchParts): InteractionLaunch & { dispose(): void } {
  const { host, gateway, log } = parts
  let listening: Promise<StudioPipeListener | undefined> | undefined
  const swept = host.clearConfigs()

  /** Die Pipe; ein Fehlschlag steht im Protokoll und bleibt nicht gemerkt. */
  function listen(): Promise<StudioPipeListener | undefined> {
    const failed = (error: unknown) => {
      log.error('Pipe des Servers minimap-interactions öffnen', error)
      listening = undefined
      return undefined
    }
    listening ??= host
      .listen(() => gateway.connect())
      .then((listener) => ('reason' in listener ? failed(listener.reason) : listener), failed)
    return listening
  }

  async function prepareRun({ cwd, sessionId, runId }: InteractionRun) {
    const server = host.server
    const environmentId = server && parts.environmentOf(cwd)
    if (!environmentId || !parts.enabled(environmentId)) return undefined
    const listener = await listen()
    if (!listener) return undefined
    await swept
    const { token, grant } = gateway.issue({ environmentId, root: cwd, principal: parts.principal, sessionId, runId })
    // Je Grant eine Datei: Zwei Läufe überschreiben nie gegenseitig ihr Token.
    const key = `interactions-${grant.id.toLowerCase()}`
    const configPath = await host.writeConfig(key, interactionsMcpConfig(server, listener.address, token))
    if (typeof configPath !== 'string') {
      gateway.revoke(grant.id)
      log.error('Konfiguration des Servers minimap-interactions schreiben', configPath.reason)
      return undefined
    }
    return {
      configPath,
      async release() {
        gateway.revoke(grant.id)
        await host.removeConfig(key)
      }
    }
  }

  return {
    /** Wirft nie: Ein Fehler steht im Protokoll, der Lauf startet ohne den Server. */
    prepare: (run) =>
      prepareRun(run).catch((error: unknown) => {
        log.error('Lauf für minimap-interactions vorbereiten', error)
        return undefined
      }),
    dispose() {
      void listening?.then((listener) => listener?.dispose())
    }
  }
}
