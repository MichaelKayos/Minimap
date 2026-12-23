import type { SessionId } from '../../shared/brands'
import type { StartedFromPairs } from '../../shared/sessions/started-from'

type Unavailable = { reason: 'storage' }

export interface StartedFromStore {
  pairs(): StartedFromPairs
  add(found: StartedFromPairs): boolean | Unavailable
}

export interface AutomaticSessionsStore {
  ids(): ReadonlySet<SessionId>
  add(id: SessionId): boolean | Unavailable
}

export interface OriginStores {
  startedFrom: StartedFromStore
  automatic: AutomaticSessionsStore
}

export interface DirectBinding {
  instanceId: string
  conversation: SessionId
}

export interface DirectBindings {
  load(): { value: [SessionId, DirectBinding][] } | Unavailable
  insert(id: SessionId, binding: DirectBinding): true | Unavailable
}
