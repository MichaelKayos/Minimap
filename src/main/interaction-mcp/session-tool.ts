/**
 * Der MCP-Server `minimap-interactions` für Sessions, die `claude --bg` startet (Q96, wie das Studio-Werkzeug in
 * `../studio/tool.ts`): Terminal-Starts aus dem Dialog und Ticketläufe des Autopiloten. Nur wenn die Interaktionen für
 * die Umgebung des Arbeitsordners an sind (Ticket 10). Der erste Start bekommt eine Datei für `--mcp-config` unter
 * einem festen Pfad je Session in den App-Daten, mit einem Token für diesen Prozess; die Session nennt `bind` nach.
 * Eine `--bg`-Session behält ihre Start-Optionen (Spike design-studio/06): Vor jedem Wecken (`--bg --resume`,
 * `claude attach`) schreibt die App darum nur den Inhalt dieser Datei neu, mit neuem Token, und widerruft den alten
 * Grant. Ist die Umgebung inzwischen aus oder fehlt die Pipe, steht in der Datei kein Server: Die Session läuft ohne
 * Werkzeug weiter. Die Datei einer gebundenen Session wird nie gelöscht, denn ohne sie endet die Session beim Wecken;
 * auch nach einem abgebrochenen Start bleibt sie, ohne Server (`NO_MCP_SERVERS`).
 * Welche Session welche Datei hat, steht in `interaction-sessions.json` (übersteht einen Neustart der App).
 *
 * Keine Konfiguration von Claude Code ändert sich (ADR 0028): nur eigene Dateien in den App-Daten. Terminal-Sessions
 * bleiben ohne Einschränkungen; der Server kommt nur hinzu: kein `--strict-mcp-config`, keine Werkzeugliste, kein
 * Modus, kein Skill, die Isolation des nativen Wegs gilt hier nicht.
 */
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { interactionsMcpConfig, interactionsMcpServers } from '../../shared/interactions/mcp'
import { NO_MCP_SERVERS } from '../../shared/mcp/server-switch'
import type { ProfileDocument } from '../ports/interaction-profile'
import type { InteractionSessions, InteractionSessionStart } from '../ports/interaction-launch'
import type { Logger } from '../ports/logger'
import type { LocalToolHost, StudioPipeListener } from '../ports/studio-tool'
import { readSessionConfigs, withSessionConfig } from '../../shared/sessions/session-configs'
import type { InteractionGateway } from './gateway'

/** So viele Sessions mit Datei merkt sich die App höchstens. */
const MAX_SESSIONS = 500
/** Der Anfang jedes Schlüssels: Das Aufräumen beim Start lässt diese Dateien stehen. */
const SESSION_KEY_PREFIX = 'session-'

const entrySchema = v.object({
  key: v.pipe(v.string(), v.regex(/^session-[a-z0-9-]{1,56}$/)),
  cwd: v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))
})
type Entry = v.InferOutput<typeof entrySchema>

interface SessionToolParts {
  environmentOf(cwd: AbsolutePath): AbsolutePath | undefined
  enabled(environmentPath: AbsolutePath): boolean
  host: LocalToolHost
  gateway: InteractionGateway
  /** Welche Session welche Datei hat (`InteractionProfile.sessions`). */
  sessionFiles: ProfileDocument
  /** Die Pipe des Servers, geteilt mit den nativen Läufen (`launch.ts`). */
  listen(): Promise<StudioPipeListener | undefined>
  /** Das Aufräumen beim Start; erst danach entsteht eine Datei. */
  swept: Promise<void>
  log: Pick<Logger, 'error'>
}

/** Welche Session welche Datei hat; unlesbar keine. */
function sessionsIn(sessionFiles: Pick<ProfileDocument, 'read'>): Record<string, Entry> {
  try {
    return readSessionConfigs(sessionFiles.read(), entrySchema, MAX_SESSIONS)
  } catch {
    return {}
  }
}

/**
 * Vor dem Wecken, wenn die Erweiterung aus ist (R5): Die Datei einer Session mit Datei bekommt keinen Server, statt
 * widerrufenem Token und alter Pipe; fehlt sie, entsteht sie so neu. Sonst scheitert Claude beim Wecken am Server
 * oder an der Datei. Eine Session ohne Eintrag bleibt unberührt. Wirft nie.
 */
export function disarmInteractionSession(parts: {
  host: Pick<LocalToolHost, 'writeConfig'>
  sessionFiles: Pick<ProfileDocument, 'read'>
  log: Pick<Logger, 'error'>
}): (session: SessionId) => Promise<void> {
  return async (session) => {
    const entry = sessionsIn(parts.sessionFiles)[session]
    if (!entry) return
    const path = await parts.host.writeConfig(entry.key, NO_MCP_SERVERS).catch(() => ({ reason: 'failed' as const }))
    if (typeof path !== 'string') parts.log.error('Datei von minimap-interactions vor dem Wecken leeren', path.reason)
  }
}

export function createInteractionSessionTool(parts: SessionToolParts): InteractionSessions {
  const { host, gateway, sessionFiles, log } = parts
  /** Der jüngste Grant je Datei; ein neuer ersetzt ihn. */
  const current = new Map<string, string>()

  const sessions = () => sessionsIn(sessionFiles)

  const remember = (session: SessionId, entry: Entry): void => {
    try {
      sessionFiles.update((now) => withSessionConfig(now, session, entry, MAX_SESSIONS))
    } catch (error) {
      log.error('Session mit Server minimap-interactions merken', error)
    }
  }

  /** Widerruft den jüngsten Grant der Datei `key`. */
  function release(key: string): void {
    const previous = current.get(key)
    if (previous) gateway.revoke(previous)
    current.delete(key)
  }

  /** Ein neues Token für die Datei `entry.key`; ohne Umgebung, Freigabe oder Pipe die Datei ohne Server. */
  async function write(entry: Entry, session?: SessionId): Promise<AbsolutePath | undefined> {
    release(entry.key)
    await parts.swept
    const server = host.server
    const environmentId = server && parts.environmentOf(entry.cwd)
    const listener = environmentId && parts.enabled(environmentId) ? await parts.listen() : undefined
    if (!server || !environmentId || !listener) return written(entry.key, NO_MCP_SERVERS)
    const { token, grant } = gateway.issue({
      environmentId,
      root: entry.cwd,
      principal: 'claude',
      sessionId: session,
      runId: randomUUID(),
      lasting: true
    })
    current.set(entry.key, grant.id)
    // Ohne Skill: Terminal-Sessions bekommen nur die Werkzeuge, keine Texte dazu (Q96).
    const servers = interactionsMcpServers(server, listener.address, token)
    const path = await written(entry.key, interactionsMcpConfig(servers))
    if (!path) release(entry.key)
    return path
  }

  async function written(key: string, text: string): Promise<AbsolutePath | undefined> {
    const path = await host.writeConfig(key, text)
    if (typeof path === 'string') return path
    log.error('Konfiguration des Servers minimap-interactions schreiben', path.reason)
    return undefined
  }

  return {
    /**
     * Ein erster Start im Arbeitsordner `cwd`: die Datei für `--mcp-config`; `undefined`, wenn die Umgebung aus ist
     * oder dieser Build den Server nicht starten kann. Wirft nie.
     */
    async start(cwd: AbsolutePath): Promise<InteractionSessionStart | undefined> {
      const environmentId = host.server && parts.environmentOf(cwd)
      if (!environmentId || !parts.enabled(environmentId)) return undefined
      const entry: Entry = { key: `${SESSION_KEY_PREFIX}${randomUUID()}`, cwd }
      const config = await write(entry).catch((error: unknown) => {
        log.error('Start mit Server minimap-interactions vorbereiten', error)
        return undefined
      })
      // Ohne Grant (keine Pipe) lohnt die Datei nicht: Der Start geht ohne Server.
      const grantId = current.get(entry.key)
      if (!config || !grantId) {
        if (config) void host.removeConfig(entry.key)
        return undefined
      }
      return {
        config,
        bind(session) {
          gateway.bind(grantId, session)
          remember(session, entry)
        },
        // Ein Start, der als gescheitert gilt, kann trotzdem laufen (unklarer Start, `claude agents` nennt ihn nicht):
        // Die Datei bleibt, nur ohne Server, sonst endet die Session beim Wecken an ihrem `--mcp-config` (R1).
        cancel() {
          release(entry.key)
          void written(entry.key, NO_MCP_SERVERS)
        }
      }
    },
    /** Vor dem Wecken einer Session mit Datei: nur deren Inhalt, mit neuem Token oder ohne Server. Wirft nie. */
    async wake(session: SessionId): Promise<void> {
      const entry = sessions()[session]
      if (!entry) return
      await write(entry, session).catch((error: unknown) => log.error('Session mit minimap-interactions wecken', error))
    }
  }
}
