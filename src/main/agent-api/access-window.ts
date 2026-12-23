/**
 * Der Zugriff, wie ihn ein Fenster sieht und bedient (agenten-zugriff/17): Liste der erteilten Zugriffe und Anfragen seiner
 * Umgebung mit Namen, „Erteilen“ höchstens bis zur erbetenen Stufe, und die Zeilen „Vorab erteilt“ der
 * Einstellungen. Die Umgebung kommt immer vom Fenster, nie aus der Eingabe; entschieden wird im Register.
 */
import { covers, type AccessDuration, type AccessLevel, type GrantLevel } from '../../shared/agent-api/access'
import {
  durationFor,
  type GrantReason,
  type PreGrantRow,
  type WindowAccess
} from '../../shared/agent-api/access-overview'
import {
  holderFromKey,
  holderKey,
  sameHolder,
  type AccessHolder,
  type AgentId,
  type ClientId
} from '../../shared/agent-api/caller'
import type { AbsolutePath } from '../../shared/brands'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { AccessRegister, PreGrantedAccess } from './access-register'

interface WindowAccessParts {
  register: Pick<AccessRegister, 'overview' | 'grant' | 'holdersIn'>
  /** Der Name eines Halters für die Oberfläche: bis Ticket 15 die Kennung. */
  nameOf: (holder: AccessHolder) => string
  preGranted: () => PreGrantedAccess
  /** Die Minimap-Agenten der Umgebung (Agentenprofile unter `.minimap/agents/`). */
  agentsIn: (environment: AbsolutePath) => Promise<AgentId[]>
  /** Die Clients mit Client-Token für die Umgebung (agenten-zugriff/15); ohne Angabe keine. */
  clientsIn?: ((environment: AbsolutePath) => readonly ClientId[]) | undefined
  platform: PathPlatform
}

type GrantResult = { ok: true } | { reason: GrantReason }

/** Die Kennung als Name, solange niemand einen Namen vergibt (Ticket 15 für Clients). */
export const holderId = (holder: AccessHolder): string => (holder.kind === 'agent' ? holder.agentId : holder.clientId)

/** Ohne Eintrag: eigene Agenten lesen die Ansicht (Q2), Clients haben nichts. */
const defaultLevel = (holder: AccessHolder): AccessLevel => (holder.kind === 'agent' ? 'view' : 'off')

export function createWindowAccess(parts: WindowAccessParts) {
  const { register, nameOf, platform } = parts

  function list(environment: AbsolutePath): WindowAccess {
    const { grants, requests } = register.overview(environment)
    return {
      grants: grants.map((grant) => ({ ...grant, name: nameOf(grant.holder) })),
      requests: requests.map((request) => ({ ...request, name: nameOf(request.holder) }))
    }
  }

  /** „Erteilen“ auf der Karte: nur auf eine offene Anfrage und höchstens die erbetene Stufe. */
  function grant(
    environment: AbsolutePath,
    input: { holder: AccessHolder; level: GrantLevel; duration: AccessDuration }
  ): GrantResult {
    const request = register.overview(environment).requests.find((one) => sameHolder(one.holder, input.holder))
    if (!request) return { reason: 'no-request' }
    if (!covers(request.level, input.level)) return { reason: 'above-request' }
    register.grant(input.holder, environment, input.level, durationFor(input.level, input.duration))
    return { ok: true }
  }

  /** Die gespeicherten Stufen der Umgebung je Halter. */
  function storedIn(environment: AbsolutePath): Map<string, AccessLevel> {
    const stored = new Map<string, AccessLevel>()
    for (const [folder, byHolder] of Object.entries(parts.preGranted())) {
      if (!sameFolder(folder, environment, platform)) continue
      for (const [key, level] of Object.entries(byHolder)) stored.set(key, level)
    }
    return stored
  }

  /** Je Agent der Umgebung und je bekanntem Client eine Zeile; Agenten zuerst, dann nach Name. */
  async function preGrants(environment: AbsolutePath): Promise<PreGrantRow[]> {
    const stored = storedIn(environment)
    const { grants, requests } = register.overview(environment)
    const holders = [
      ...(await parts.agentsIn(environment)).map((agentId): AccessHolder => ({ kind: 'agent', agentId })),
      ...(parts.clientsIn?.(environment) ?? []).map((clientId): AccessHolder => ({ kind: 'client', clientId })),
      ...[...stored.keys()].flatMap((key) => holderFromKey(key) ?? []),
      ...[...grants, ...requests].map((one) => one.holder),
      ...register.holdersIn(environment)
    ]
    const unique = holders.filter((one, index) => holders.findIndex((other) => sameHolder(one, other)) === index)
    return unique
      .map((holder) => ({ holder, name: nameOf(holder), level: stored.get(holderKey(holder)) ?? defaultLevel(holder) }))
      .sort((a, b) => a.holder.kind.localeCompare(b.holder.kind) || a.name.localeCompare(b.name))
  }

  return { list, grant, preGrants }
}

export type WindowAccessService = ReturnType<typeof createWindowAccess>
