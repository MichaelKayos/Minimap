import type { remoteRoutines } from '../../../shared/agent-api/operations/remote-routines'
import { callerScope, type OperationHandler } from '../gate'
import { stillAllowed } from './still-allowed'

export function routineHandler() {
  const routines: OperationHandler<typeof remoteRoutines> = {
    device: true,
    scope: callerScope,
    async run(call) {
      const order = call.device?.targets.routines
      const root = call.device?.targets.project(call.input.project)
      if (!root || !order || !call.device || !stillAllowed(call)) return { reason: 'gone' }
      return {
        ok: true,
        value: await order(root, call.input.action, () => stillAllowed(call), call.device.caller.id, call.input.request)
      }
    }
  }
  return { 'remote.routines': routines }
}
