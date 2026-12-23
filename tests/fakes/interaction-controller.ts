/**
 * Ersatz für den Port `InteractionController` (agent-driven-interactions/02):
 * Interaktionen im Speicher, ohne Prüfung von Inhalt und Nutzschema, IDs
 * `fake-1`, `fake-2` …. Er baut seine Ergebnisse mit denselben Funktionen wie
 * der echte Controller, damit die Nachrichten an der Pipe dieselbe Form haben,
 * und weist fremde und unbekannte IDs gleich ab (`unauthorized`).
 *
 * Steuerung: `calls` (jeder Aufruf mit Aufrufer), `answer(id, payload)` hängt
 * eine Antwort an und weckt Wartende, `waiting()` zählt laufende Warteaufrufe,
 * `aborted` die abgebrochenen.
 */
import { CONTRACT_VERSION, type InteractionEvent } from '@src/shared/interactions/events'
import { eventIdFrom, interactionIdFrom, type InteractionId } from '@src/shared/interactions/ids'
import type { Interaction } from '@src/shared/interactions/interaction'
import type { InteractionRequest } from '@src/shared/interactions/mcp'
import { interactionCapabilities, stateView, withTerminalLink } from '@src/shared/interactions/mcp-results'
import { nextView } from '@src/shared/interactions/delivery'
import { refuse } from '@src/shared/interactions/reasons'
import type {
  InteractionAnswer,
  InteractionCaller,
  InteractionController
} from '@src/main/ports/interaction-controller'

export interface FakeInteractionController extends InteractionController {
  calls: { caller: InteractionCaller; request: InteractionRequest }[]
  answer(id: string, payload: Record<string, unknown>): void
  waiting(): number
  aborted: number
}

const ownerKey = ({ environmentId, principal, sessionId }: InteractionCaller) =>
  JSON.stringify([environmentId, principal, sessionId])

/** Werkzeuge ohne eigene Fragen: Fähigkeiten und was in der App vor dem Controller läuft. */
const STATELESS_TOOLS: ReadonlySet<string> = new Set([
  'get_capabilities',
  'list_templates',
  'get_template',
  'create_from_template',
  'get_docs',
  'define_component'
])
type StatelessRequest = Extract<
  InteractionRequest,
  {
    tool:
      | 'get_capabilities'
      | 'list_templates'
      | 'get_template'
      | 'create_from_template'
      | 'get_docs'
      | 'define_component'
  }
>
const isStateless = (request: InteractionRequest): request is StatelessRequest => STATELESS_TOOLS.has(request.tool)

function brandedId(text: string): InteractionId {
  const id = interactionIdFrom(text)
  if (!id) throw new Error(`Keine Interaktions-ID: ${text}`)
  return id
}

export function fakeInteractionController(): FakeInteractionController {
  const interactions = new Map<string, { owner: string; value: Interaction }>()
  const keys = new Map<string, InteractionId>()
  const wakers = new Set<() => void>()
  let counter = 0
  let waits = 0

  const own = (caller: InteractionCaller, id: string) => {
    const found = interactions.get(id)
    return found && found.owner === ownerKey(caller) ? found : undefined
  }

  function create(
    caller: InteractionCaller,
    input: Extract<InteractionRequest, { tool: 'create_interaction' }>['input']
  ) {
    const key = `${ownerKey(caller)}:${input.requestKey}`
    const known = keys.get(key)
    const id = known ?? brandedId(`fake-${++counter}`)
    if (!known) {
      keys.set(key, id)
      const value: Interaction = {
        id,
        owner: { environmentId: caller.environmentId, principal: caller.principal, sessionId: caller.sessionId },
        purpose: 'decision',
        mode: 'blocking',
        level: 'quick',
        version: 1,
        revision: 1,
        state: 'pending',
        content: { type: 'choice' },
        events: [],
        acknowledged: 0
      }
      interactions.set(id, { owner: ownerKey(caller), value })
    }
    const view = nextView(interactions.get(id)!.value, 0)
    return withTerminalLink('reason' in view ? view : { value: view })
  }

  async function wait(
    caller: InteractionCaller,
    interactionId: string,
    after: number,
    waitMs: number,
    signal: AbortSignal
  ) {
    const found = own(caller, interactionId)
    if (!found) return refuse('unauthorized', '/interactionId')
    if (found.value.events.length <= after && waitMs > 0) {
      waits += 1
      await new Promise<void>((done) => {
        const timer = setTimeout(finish, waitMs)
        function finish() {
          clearTimeout(timer)
          wakers.delete(finish)
          done()
        }
        wakers.add(finish)
        signal.addEventListener('abort', finish, { once: true })
      })
      waits -= 1
      if (signal.aborted) fake.aborted += 1
    }
    const view = nextView(interactions.get(interactionId)!.value, after)
    return 'reason' in view ? view : { value: view }
  }

  function byId(caller: InteractionCaller, interactionId: string): InteractionAnswer {
    const found = own(caller, interactionId)
    return found ? { value: stateView(found.value) } : refuse('unauthorized', '/interactionId')
  }

  function responseOf(caller: InteractionCaller, interactionId: string, afterSequence: number) {
    const found = own(caller, interactionId)
    if (!found) return refuse('unauthorized', '/interactionId')
    const events = found.value.events.slice(afterSequence)
    const cursor = events.at(-1)?.sequence ?? afterSequence
    return { value: { interactionId: found.value.id, events, cursor, acknowledged: found.value.acknowledged } }
  }

  function listOf(caller: InteractionCaller) {
    const mine = [...interactions.values()].filter((entry) => entry.owner === ownerKey(caller))
    return { value: { interactions: mine.map((entry) => stateView(entry.value)) } }
  }

  async function call(caller: InteractionCaller, request: InteractionRequest, signal: AbortSignal) {
    fake.calls.push({ caller, request })
    if (isStateless(request)) return statelessTool(request)
    switch (request.tool) {
      case 'create_interaction':
        return create(caller, request.input)
      case 'wait_for_response': {
        const { interactionId, afterSequence, waitMs = 0 } = request.input
        return wait(caller, interactionId, afterSequence, waitMs, signal)
      }
      case 'get_response':
        return responseOf(caller, request.input.interactionId, request.input.afterSequence)
      case 'list_interactions':
        return listOf(caller)
      case 'get_state':
      case 'update_interaction':
      case 'close_interaction':
        return byId(caller, request.input.interactionId)
    }
  }

  // Die Fähigkeiten und was in der App vor dem Controller läuft; der Ersatz bestätigt nur den Weg über die Pipe.
  function statelessTool(request: StatelessRequest) {
    switch (request.tool) {
      case 'get_capabilities':
        return { value: interactionCapabilities() }
      // Der Katalog (Ticket 13).
      case 'list_templates':
        return { value: { templates: [] } }
      case 'get_template':
      case 'create_from_template':
        return refuse('unsupported', '/id')
      // Die Doku (Ticket 14).
      case 'get_docs':
        return { value: { path: request.input.path ?? 'index' } }
      // Eigene Komponenten (Ticket 59).
      case 'define_component':
        return { value: { componentId: request.input.definition.id, version: request.input.definition.version } }
    }
  }

  const fake: FakeInteractionController = {
    calls: [],
    aborted: 0,
    call,
    waiting: () => waits,
    answer(id, payload) {
      const found = interactions.get(id)
      if (!found) throw new Error(`Unbekannte Interaktion ${id}`)
      const sequence = found.value.events.length + 1
      const event: InteractionEvent = {
        contract: CONTRACT_VERSION,
        interactionId: found.value.id,
        version: found.value.version,
        sequence,
        eventId: eventIdFrom(`e${sequence}`)!,
        kind: 'answer',
        payload
      }
      const value = {
        ...found.value,
        events: [...found.value.events, event],
        revision: found.value.revision + 1,
        state: 'answered' as const
      }
      interactions.set(id, { ...found, value })
      for (const wake of [...wakers]) wake()
    }
  }
  return fake
}
