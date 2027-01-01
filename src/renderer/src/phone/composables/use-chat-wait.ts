/** Worauf der Chat wartet, der gerade aufgeht (remote-control/339); nichts, sobald der Stand vom Rechner dasteht. */
import { computed, type ComputedRef, type Ref } from 'vue'
import type { RemoteView } from '../../../../shared/remote'
import { chatWait, type ChatWait } from '../sessions/chat-wait'
import { useConnection } from './use-connection'
import { useOpenProjects } from './use-projects'

interface Loading {
  view: Ref<RemoteView | undefined>
  fresh: Ref<boolean>
  failed: Ref<boolean>
}

/** `project`: das Projekt des Chats. */
export function useChatWait(
  project: () => string,
  { view, fresh, failed }: Loading
): ComputedRef<ChatWait | undefined> {
  const { online } = useConnection()
  const projects = useOpenProjects()
  return computed(() =>
    chatWait({
      ...{ fresh: fresh.value, known: !!view.value, online: online.value, failed: failed.value },
      opening: projects?.opening.value === project()
    })
  )
}
