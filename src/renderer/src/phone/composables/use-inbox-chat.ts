/** Eine geöffnete Unterhaltung der Inbox und was sich in ihr tun lässt. Lebt so lange wie ihre Ansicht. */
import { onScopeDispose, ref, shallowRef } from 'vue'
import type { InboxMove } from '../../../../shared/inbox-view'
import type { RemoteInboxChat } from '../../../../shared/remote/inbox'
import { readInboxChat, type InboxProblem } from '../api/inbox'
import { useConnection } from './use-connection'
import { useInboxOrder } from './use-inbox-order'
import { useRepeat } from './use-repeat'

/** Solange ein Agent daran arbeitet, kommt bald etwas Neues. */
const BUSY_MS = 5_000
const QUIET_MS = 15_000

/** `changed` folgt auf alles, was die Liste betrifft. */
export function useInboxChat(id: string, on: { gone(): void; changed(): void }) {
  const { send, paired } = useConnection()
  const { act, acting } = useInboxOrder()
  const chat = shallowRef<RemoteInboxChat>()
  /** Der letzte Versuch brachte nichts; Gelesenes bleibt stehen. */
  const failed = ref(false)
  const problem = ref<InboxProblem>()
  const left = new AbortController()

  async function load(): Promise<void> {
    const read = await readInboxChat(send, id, left.signal)
    if (left.signal.aborted) return
    failed.value = 'reason' in read
    if (!('reason' in read)) chat.value = read
    else if (read.reason === 'gone') on.gone()
  }
  const refresh = useRepeat(
    () => paired.value && !left.signal.aborted,
    () => (chat.value?.orders.length ? BUSY_MS : QUIET_MS),
    load
  )
  /** Ob es gelang. Danach steht der neue Stand da, auch wenn es nicht ging. */
  async function move(next: InboxMove): Promise<boolean> {
    problem.value = undefined
    const { reason } = await act(next)
    problem.value = reason
    if (left.signal.aborted) return !reason
    await refresh()
    on.changed()
    return !reason
  }
  onScopeDispose(() => left.abort())
  return { chat, failed, problem, acting, refresh, move }
}
