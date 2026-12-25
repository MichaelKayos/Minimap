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

/** Welche Session in welchem weiteren Konto läuft (mehrere-konten/04); Sessions des ersten Kontos stehen nicht darin. */
export interface AccountBindings {
  load(): readonly (readonly [id: string, account: string])[]
  /** Wirft nie; scheitert das Schreiben, gilt die Bindung bis zum Neustart. */
  insert(id: string, account: string): void
}

export interface SessionBindings extends DirectBindings {
  accounts: AccountBindings
}

export interface DirectBindings {
  load(): { value: [SessionId, DirectBinding][] } | Unavailable
  insert(id: SessionId, binding: DirectBinding): true | Unavailable
}
