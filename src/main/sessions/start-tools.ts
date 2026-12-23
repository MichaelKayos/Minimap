/**
 * Dateien für `--mcp-config` zum ersten Start einer Session, die Minimap startet: die Werkzeugsätze der Anbieter von
 * `session-tools` (erweiterungen/32 und 36: „studio“ für Starts aus dem Studio, design-studio/24; „extensions“ der
 * Erweiterungs-Entwicklung), der Arbeitsstand-Zugang über lokales MCP (M15, Ticket 69) und der Server
 * `minimap-interactions` (Q96, nur dazu, ohne Einschränkungen). Alle gibt es nur bei
 * diesem ersten Start; danach `bind` mit der Session oder `cancel`. Vor jedem Fortsetzen fragt `wakeSessionTools`
 * jeden Anbieter (neues Token des Studios). Eine laufende Session bekommt keines, und keine Konfiguration von Claude
 * Code ändert sich.
 */
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { ImplOf } from '../../shared/capabilities'
import type { SessionToolConfig } from '../../shared/capabilities/session-tools'
import type { StartInput } from '../ports/claude-cli'
import type { InteractionSessions } from '../ports/interaction-launch'

type SessionToolsProvider = ImplOf<'session-tools', 'main'>

/** Was der Start vom Register der Fähigkeiten liest (`Capabilities.all`, erweiterungen/26): die Anbieter in Folge. */
export interface SessionToolsRegister {
  all(name: 'session-tools'): readonly SessionToolsProvider[]
}

/** Eine Datei für `--mcp-config` zu einem ersten Start, danach `bind` mit der Session oder `cancel`. */
type ToolStart = { config: string; bind(session: SessionId): void; cancel(): void }

export interface StartToolParts {
  /**
   * Die Anbieter von Werkzeugsätzen (`session-tools`, erweiterungen/32): Jeder entscheidet selbst, ob sein Satz für
   * den Start gilt. Ohne Register oder ohne Anbieter startet die Session ohne; ein Start aus dem Studio ohne den
   * Satz „studio“ bleibt auf dem Dateiweg (design-studio/24).
   */
  sessionTools?: SessionToolsRegister | undefined
  /** Der Arbeitsstand-Zugang (Ticket 69): Wählt der Nutzer ihn beim Start, die Datei; sonst startet die Session ohne. */
  workContextMcp?: { start(environment: AbsolutePath, cwd: AbsolutePath): Promise<ToolStart | undefined> } | undefined
  /**
   * Der Server `minimap-interactions` (Q96): Ein Claude-Start im Terminal oder Hintergrund bekommt seine Datei, wenn die
   * Interaktionen für die Umgebung des Arbeitsordners an sind; Studio und Erweiterung bleiben bei ihrem eigenen Server.
   */
  interactionsTool?: Pick<InteractionSessions, 'start'> | undefined
}

/**
 * Die Dateien eines Starts: `toolConfigs` für die Werkzeugsätze der Anbieter, `workContextConfig` für die
 * Arbeitsstände, `interactionsConfig` für `minimap-interactions`.
 */
export interface StartTools {
  configs: Pick<StartInput, 'toolConfigs' | 'workContextConfig' | 'interactionsConfig'>
  bind(session: SessionId): void
  cancel(): void
}

/**
 * Ob ein Start den Arbeitsstand-Zugang bekommt: gewählt, Claude im Terminal, nicht aus dem Studio und
 * nicht beim Bau einer Erweiterung (beide starten nur mit ihrem eigenen Server, `--strict-mcp-config`).
 */
const withWorkContexts = (input: StartInput, direct: boolean) => !!input.workContexts && withOwnServers(input, direct)

/** Claude im Terminal, nicht aus dem Studio und nicht beim Bau einer Erweiterung: Die Session darf weitere Server haben. */
const withOwnServers = (input: StartInput, direct: boolean) =>
  !input.studio && !input.extension && !direct && (input.providerId ?? DEFAULT_PROVIDER_ID) === DEFAULT_PROVIDER_ID

/** Ein Werkzeugsatz eines Anbieters für diesen Start, mit dem Anbieter für `bind` und `cancel`. */
interface ProvidedTools {
  readonly provider: SessionToolsProvider
  readonly tools: SessionToolConfig
}

/** Eine Antwort, die nie wirft: Ein Wurf oder ein Grund heißt, dieser Anbieter gibt nichts (erweiterungen/32). */
async function settled<T>(call: () => Promise<{ value: T } | { reason: string }>): Promise<T | undefined> {
  try {
    const answer = await call()
    return 'value' in answer ? answer.value : undefined
  } catch {
    return undefined
  }
}

/**
 * Die Werkzeugsätze für einen ersten Start (erweiterungen/32): Jeder Anbieter von `session-tools` in der Folge der
 * Liste antwortet mit seiner Konfiguration oder `undefined`. `unavailable`, ein Wurf oder kein Anbieter heißt: dieser
 * Werkzeugsatz fehlt, die Session startet trotzdem.
 */
export async function sessionToolsFor(
  capabilities: SessionToolsRegister | undefined,
  { environment, root }: { environment: AbsolutePath; root: AbsolutePath },
  input: Pick<StartInput, 'studio' | 'extension'>
): Promise<readonly ProvidedTools[]> {
  const start = { ...(input.studio && { studio: true }), ...(input.extension && { extension: input.extension }) }
  const answers = await Promise.all(
    (capabilities?.all('session-tools') ?? []).map(async (provider) => {
      const tools = await settled(() => provider.start({ environment, root, start }))
      return tools ? [{ provider, tools }] : []
    })
  )
  return answers.flat()
}

/** Ruft einen Lebensschritt bei jedem Anbieter, ohne auf ihn zu warten; ein Fehlschlag ändert nichts am Start. */
function each(
  provided: readonly ProvidedTools[],
  step: (one: ProvidedTools) => Promise<{ value: undefined } | { reason: string }>
): void {
  for (const one of provided) void settled(() => step(one))
}

/**
 * Vor dem Fortsetzen einer gestoppten Session (design-studio/24, erweiterungen/36): Jeder Anbieter frischt seinen
 * Werkzeugsatz auf, das Studio etwa das Token in der Datei der Session. Ein Fehlschlag hält das Fortsetzen nicht auf.
 */
export async function wakeSessionTools(
  register: SessionToolsRegister | undefined,
  sessionId: SessionId
): Promise<void> {
  await Promise.all(
    (register?.all('session-tools') ?? []).map((provider) => settled(() => provider.wake({ sessionId })))
  )
}

export async function startTools(
  parts: StartToolParts,
  place: { environment: AbsolutePath; root: AbsolutePath; cwd: AbsolutePath; direct: boolean },
  input: StartInput
): Promise<StartTools> {
  const provided = await sessionToolsFor(parts.sessionTools, place, input)
  const access = withWorkContexts(input, place.direct)
    ? await parts.workContextMcp?.start(place.environment, place.cwd)
    : undefined
  const interactions = withOwnServers(input, place.direct) ? await parts.interactionsTool?.start(place.cwd) : undefined
  return {
    configs: {
      ...(provided.length > 0 && { toolConfigs: provided.map(({ tools }) => tools) }),
      ...(access && { workContextConfig: access.config }),
      ...(interactions && { interactionsConfig: interactions.config })
    },
    bind(session) {
      access?.bind(session)
      each(provided, ({ provider, tools }) => provider.bind({ config: tools.config, sessionId: session }))
      interactions?.bind(session)
    },
    cancel() {
      access?.cancel()
      each(provided, ({ provider, tools }) => provider.cancel({ config: tools.config }))
      interactions?.cancel()
    }
  }
}

/** `wakeSessionTools` für ein festes Register, etwa für das Fortsetzen (`SessionActionParts.wake`). */
export const sessionToolsWaker =
  (register: SessionToolsRegister | undefined) =>
  (sessionId: SessionId): Promise<void> =>
    wakeSessionTools(register, sessionId)
