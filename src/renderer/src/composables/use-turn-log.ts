import { computed, ref, shallowRef, watch } from 'vue'
import { api } from '../app/api'
import { useInterval } from './use-dom-event'
import { useSessionsStore } from '../stores/sessions'
import { providerOf } from '../sessions/session-identity'
import { terminalTurns, type Turn, type TurnSnapshot } from '../../../shared/harness/turns'

export function useTurnLog(hidden: () => boolean) {
  const store = useSessionsStore()
  const sessions = computed(() => store.sessions ?? [])
  const through = ref<number>()
  const scope = ref('')
  const selected = computed(() => sessions.value.find((item) => item.id === scope.value))
  const terminal = computed(() => !!selected.value && selected.value.kind !== 'native')
  const log = shallowRef<TurnSnapshot>()
  const detail = shallowRef<Turn>()
  const frozen = ref(false)
  const failed = ref(false)
  const changed = ref(false)
  const busy = ref(false)
  let generation = 0
  async function read(key: string | undefined, rowsOnly: boolean) {
    const session = selected.value
    if (terminal.value && session) {
      const turns = terminalTurns(
        session.id,
        providerOf(session),
        await api.sessions.history(session.id),
        through.value
      )
      return {
        rows: turns,
        detail: (key ? turns.find((t) => t.key === key) : turns[0]) ?? null,
        more: (turns[0]?.ordinal ?? 0) > turns.length
      }
    }
    return api.harnessDetails.turns({
      rowsOnly,
      ...(through.value && { through: through.value }),
      ...(scope.value && { session: scope.value }),
      ...(key && { key })
    })
  }
  function update(value: TurnSnapshot, replace: boolean) {
    const first = log.value?.rows[0]
    const next = value.rows[0]
    if (replace || !frozen.value) {
      detail.value = value.detail ?? (frozen.value ? detail.value : undefined)
      changed.value = false
    } else if (first?.key !== next?.key || first?.revision !== next?.revision) changed.value = true
    log.value = value
  }
  async function refresh(key?: string, replace = false) {
    const ticket = ++generation
    busy.value = true
    try {
      const value = await read(key, frozen.value && !replace)
      if (ticket !== generation) return
      failed.value = !value
      if (value) update(value, replace)
    } catch {
      if (ticket === generation) failed.value = true
    } finally {
      if (ticket === generation) busy.value = false
    }
  }
  function inspect(key: string) {
    frozen.value = true
    if (key === detail.value?.key) {
      ++generation
      busy.value = false
      return
    }
    void refresh(key, true)
  }
  let latestOrdinal = 0
  function page(end?: number) {
    if (!through.value) latestOrdinal = log.value?.rows[0]?.ordinal ?? 0
    through.value = end && end < latestOrdinal ? end : undefined
    void refresh(frozen.value ? detail.value?.key : undefined)
  }
  function follow() {
    through.value = undefined
    frozen.value = false
    changed.value = false
    detail.value = undefined
    void refresh()
  }
  function reload() {
    void refresh(frozen.value ? detail.value?.key : undefined, true)
  }
  watch(scope, () => {
    log.value = undefined
    follow()
  })
  watch(
    hidden,
    (off) => {
      if (!off) void refresh(detail.value && frozen.value ? detail.value.key : undefined)
    },
    { immediate: true }
  )
  useInterval(
    () => {
      if (!busy.value && !document.hidden) void refresh(frozen.value ? detail.value?.key : undefined)
    },
    3000,
    () => !hidden()
  )
  return { sessions, scope, through, page, terminal, log, detail, frozen, changed, failed, inspect, follow, reload }
}
