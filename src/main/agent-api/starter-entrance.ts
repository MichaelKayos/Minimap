import { findOperation, type OperationCatalog } from '../../shared/agent-api/define-operation'
import { starterIds, type StarterCaller, type Caller } from '../../shared/agent-api/caller'
import type { StarterAccess } from '../ports/starter-access'

export const privateCaller = (caller: Caller) => caller.kind === 'device' || caller.kind === 'starter'

/** Interner Eingang am selben Katalog. Keine Berechtigungsanfrage, kein Token und kein Plugin-Aufruf. */
export function starterEntrance(operations: OperationCatalog): StarterAccess {
  return (id, operation, environment, target, confirmed) => {
    if (!starterIds.includes(id)) return 'no-access'
    const caller: StarterCaller = { kind: 'starter', id, environment }
    if (!findOperation(operations, operation)) return 'unknown-operation'
    if (!target) return operation === 'sessions.start' ? 'allowed' : 'no-access'
    if (target.place.environment !== caller.environment || target.kind === 'shell') return 'no-access'
    if (operation === 'sessions.send') return caller.id === 'workflow' && confirmed ? 'allowed' : 'no-access'
    if (target.origin.starter !== caller.id || target.origin.userWritten) return 'no-access'
    return operation === 'sessions.start' || operation === 'sessions.end' ? 'allowed' : 'no-access'
  }
}
