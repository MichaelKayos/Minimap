import { defineStore } from 'pinia'
import { shallowRef, type Ref } from 'vue'
import type { ChatState, ComposerIntent } from '../sessions/composer-intent'

/** Der Sessionkanal eines offenen nativen Chats: sein Stand, eine Absicht im Composer und ein Gesprächsbeitrag. */
interface ChatChannel {
  readonly state: Readonly<Ref<ChatState>>
  begin(intent: ComposerIntent): void
  sendText(text: string): Promise<boolean>
}

/**
 * Die offenen nativen Chats je Session (agent-driven-interactions/18, Q56): Die Kommunikationsleiste der Großansicht
 * schreibt über genau diesen Kanal, nie über einen zweiten Weg in die Session. Ein Chat meldet sich beim Einhängen an
 * und beim Aushängen ab; stehen zwei Ansichten derselben Session, gilt die zuletzt angemeldete.
 */
export const useChatChannelsStore = defineStore('chat-channels', () => {
  const channels = shallowRef<Record<string, readonly ChatChannel[]>>({})

  function register(sessionId: string, channel: ChatChannel): () => void {
    channels.value = { ...channels.value, [sessionId]: [...(channels.value[sessionId] ?? []), channel] }
    return () => {
      const rest = (channels.value[sessionId] ?? []).filter((one) => one !== channel)
      const { [sessionId]: _gone, ...others } = channels.value
      channels.value = rest.length ? { ...others, [sessionId]: rest } : others
    }
  }

  /** Der Kanal der Session; ohne offenen Chat keiner. */
  const of = (sessionId: string): ChatChannel | undefined => channels.value[sessionId]?.at(-1)

  return { channels, register, of }
})
