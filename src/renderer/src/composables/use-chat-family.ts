/** Woraus ein Chat entstand und was aus ihm abzweigte (remote-control/72), am Rechner wie auf dem Handy. */
import { computed } from 'vue'
import { sessionRank, type Session } from '../../../shared/session'
import { useSessionsStore } from '../stores/sessions'

export function useChatFamily(session: () => Session | undefined) {
  const store = useSessionsStore()
  const known = computed(() => store.sessions?.filter(({ archived }) => !archived) ?? [])
  const origins = computed(() =>
    (session()?.origins ?? []).flatMap((id) => known.value.find((item) => item.id === id) ?? [])
  )
  /** Wer dich braucht, zuerst, darin die jüngste Aktivität. */
  const branches = computed(() => {
    const own = session()?.id
    return known.value
      .filter(({ origins: from }) => own !== undefined && !!from?.includes(own))
      .sort(
        (a, b) => sessionRank[a.status ?? 'ended'] - sessionRank[b.status ?? 'ended'] || b.lastActivity - a.lastActivity
      )
  })
  return { origins, branches }
}
