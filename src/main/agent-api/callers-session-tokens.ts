/**
 * Die Tokens je Session (agenten-zugriff/15, Spec „Aufrufer“): Minimap vergibt `MINIMAP_AGENT_TOKEN` an Sessions, die
 * es startet (Turns mit `claude -p` nur, wenn sie den Server `minimap` bekommen, `app/session-servers.ts`), gebunden an
 * Agent, Session und Umgebung, wie das Token des Studios (design-studio/24). Gehalten
 * wird nur der sha256-Hash im Speicher des Hauptprozesses, nie auf der Platte. Endet die Session (`end`), oder kommt
 * für dieselbe Session ein neues Token (sie wechselt), gilt das alte nicht mehr (agenten-zugriff/11: `access-revoked`).
 * Dafür bleibt der Hash eines beendeten Tokens in einer begrenzten Menge (`ENDED_KEPT`); ein unbekanntes Token
 * bleibt `no-caller`.
 */
import { createHash, randomBytes } from 'node:crypto'
import {
  AGENT_TOKEN_VARIABLE,
  SESSION_AGENT_ID,
  SESSION_TOKEN_PATTERN,
  sessionTokenOf
} from '../../shared/agent-api/caller-tokens'
import type { AgentId } from '../../shared/agent-api/caller'
import type { AbsolutePath, SessionId } from '../../shared/brands'

/** Woran ein Token je Session gebunden ist. */
interface SessionBinding {
  readonly agentId: AgentId
  readonly environment: AbsolutePath
  readonly sessionId?: SessionId
}

/** Ein vergebenes Token: einmal der Klartext für die Umgebung der Session, dazu sein Ende. */
interface IssuedSessionToken {
  readonly token: string
  /** Die Session endet: Das Token gilt ab jetzt nicht mehr. Zweimal schadet nicht. */
  end(): void
}

const hashOf = (token: string): string => createHash('sha256').update(token, 'utf8').digest('hex')

const randomBody = (): string => randomBytes(32).toString('base64url')

/** So viele beendete Tokens erkennt das Tor noch als beendet; die ältesten fallen heraus (je Turn eines). */
const ENDED_KEPT = 4096

export function createSessionTokens(random: () => string = randomBody) {
  const byHash = new Map<string, SessionBinding>()
  // In der Reihenfolge des Endes: Eine Menge behält die Reihenfolge des Einfügens.
  const ended = new Set<string>()

  function retire(hash: string) {
    byHash.delete(hash)
    ended.add(hash)
    if (ended.size > ENDED_KEPT) for (const oldest of ended) return void ended.delete(oldest)
  }

  function issue(binding: SessionBinding): IssuedSessionToken {
    // Dieselbe Session bekommt ein neues Token: Das alte endet (die Session wechselt).
    if (binding.sessionId !== undefined)
      for (const [hash, held] of byHash) if (held.sessionId === binding.sessionId) retire(hash)
    const token = sessionTokenOf(random())
    const hash = hashOf(token)
    const held = { ...binding }
    byHash.set(hash, held)
    return {
      token,
      end() {
        if (byHash.get(hash) === held) retire(hash)
      }
    }
  }

  return {
    issue,
    /** Die Bindung eines gültigen Tokens; ein beendetes, fremdes oder falsch geformtes ergibt nichts. */
    recognize(token: string): SessionBinding | undefined {
      // Die Map sucht über den sha256-Hash des Tokens, nie über den Klartext: Wie lange die Suche dauert, hängt nur
      // vom Hash ab, und aus ihm lässt sich kein gültiges Token zurückrechnen. Ein Vergleich in fester Zeit wie bei den
      // Client-Tokens (`timingSafeEqual`) brächte hier nichts dazu.
      return SESSION_TOKEN_PATTERN.test(token) ? byHash.get(hashOf(token)) : undefined
    },
    /** Galt das Token einmal und endete (Session beendet oder gewechselt)? */
    ended(token: string): boolean {
      return SESSION_TOKEN_PATTERN.test(token) && ended.has(hashOf(token))
    },
    /** Ende der App: Kein Token gilt mehr. */
    dispose(): void {
      byHash.clear()
      ended.clear()
    }
  }
}

export type SessionTokens = ReturnType<typeof createSessionTokens>

/**
 * Was die Starter der Sessions fragen (`withSessionTokens`, `withPrintSessionTokens` in `mcp-endpoint`): zum Ordner
 * des Starts die Umgebung (`environmentOf`, die innerste offene); ohne sie kein Token. Jede Session, die Minimap
 * startet, gilt als der Agent `agentId`, bis es eigene Minimap-Agenten gibt (`SESSION_AGENT_ID`).
 */
export function sessionVariables(
  tokens: SessionTokens,
  environmentOf: (cwd: string) => AbsolutePath | undefined,
  agentId: AgentId = SESSION_AGENT_ID
) {
  return (session: { readonly cwd: string; readonly sessionId?: SessionId }) => {
    const environment = environmentOf(session.cwd)
    if (environment === undefined) return undefined
    const issued = tokens.issue({
      agentId,
      environment,
      ...(session.sessionId !== undefined && { sessionId: session.sessionId })
    })
    return { variables: { [AGENT_TOKEN_VARIABLE]: issued.token }, end: issued.end }
  }
}
