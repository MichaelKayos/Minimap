import { remotePaths } from '../../../../shared/remote'
import { routineReply, type RoutineOrder, type RoutineReply } from '../../../../shared/remote/routines'
import { pendingOrder, settled } from './outcome'
import { read, type Send } from './sessions'

type Result = RoutineReply | { reason: 'uncertain' | 'confirmed' }
async function list(send: Send, project: string): Promise<RoutineReply> {
  const reply = read(routineReply, await send(remotePaths.routines, { project, action: { kind: 'list' } }))
  if ('rows' in reply) return reply
  const { reason } = reply
  if (reason === 'offline' || reason === 'gone' || reason === 'failed') return { reason: 'unavailable' }
  return { reason }
}

export function routineOrders(send: Send) {
  const pending = pendingOrder()
  return async (order: RoutineOrder): Promise<Result> => {
    if (order.action.kind === 'list') return list(send, order.project)
    const request = pending.id(order)
    const answer = await settled(send, remotePaths.routines, { ...order, request }, { tries: 1 })
    if ('reason' in answer || answer.status >= 500) return { reason: 'uncertain' }
    if (answer.status === 204) {
      // Die Quittung schließt den Auftrag ab, auch wenn danach nur noch die Liste fehlt.
      pending.clear()
      const current = await list(send, order.project)
      return 'rows' in current ? current : { reason: 'confirmed' }
    }
    const result = read(routineReply, answer)
    if ('rows' in result) {
      pending.clear()
      return result
    }
    if (result.reason === 'offline' || result.reason === 'gone' || result.reason === 'failed')
      return { reason: 'unavailable' }
    pending.clear()
    return { reason: result.reason }
  }
}
