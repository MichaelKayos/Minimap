import { onMounted, onScopeDispose } from 'vue'
import { api } from '../app/api'
import { useComposerDraftsStore } from '../stores/composer-drafts'
import { useViewStore } from '../stores/view'

/** Eine bereits offene Umgebung bekommt das Signal. Eine neue holt beim ersten Anzeigen ab. */
export function useIncomingDraft(path: () => string) {
  const drafts = useComposerDraftsStore()
  const view = useViewStore()
  let active = true
  let unsubscribe: (() => void) | undefined
  async function accept(project: string, text: string) {
    if (!active || drafts.pending.has(project) || drafts.read(project)) return false
    if (view.page !== 'dashboard' && !(await view.navigate([{ type: 'park' }, { type: 'page', kind: 'dashboard' }])))
      return false
    return active && project === path() && !drafts.pending.has(project) && drafts.accept(project, text)
  }
  const receive = () => drafts.receive(path(), accept)
  onMounted(() => {
    unsubscribe = api.environments.onDraftAvailable(() => void receive())
    void receive()
  })
  onScopeDispose(() => {
    active = false
    unsubscribe?.()
  })
}
