import { vi } from 'vitest'
import type { DeliveryRuntime } from '@src/main/agent-inbox/delivery-turn'
import { uid } from '@tests/fakes/inbox-snapshot'
export { message, snapshot, names, uid } from '@tests/fakes/inbox-snapshot'
import type { ProviderAuthStatus } from '@src/shared/agent-provider'
import type { DeliverySnapshot } from '@src/shared/agent-inbox/delivery'
/** Das echte Journal braucht je nach Dateisystem unterschiedlich lange. Auch bereits
 * während observe abgeschlossene Zustellungen zählen für den nächsten Wartenden. */
export function deliveryProgress() {
  const listeners = new Set<(state: DeliverySnapshot) => void>()
  let latest: DeliverySnapshot | undefined
  function publish(state: DeliverySnapshot) {
    latest = state
    listeners.forEach((notify) => notify(state))
  }
  function completed(index: number) {
    return new Promise<void>((resolve) => {
      function notify(state: DeliverySnapshot) {
        if (state.deliveries[index]?.status !== 'completed') return
        listeners.delete(notify)
        resolve()
      }
      listeners.add(notify)
      if (latest) notify(latest)
    })
  }
  return { publish, completed }
}

export const noReply = { kind: 'result', decision: { kind: 'no_reply' } } as const

export function fixtureRuntime(
  startTurn: DeliveryRuntime['provider']['turns'] = {
    async *startTurn() {
      yield noReply
    }
  }
) {
  let next = 1_000
  return {
    now: () => 10_000,
    uuid: () => uid(next++),
    provider: { turns: startTurn, authStatus: vi.fn(async (): Promise<ProviderAuthStatus> => 'signed-in') }
  }
}
