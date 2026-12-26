/** Der belegte Kontext steht mit Zahlen da, daneben der Weg des Chats ins Archiv; seine Zweige gehen mit. */
import { computed, ref } from 'vue'
import type { RemoteRow } from '../../../../shared/remote'
import { withBranches } from '../sessions/tree'
import { useConnection } from './use-connection'

export function useArchive(
  props: Readonly<{ session: RemoteRow; rows?: readonly RemoteRow[] | undefined }>,
  archive: () => Promise<boolean>,
  done: () => void
) {
  const { device } = useConnection()
  const measuring = ref(false)
  /** So viele Zweige gehen mit; fehlt, wo er sich von hier nicht archivieren lässt. */
  const archives = computed(() => {
    if (!device.value.control || props.session.projectId === undefined) return undefined
    return withBranches(props.rows ?? [], props.session.id).length - 1
  })
  async function archiveChat(): Promise<void> {
    if (await archive()) done()
    else measuring.value = false
  }
  return { measuring, archives, archiveChat }
}
