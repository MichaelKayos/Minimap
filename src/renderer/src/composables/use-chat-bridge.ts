import { inject, type InjectionKey, type Ref } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { ChatState, ComposerIntent } from '../sessions/composer-intent'

/**
 * Was der native Chat seinen Teilen aus Erweiterungen bietet (native-agent-sessions/47, `NativeChatParts`): den
 * Stand der Session, eine Absicht im Composer und einen Gesprächsbeitrag ohne den Nachrichtenentwurf. Ein Beitrag
 * geht immer nur lesend (`read-only`) hinaus: Weder Enter noch eine Rückfrage vergeben Rechte.
 */
interface ChatBridge {
  readonly sessionId: SessionId
  readonly state: Readonly<Ref<ChatState>>
  begin(intent: ComposerIntent): void
  sendText(text: string): Promise<boolean>
}

export const chatBridgeKey: InjectionKey<ChatBridge> = Symbol('native-chat-bridge')

/** Die Brücke des umgebenden Chats; außerhalb eines Chats keine. */
export const useChatBridge = (): ChatBridge | undefined => inject(chatBridgeKey, undefined)
