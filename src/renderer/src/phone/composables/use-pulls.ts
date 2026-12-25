/**
 * Die Pull Requests der offenen Projekte, solange `wanted` gilt. Der Rechner liest dafür nur seinen Stand; sein Strom
 * meldet Änderungen an Sessions, nicht an Pull Requests, darum sieht die Liste hier selbst nach.
 */
import { computed, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue'
import type { RemotePull, RemotePullList } from '../../../../shared/remote/pulls'
import { listPulls } from '../api/pulls'
import { useConnection } from './use-connection'
import { useReturn } from './use-return'

const REFRESH_MS = 60_000

type Ci = NonNullable<RemotePull['ci']>

export function usePulls(wanted: () => boolean) {
  const { send, paired } = useConnection()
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
    checked.clear()
  }
  return { list, failed, refresh, noteCi, reset }
}
