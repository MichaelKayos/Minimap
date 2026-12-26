/**
 * Wie viele Pull Requests dich brauchen, auch wenn das Backlog nicht offen ist: für die Zahl am Reiter. Eine Meldung gibt
 * es nur für eine Frage des Autopiloten, nicht für rote CI. Der Rechner meldet Pull Requests nicht über seinen Strom, darum fragt das Handy hier selbst nach.
 */
import { computed, onScopeDispose, ref, watch } from 'vue'
import { pullNeedsYou, type RemotePull } from '../../../../shared/remote/pulls'
import { listWaiting } from '../api/pulls'
import { oneAtATime } from '../one-at-a-time'
import { useConnection } from './use-connection'
import { useNotifications } from './use-notifications'
import { useReturn } from './use-return'

const EVERY_MS = 60_000

/** `listed`: die Zeilen der letzten Antwort fürs Backlog; jede neue zählt, dann muss niemand fragen. */
export function useWaitingPulls(listed: () => readonly RemotePull[] | undefined) {
  const { send, paired, device } = useConnection()
  const { report } = useNotifications()
  const waiting = ref<string[]>([])
  const red = ref(0)
  let next: ReturnType<typeof setTimeout> | undefined
  let disposed = false
  const active = (): boolean => !disposed && paired.value && device.value.pulls

  function take(ids: string[], failed: number): void {
    report([...waiting.value, ...ids], ids, 'pull')
    waiting.value = ids
    red.value = failed
  }
  const load = oneAtATime(async () => {
    const read = await listWaiting(send)
    if (active() && !('reason' in read)) take(read.pulls, read.red.length)
  }, active)
  async function look(): Promise<void> {
    clearTimeout(next)
    if (!active()) return
    await load()
    if (active()) next = setTimeout(() => void look(), EVERY_MS)
  }

  watch(
    active,
    (on) => {
      clearTimeout(next)
      if (on) void look()
      else {
        waiting.value = []
        red.value = 0
      }
    },
    { immediate: true }
  )
  watch(listed, (rows) => {
    if (!rows) return
    const asked = rows.filter(({ handover }) => handover === 'question').map(({ id }) => id)
    take(asked, rows.filter(pullNeedsYou).length - asked.length)
  })
  useReturn(() => void look())
  onScopeDispose(() => {
    disposed = true
    clearTimeout(next)
  })
  return computed(() => waiting.value.length + red.value)
}
