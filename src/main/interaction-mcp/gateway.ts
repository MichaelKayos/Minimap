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
import { invalidInput, refuse, type Refusal } from '../../shared/interactions/reasons'
import { containsPath, type PathPlatform } from '../../shared/path-containment'
import type { InteractionAnswer, InteractionCaller, InteractionController } from '../ports/interaction-controller'
import type { StudioPipePeer } from '../ports/studio-tool'

/** So lange gilt ein Token, bis es eingelöst sein muss. */
const REDEEM_WINDOW_MS = 5 * 60_000

/** Ein Lauf: wem das Token gehört und wie weit es ist. */
export interface InteractionGrant {
  id: string
  environmentId: AbsolutePath
  /** Der Arbeitsordner des Laufs; dort muss der MCP-Prozess laufen. */
  root: AbsolutePath
  principal: string
  sessionId: SessionId
  runId: string
  expiresAt: number
  state: 'issued' | 'bound' | 'revoked'
}

interface InteractionGatewayParts {
  now(): number
  /** Ein neues Token: 32 zufällige Bytes. */
  token(): string
  platform: PathPlatform
  /** Die kanonische Form eines Ordners (realpath); `undefined`, wenn es ihn nicht gibt. */
  canonical(path: string): Promise<string | undefined>
  controller: InteractionController
}

const callerOf = ({ environmentId, root, principal, sessionId, runId }: InteractionGrant): InteractionCaller => ({
  environmentId,
  workdir: root,
  principal,
  sessionId,
  runId
})

/** Die Eingabe eines Werkzeugs, geprüft; Inhalt und Nutzschema prüft danach der Controller. */
function readRequest(tool: InteractionTool, input: unknown): InteractionRequest | Refusal<'invalid_input'> {
  const read = v.safeParse(interactionRequestSchema, { tool, input })
  if (read.success) return read.output
  const refusal = invalidInput(read.issues)
  return refuse('invalid_input', refusal.path?.replace(/^\/input/, ''))
}

const reply = (id: number | null, answer: InteractionAnswer): InteractionPipeReply =>
  'reason' in answer
    ? { id, reason: answer.reason, ...(answer.path !== undefined && { path: answer.path }) }
    : { id, value: { ...answer.value } }

export function createInteractionGateway(parts: InteractionGatewayParts) {
  const grants = new Map<string, InteractionGrant>()
  /** Token → Grant, bis zum Einlösen oder Widerruf. */
  const tokens = new Map<string, string>()
  /** Eingelöste Token → Grant, solange der Lauf gilt: Ein zweites Einlösen ist dann `unavailable`. */
  const spent = new Map<string, string>()
  /** Offene Aufrufe je Grant, damit `revoke` sie beendet. */
  const running = new Map<string, Set<AbortController>>()
  let counter = 0

  /** Das Token gilt noch: ein ausgegebener Grant in der Einlösefrist; ein schon eingelöstes ist `unavailable`. */
  function issuedFor(token: string): InteractionGrant | Refusal<'unauthorized' | 'unavailable'> {
    if (grants.has(spent.get(token) ?? '')) return refuse('unavailable')
    const grant = grants.get(tokens.get(token) ?? '')
    if (grant?.state === 'issued' && parts.now() <= grant.expiresAt) return grant
    tokens.delete(token)
    return refuse('unauthorized')
  }

  async function redeem(message: {
    token: string
    cwd: string
  }): Promise<InteractionGrant | Refusal<'unauthorized' | 'unavailable'>> {
    const issued = issuedFor(message.token)
    if ('reason' in issued) return issued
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
      return await parts.controller.call(callerOf(grant), request, stop.signal)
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
    async function answerOf(message: v.InferOutput<typeof interactionPipeRequestSchema>): Promise<InteractionAnswer> {
      if (message.op === 'redeem') {
        if (bound) return refuse('unauthorized')
        const grant = await redeem(message)
        if ('reason' in grant) return grant
        bound = grant
        return { value: { bound: true } }
      }
      if (message.op === 'cancel') {
        open.get(message.call)?.abort()
        return { value: { cancelled: open.has(message.call) } }
      }
      if (bound?.state !== 'bound') return refuse('unauthorized')
      const request = readRequest(message.tool, message.input)
      if ('reason' in request) return request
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
  }

  return {
    /** Ein neuer Lauf: ein Token, das bis zur Einlösefrist einmal gilt. */
    issue(grant: Pick<InteractionGrant, 'environmentId' | 'root' | 'principal' | 'sessionId' | 'runId'>) {
      const id = `g${++counter}`
      const token = parts.token()
      const issued: InteractionGrant = { ...grant, id, expiresAt: parts.now() + REDEEM_WINDOW_MS, state: 'issued' }
      grants.set(id, issued)
      tokens.set(token, id)
      return { token, grant: issued }
    },
    revoke,
    /** Die Läufe, die gerade einen Grant halten: ausgegeben oder eingelöst, bis zum Widerruf. */
    live: (): number => grants.size,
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
