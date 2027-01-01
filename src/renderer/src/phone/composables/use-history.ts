/** Der Verlauf einer Session: folgt dem Ende, das der Rechner schickt, und lädt Älteres auf Antippen. */
import { ref, shallowRef } from 'vue'
import type { RemoteHistory } from '../../../../shared/remote'
import { readEarlier } from '../api/sessions'
import { endOf, KEPT_ENTRIES, withEarlier, withLatest } from '../sessions/session-history'
import { useConnection } from './use-connection'

/** So viele Seiten holt das Handy höchstens nach, wenn seit dem letzten Stand mehr dazukam, als das Ende fasst. */
const MISSED_PAGES = 10

/** `following`: Der Leser steht am Ende. Dann muss nichts Älteres stehen bleiben. `last`: was hier zuletzt stand. */
export function useHistory(id: string, following: () => boolean, last?: RemoteHistory) {
  const { send } = useConnection()
  const history = shallowRef<RemoteHistory | undefined>(last)
  const loading = ref(false)

  /** `before` erfährt den neuen Verlauf, kurz bevor er dasteht. Nimmt das neue Ende auf. Wer weiter oben liest, behält alles, was er sieht, auch nach einer langen Pause. */
  async function receive(latest: RemoteHistory, before: (next: RemoteHistory) => void = () => {}): Promise<void> {
    let end = latest
    for (let page = 0; page < MISSED_PAGES; page++) {
      const held = history.value
      if (!held || following() || end.from <= endOf(held)) break
      const missed = await readEarlier(send, id, end.from)
      if ('reason' in missed) break
      end = withEarlier(end, missed)
    }
    const held = history.value
    const joined = held && withLatest(held, end)
    const next = joined && !(following() && joined.entries.length > KEPT_ENTRIES) ? joined : latest
    before(next)
    history.value = next
  }

  async function loadEarlier(): Promise<void> {
    const before = history.value?.from
    if (!before || loading.value) return
    loading.value = true
    const page = await readEarlier(send, id, before)
    loading.value = false
    if (history.value && !('reason' in page)) history.value = withEarlier(history.value, page)
  }

  return { history, loading, receive, loadEarlier }
}
