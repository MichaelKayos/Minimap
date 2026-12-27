/** Die Seite, die gerade vorn steht, und der Schlüssel einer Seite nach dem Stand von heute (app-whiteboards/06). */
import { computed } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { entryInside, pathPlatformFor } from '../../../shared/path-containment'
import { sessionByAnyId } from '../../../shared/session'
import { api } from '../app/api'
import { useEnvironmentStore } from '../stores/environment'
import { useSessionsStore } from '../stores/sessions'
import { useViewStore } from '../stores/view'
import { useViewTabsStore } from '../stores/view-tabs'
import { pageKey, type Page, type PageNames } from '../whiteboard/page'

export function usePageKey() {
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const sessions = useSessionsStore()
  const environments = useEnvironmentStore()

  const names: PageNames = {
    session: (id: SessionId): SessionId => sessionByAnyId(sessions.sessions ?? [], id)?.id ?? id,
    worktree(path) {
      const root = environments.environment?.path
      return (root && entryInside(root, path, pathPlatformFor(api.host.id))) || undefined
    }
  }
  const current = computed((): Page => ({ view: view.view, workspaceId: viewTabs.frontTab?.workspaceId }))
  return { names, current, keyOf: (page: Page): string => pageKey(page, names) }
}
