/**
 * Der Server `minimap` für Sessions aus `claude --bg` (agenten-zugriff/27, ADR 0047 Nachtrag 9): Starts aus dem Dialog
 * und Ticketläufe des Autopiloten. Eine solche Session behält ihre Startoptionen, und die Umgebung des Starts erreicht
 * sie nicht (der Hintergrunddienst startet sie). Darum bekommt sie eine Datei für `--mcp-config` unter einem festen
 * Pfad in den App-Daten, mit Token und Tür als Klartext, nur für diese Session gültig. Vor jedem Wecken schreibt die App
 * denselben Pfad mit neuem Token; das alte endet, sobald das neue darin steht. Läuft die Session nicht mehr, endet ihr
 * Token, und in der Datei steht bis zum nächsten Wecken kein Server (`end`), auch wenn sie endete, während Minimap zu
 * war (`endGone`).
 *
 * Bekommt der Ordner die Agenten-API nicht (Schalter aus, keine Umgebung, keine Tür), steht in der Datei kein Server.
 * Die Datei einer Session wird nie gelöscht, auch nicht nach einem abgebrochenen Start: Ohne sie endet die Session beim
 * Wecken. Ordner und Anfang `session-` sind die der früheren Dateien von `minimap-interactions`, damit deren Sessions
 * beim nächsten Wecken `minimap` bekommen (agenten-zugriff/28).
 *
 * Keine Konfiguration von Claude Code ändert sich (ADR 0028), und Terminal-Sessions bleiben ohne Einschränkungen.
 */
import { randomUUID } from 'node:crypto'
import { setTimeout as pause } from 'node:timers/promises'
import * as v from 'valibot'
import { AGENT_DOOR_VARIABLE } from '../../shared/agent-api/server-identity'
import type { RunProvider } from '../../shared/agent-api/caller'
import { claudeSessionServerFile, type SessionServerCommand } from '../../shared/agent-api/session-server'
import { absolutePathSchema, type AbsolutePath, type SessionId } from '../../shared/brands'
import { NO_MCP_SERVERS } from '../../shared/mcp/server-switch'
import { readSessionConfigs, withSessionConfig } from '../../shared/sessions/session-configs'
import type { Logger } from '../ports/logger'
import type { ProfileDocument } from '../ports/profile-document'
import { contentOf, writeFailure } from '../ports/stored-content'
import type { SessionServerFiles } from '../ports/session-server-files'
import type { ToolConfigFiles } from '../ports/studio-tool'

/** So viele Sessions mit Datei merkt sich die App höchstens. */
const MAX_SESSIONS = 500
/** Dateien je Lauf, die frühere Fassungen von `minimap-interactions` hinterließen. */
const OLD_RUN_PREFIX = 'interactions-'

const entrySchema = v.object({
  key: v.pipe(v.string(), v.regex(/^session-[a-z0-9-]{1,56}$/)),
  cwd: absolutePathSchema
})
type Entry = v.InferOutput<typeof entrySchema>

/** Ein dauerhaftes Token mit seinen Variablen (`sessionVariables`). */
interface FileToken {
  readonly variables: Readonly<Record<string, string>>
  bind(session: SessionId): void
  end(): void
}

/** Das Token einer Datei seit dem letzten Start oder Wecken ihrer Session. */
interface Held {
  readonly token: FileToken
  readonly since: number
}

/**
 * So lange braucht ein Start oder Wecken höchstens, bis die Session als laufend gilt: der Aufruf mit seiner Frist und
 * die Prüfung des Verlaufs danach (`background-turns.ts`, je bis 60 s), dazu Luft.
 */
const STARTING_MS = 150_000

interface SessionServerFilesParts {
  /** Wie der Server startet. */
  server: SessionServerCommand
  /** Der Schalter `mcpServerMinimap`. */
  on(): boolean
  /** Ein dauerhaftes Token (`lasting`), ohne Umgebung keins. */
  tokenOf(session: { cwd: string; provider: RunProvider; lasting: true; sessionId?: SessionId }): FileToken | undefined
  files: ToolConfigFiles
  /** Welche Session welche Datei hat; übersteht einen Neustart der App. */
  stored: ProfileDocument
  log: Pick<Logger, 'error'>
  /**
   * Läuft die Session jetzt, auch ruhend? Wirft, wenn das niemand sagen kann. `shared`: Eine schon laufende Abfrage
   * genügt, damit viele Sessions zusammen nur eine brauchen.
   */
  running(session: SessionId, shared: boolean): Promise<boolean>
  now?(): number
}

export function createSessionServerFiles(parts: SessionServerFilesParts): SessionServerFiles {
  const { files, stored, log, now = Date.now } = parts
  /** Das gültige Token je Datei und die Session, die es gerade hat. */
  const current = new Map<string, Held>()
  const sessions = new Map<string, SessionId>()
  /** Dateien, in denen seit diesem Start der App sicher kein Server steht. */
  const emptied = new Set<string>()
  const lanes = new Map<string, Promise<unknown>>()
  const swept = files.clearConfigs(OLD_RUN_PREFIX)

  /** Je Datei nacheinander: Zwei Schreiber teilten sich sonst Zwischendatei und Token. */
  function inTurn<T>(key: string, task: () => Promise<T>): Promise<T> {
    const done = (lanes.get(key) ?? swept).then(task)
    const settled = done.then(
      () => undefined,
      () => undefined
    )
    lanes.set(key, settled)
    void settled.then(() => lanes.get(key) === settled && lanes.delete(key))
    return done
  }

  function entries(): Record<string, Entry> {
    const read = stored.read()
    if (!read.ok) log.error('Datei des Servers minimap einer Session lesen', read.reason)
    return readSessionConfigs(contentOf(read), entrySchema, MAX_SESSIONS)
  }
  const entryOf = (session: SessionId): Entry | undefined => entries()[session]

  /** Die Dateien, in denen noch ein Server stehen kann, mit ihrer Session; nach `/clear` ist das die neueste. */
  function unfinished(): Map<string, SessionId> {
    const found = new Map<string, SessionId>()
    for (const [session, { key }] of Object.entries(entries()))
      if (!emptied.has(key)) found.set(key, session as SessionId)
    for (const [key, session] of sessions) if (current.has(key)) found.set(key, session)
    return found
  }

  /** Welcher Session die Datei gehört: nach `/clear` der neuesten, nach einem Neustart der zuletzt gemerkten. */
  function ownerOf(key: string): SessionId | undefined {
    const known = sessions.get(key)
    if (known) return known
    return Object.entries(entries()).findLast(([, entry]) => entry.key === key)?.[0] as SessionId | undefined
  }

  function remember(session: SessionId, entry: Entry): void {
    sessions.set(entry.key, session)
    const failure = writeFailure(stored.update((was) => withSessionConfig(was, session, entry, MAX_SESSIONS)))
    if (failure) log.error('Session mit Server minimap merken', failure)
  }

  /** Beendet das Token `held`, nie eines, das inzwischen an seine Stelle trat. */
  function release(key: string, held: Held | undefined): void {
    held?.token.end()
    if (held && current.get(key) === held) current.delete(key)
  }

  async function written(key: string, text: string): Promise<AbsolutePath | undefined> {
    const path = await files.writeConfig(key, text)
    if (typeof path === 'string') return path
    log.error('Datei des Servers minimap schreiben', path.reason)
    return undefined
  }

  /** Ein neues Token für die Datei; ohne Schalter, Umgebung oder Tür keins. */
  function issue({ cwd }: Entry, sessionId?: SessionId): FileToken | undefined {
    if (!parts.on()) return undefined
    const issued = parts.tokenOf({ cwd, provider: 'claude', lasting: true, ...(sessionId && { sessionId }) })
    // Ohne Tür erreicht der Server die App nicht (`minimap autopilot` ohne Fenster).
    if (!issued || issued.variables[AGENT_DOOR_VARIABLE]) return issued
    issued.end()
    return undefined
  }

  /**
   * Schreibt die Datei neu und tauscht danach das Token. Scheitert das Schreiben, steht das vorige noch darin und gilt
   * weiter; ist die Agenten-API aus, endet es auf jeden Fall.
   */
  async function renew(entry: Entry, sessionId?: SessionId) {
    const { key } = entry
    const before = current.get(key)
    const token = issue(entry, sessionId)
    // Der erste Start geht ohne Token auch ohne Datei; geweckt braucht die Session sie immer.
    if (!token && !sessionId) return undefined
    const config = await written(key, token ? claudeSessionServerFile(parts.server, token.variables) : NO_MCP_SERVERS)
    if (token && !config) {
      token.end()
      // Die Session startet gleich mit dem vorigen Token: Seine Schonfrist beginnt neu.
      if (before) current.set(key, { ...before, since: now() })
      return undefined
    }
    release(key, before)
    if (!token || !config) return undefined
    const held = { token, since: now() }
    current.set(key, held)
    emptied.delete(key)
    return { config, held }
  }

  /** Ohne Server, solange `held` noch das Token der Datei ist (ohne: solange sie keines hat) und `mine` gilt. */
  function close(key: string, held: Held | undefined, mine = () => true): Promise<unknown> {
    return inTurn(key, async () => {
      if (current.get(key) !== held || !mine()) return
      release(key, held)
      sessions.delete(key)
      if (await written(key, NO_MCP_SERVERS)) emptied.add(key)
    })
  }

  async function end(session: SessionId, shared = false): Promise<void> {
    const entry = entryOf(session)
    if (!entry) return
    const { key } = entry
    const held = current.get(key)
    // `/clear` gibt die Datei einer anderen Session, auch während der Pause oder der Abfrage.
    const mine = (): boolean => current.get(key) === held && ownerOf(key) === session
    if (!mine()) return
    // Eben erst gestartet oder geweckt: Die Beobachtung kann von davor sein, und der Prozess ist noch nicht zu sehen.
    const young = held ? held.since + STARTING_MS - now() : 0
    if (young > 0) await pause(young, undefined, { ref: false })
    if (!mine()) return
    const running = await parts.running(session, shared).catch(() => true)
    if (!running) await close(key, held, mine)
  }

  return {
    async start(cwd) {
      const entry: Entry = { key: `session-${randomUUID()}`, cwd }
      const renewed = await inTurn(entry.key, () => renew(entry))
      if (!renewed) return undefined
      const { config, held } = renewed
      return {
        config,
        bind(session) {
          held.token.bind(session)
          remember(session, entry)
        },
        // Ein Start, der als gescheitert gilt, kann trotzdem laufen (unklarer Start): Die Datei bleibt, ohne Server.
        cancel: () => void close(entry.key, held)
      }
    },
    async wake(session) {
      const entry = entryOf(session)
      if (!entry) return
      sessions.set(entry.key, session)
      await inTurn(entry.key, () => renew(entry, session))
    },
    end: (session) => end(session),
    async endGone() {
      await Promise.all([...unfinished().values()].map((session) => end(session, true)))
    },
    moved(session, movedTo) {
      const entry = entryOf(session)
      if (entry) remember(movedTo, entry)
    }
  }
}
