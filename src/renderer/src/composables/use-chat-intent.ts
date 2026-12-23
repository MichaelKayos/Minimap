import { computed, nextTick, onScopeDispose, provide, type Ref } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { SessionStatus } from '../../../shared/session'
import type { NativeRow } from '../sessions/native-timeline'
import { chatState } from '../sessions/composer-intent'
import { useChatChannelsStore } from '../stores/chat-channels'
import { useComposerIntentStore } from '../stores/composer-intent'
import { usePluginSlotsStore } from '../stores/plugin-slots'
import { chatBridgeKey } from './use-chat-bridge'

/**
 * Die Brücke des nativen Chats zu den Teilen aus Erweiterungen (native-agent-sessions/47): Stand der Session, Absicht
 * im Composer und Gesprächsbeitrag ohne den Entwurf, auch für die Kommunikationsleiste (Ticket 18). Dazu die IDs der
 * Interaktionsblöcke im Verlauf, damit jede Interaktion einmal erscheint, und das Verlassen einer Absicht mit dem
 * Fokus zurück im Nachrichtenfeld.
 */
export function useChatIntent(
  sessionId: SessionId,
  parts: {
    observing: Ref<boolean>
    disconnected: Ref<boolean>
    status: Ref<SessionStatus | undefined>
    busy: Ref<boolean>
    rows: readonly NativeRow[]
    sendText: (text: string) => Promise<boolean>
  },
  focusField: () => void
) {
  const intents = useComposerIntentStore()
  const slots = usePluginSlotsStore()
  const state = computed(() =>
    chatState({
      observing: parts.observing.value,
      disconnected: parts.disconnected.value,
      status: parts.status.value,
      busy: parts.busy.value
    })
  )
  const bridge = {
    sessionId,
    state,
    begin: (intent: Parameters<typeof intents.begin>[1]) => intents.begin(sessionId, intent),
    sendText: parts.sendText
  }
  provide(chatBridgeKey, bridge)
  // Derselbe Kanal für die Kommunikationsleiste der Großansicht (Ticket 18), solange dieser Chat steht.
  onScopeDispose(useChatChannelsStore().register(sessionId, bridge))
  const intentOpen = computed(() => !!intents.open[sessionId])
  // Jedes Textfragment ersetzt eine Zeile (ADR 0044): Gleiche IDs behalten ihr Array, damit die Teile nicht je
  // Fragment neu zeichnen.
  const anchored = computed<string[]>((previous) => {
    const next = parts.rows.flatMap((row) =>
      row.kind === 'block' && row.block.type === 'interaction' ? [row.block.interactionId] : []
    )
    const same = previous?.length === next.length && next.every((id, index) => id === previous[index])
    return same && previous ? previous : next
  })
  async function leaveIntent(): Promise<void> {
    intents.end(sessionId)
    await nextTick()
    focusField()
  }
  return { chatParts: computed(() => slots.nativeChat), intentOpen, anchored, leaveIntent }
}
