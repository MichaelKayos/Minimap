/** Die Einzelheiten eines geöffneten Pull Requests. Lebt so lange wie seine Ansicht; wer sie verlässt, bricht das Laden ab. */
import { onScopeDispose, ref, shallowRef } from 'vue'
import type { RemotePullView } from '../../../../shared/remote/pulls'
import { readPull } from '../api/pulls'
import { useConnection } from './use-connection'
import { useReturn } from './use-return'

export function usePull(id: string, gone: () => void) {
  const { send } = useConnection()
  const answer = shallowRef<RemotePullView>()
  const loading = ref(false)
  /** Der letzte Versuch brachte nichts; Gelesenes bleibt stehen. */
  const failed = ref(false)
  const left = new AbortController()

  async function load(): Promise<void> {
    if (loading.value) return
    loading.value = true
    const read = await readPull(send, id, left.signal)
    if (left.signal.aborted) return
    loading.value = false
    if ('row' in read) answer.value = read
    failed.value = 'reason' in read
    if ('reason' in read && read.reason === 'gone') gone()
  }

  void load()
  useReturn(() => void load())
  onScopeDispose(() => left.abort())
  return { answer, loading, failed, load }
}
