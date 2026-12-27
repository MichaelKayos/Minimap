/**
 * Die lokale Tür der Agenten-API im Zusammenbau (agenten-zugriff/16): solange die App läuft, lauscht sie unter einer
 * neuen Adresse je Start, unabhängig vom MCP-Endpunkt (ADR 0034). Hinter ihr liegt dasselbe Tor wie am Endpunkt
 * (`composeAgentApi`); den Aufrufer erkennt sie an denselben Tokens (Ticket 15), mit dem Weg `cli`.
 *
 * Scheitert das Öffnen, läuft die App weiter; die CLI antwortet dann `app-not-running`. `state()` sagt, ob die Tür
 * öffnet, offen oder zu ist (mit Grund), für das Wort in Einstellungen › MCP-Server; jeden Wechsel meldet
 * `onStateChanged`. `variables()` nennt die
 * Adresse für Sessions, die Minimap startet (`MINIMAP_AGENT_DOOR`), damit die CLI darin auch bei einem eigenen
 * Profil die Tür findet, und zwar ab dem Zusammenbau, nicht erst, wenn die Tür lauscht (P2-8).
 */
import { join } from 'node:path'
import { AGENT_DOOR_FILE } from '../../shared/agent-api/door-frames'
import { AGENT_DOOR_VARIABLE } from '../../shared/agent-api/server-identity'
import type { AgentDoorClosedReason, AgentDoorState } from '../../shared/agent-api/door-state'
import { agentDoorHost, agentDoorOptions } from '../adapters/agent-api-door/host'
import { callerOfTokens, createAgentDoor, type AgentApiGate, type ClientTokens, type SessionTokens } from '../agent-api'
import type { AgentDoorHost } from '../ports/agent-api-door'
import type { Disposable } from '../ports/disposable'
import type { PlatformId } from '../ports/host-platform'

interface AgentDoorWiring {
  gate: Pick<AgentApiGate, 'answer' | 'available' | 'onAvailableChange' | 'instructions'>
  sessions: Pick<SessionTokens, 'recognize' | 'ended'>
  clients: Pick<ClientTokens, 'recognize'>
  /** Die Nutzerdaten der App; darin liegt die Datei der Tür (`agent-api/door.json`). */
  userData: string
  system: PlatformId
  /** Ohne: Pipe oder Socket (`agentDoorHost`); Tests geben den Ersatz. */
  host?: AgentDoorHost
  /** Das Öffnen scheiterte (für das Protokoll), mit dem Grund aus der geschlossenen Menge. */
  onFailed?: (reason: AgentDoorClosedReason) => void
  /** Die Tür ist offen oder zu (nach `opening`); für die Fenster. */
  onStateChanged?: (state: AgentDoorState) => void
}

interface AgentDoorParts extends Disposable {
  /** Die Adresse, sobald die Tür offen ist. */
  address(): string | undefined
  /** Öffnet sie noch, ist sie offen oder zu? */
  state(): AgentDoorState
  /** Die Variable für Sessions, die Minimap startet, ab dem Zusammenbau; leer nach einem Scheitern und dem Ende. */
  variables(): Record<string, string>
}

export function composeAgentDoor(parts: AgentDoorWiring): AgentDoorParts {
  const host = parts.host ?? agentDoorHost(agentDoorOptions(join(parts.userData, ...AGENT_DOOR_FILE), parts.system))
  const door = createAgentDoor({
    gate: parts.gate,
    callerOf: (tokens) => callerOfTokens(parts, tokens, 'cli')
  })
  // Die Adresse steht vor dem Lauschen fest (P2-8): Eine Session, die startet, während die Tür noch öffnet, bekommt
  // sie trotzdem; bis die Tür lauscht, antwortet die CLI dort `app-not-running`. Scheitert das Öffnen, fällt sie weg.
  let reserved: string | undefined = host.address
  let address: string | undefined
  let disposed = false
  let close = () => {}
  let state: AgentDoorState = { state: 'opening' }
  const settle = (next: AgentDoorState): void => {
    state = next
    parts.onStateChanged?.(next)
  }
  void host.open(door).then((listener) => {
    if ('reason' in listener) {
      reserved = undefined
      parts.onFailed?.(listener.reason)
      if (!disposed) settle({ state: 'closed', reason: listener.reason })
      return
    }
    if (disposed) {
      listener.dispose()
      return
    }
    address = listener.address
    close = () => listener.dispose()
    settle({ state: 'open' })
  })
  return {
    address: () => address,
    state: () => state,
    variables: (): Record<string, string> => (reserved === undefined ? {} : { [AGENT_DOOR_VARIABLE]: reserved }),
    dispose() {
      disposed = true
      reserved = undefined
      address = undefined
      close()
    }
  }
}
