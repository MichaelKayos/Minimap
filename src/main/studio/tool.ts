/**
 * Das Studio-Werkzeug `report_result` je Session (design-studio/24, S4, S10,
 * Spike 06 §2.3): Startet das Studio eine Session, bekommt sie beim ersten
 * Start eine Datei für `--mcp-config` unter einem festen Pfad je Session in den
 * App-Daten, mit einem Token für diesen Start. Vor jedem Wecken schreibt die App
 * nur den Inhalt dieser Datei neu, mit neuem Token, und widerruft den alten
 * Grant (`superseded`); fortgesetzt wird ohne Schalter. Welche Session welche
 * Datei hat, steht in `studio-tool.json` (übersteht einen Neustart der App).
 *
 * Sessions, die das Studio nicht gestartet hat, bleiben auf dem Dateiweg (Q15).
 *
 * Die Prüftab-Freigabe (design-studio/20) hängt am jüngsten Grant einer Session;
 * die Schritte selbst führt `check` aus (siehe `check-approvals.ts`), ihre Belege
 * stehen im Journal am Auftrag (`checks`).
 * Die Datei einer gebundenen Session wird nie gelöscht: Fehlt sie beim Wecken,
 * beendet sich die Session (gemessen in design-studio/20); ohne Token bleibt sie
 * ohne Werkzeug am Leben.
 */
import { randomBytes, randomUUID } from 'node:crypto'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { HandoffRecord, ResultWay } from '../../shared/studio/handoff'
import type { HandoffBodyWords } from '../../shared/studio/handoff-result'
import { MAX_CHECKS, type CheckEvidence } from '../../shared/studio/check-tab'
import type { StudioRefusal } from '../../shared/studio/studio-refusal'
import { studioMcpConfig } from '../../shared/studio/studio-tool'
import { NO_MCP_SERVERS } from '../../shared/mcp/server-switch'
import { isRecord } from '../../shared/util/as-object'
import type { StudioProfile, ToolSession } from '../ports/studio-profile'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { StudioToolCalls } from '../ports/local-tools'
import type { Logger } from '../ports/logger'
import type { StudioPipeListener, LocalToolHost } from '../ports/studio-tool'
import { createToolGateway, type ToolGatewayParts, type ToolGrant } from './tool-gateway'
import { reportResult } from './tool-report'

/** So viele Abweisungen stehen je Auftrag im Verlauf. */
const MAX_REFUSALS = 10

/** Ein Start mit Werkzeug: die Datei für `--mcp-config`, danach `bind` mit der Session oder `cancel`. */
interface ToolStart {
  config: AbsolutePath
  bind(session: SessionId): void
  cancel(): void
}

interface StudioToolParts {
  host: LocalToolHost | undefined
  studioProfile: StudioProfile
  files: EnvironmentFiles
  platform: PathPlatform
  /** Die PID der Session laut `claude agents`. */
  pidOf(session: SessionId): Promise<number | undefined>
  words(): { write: HandoffBodyWords; known: readonly HandoffBodyWords[] }
  log: Pick<Logger, 'error'>
  now?: () => number
  token?: () => string
  /** Die Schritte im Prüftab nach allen Prüfungen am Gateway (design-studio/20). */
  check?: ToolGatewayParts['check']
  /** Eine Prüftab-Freigabe endete. */
  approvalEnded?: ToolGatewayParts['approvalEnded']
  /** Die Werkzeuge des Dev-Browsers nach allen Prüfungen der Identität (agent-driven-interactions/61). */
  dev?: ToolGatewayParts['dev']
  /** Die letzte Verbindung eines Grants ist zu. */
  connectionEnded?: ToolGatewayParts['connectionEnded']
  /** Die zuletzt geprüfte Fassung eines Prototyps unter einem Grant (agent-driven-interactions/63). */
  checkedVersion?: (grantId: string, prototype: string) => number | undefined
}

export function createStudioTool(parts: StudioToolParts) {
  const { host, studioProfile, log } = parts
  const journal = studioProfile.journal
  const listeners = new Set<(environment: AbsolutePath) => void>()
  /** Der jüngste Grant je Datei; ein neuer ersetzt ihn (`superseded`). */
  const current = new Map<string, ToolGrant>()
  /** Das letzte Schreiben je Datei: nie zwei zugleich, sie teilten sich `<key>.json.part`. */
  const writing = new Map<string, Promise<AbsolutePath | undefined>>()
  let listening: Promise<StudioPipeListener | undefined> | undefined
  /** Nach `dispose` gibt das Werkzeug keinen Grant mehr (erweiterungen/36). */
  let disposed = false

  const gateway = createToolGateway({
    now: parts.now ?? (() => Date.now()),
    token: parts.token ?? (() => randomBytes(32).toString('base64url')),
    platform: parts.platform,
    pidOf: parts.pidOf,
    report: (grant, input) =>
      reportResult(
        { files: parts.files, journal, words: parts.words, log, checkedVersion: parts.checkedVersion },
        grant,
        input
      ),
    // Nach dem Einlösen braucht die Datei das Token nicht mehr; vor dem nächsten Wecken kommt ein neues.
    redeemed: (grant) => {
      const still = (): boolean => current.get(grant.key) === grant
      if (still()) void rewrite(grant.key, '', still)
    },
    refused: noteRefusal,
    check: (grant, tool, input, serial) =>
      parts.check?.(grant, tool, input, serial) ?? Promise.resolve({ reason: 'no-check-tab' }),
    approvalEnded: (grant, end) => parts.approvalEnded?.(grant, end),
    dev: (grant, tool, input) => parts.dev?.(grant, tool, input) ?? Promise.resolve({ reason: 'unknown-tool' }),
    connectionEnded: (grant) => parts.connectionEnded?.(grant)
  })

  const sessions = studioProfile.sessions
  function remember(session: SessionId, entry: ToolSession) {
    if (!studioProfile.remember(session, entry)) log.error('Studio-Werkzeug merken', 'io')
  }

  function listen(): Promise<StudioPipeListener | undefined> {
    listening ??= (host?.listen(() => gateway.connect()) ?? Promise.resolve(undefined)).then((listener) => {
      if (listener && 'reason' in listener) {
        log.error('Studio-Werkzeug', 'Pipe des Gateways geht nicht auf')
        listening = undefined
        return undefined
      }
      return listener
    })
    return listening
  }

  /** Schreibt die Datei `key` nach allem, was schon für sie läuft; `still`: kurz davor noch gewollt. */
  function rewrite(key: string, token: string, still: () => boolean = () => true): Promise<AbsolutePath | undefined> {
    const previous = writing.get(key) ?? Promise.resolve(undefined)
    const next = previous.catch(() => undefined).then(() => (still() ? writeNow(key, token) : undefined))
    writing.set(key, next)
    const settled = (): void => {
      if (writing.get(key) === next) writing.delete(key)
    }
    next.then(settled, settled)
    return next
  }

  async function writeNow(key: string, token: string): Promise<AbsolutePath | undefined> {
    const listener = await listen()
    if (!host?.server || !listener) return undefined
    const written = await host.writeConfig(key, studioMcpConfig(host.server, listener.address, token))
    if (typeof written === 'object') {
      log.error('Studio-Werkzeug', `Konfiguration ${key} nicht geschrieben`)
      return undefined
    }
    return written
  }

  /** Ein neues Token für die Datei `key`; der bisherige Grant endet als `superseded`. */
  async function issue(
    entry: ToolSession,
    session?: SessionId
  ): Promise<{ grant: ToolGrant; config: AbsolutePath } | undefined> {
    const previous = current.get(entry.key)
    if (previous) gateway.revoke(previous.id, 'superseded')
    const { token, grant } = gateway.issue({ ...entry, session })
    current.set(entry.key, grant)
    const config = await rewrite(entry.key, token)
    if (!config) {
      gateway.revoke(grant.id, 'revoked')
      return undefined
    }
    return { grant, config }
  }

  /** Am genannten Auftrag dieser Session, sonst an ihrem jüngsten gesendeten: eine Änderung im Journal. */
  function patchRecord(grant: ToolGrant | undefined, task: unknown, change: (now: HandoffRecord) => HandoffRecord) {
    if (!grant?.session) return
    const records = journal.of(grant.environment).filter(({ session }) => session === grant.session)
    const record = records.find(({ id }) => id === task) ?? records.find(({ state }) => state === 'sent')
    if (!record) return
    const written = journal.patch(grant.environment, record.id, change)
    if ('reason' in written) {
      log.error('Verlauf des Studio-Werkzeugs merken', written.reason)
      return
    }
    for (const listener of listeners) listener(grant.environment)
  }

  /** Für den Verlauf (Ticket 24): eine Abweisung am Auftrag. */
  function noteRefusal(reason: StudioRefusal, grant: ToolGrant | undefined, input: unknown): void {
    const at = new Date(parts.now?.() ?? Date.now()).toISOString()
    patchRecord(grant, isRecord(input) ? input['task'] : undefined, (now) => ({
      ...now,
      refusals: [...(now.refusals ?? []), { reason, at }].slice(-MAX_REFUSALS)
    }))
  }

  /** Der Grant der Session, wenn er aus diesem Lauf der App stammt und trägt. */
  function liveGrant(session: SessionId): ToolGrant | undefined {
    const entry = sessions()[session]
    const grant = entry && current.get(entry.key)
    return grant && grant.session === session && gateway.live(grant.id) ? grant : undefined
  }

  /**
   * `report_result` direkt im Prozess (ollama-integration/10, G12): für die Schleife von Ollama. Das Recht ist der
   * Grant der Session wie über die Pipe (G28); eine Session, die das Studio nicht mit Werkzeug gestartet hat, hat keins.
   */
  const inProcess: StudioToolCalls = {
    granted: (session) => !!liveGrant(session),
    async report(session, input) {
      const grant = liveGrant(session)
      return grant ? gateway.report(grant.id, input) : { reason: 'not-bound' }
    }
  }

  return {
    inProcess,
    /** Ob dieser Build den MCP-Prozess starten kann. */
    available: (): boolean => !!host?.server,
    /** Ein Start aus dem Studio: die Datei für `--mcp-config`; `undefined` ohne Werkzeug (Dateiweg). */
    async start(environment: AbsolutePath, root: AbsolutePath): Promise<ToolStart | undefined> {
      if (!host?.server || disposed) return undefined
      const entry: ToolSession = { key: randomUUID(), environment, root }
      const issued = await issue(entry)
      if (!issued) return undefined
      return {
        config: issued.config,
        bind(session) {
          gateway.bind(issued.grant.id, session)
          remember(session, entry)
        },
        // Auch ein Start, der als gescheitert gilt, kann laufen: Die Datei bleibt ohne Server, sonst endet die
        // Session beim Wecken an ihrem `--mcp-config` (R1).
        cancel() {
          gateway.revoke(issued.grant.id, 'revoked')
          current.delete(entry.key)
          void host.writeConfig(entry.key, NO_MCP_SERVERS)
        }
      }
    },
    /** Vor dem Wecken einer Session mit Werkzeug: nur der Inhalt ihrer Datei, mit neuem Token. */
    async wake(session: SessionId): Promise<void> {
      const entry = sessions()[session]
      if (entry && !disposed) await issue(entry, session)
    },
    /** Wie das Ergebnis eines Auftrags an diese Session zurückkommt (Q15, N4, N15). */
    resultWay(session: SessionId): ResultWay {
      const entry = sessions()[session]
      if (!entry) return { kind: 'file', reason: 'not-studio-started' }
      // Nur mit einem Grant aus diesem Lauf der App: nach einem Neustart hängt der MCP-Prozess an einer toten Pipe.
      return liveGrant(session) ? { kind: 'tool' } : { kind: 'file', reason: 'unavailable' }
    },
    /**
     * Der jüngste Grant der Session, wenn er aus diesem Lauf der App stammt und
     * die Session in `environment` gestartet wurde (Prüftab-Freigabe im Fenster dieser Umgebung).
     */
    grantOf(session: SessionId, environment: AbsolutePath): string | undefined {
      const entry = sessions()[session]
      const grant = entry && current.get(entry.key)
      return grant?.session === session && sameFolder(grant.environment, environment, parts.platform)
        ? grant.id
        : undefined
    },
    /** Freigabe, Ende, Stand und Prüfung direkt vor einer Eingabe (design-studio/20). */
    approvals: {
      approve: gateway.approve,
      endApproval: gateway.endApproval,
      approval: gateway.approval,
      allows: gateway.allows,
      stepRefusal: gateway.stepRefusal,
      revoke: gateway.revoke
    },
    /**
     * Ein App-geprüfter Beleg aus dem Prüftab am Auftrag: Daraus folgt „im Prüftab geprüft“ (ticket 18). Die Fassung
     * (agent-driven-interactions/63) trägt er nur, wenn der Auftrag dem Prototyp des Prüftabs gilt: Derselbe Schlüssel
     * wie der Nachweis in `report_result`.
     */
    recordCheck(
      grant: ToolGrant,
      task: string | undefined,
      evidence: CheckEvidence,
      at?: { prototype: string; version: number }
    ): void {
      patchRecord(grant, task, (now) => {
        const stamped = at && now.prototype === at.prototype ? { ...evidence, version: at.version } : evidence
        return { ...now, checks: [...(now.checks ?? []), stamped].slice(-MAX_CHECKS) }
      })
    },
    /** Das Journal einer Umgebung hat sich geändert (eine Abweisung steht im Verlauf). */
    onChanged(listener: (environment: AbsolutePath) => void): Disposable {
      listeners.add(listener)
      return { dispose: () => listeners.delete(listener) }
    },
    /**
     * Ende mit der App oder beim Abschalten des Studios (erweiterungen/36): Die Pipe schließt, die Grants dieses Laufs
     * sind widerrufen, und weder `start` noch `wake` geben einen neuen. Die Dateien bleiben; wieder eingeschaltet weckt
     * ein neues Werkzeug die Sessions mit neuem Token.
     */
    dispose(): void {
      disposed = true
      for (const grant of current.values()) gateway.revoke(grant.id, 'revoked')
      current.clear()
      listeners.clear()
      void listening?.then((listener) => listener?.dispose())
      listening = undefined
    }
  }
}

export type StudioTool = ReturnType<typeof createStudioTool>
