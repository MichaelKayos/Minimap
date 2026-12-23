import type { ApiOf } from '../../../shared/contract/define'
import type { pullRequests } from '../../../shared/contract/pull-requests'
import type { MinimapApi } from '../../../shared/contract'

type Requests = ApiOf<typeof pullRequests>
const unavailable = async () => ({ reason: 'unavailable' }) as const
const absent: Requests = {
  personal: unavailable,
  list: unavailable,
  create: unavailable,
  inspect: unavailable,
  change: unavailable
}

/** Der Vertrag kann beim Bau ohne die Erweiterung fehlen. Dann geht kein Aufruf an den Kern. */
export function requestClient(api: Pick<MinimapApi, 'app'> & { readonly pullRequests?: Requests }): Requests {
  return api.pullRequests ?? absent
}
