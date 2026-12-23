/**
 * Das Gateway des MCP-Servers `minimap-interactions` (agent-driven-interactions/02,
 * nach dem Studio-Muster `src/main/studio/tool-gateway.ts`): ein Token je Lauf
 * mit Grant (Umgebung, Arbeitsordner, Principal, Session, Lauf, Einlösefrist),
 * einmal eingelöst über eine Verbindung der Pipe; danach ist diese Verbindung
 * die Autorität. Endet der Lauf (`revoke`), enden seine offenen Aufrufe und
 * jeder weitere ist `unauthorized`. Startet `claude` den MCP-Prozess mitten im
 * Lauf neu, löst der neue dasselbe Token nicht noch einmal ein (geschlossen
 * bei Fehlern), bekommt aber `unavailable` statt `unauthorized`: Der Zugang
 * dieses Laufs ist verbraucht, erst ein neuer Lauf bekommt wieder einen.
 *
 * Den Arbeitsordner, den der MCP-Prozess meldet, vergleicht das Gateway in
 * kanonischer Form (`canonical`, realpath) mit dem des Laufs, nicht in seiner
 * Schreibung. Ein fremder Ordner ist `unauthorized`, verbraucht das Token aber
 * nicht; erst eine gelungene Einlösung bindet es, auch bei zwei gleichzeitigen.
 *
 * Aufrufe einer Verbindung laufen nebeneinander: Ein Warten von bis zu 30 s
 * hält weder andere Aufrufe noch `cancel` auf. `cancel`, das Ende der
 * Verbindung und `revoke` brechen über das `AbortSignal` des Controllers ab.
 *
 * Ein Start mit `claude --bg` (Q96) kennt seine Session erst nach dem Start: Sein Grant kommt ohne Session und
 * dauerhaft (`lasting`), `bind` nennt sie nach. Bis dahin wartet jeder Aufruf; so entsteht nichts unter einem
 * falschen Besitzer. Ein dauerhafter Grant zählt für `live` nur, solange eine Verbindung an ihm hängt.
 */
import * as v from 'valibot'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import {
  interactionPipeRequestSchema,
  interactionRequestSchema,
  type InteractionPipeReply,
  type InteractionRequest,
  type InteractionTool
} from '../../shared/interactions/mcp'
import { inputBreach, refuse, type Refusal } from '../../shared/interactions/reasons'
import { containsPath, sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { InteractionAnswer, InteractionCaller, InteractionController } from '../ports/interaction-controller'
import type { StudioPipePeer } from '../ports/studio-tool'
import { agentRefusal } from './app-only'

/** So lange gilt ein Token, bis es eingelöst sein muss. */
const REDEEM_WINDOW_MS = 5 * 60_000

/** Ein Lauf: wem das Token gehört und wie weit es ist. */
export interface InteractionGrant {
  id: string
  environmentId: AbsolutePath
  /** Der Arbeitsordner des Laufs; dort muss der MCP-Prozess laufen. */
  root: AbsolutePath
  principal: string
  /** Fehlt bei einem Start im Hintergrund, bis `bind` sie nennt. */
  sessionId?: SessionId | undefined
  runId: string
  expiresAt: number
  state: 'issued' | 'bound' | 'revoked'
  /** Gilt für eine Session im Hintergrund, bis die App ihn ersetzt oder widerruft (Q96). */
  lasting?: true | undefined
}

type SessionGrant = InteractionGrant & { sessionId: SessionId }
/** Eine gelesene Nachricht an der Pipe. */
type PipeRequest = v.InferOutput<typeof interactionPipeRequestSchema>

const hasSession = (grant: InteractionGrant): grant is SessionGrant => grant.sessionId !== undefined

interface InteractionGatewayParts {
  now(): number
  /** Ein neues Token: 32 zufällige Bytes. */
  token(): string
  platform: PathPlatform
  /** Die kanonische Form eines Ordners (realpath); `undefined`, wenn es ihn nicht gibt. */
  canonical(path: string): Promise<string | undefined>
  controller: InteractionController
  /**
   * Sind die Interaktionen für die Umgebung noch an (Ticket 10)? Bei jedem Einlösen und Aufruf gefragt: Ausschalten
   * wirkt auch auf laufende Läufe, ihre Aufrufe sind dann `unavailable`. Ohne Angabe an.
   */
  enabled?(environmentId: AbsolutePath): boolean
}

const callerOf = ({ environmentId, root, principal, sessionId, runId }: SessionGrant): InteractionCaller => ({
  environmentId,
  workdir: root,
  principal,
  sessionId,
  runId
})

/** Die Eingabe eines Werkzeugs, geprüft, ein Fehler mit Feldpfad und Korrekturregel; Inhalt und Nutzschema prüft danach der Controller. */
function readRequest(tool: InteractionTool, input: unknown): InteractionRequest | Refusal<'invalid_input'> {
  const read = v.safeParse(interactionRequestSchema, { tool, input })
  if (read.success) return read.output
  const refusal = inputBreach(read.issues)
  return { ...refusal, path: refusal.path?.replace(/^\/input/, '') ?? '' }
}

const reply = (id: number | null, answer: InteractionAnswer): InteractionPipeReply =>
  'reason' in answer
    ? {
        id,
        reason: answer.reason,
        ...(answer.path !== undefined && { path: answer.path }),
        ...(answer.rule !== undefined && { rule: answer.rule }),
        ...(answer.check !== undefined && { check: answer.check })
      }
    : { id, value: { ...answer.value } }

export function createInteractionGateway(parts: InteractionGatewayParts) {
  const grants = new Map<string, InteractionGrant>()
  /** Token → Grant, bis zum Einlösen oder Widerruf. */
  const tokens = new Map<string, string>()
  /** Eingelöste Token → Grant, solange der Lauf gilt: Ein zweites Einlösen ist dann `unavailable`. */
  const spent = new Map<string, string>()
  /** Offene Aufrufe je Grant, damit `revoke` sie beendet. */
  const running = new Map<string, Set<AbortController>>()
  /** Wer je Grant auf `bind` wartet. */
  const binding = new Map<string, Set<() => void>>()
  /** Offene Verbindungen je eingelöstem Grant, für `live`. */
  const connections = new Map<string, number>()
  let counter = 0

  /** Die Session des Grants, sobald `bind` sie nennt; `undefined` nach Widerruf oder Abbruch. */
  async function sessionGrant(grant: InteractionGrant, signal: AbortSignal): Promise<SessionGrant | undefined> {
    while (!grant.sessionId && grant.state === 'bound' && !signal.aborted) {
      await new Promise<void>((done) => {
        const waiting = binding.get(grant.id) ?? new Set()
        binding.set(grant.id, waiting)
        const finish = () => {
          waiting.delete(finish)
          signal.removeEventListener('abort', finish)
          done()
        }
        waiting.add(finish)
        signal.addEventListener('abort', finish, { once: true })
      })
    }
    return hasSession(grant) && grant.state === 'bound' ? grant : undefined
  }

  function wakeBinding(id: string): void {
    for (const finish of [...(binding.get(id) ?? [])]) finish()
    binding.delete(id)
  }

  /** Das Token gilt noch: ein ausgegebener Grant in der Einlösefrist; ein schon eingelöstes ist `unavailable`. */
  function issuedFor(token: string): InteractionGrant | Refusal<'unauthorized' | 'unavailable'> {
    if (grants.has(spent.get(token) ?? '')) return refuse('unavailable')
    const grant = grants.get(tokens.get(token) ?? '')
    if (grant?.state === 'issued' && parts.now() <= grant.expiresAt) return grant
    tokens.delete(token)
    return refuse('unauthorized')
  }

  const switchedOff = (grant: InteractionGrant): boolean => parts.enabled?.(grant.environmentId) === false

  async function redeem(message: {
    token: string
    cwd: string
  }): Promise<InteractionGrant | Refusal<'unauthorized' | 'unavailable'>> {
    const issued = issuedFor(message.token)
    if ('reason' in issued) return issued
    if (switchedOff(issued)) return refuse('unavailable')
    const [root, cwd] = await Promise.all([parts.canonical(issued.root), parts.canonical(message.cwd)])
    // Während des Wartens kann eine andere Verbindung eingelöst oder der Lauf geendet haben.
    const grant = issuedFor(message.token)
    if ('reason' in grant) return grant
    if (!root || !cwd || !containsPath(root, cwd, parts.platform)) return refuse('unauthorized')
    tokens.delete(message.token)
    grant.state = 'bound'
    spent.set(message.token, grant.id)
    return grant
  }

  async function call(grant: InteractionGrant, request: InteractionRequest, stop: AbortController) {
    const calls = running.get(grant.id) ?? new Set()
    running.set(grant.id, calls)
    calls.add(stop)
    try {
      const owned = await sessionGrant(grant, stop.signal)
      if (!owned) return refuse('unavailable')
      const answer = await parts.controller.call(callerOf(owned), request, stop.signal)
      // Abgebrochen, weil die Interaktionen inzwischen aus sind (`recheck`): kein Ergebnis mehr, auch kein Fristende.
      return stop.signal.aborted && switchedOff(grant) ? refuse('unavailable') : answer
    } catch {
      return refuse('unavailable')
    } finally {
      calls.delete(stop)
    }
  }

  /** Eine Verbindung an der Pipe: erst einlösen, dann aufrufen. */
  function connect(): StudioPipePeer {
    let bound: InteractionGrant | undefined
    const open = new Map<number, AbortController>()
    /** Einlösen: eine Verbindung bindet genau einen Grant und zählt als offene Verbindung (Q96). */
    async function bindTo(message: Extract<PipeRequest, { op: 'redeem' }>): Promise<InteractionAnswer> {
      if (bound) return refuse('unauthorized')
      const grant = await redeem(message)
      if ('reason' in grant) return grant
      bound = grant
      connections.set(grant.id, (connections.get(grant.id) ?? 0) + 1)
      return { value: { bound: true } }
    }
    async function answerOf(message: PipeRequest): Promise<InteractionAnswer> {
      if (message.op === 'redeem') return bindTo(message)
      if (message.op === 'cancel') {
        open.get(message.call)?.abort()
        return { value: { cancelled: open.has(message.call) } }
      }
      if (bound?.state !== 'bound') return refuse('unauthorized')
      if (switchedOff(bound)) return refuse('unavailable')
      const request = readRequest(message.tool, message.input)
      if ('reason' in request) return request
      const appOnly = agentRefusal(request)
      if (appOnly) return appOnly
      const stop = new AbortController()
      open.set(message.id, stop)
      try {
        return await call(bound, request, stop)
      } finally {
        open.delete(message.id)
      }
    }
    return {
      async receive(message) {
        const read = v.safeParse(interactionPipeRequestSchema, message)
        if (!read.success) return reply(null, refuse('invalid_input'))
        return reply(read.output.id, await answerOf(read.output))
      },
      closed() {
        for (const stop of open.values()) stop.abort()
        if (bound) connections.set(bound.id, (connections.get(bound.id) ?? 1) - 1)
        bound = undefined
      }
    }
  }

  /** Der Lauf ist zu Ende: offene Aufrufe brechen ab, weitere sind `unauthorized`. */
  function revoke(id: string): void {
    const grant = grants.get(id)
    if (!grant) return
    grant.state = 'revoked'
    grants.delete(id)
    for (const [token, owner] of tokens) if (owner === id) tokens.delete(token)
    for (const [token, owner] of spent) if (owner === id) spent.delete(token)
    for (const stop of running.get(id) ?? []) stop.abort()
    running.delete(id)
    connections.delete(id)
    wakeBinding(id)
  }

  /**
   * Die Wahl je Umgebung oder die Vorgabe hat sich geändert (R8): Offene Aufrufe in einer Umgebung, die jetzt aus ist,
   * enden mit `unavailable`, auch ein schon wartendes `wait_for_response`.
   */
  function recheck(): void {
    for (const [id, calls] of running) {
      const grant = grants.get(id)
      if (grant && switchedOff(grant)) for (const stop of calls) stop.abort()
    }
  }

  return {
    recheck,
    /** Ein neuer Lauf: ein Token, das bis zur Einlösefrist einmal gilt. */
    issue(grant: Pick<InteractionGrant, 'environmentId' | 'root' | 'principal' | 'sessionId' | 'runId' | 'lasting'>) {
      const id = `g${++counter}`
      const token = parts.token()
      const issued: InteractionGrant = { ...grant, id, expiresAt: parts.now() + REDEEM_WINDOW_MS, state: 'issued' }
      grants.set(id, issued)
      tokens.set(token, id)
      return { token, grant: issued }
    },
    revoke,
    /** Nennt die Session eines Grants, der ohne sie ausgegeben wurde; wartende Aufrufe laufen dann weiter. */
    bind(id: string, sessionId: SessionId): void {
      const grant = grants.get(id)
      if (!grant || grant.sessionId) return
      grant.sessionId = sessionId
      wakeBinding(id)
    },
    /**
     * Die aktuelle Bindung einer Session in einer Umgebung (agent-driven-interactions/20): der jüngste eingelöste
     * Grant als Aufrufer mit seinem Arbeitsordner, sonst `undefined`. Für Anlagen der App im Namen der Session, etwa
     * einen Studio-Stand zur Entscheidung; ein bloß ausgegebenes Token zählt nicht.
     */
    boundCaller(
      environmentId: string,
      sessionId: SessionId
    ): { caller: InteractionCaller; root: AbsolutePath } | undefined {
      const bound = [...grants.values()].filter(
        (grant): grant is SessionGrant =>
          grant.state === 'bound' &&
          grant.sessionId === sessionId &&
          sameFolder(grant.environmentId, environmentId, parts.platform)
      )
      const newest = bound.at(-1)
      return newest && { caller: callerOf(newest), root: newest.root }
    },
    /**
     * Die Läufe, die gerade einen Grant halten: ausgegeben oder eingelöst, bis zum Widerruf. Ein dauerhafter Grant
     * einer Session im Hintergrund zählt nur mit offener Verbindung.
     */
    live: (): number =>
      [...grants.values()].filter((grant) => !grant.lasting || (connections.get(grant.id) ?? 0) > 0).length,
    /**
     * Die Erweiterung endet (Abschalten): Jeder Lauf verliert seinen Grant, offene Aufrufe brechen ab, und eine schon
     * verbundene Session ruft danach nur noch `unauthorized` (die Pipe nimmt keine neuen Verbindungen mehr an).
     */
    dispose(): void {
      for (const id of [...grants.keys()]) revoke(id)
    },
    connect
  }
}

export type InteractionGateway = ReturnType<typeof createInteractionGateway>
