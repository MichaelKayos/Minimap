import { onScopeDispose, ref, shallowRef } from 'vue'
import type { QuickRequest } from '../../../shared/contract/workflow-review'
import { api } from '../app/api'
import type { Receipt } from './review-actions'
import { useWorkflowWritesStore } from './workflow-writes'

type Undo = { path: string; title: string; expiresAt: number; token: string }
type Reason = 'changed' | 'expired' | 'failed' | 'confirm'

/** Fenstereigener Teil des Entscheidungsstores. Der Zeitgeber überlebt den Wechsel zum nächsten Ticket. */
export function quickActions(receipts: Map<string, Receipt>, busy: Set<string>) {
  const writes = useWorkflowWritesStore()
  const undoable = shallowRef<Undo>()
  const undoReason = ref<Reason>()
  const undoing = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  function clear() {
    clearTimeout(timer)
    undoable.value = undefined
  }
  onScopeDispose(clear)
  async function quick(input: QuickRequest, stand: string) {
    const { path } = input
    if (undoing.value || busy.has(path) || writes.isBusy(path)) return false
    busy.add(path)
    try {
      const reply = await api.workflow.quickAccept(input)
      if ('reason' in reply) return false
      const { ticket, token, expiresAt } = reply
      clear()
      undoReason.value = undefined
      undoable.value = { path, title: '#' + ticket.number + ' ' + ticket.title, token, expiresAt }
      timer = setTimeout(clear, Math.max(0, expiresAt - Date.now()))
      receipts.set(path, {
        kind: 'accept',
        quick: true,
        time: Date.now(),
        stand,
        warnings: [],
        handedOff: true,
        session: 'none'
      })
      writes.replaceTicket(ticket)
      return true
    } catch {
      return false
    } finally {
      busy.delete(path)
    }
  }
  async function undoQuick() {
    const item = undoable.value
    if (!item || undoing.value || Date.now() >= item.expiresAt) return false
    undoing.value = true
    try {
      const result = await api.workflow.undoQuick(item.token)
      if ('reason' in result) {
        undoReason.value = result.reason
        return false
      }
      writes.replaceTicket(result.ticket)
      receipts.delete(item.path)
      return true
    } catch {
      undoReason.value = 'failed'
      return false
    } finally {
      clear()
      undoing.value = false
    }
  }
  return { undoable, undoing, undoReason, quick, undoQuick }
}
