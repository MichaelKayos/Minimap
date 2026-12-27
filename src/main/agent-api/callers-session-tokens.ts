/**
 * Die Tokens je Session (agenten-zugriff/15, Spec „Aufrufer“): Minimap vergibt `MINIMAP_AGENT_TOKEN` an Sessions, die
 * es startet (Turns mit `claude -p` nur, wenn sie den Server `minimap` bekommen, `app/session-servers.ts`), gebunden an
 * Agent, Session und Umgebung, wie das Token des Studios (design-studio/24). Gehalten
 * wird nur der sha256-Hash im Speicher des Hauptprozesses, nie auf der Platte. Endet die Session (`end`), oder kommt
 * für dieselbe Session ein neues Token (sie wechselt), gilt das alte nicht mehr (agenten-zugriff/11: `access-revoked`).
 * Dafür bleibt der Hash eines beendeten Tokens in einer begrenzten Menge (`ENDED_KEPT`); ein unbekanntes Token
 * bleibt `no-caller`.
 *
 * Ein Token kann enger sein als seine Session (agenten-zugriff/25, `./token-hold.ts`): mit Lauf gilt es nur aus dessen
 * Arbeitsordner oder Umgebung, und mit `lasting` (Session im Terminal) ist es dauerhaft: Es gilt für die
 * ganze Session, nicht je Turn, und nur sein Halter beendet es (`end`), kein neues Token. Bei `claude --bg` ist es
 * ohne Session vergeben, `bind` nennt sie nach.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import * as v from 'valibot'
import {
  AGENT_TOKEN_VARIABLE,
  SESSION_AGENT_ID,
  SESSION_TOKEN_PATTERN,
  sessionTokenOf
} from '../../shared/agent-api/caller-tokens'
import type { AgentId, CallerRun, RunProvider } from '../../shared/agent-api/caller'
import { absolutePathSchema, type AbsolutePath, type SessionId } from '../../shared/brands'
import { createTokenHold, type FolderForm, type TokenHold } from './token-hold'

/** Woran ein Token je Session gebunden ist. */
interface SessionBinding {
  readonly agentId: AgentId
  readonly environment: AbsolutePath
  readonly sessionId?: SessionId
  /** Der Lauf, dessen Ordner das Token beschränken (`token-hold.ts`); ohne gilt es aus jedem Ordner. */
  readonly run?: CallerRun
}

/** Ein erkanntes Token: seine Bindung und, mit Lauf oder dauerhaft, sein Halt. */
interface HeldBinding extends SessionBinding {
  readonly hold?: TokenHold
}

/** Ein Lauf, dessen Token gerade gilt. */
export interface LiveRun {
  readonly environment: AbsolutePath
  readonly sessionId?: SessionId
  readonly run: CallerRun
  /** Das Token einer Session im Terminal: Es gilt auch, wenn sie gerade ruht. */
  readonly lasting: boolean
  /** Wann der Lauf die Agenten-API zuletzt fragte; ohne hat er es noch nie. */
  readonly usedAt?: number
}

/** Ein vergebenes Token: einmal der Klartext für die Umgebung der Session, dazu sein Ende. */
interface IssuedSessionToken {
  readonly token: string
  /** Die Session endet: Das Token gilt ab jetzt nicht mehr. Zweimal schadet nicht. */
  end(): void
  /** Nennt die Session eines dauerhaften Tokens nach; wartende Aufrufe laufen dann weiter. Nur die erste zählt. */
  bind(sessionId: SessionId): void
}

const hashOf = (token: string): string => createHash('sha256').update(token, 'utf8').digest('hex')

const randomBody = (): string => randomBytes(32).toString('base64url')

/** So viele beendete Tokens erkennt das Tor noch als beendet; die ältesten fallen heraus (je Turn eines). */
const ENDED_KEPT = 4096

/** Ein Token im Speicher: seine Bindung jetzt, ob es dauerhaft ist, und sein Halt. */
interface Entry {
  binding: SessionBinding
  readonly lasting: boolean
  readonly hold: ReturnType<typeof createTokenHold> | undefined
  usedAt?: number
}

/** `folders` vergleicht Arbeitsordner; ohne ist jeder Ordner für ein Token mit Lauf fremd. */
export function createSessionTokens(
  random: () => string = randomBody,
  folders?: FolderForm,
  now: () => number = Date.now
) {
  const byHash = new Map<string, Entry>()
  // In der Reihenfolge des Endes: Eine Menge behält die Reihenfolge des Einfügens.
  const ended = new Set<string>()

  function retire(hash: string) {
    byHash.get(hash)?.hold?.end()
    byHash.delete(hash)
    ended.add(hash)
    if (ended.size > ENDED_KEPT) for (const oldest of ended) return void ended.delete(oldest)
  }

  /**
   * Ersetzt das neue Token dieses? Nur je Turn und bei derselben Session (sie wechselt). Ein dauerhaftes beendet sein
   * Halter: Bei `claude --bg` gilt das alte, bis das neue in der Datei steht.
   */
  const replaces = (binding: SessionBinding, old: Entry): boolean =>
    !old.lasting && binding.sessionId !== undefined && binding.sessionId === old.binding.sessionId

  function issue(binding: SessionBinding, lasting = false): IssuedSessionToken {
    if (!lasting) for (const [hash, old] of byHash) if (replaces(binding, old)) retire(hash)
    const token = sessionTokenOf(random())
    const hash = hashOf(token)
    const hold = binding.run || lasting ? createTokenHold(binding, folders, lasting) : undefined
    const held: Entry = { binding: { ...binding }, lasting, hold }
    byHash.set(hash, held)
    return {
      token,
      end() {
        if (byHash.get(hash) === held) retire(hash)
      },
      bind(sessionId) {
        if (held.binding.sessionId !== undefined) return
        held.binding = { ...held.binding, sessionId }
        hold?.bind(sessionId)
      }
    }
  }

  return {
    issue,
    /** Die Bindung eines gültigen Tokens; ein beendetes, fremdes oder falsch geformtes ergibt nichts. */
    recognize(token: string): HeldBinding | undefined {
      // Die Map sucht über den sha256-Hash des Tokens, nie über den Klartext: Wie lange die Suche dauert, hängt nur
      // vom Hash ab, und aus ihm lässt sich kein gültiges Token zurückrechnen. Ein Vergleich in fester Zeit wie bei den
      // Client-Tokens (`timingSafeEqual`) brächte hier nichts dazu.
      const held = SESSION_TOKEN_PATTERN.test(token) ? byHash.get(hashOf(token)) : undefined
      if (held) held.usedAt = now()
      return held && { ...held.binding, ...(held.hold && { hold: held.hold }) }
    },
    /** Die Läufe mit gültigem Token, der jüngste zuletzt. */
    runs: (): readonly LiveRun[] =>
      [...byHash.values()].flatMap(({ binding: { environment, sessionId, run }, lasting, usedAt }) =>
        run
          ? [
              {
                ...{ environment, run, lasting },
                ...(sessionId !== undefined && { sessionId }),
                ...(usedAt !== undefined && { usedAt })
              }
            ]
          : []
      ),
    /** Galt das Token einmal und endete (Session beendet oder gewechselt)? */
    ended(token: string): boolean {
      return SESSION_TOKEN_PATTERN.test(token) && ended.has(hashOf(token))
    },
    /** Ende der App: Kein Token gilt mehr. */
    dispose(): void {
      for (const { hold } of byHash.values()) hold?.end()
      byHash.clear()
      ended.clear()
    }
  }
}

export type SessionTokens = ReturnType<typeof createSessionTokens>

/**
 * Was die Starter der Sessions fragen (`withSessionTokens`, `withPrintSessionTokens` in `mcp-endpoint`): zum Ordner
 * des Starts die Umgebung (`environmentOf`, `environmentOfRun`); ohne sie kein Token. Jede Session, die Minimap
 * startet, gilt als der Agent `agentId`, bis es eigene Minimap-Agenten gibt (`SESSION_AGENT_ID`). Mit `provider` ist
 * das Token auf diesen Lauf und seinen Ordner beschränkt, mit `lasting` dauerhaft (`createSessionTokens`).
 */
export function sessionVariables(
  tokens: SessionTokens,
  environmentOf: (cwd: string) => AbsolutePath | undefined,
  agentId: AgentId = SESSION_AGENT_ID
) {
  return (session: {
    readonly cwd: string
    readonly sessionId?: SessionId
    readonly provider?: RunProvider
    readonly lasting?: boolean
  }) => {
    const environment = environmentOf(session.cwd)
    if (environment === undefined) return undefined
    const { provider, sessionId } = session
    const issued = tokens.issue(
      {
        agentId,
        environment,
        ...(sessionId !== undefined && { sessionId }),
        ...(provider && { run: { provider, workdir: v.parse(absolutePathSchema, session.cwd), runId: randomUUID() } })
      },
      session.lasting
    )
    return { variables: { [AGENT_TOKEN_VARIABLE]: issued.token }, end: issued.end, bind: issued.bind }
  }
}
