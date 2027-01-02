import type { OperationRequest } from './operation-handler'

/** Interne Fensterdaten nie aus der Nutzlast einer Operation übernehmen. */
export function windowAction(operation: string, call: Pick<OperationRequest, 'windowStart' | 'windowTurn'>) {
  if (operation === 'sessions.start' && call.windowStart) return { windowStart: call.windowStart }
  if (operation === 'sessions.send' && call.windowTurn) return { windowTurn: call.windowTurn }
  return {}
}
