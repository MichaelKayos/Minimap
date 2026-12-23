/**
 * Bereitet einen Lauf für den MCP-Server `minimap-interactions` vor
 * (agent-driven-interactions/02, Q75): nur für eine ausdrücklich aktivierte
 * Umgebung und nur, wenn dieser Build den MCP-Prozess starten kann. Die
 * Umgebung ergibt sich aus dem Arbeitsordner wie im Fenster (`environment-of.ts`):
 * auch ein Worktree oder Unterordner gehört zu ihr, und ihre Fragen liegen unter
 * ihrem Pfad, gleich in welcher Schreibung der Lauf startet. Dann ein Token je
 * Lauf, der Eintrag des Servers (für `mcp_set_servers` über stdin, Ticket 05) und beim
 * Ende des Laufs der Widerruf; eine Datei bekommt ein Lauf nicht (B22). Die Pipe geht beim
 * ersten Lauf auf und bleibt offen; scheitert sie, versucht der nächste Lauf es wieder.
 * Dateien früherer Fassungen (`interactions-*.json`) räumt der Start weg. Meldet
 * der Lauf, dass er den Server nicht bekam (`report`), steht das im Protokoll
 * und das Token endet sofort (Ticket 10).
 *
 * Dieselbe Pipe bedient die Sessions aus `claude --bg` (`sessions`, Q96, `session-tool.ts`); ihre Dateien bleiben
 * beim Aufräumen stehen.
 */
import type { AbsolutePath } from '../../shared/brands'
import { interactionsMcpServers } from '../../shared/interactions/mcp'
import type { InteractionLaunch, InteractionRun, InteractionServerOutcome } from '../ports/interaction-launch'
import type { Logger } from '../ports/logger'
import type { StudioPipeListener, LocalToolHost } from '../ports/studio-tool'
import type { ProfileDocument } from '../ports/interaction-profile'
import type { InteractionGateway } from './gateway'
import { createInteractionSessionTool } from './session-tool'

interface InteractionLaunchParts {
  /** Die Umgebung des Arbeitsordners, mit dem Pfad, unter dem die App sie kennt. */
  environmentOf(cwd: AbsolutePath): AbsolutePath | undefined
  /** Ist diese Umgebung aktiviert? */
  enabled(environmentPath: AbsolutePath): boolean
  /** Hat der Nutzer den Skill eingeschaltet (Ticket 14)? Beim Start jedes Laufs gefragt; ohne aus. */
  skill?: () => boolean
  host: LocalToolHost
  gateway: InteractionGateway
  /** Wer aufruft, wenn der Lauf es nicht selbst nennt; für native Claude-Läufe `claude`. */
  principal: string
  /** Wo die App sich merkt, welche Session aus `claude --bg` welche Datei hat (Q96). */
  sessionFiles: ProfileDocument
  log: Pick<Logger, 'error'>
}

/** Dateien der Läufe früherer Fassungen; die Dateien der Sessions aus `claude --bg` beginnen anders und bleiben. */
const RUN_KEY_PREFIX = 'interactions-'

export function createInteractionLaunch(parts: InteractionLaunchParts) {
  const { host, gateway, log } = parts
  let listening: Promise<StudioPipeListener | undefined> | undefined
  const swept = host.clearConfigs(RUN_KEY_PREFIX)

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

  async function prepareRun({ cwd, sessionId, runId, principal = parts.principal }: InteractionRun) {
    const server = host.server
    const environmentId = server && parts.environmentOf(cwd)
    if (!environmentId || !parts.enabled(environmentId)) return undefined
    const listener = await listen()
    if (!listener) return undefined
    await swept
    const { token, grant } = gateway.issue({ environmentId, root: cwd, principal, sessionId, runId })
    // Der Skill steht nur in der Umgebung des MCP-Prozesses dieses Laufs: keine Datei, kein Hook (ADR 0028). Die
    // Server gehen als Daten in den Lauf (`mcp_set_servers`, Codex-Schalter); eine Datei liest kein Lauf (B22).
    const servers = interactionsMcpServers(server, listener.address, token, { skill: parts.skill?.() === true })
    return {
      servers,
      async release() {
        gateway.revoke(grant.id)
      },
      // Ohne Server im Lauf braucht niemand das Token mehr; der Lauf selbst geht weiter (Ticket 05, 10).
      report(outcome: InteractionServerOutcome) {
        if (outcome === 'connected') return
        log.error('Lauf ohne Server minimap-interactions', outcome)
        gateway.revoke(grant.id)
      }
    }
  }

  const launch: InteractionLaunch = {
    /** Wirft nie: Ein Fehler steht im Protokoll, der Lauf startet ohne den Server. */
    prepare: (run) =>
      prepareRun(run).catch((error: unknown) => {
        log.error('Lauf für minimap-interactions vorbereiten', error)
        return undefined
      })
  }
  return {
    ...launch,
    sessions: createInteractionSessionTool({ ...parts, listen, swept }),
    dispose() {
      void listening?.then((listener) => listener?.dispose())
    }
  }
}
