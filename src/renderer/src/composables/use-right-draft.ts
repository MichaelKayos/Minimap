import { watchEffect } from 'vue'
import { hasRightDraft } from '../frame/right-draft'
import { useDrawerStore } from '../stores/drawer'
import { useNativeChatStore } from '../stores/native-chat'
import { useRightSidebarStore } from '../stores/right-sidebar'
import { usePluginSlotsStore } from '../stores/plugin-slots'

/**
 * Meldet der Titelzeile, ob die rechte Leiste einen Entwurf hält (M15, D53): den Chat der
 * Session in der Leiste oder die Rückmeldung des Studios dort. Eine Shell hat keinen Entwurf:
 * Was im Terminal steht, ist schon beim Prozess. Nur Stores dieses Fensters, also nur dieses
 * Projekts (D50).
 */
export function useRightDraft(): void {
  const drawer = useDrawerStore()
  const right = useRightSidebarStore()
  const chat = useNativeChatStore()
  const slots = usePluginSlotsStore()
  watchEffect(() => {
    const session = right.sessionId
    drawer.rightDraft = hasRightDraft({
      chat: session ? chat.existing(session) : undefined,
      studio: slots.studioFrame?.draft()
    })
  })
}
