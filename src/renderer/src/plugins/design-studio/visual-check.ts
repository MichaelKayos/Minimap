/**
 * Das Design-Studio bietet der Prüfspalte den Prüftab an (`visual-check`, erweiterungen/36, Entscheidung 3): die
 * Freigabe frisch aus `studio-check.show` und reaktiv aus dem Store `studio-check`, die Quelle eines Prototyps aus
 * `studio.resolve-source`, und es zeigt einen Tab auf der Seite `studio`.
 */
import type { ImplOf } from '../../../../shared/capabilities'
import { api } from '../../app/api'
import { useBrowserTabsStore } from '../../stores/browser-tabs'
import { useStudioCheckStore } from '../../stores/studio-check'
import { useViewStore } from '../../stores/view'

export const studioVisualCheck: ImplOf<'visual-check', 'renderer'> = {
  approval: async () => ({ value: await api.studioCheck.show() }),
  current: () => ({ value: useStudioCheckStore().state }),
  resolve: async (input) => ({ value: await api.studio.resolveSource(input) }),
  async activate(tabId) {
    await useViewStore().navigate([{ type: 'park' }, { type: 'page', kind: 'studio' }])
    await useBrowserTabsStore().activate(tabId)
    return { value: undefined }
  }
}
