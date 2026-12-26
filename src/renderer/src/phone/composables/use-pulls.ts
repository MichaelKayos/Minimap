/**
 * Die Pull Requests der offenen Projekte, solange `wanted` gilt. Der Rechner antwortet mit seinem Stand und
 * gleicht ihn, weil jemand fragt, im Hintergrund mit Git und GitHub ab; sein Strom
 * meldet Änderungen an Sessions, nicht an Pull Requests, darum sieht die Liste hier selbst nach.
 */
import { computed, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue'
import type { RemotePull, RemotePullList } from '../../../../shared/remote/pulls'
import { listPulls, syncPulls } from '../api/pulls'
import { noFilter, type PullFilter } from '../pulls/pull-list'
import { useConnection } from './use-connection'
import { useReturn } from './use-return'

/** Der Rechner gleicht dabei höchstens alle 25 Sekunden ab: Eine Änderung auf GitHub steht so binnen einer Minute da. */
const REFRESH_MS = 15_000

type Ci = NonNullable<RemotePull['ci']>

export function usePulls(wanted: () => boolean) {
  const { send, paired } = useConnection()
  /** Filter und Sortierung; sie überleben den Weg in einen anderen Reiter. */
  const filter = shallowRef<PullFilter>(noFilter())
  const answer = shallowRef<{ list: RemotePullList; at: number }>()
  /** CI aus geladenen Einzelheiten, je Pull Request, mit dem Zeitpunkt. */
  const checked = reactive(new Map<string, { ci: Ci; at: number }>())
  /** `undefined`, bis die erste Liste da ist. CI aus Einzelheiten gilt, bis der Rechner danach wieder abgleicht. */
  const list = computed<RemotePullList | undefined>(() => {
    if (!answer.value) return undefined
    const { list: read, at } = answer.value
    const synced = new Map(read.projects.map(({ name, syncedMs }) => [name, at - (syncedMs ?? Infinity)]))
    const rows = read.rows.map((row) => {
      const newer = checked.get(row.id)
      return newer && newer.at > (synced.get(row.project) ?? -Infinity) ? { ...row, ci: newer.ci } : row
    })
    return { ...read, rows }
  })
  /** Die Zeilen, wie der Rechner sie zuletzt schickte; sie ändern sich nur mit einer neuen Antwort. */
  const read = () => answer.value?.list.rows
  /** Der letzte Versuch schlug fehl; eine ältere Liste bleibt stehen. */
  const failed = ref(false)
  let disposed = false
  let next: ReturnType<typeof setTimeout> | undefined
  let running: Promise<void> | undefined
  const active = (): boolean => !disposed && paired.value && wanted()

  async function load(): Promise<void> {
    const read = await listPulls(send)
    running = undefined
    if (!active()) return
    failed.value = 'reason' in read
    if (!('reason' in read)) answer.value = { list: read, at: Date.now() }
    next = setTimeout(() => void refresh(), REFRESH_MS)
  }
  function refresh(): Promise<void> {
    clearTimeout(next)
    return (running ??= load())
  }

  /** Jemand will den neuesten Stand jetzt. */
  const syncing = ref(false)
  async function sync(): Promise<void> {
    if (syncing.value) return
    syncing.value = true
    await syncPulls(send)
    // Eine Liste, die schon unterwegs war, kennt den neuen Stand vielleicht noch nicht.
    await running
    if (active()) await refresh()
    syncing.value = false
  }

  watch(
    active,
    (on) => {
      if (on) void refresh()
      else clearTimeout(next)
    },
    { immediate: true }
  )
  useReturn(() => {
    if (active()) void refresh()
  })
  onScopeDispose(() => {
    disposed = true
    clearTimeout(next)
  })
  /** Merkt sich, was die Einzelheiten eines Pull Requests eben zur CI sagten. */
  function noteCi(id: string, ci: Ci): void {
    checked.set(id, { ci, at: Date.now() })
  }
  /** Vergisst alles Gelesene. */
  function reset(): void {
    answer.value = undefined
    filter.value = noFilter()
    checked.clear()
  }
  const choose = (next: PullFilter): void => void (filter.value = next)
  return { list, filter, choose, read, failed, refresh, syncing, sync, noteCi, reset }
}
