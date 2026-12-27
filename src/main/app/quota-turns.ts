/**
 * Nach dem Ende eines Turns liest Minimap das Kontingent seines Kontos (mehrere-konten/09, Q16), nur dieses und nur,
 * wenn der letzte Stand älter als eine Minute ist (`recent` in `providers/quota.ts`). Enden kennt der Hauptprozess aus
 * drei Quellen: den nativen Sessions, der Liste der CLI und den Turns ohne Session im Fenster (Inbox, Autopilot).
 */
import type { SessionId } from '../../shared/brands'
import type { LocalEvents } from '../page/local-events'
import { createStateSource } from '../page/state-source'
import type { Disposable } from '../ports/disposable'
import type { RuntimeObserver } from '../ports/runtime-observer'
import type { ProviderRegistry } from '../providers'

type Quota = Pick<ProviderRegistry['quota'], 'turnEnded'>
type NotedQuota = Quota & Pick<ProviderRegistry['quota'], 'note'>

/** `accountOf`: das Konto einer Session aus der Liste der CLI; ihr Ereignis nennt nur den Anbieter. */
export function quotaAfterTurns(
  events: Pick<LocalEvents, 'on'>,
  quota: Quota,
  accountOf: (sessionId: SessionId) => string | undefined
): Disposable {
  const ended = (id: string | undefined) => {
    if (id) quota.turnEnded(id)
  }
  const stops = [
    events.on('session.run-finished', ({ payload }) => ended(payload.provider)),
    events.on('session.status-changed', ({ payload: { kind, status, sessionId } }) => {
      if (kind === 'cli' && status === 'free') ended(accountOf(sessionId))
    })
  ]
  return {
    dispose() {
      for (const stop of stops) stop()
    }
  }
}

/** Der Beobachter der Turns, der zusätzlich ihr Limit merkt (mehrere-konten/10) und das Kontingent ihres Kontos liest. */
export function quotaAfterRun(quota: NotedQuota, observer?: RuntimeObserver): RuntimeObserver {
  return (id, environment, owner) => {
    const finish = observer?.(id, environment, owner)
    return (outcome, limit) => {
      finish?.(outcome, limit)
      if (!owner) return
      if (limit) quota.note(owner, limit)
      quota.turnEnded(owner)
    }
  }
}

/** Dasselbe Kontingent für mehrere Zuhörer: die Liste der Konten und den Autopiloten (mehrere-konten/10). */
export function sharedQuota<Quota extends Pick<ProviderRegistry['quota'], 'onRead'>>(quota: Quota): Quota {
  const reads = createStateSource<[]>()
  quota.onRead(reads.emit)
  return { ...quota, onRead: reads.on }
}
