import { watch, type Ref } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { useNativeChatStore } from '../stores/native-chat'

/** Ein in der rechten Seitenleiste vor dem Start geschriebener Auftrag geht ab, sobald der Chat senden kann. */
export function useSendOnOpen(sessionId: SessionId, canSend: Readonly<Ref<boolean>>, submit: () => unknown) {
  const chats = useNativeChatStore()
  watch(
    canSend,
    (ready) => {
      if (ready && chats.takeSendOnOpen(sessionId)) void submit()
    },
    { immediate: true }
  )
}
