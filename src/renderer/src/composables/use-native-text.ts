import type { Ref } from 'vue'
import type { NativeDraft } from '../../../shared/contract/native'
import { textMessage } from '../sessions/native-queue'

/**
 * Ein Gesprächsbeitrag neben dem Entwurf (native-agent-sessions/47: Rückfrage, Bitte um Darstellung): nur Text, nur
 * lesend (`textMessage`) und nur bei freier Session; Entwurf, Anhänge und Warteschlange bleiben unberührt. Ergebnis
 * `false`, wenn er nicht hinausging.
 */
export function useNativeText<V>(parts: {
  draft: { options?: NativeDraft['options'] | undefined }
  free: () => boolean
  busy: Ref<boolean>
  sendMessage: (
    message: ReturnType<typeof textMessage>,
    commandId: string
  ) => Promise<{ reason: unknown } | { value: V }>
  feed: { reset(value: V): void; disconnected: Ref<boolean> }
}) {
  return async function sendText(text: string): Promise<boolean> {
    const options = parts.draft.options
    if (!options || !parts.free()) return false
    parts.busy.value = true
    try {
      const result = await parts.sendMessage(textMessage(text, options), crypto.randomUUID())
      if ('reason' in result) return false
      parts.feed.reset(result.value)
      return true
    } catch {
      parts.feed.disconnected.value = true
      return false
    } finally {
      parts.busy.value = false
    }
  }
}
