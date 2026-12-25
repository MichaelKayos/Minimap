/** Die Liste der laufenden Sessions, solange `wanted` gilt: für die Ansicht und die Zahl am Reiter. */
import { computed, shallowRef } from 'vue'
import type { RemoteRow } from '../../../../shared/remote'
import { listSessions } from '../api/sessions'
import { useConnection } from './use-connection'
import { useLive } from './use-live'
import { useNotifications } from './use-notifications'

export function useSessions(wanted: () => boolean) {
  const { send } = useConnection()
  const { report } = useNotifications()
  /** `undefined`, bis die erste Liste da ist. */
  const rows = shallowRef<RemoteRow[]>()
  const waiting = computed(() => rows.value?.filter((row) => row.status === 'needs-you') ?? [])

  async function load(): Promise<void> {
    const before = rows.value ?? []
    const read = await listSessions(send)
    if ('reason' in read) return
    rows.value = read
    report(
      [...before, ...read].map((row) => row.id),
      waiting.value.map((row) => row.id)
    )
  }
  useLive('', load, wanted)
  return { rows, waiting }
}
