/** Ein Chat in seinem Baum: woraus er entstand, was aus ihm abzweigte und die Stelle, ab der die nächste Nachricht abzweigt. */
import { computed, reactive, ref } from 'vue'
import type { RemoteRow, RemoteView } from '../../../../shared/remote'
import { branchesOf, treeOf } from '../sessions/tree'
import { useConnection } from './use-connection'

/** Eine Antwort, ab der es anders weitergeht. */
export interface Spot {
  turn: string
  /** Ihre erste Zeile. */
  text: string
}

/** Was die Ansicht eines Chats davon zeigt. */
export type ChatPlace = ReturnType<typeof useBranches>

export function useBranches(
  props: Readonly<{ session: RemoteRow; rows?: readonly RemoteRow[] | undefined }>,
  view: Readonly<{ value: RemoteView | undefined }>
) {
  const { device } = useConnection()
  const rows = computed(() => props.rows ?? [])
  const branches = computed(() => branchesOf(rows.value, props.session.id))
  const origins = computed(() =>
    (props.session.origins ?? []).flatMap(({ session }) => rows.value.find(({ id }) => id === session) ?? [])
  )
  /** So viele andere Chats hat das Gespräch; ohne Baum steht keine Karte zur Wahl. */
  const others = computed(() => {
    if (props.session.projectId === undefined) return undefined
    return (treeOf(rows.value, props.session.id)?.members.length ?? 1) - 1
  })
  /** Abzweigen beginnt einen Chat; das darf nur, wer das darf, und erst, wenn es etwas gibt, wovon. */
  const splits = computed(
    () => device.value.start && props.session.projectId !== undefined && !!view.value?.history?.entries.length
  )
  const spot = ref<Spot>()
  return reactive({ branches, origins, others, splits, spot })
}
