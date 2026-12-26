/** Die Liste der Sessions, auch über einer geöffneten: für die Ansicht, die Zahl am Reiter und die nächste, die wartet. */
import { computed, ref, shallowRef } from 'vue'
import type { RemoteRow } from '../../../../shared/remote'
import { listSessions } from '../api/sessions'
import { isReadOnly } from '../sessions/session-groups'
import { treesOf, withBranches } from '../sessions/tree'
import { useConnection } from './use-connection'
import { useLive } from './use-live'
import { useNotifications } from './use-notifications'

export function useSessions() {
  const { send } = useConnection()
  const { report } = useNotifications()
  /** `undefined`, bis die erste Liste da ist. */
  const rows = shallowRef<RemoteRow[]>()
  /** Der Rechner antwortete, aber nicht mit einer Liste. */
  const failed = ref(false)
  const waiting = computed(() => rows.value?.filter((row) => row.status === 'needs-you') ?? [])
  /** In so vielen Gesprächen braucht dich etwas. */
  const count = computed(() => treesOf(rows.value ?? []).filter(({ front }) => front.status === 'needs-you').length)

  async function load(): Promise<void> {
    const before = rows.value ?? []
    const read = await listSessions(send)
    failed.value = 'reason' in read && read.reason === 'failed'
    if ('reason' in read) return
    rows.value = read
    report(
      [...before, ...read].map((row) => row.id),
      waiting.value.map((row) => row.id)
    )
  }
  const { refresh } = useLive('', load)
  /** Die nächste, der du hier antworten kannst, außer `id`. */
  const nextAfter = (id: string | undefined): RemoteRow | undefined =>
    waiting.value.find((row) => row.id !== id && !isReadOnly(row))
  /** Der Chat liegt mit seinen Zweigen im Archiv, bevor die nächste Liste es sagt. */
  function archived(id: string): void {
    const gone = withBranches(rows.value ?? [], id)
    rows.value = rows.value?.filter((row) => !gone.includes(row.id))
  }
  return { rows, failed, refresh, count, nextAfter, archived }
}
