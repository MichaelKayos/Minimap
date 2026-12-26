/** Die Fähigkeit `pull-request-sessions` (remote-control/13): Ort und Sessions eines Pull Requests, und die Verknüpfung. */
import { setTimeout as delay } from 'node:timers/promises'
import type { ImplOf } from '../../../../shared/capabilities'
import type { PrReason } from '../../../../shared/pull-requests'
import { linkSession, type createPullRequests } from '../../../pull-requests'

type Service = Pick<ReturnType<typeof createPullRequests>, 'list' | 'change' | 'place' | 'places'>

/** Ein Abgleich oder eine andere Änderung läuft gerade: So oft und mit diesen Pausen versucht es die Verknüpfung neu. */
const RETRY_MS = [200, 600, 1500]
const passing: readonly PrReason[] = ['busy', 'stale']

export function pullRequestSessions(
  service: Service,
  wait: (ms: number) => Promise<unknown> = delay
): ImplOf<'pull-request-sessions', 'main'> {
  return {
    async place({ root, id }) {
      const place = await service.place(root, id)
      if ('value' in place) return place
      const { reason } = place
      return { reason: reason === 'busy' || reason === 'missing' || reason === 'conflict' ? reason : 'unavailable' }
    },
    async places({ root }) {
      const places = await service.places(root)
      if ('value' in places) return places
      return { reason: places.reason === 'busy' ? 'busy' : 'unavailable' }
    },
    async link({ root, id, session }) {
      let reason = await linkSession(service, root, { id, session })
      for (const ms of RETRY_MS) {
        if (!reason || !passing.includes(reason)) break
        await wait(ms)
        reason = await linkSession(service, root, { id, session })
      }
      if (!reason) return { value: true }
      if (passing.includes(reason)) return { reason: 'busy' }
      return { reason: reason === 'missing' ? 'missing' : 'unavailable' }
    }
  }
}
