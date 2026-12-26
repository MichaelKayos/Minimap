/**
 * Die Unterhaltungen der Inbox, auch wenn ihr Reiter nicht offen ist: für die Zahl daran und für Meldungen. Steht die
 * Liste da, sieht das Handy öfter nach.
 */
import { computed, ref, shallowRef } from 'vue'
import type { RemoteInboxList } from '../../../../shared/remote/inbox'
import { listInbox } from '../api/inbox'
import { needsYou } from '../inbox/inbox-list'
import { useConnection } from './use-connection'
import { useNotifications } from './use-notifications'
import { useRepeat } from './use-repeat'

const SHOWN_MS = 15_000
const HIDDEN_MS = 60_000

export function useInbox(shown: () => boolean) {
  const { send, paired, device } = useConnection()
  const { report } = useNotifications()
  /** `undefined`, bis die erste Antwort da ist. */
  const list = shallowRef<RemoteInboxList>()
  /** Der letzte Versuch schlug fehl; eine ältere Liste bleibt stehen. */
  const failed = ref(false)
  const active = (): boolean => paired.value && device.value.inbox

  async function load(): Promise<void> {
    const read = await listInbox(send)
    if (!active()) return
    failed.value = 'reason' in read
    if ('reason' in read) return
    const seen = [...(list.value?.rows ?? []), ...read.rows].map(({ id }) => id)
    report(
      seen,
      read.rows.filter(needsYou).map(({ id }) => id),
      'inbox'
    )
    list.value = read
  }
  const refresh = useRepeat(active, () => (shown() ? SHOWN_MS : HIDDEN_MS), load)
  const rows = computed(() => list.value?.rows)
  return {
    list,
    rows,
    failed,
    refresh,
    /** So viele Unterhaltungen brauchen dich. */
    count: computed(() => (rows.value ?? []).filter(needsYou).length),
    /** Vergisst alles Gelesene. */
    reset: () => void (list.value = undefined)
  }
}
