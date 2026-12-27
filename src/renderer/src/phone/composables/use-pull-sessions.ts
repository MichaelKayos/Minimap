/**
 * Die laufenden Sessions eines geöffneten Pull Requests (remote-control/13): Zeilen der Liste, die der Rechner ihm
 * zuordnet. Ändert sich die Liste, fragt die Ansicht nach. Die Plattform fragt der Rechner dafür nicht.
 */
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import type { RemoteRow } from '../../../../shared/remote'
import type { RemotePullSessions } from '../../../../shared/remote/pulls'
import { readPullSessions } from '../api/pulls'
import { oneAtATime } from '../one-at-a-time'
import { useConnection } from './use-connection'

export function usePullSessions(id: string, rows: () => RemoteRow[] | undefined) {
  const { send, device } = useConnection()
  const answer = shallowRef<RemotePullSessions>()
  const left = new AbortController()
  async function load(): Promise<void> {
    const read = await readPullSessions(send, id, left.signal)
    // Ohne `worktree` ließ sich der Stand gerade nicht lesen: Dann gilt der letzte weiter.
    if ('reason' in read || (read.worktree === undefined && answer.value)) return
    answer.value = read
  }
  const loadLatest = oneAtATime(load, () => !left.signal.aborted)

  watch(rows, () => void loadLatest(), { immediate: true })
  onScopeDispose(() => left.abort())
  return {
    sessions: computed(() => rows()?.filter((row) => answer.value?.sessions.includes(row.id)) ?? []),
    noWorktree: computed(() => answer.value?.worktree === false),
    /** Das Projekt für eine neue Session; fehlt ohne Worktree und ohne das Recht. */
    startIn: computed(() => (device.value.start ? answer.value?.startIn : undefined))
  }
}
