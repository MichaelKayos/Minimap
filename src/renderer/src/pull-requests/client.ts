import type { ApiOf } from '../../../shared/contract/define'
import type { pullRequests } from '../../../shared/contract/pull-requests'
import type { MinimapApi } from '../../../shared/contract'

type Requests = ApiOf<typeof pullRequests>
const unavailable = async () => ({ reason: 'unavailable' }) as const
const absent: Requests = {
  workflows: unavailable,
  personal: unavailable,
  list: unavailable,
  watchState: unavailable,
  onWatchChanged: () => () => {},
  readNow: unavailable,
  claim: unavailable,
  releaseClaim: unavailable,
  claims: async () => [],
  onClaimsChanged: () => () => {},
  setFastlane: unavailable,
  create: unavailable,
  inspect: unavailable,
  change: unavailable,
  sync: unavailable,
  fetchCommits: unavailable,
  cancel: async () => undefined
}

/** Der Vertrag kann beim Bau ohne die Erweiterung fehlen. Dann geht kein Aufruf an den Kern. */
export function requestClient(api: Pick<MinimapApi, 'app'> & { readonly pullRequests?: Requests }): Requests {
  return api.pullRequests ?? absent
}
