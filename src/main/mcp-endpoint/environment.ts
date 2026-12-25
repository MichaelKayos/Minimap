/**
 * Die Variablen des MCP-Endpunkts für alles, was Minimap startet (mcp-server/03, Q9): Terminals, Shells, Start- und
 * Session-Terminals gehen über den PTY-Port (`withEnvironment`); Turns ohne Terminal (`claude -p`, Hintergrund-Sessions)
 * über die Plattform (`withAgentEnvironment`), Codex und Gemini CLI über ihre Adapter mit derselben Quelle. Der
 * Projekteintrag liest daraus `${MINIMAP_MCP_TOKEN}` und `${MINIMAP_MCP_PORT}`. Programm und Argumente bleiben, wie sie
 * sind: Eigene Sessions bekommen den Server `minimap` weiter über stdio (Q6).
 */
import type { RunProvider } from '../../shared/agent-api/caller'
import type { SessionId } from '../../shared/brands'
import type { ClaudeProcess } from '../ports/claude-cli'
import type { PtyPort } from '../ports/pty'

/** Die Variablen, bei jedem Start neu gefragt (etwa nach „Token erneuern“); leer, solange kein Token gelesen ist. */
export type EndpointVariables = () => Readonly<Record<string, string>>

/** Ohne Endpunkt: keine Variablen. */
export const noEndpointVariables: EndpointVariables = () => ({})

/** Der PTY-Port, dessen `spawn` die Variablen bei jedem Start neu fragt und über gleichnamige legt. */
export function withEnvironment(pty: PtyPort, variables: EndpointVariables): PtyPort {
  return { ...pty, spawn: (request) => pty.spawn({ ...request, env: { ...request.env, ...variables() } }) }
}

/** Die Plattform, deren `runClaude` und `printClaude` die Variablen bei jedem Start über gleichnamige legen. */
export function withAgentEnvironment<P extends Pick<ClaudeProcess, 'runClaude' | 'printClaude'>>(
  platform: P,
  variables: EndpointVariables
): P {
  const { runClaude, printClaude } = platform
  return {
    ...platform,
    runClaude: (args, options) =>
      runClaude.call(platform, args, { ...options, env: { ...options?.env, ...variables() } }),
    ...(printClaude && {
      printClaude: (args, options, stdout) =>
        printClaude.call(platform, args, { ...options, env: { ...options.env, ...variables() } }, stdout)
    })
  }
}

/** Was eine Session beim Start über sich sagt: ihr Ordner und, wo bekannt, ihre Kennung (agenten-zugriff/15). */
interface SpawnedSession {
  readonly cwd: string
  readonly sessionId?: SessionId
  /**
   * Der Anbieter eines Laufs: Sein Token gilt für Operationen nur für eigene Läufe nur aus diesem Ordner, für die
   * übrigen aus seiner Umgebung (agenten-zugriff/25). Ohne Anbieter fehlen der Session die Interaktionsseiten.
   */
  readonly provider?: RunProvider
  /**
   * Ein dauerhaftes Token für eine Session im Terminal (`claude --bg`, Codex; agenten-zugriff/27, 29): Nur sein Halter
   * beendet es, und die übrigen Operationen hat sie damit aus jedem Ordner.
   */
  readonly lasting?: boolean
}

/**
 * Das Token je Session für einen Start (`MINIMAP_AGENT_TOKEN`), mit seinem Ende; `undefined`, wenn die Session keines
 * bekommt (etwa ein Ordner außerhalb jeder Umgebung). Die Agenten-API gibt es dem Zusammenbau.
 */
export type SessionVariables = (session: SpawnedSession) =>
  | {
      readonly variables: Readonly<Record<string, string>>
      end(): void
      /** Nennt die Session eines dauerhaften Tokens nach. */
      bind(session: SessionId): void
    }
  | undefined

/**
 * Der PTY-Port, der einer Session in der PTY (`agentSession`, direkte Sessions; `agentRun`, Codex im Terminal) ihr
 * Token je Session gibt; es endet mit dem Prozess. Das eines Laufs ist dauerhaft wie bei `claude --bg` und gleich an
 * die Session gebunden. Shells und andere Terminals ohne beides bleiben ohne. Die Felder gehen nicht an den Port weiter.
 */
export function withSessionTokens(pty: PtyPort, issue: SessionVariables): PtyPort {
  return {
    ...pty,
    spawn: ({ agentSession, agentRun, ...request }) => {
      const session = agentRun ? { ...agentRun, lasting: true } : agentSession && { sessionId: agentSession }
      const issued = session && issue({ cwd: request.cwd, ...session })
      if (!issued) return pty.spawn(request)
      try {
        const handle = pty.spawn({ ...request, env: { ...request.env, ...issued.variables } })
        handle.onExit(() => issued.end())
        return handle
      } catch (error) {
        issued.end()
        throw error
      }
    }
  }
}

/**
 * Die Plattform, deren `printClaude` einem Turn mit Session (`agentSession`, Turns von Claude nativ) für seine Dauer
 * das Token je Session gibt, gebunden an diese Session wie in der PTY; es endet mit dem Prozess, und der nächste Turn
 * derselben Session bekommt ein neues. Prüfungen und Anmeldung nennen keine Session und bleiben ohne. Das Feld geht
 * nicht an die Plattform weiter. `runClaude` bleibt ohne: Was es startet (`claude --bg`), läuft nach dem Aufruf
 * weiter, sein Ende sieht dieser Teil nicht.
 */
export function withPrintSessionTokens<P extends Pick<ClaudeProcess, 'printClaude'>>(
  platform: P,
  issue: SessionVariables
): P {
  const { printClaude } = platform
  if (!printClaude) return platform
  return {
    ...platform,
    printClaude: async (args, { agentSession, ...options }, stdout) => {
      const issued =
        options.cwd === undefined || agentSession === undefined
          ? undefined
          : issue({ cwd: options.cwd, sessionId: agentSession, provider: 'claude' })
      if (!issued) return printClaude.call(platform, args, options, stdout)
      try {
        return await printClaude.call(
          platform,
          args,
          { ...options, env: { ...options.env, ...issued.variables } },
          stdout
        )
      } finally {
        issued.end()
      }
    }
  }
}
