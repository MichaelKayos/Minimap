/**
 * Freigaben und Antworten der Netzaufrufe einer Custom-Seite (agent-driven-interactions/35, Q32, sicherheit.md):
 * wie die Dateifreigaben aus `file-grants.ts`. Vorgabe ist keine Freigabe; eine Entscheidung gilt nur für dieselbe
 * Fassung, dieselbe Session und dieselbe Anfrage (Methode, Ziel, Kopfzeilen, Körper, `networkBinding`). Beim
 * Öffnen eines Gastes ruft `provide` die freigegebenen Anfragen ab; eine einmalige Freigabe wird verbraucht, bevor
 * der Host ins Netz geht, so dient sie nie zwei Gästen. Die Antworten je Gast liest das Schema der Gäste
 * (`of`), sie gehen mit dem SDK in die Seite (`minimap.response`).
 *
 * Der letzte Stand: Die letzte erhaltene Antwort je Anfrage bleibt, solange ihre Bindung gilt. Ohne Netz, und für
 * einen neuen Gast nach einem verbrauchten Einmalrecht, bekommt die Seite sie als `stale`. Ablehnen, Widerrufen
 * und jede Änderung der Bindung verwerfen sie. Alles steht nur im Speicher: Nach einem Neustart gibt es weder
 * Freigabe noch Stand. Was schon an eine Seite ging, holt ein Widerruf nicht zurück.
 */
import { pageOf } from '../../shared/interactions/custom-page'
import type { FileDecision, GrantBinding } from '../../shared/interactions/file-access'
import { sameBinding } from '../../shared/interactions/file-access'
import type { Interaction } from '../../shared/interactions/interaction'
import {
  networkBinding,
  networkChoicesFor,
  type NetworkAccessItem,
  type NetworkOutcome,
  type NetworkRequest,
  type NetworkResponse,
  type NetworkResult,
  type RelayResult
} from '../../shared/interactions/network-access'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { NetworkTransport } from '../ports/network-transport'
import { relayRequest } from './network-relay'

/** Was je Anfrage einer Frage gilt; alles gebunden an `binding`. */
interface Held {
  binding: GrantBinding
  decision?: FileDecision
  kept?: NetworkResponse
  outcome?: NetworkOutcome
}

/** Die Antworten je Gast, nach Anfrage-ID. */
type GuestResponses = Readonly<Record<string, NetworkResult>>

const requestsOf = (interaction: Interaction): readonly NetworkRequest[] => pageOf(interaction)?.network ?? []

/** Was der Gast bekommt, wenn der Abruf scheitert: der letzte Stand, sonst der Grund. */
const fallback = (held: Held | undefined, failed: RelayResult): NetworkResult =>
  held?.kept ? { ...held.kept, stale: true } : failed

export function createNetworkGrants(transport: NetworkTransport) {
  const held = new Map<string, Map<string, Held>>()
  const guests = new Map<string, GuestResponses>()

  const bindingOf = (interaction: Interaction, request: NetworkRequest): GrantBinding =>
    networkBinding({ version: interaction.version, sessionId: interaction.owner.sessionId }, request)

  /** Was für die Anfrage gilt; was zu einer anderen Bindung gehört, fällt weg. */
  function current(interaction: Interaction, request: NetworkRequest): Held | undefined {
    const own = held.get(interaction.id)
    const entry = own?.get(request.id)
    if (!entry) return undefined
    if (sameBinding(entry.binding, bindingOf(interaction, request))) return entry
    own?.delete(request.id)
    return undefined
  }

  function entryFor(interaction: Interaction, request: NetworkRequest): Held {
    const existing = current(interaction, request)
    if (existing) return existing
    const own = held.get(interaction.id) ?? new Map<string, Held>()
    const entry: Held = { binding: bindingOf(interaction, request) }
    own.set(request.id, entry)
    held.set(interaction.id, own)
    return entry
  }

  /** Die Anfragen der Seite mit allem, was sie senden, Entscheidung und letztem Abruf. */
  function items(interaction: Interaction): NetworkAccessItem[] {
    return requestsOf(interaction).map((request) => {
      const entry = current(interaction, request)
      return {
        ...request,
        decision: entry?.decision ?? 'ask',
        ...(entry?.outcome && { outcome: entry.outcome })
      }
    })
  }

  /**
   * Entscheidet für eine Anfrage der gezeigten Fassung; `revoke` nimmt die Entscheidung zurück. Ablehnen und
   * Widerrufen verwerfen auch den letzten Stand. Eine Anfrage, die die Seite nicht nennt, ist `invalid_input`, eine
   * Wahl, die ihre Methode nicht kennt (bis Widerruf bei einer ändernden Anfrage), auch; eine andere Fassung `conflict`.
   */
  function decide(
    interaction: Interaction,
    version: number,
    requestId: string,
    choice: FileDecision | 'revoke'
  ): NetworkAccessItem[] | Refusal<'invalid_input' | 'conflict'> {
    const request = requestsOf(interaction).find((one) => one.id === requestId)
    if (!request) return refuse('invalid_input', '/requestId')
    if (interaction.version !== version) return refuse('conflict', '/version')
    if (choice !== 'revoke' && !networkChoicesFor(request.method).includes(choice))
      return refuse('invalid_input', '/choice')
    if (choice === 'revoke' || choice === 'deny') held.get(interaction.id)?.delete(requestId)
    if (choice !== 'revoke') entryFor(interaction, request).decision = choice
    return items(interaction)
  }

  /**
   * Ruft eine freigegebene Anfrage ab und merkt sich das Ergebnis, solange ihre Freigabe noch gilt. Abgelehnt oder
   * widerrufen, während der Abruf lief: Die Antwort geht nicht an die Seite und bleibt nicht als letzter Stand.
   */
  async function fetchFor(interaction: Interaction, request: NetworkRequest, granted: Held): Promise<NetworkResult> {
    const result = await relayRequest(transport, request)
    // Nur vergleichen, nicht aufräumen: Eine Entscheidung für eine neuere Fassung bleibt stehen.
    const entry = held.get(interaction.id)?.get(request.id)
    const still = entry === granted ? entry : undefined
    if (!still && (!entry || sameBinding(entry.binding, granted.binding))) return { ok: false, reason: 'not-granted' }
    if (result.ok) {
      if (still) Object.assign(still, { kept: result, outcome: 'received' })
      return result
    }
    const answer = fallback(still, result)
    if (still) still.outcome = answer.ok ? 'kept' : result.reason
    return answer
  }

  /**
   * Die Antworten für einen neuen Gast. Prüfen und Verbrauchen geschehen für alle Anfragen ohne `await`
   * dazwischen: Ein Einmalrecht dient nie zwei Gästen. Ohne Freigabe bekommt die Seite nur einen letzten Stand.
   */
  async function provide(interaction: Interaction, instance: string): Promise<void> {
    const planned = requestsOf(interaction).map((request) => {
      const entry = current(interaction, request)
      const decision = entry?.decision
      if (decision === 'once' && entry) delete entry.decision
      if (!entry || !decision || decision === 'deny') {
        const kept = decision === 'deny' ? undefined : entry?.kept
        return [request.id, kept && Promise.resolve<NetworkResult>({ ...kept, stale: true })] as const
      }
      return [request.id, fetchFor(interaction, request, entry)] as const
    })
    const responses: Record<string, NetworkResult> = {}
    for (const [id, pending] of planned) {
      const result = await pending
      if (result) responses[id] = result
    }
    guests.set(instance, responses)
  }

  return {
    items,
    decide,
    provide,
    of: (instance: string): GuestResponses | undefined => guests.get(instance),
    released: (instance: string): void => void guests.delete(instance)
  }
}

export type NetworkGrants = ReturnType<typeof createNetworkGrants>
