/**
 * Womit ein Auftrag läuft (mehrere-konten/08, Q3): der Anbieter des Profils und bei Claude das Konto. Ein neuer Turn
 * nimmt das Standardkonto des Ordners, eine fortgesetzte Session das, in dem sie begann. Dazu, was gegen den Start
 * spricht; jedes Konto fragt für sich, höchstens einmal je Durchgang (`renew`).
 */
import type { ProviderAuthStatus } from '../../shared/agent-provider'
import type { DeliveryReason } from '../../shared/agent-inbox/delivery'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import type { AbsolutePath } from '../../shared/brands'
import { targets } from '../../shared/provider-settings'
import type { InstanceId } from '../../shared/sessions/provider-target'
import type { AgentTurns } from '../ports/agent-provider'
import type { AccountHold } from '../ports/unattended-account'
import { providerStop } from './delivery-policy'
import type { DeliveryRecord } from './delivery-journal'
import type { DeliveryRuntime } from './delivery-turn'

type Kind = AgentProfile['provider']
interface TurnPlace {
  kind: Kind
  /** Die Instanz des Kontos; nur bei Claude und nur, wenn der Zusammenbau Konten kennt. */
  account?: InstanceId | undefined
}

/** Codex hat ein Konto; `account` bleibt am Auftrag leer, damit ein späterer Wechsel zu Claude es nicht übernimmt. */
const accountOf = ({ kind, account }: TurnPlace) => (kind === 'codex' ? targets.chat.instanceId : account)

/** Diese Anbieter haben kein Konto, das Minimap kennt; eine Sperre des Kontos von Claude hält sie nicht auf. */
const withoutAccount = (kind: Kind) => kind === 'gemini' || kind === 'ollama'

/** Ein Limit ohne Zeitpunkt hebt der Nutzer auf, indem er den Auftrag selbst noch einmal ausführt. */
const holds = (hold: AccountHold, limitLifted: boolean) => hold.reason !== 'rate-limited' || !hold.open || !limitLifted

export function deliveryProviders(
  runtime: Pick<DeliveryRuntime, 'provider' | 'providerFor' | 'accounts'>,
  root: AbsolutePath,
  changed: () => void
) {
  const known = new Map<string, ProviderAuthStatus>()
  const asked = new Set<string>()
  /** Der Stand für die Anzeige: der des Standardkontos, bei mehreren Anbietern zuerst der von Claude. */
  let shown: ProviderAuthStatus = 'unknown'
  let claudeKnown = false

  const providerOf = ({ kind, account }: TurnPlace) =>
    runtime.providerFor ? runtime.providerFor(kind, account) : runtime.provider

  /** `bound`: der Auftrag, dessen Session weiterläuft; ein alter ohne Angabe lief im ersten Konto. */
  function placeOf(kind: Kind, bound?: Pick<DeliveryRecord, 'account'>): TurnPlace {
    if (kind !== 'claude-code' || !runtime.accounts) return { kind }
    return { kind, account: bound ? (bound.account ?? targets.background.instanceId) : runtime.accounts.of(root) }
  }

  function show(kind: Kind, current: ProviderAuthStatus): void {
    if (kind === 'claude-code') claudeKnown = true
    const wins =
      kind === 'claude-code' || !runtime.providerFor || shown === 'unknown' || current === 'signed-in' || !claudeKnown
    if (!wins || shown === current) return
    shown = current
    changed()
  }

  async function statusOf(place: TurnPlace): Promise<ProviderAuthStatus | undefined> {
    const key = JSON.stringify([place.kind, place.account])
    if (asked.has(key)) return known.get(key)
    asked.add(key)
    const provider = providerOf(place)
    const current = provider?.turns ? await provider.authStatus().catch(() => 'unknown' as const) : 'unavailable'
    known.set(key, current)
    if (place.account === placeOf(place.kind).account) show(place.kind, current)
    return current
  }

  /** Warum der Auftrag dort nicht beginnt; er wartet dann und nimmt kein anderes Konto. */
  async function stop(place: TurnPlace, limitLifted: boolean): Promise<DeliveryReason | undefined> {
    const hold = withoutAccount(place.kind) ? undefined : await runtime.accounts?.hold(accountOf(place), root)
    if (hold && holds(hold, limitLifted)) return hold.reason
    const status = await statusOf(place)
    return providerOf(place)?.turns ? providerStop(place.kind, status) : 'provider-unavailable'
  }

  return {
    placeOf,
    /** Die Turns des Orts, wenn nichts dagegen spricht. */
    async ready(place: TurnPlace, limitLifted: boolean): Promise<{ turns: AgentTurns } | { reason: DeliveryReason }> {
      const reason = await stop(place, limitLifted)
      const turns = reason ? undefined : providerOf(place)?.turns
      return turns ? { turns } : { reason: reason ?? 'provider-unavailable' }
    },
    renew: () => asked.clear(),
    shown: () => shown
  }
}
