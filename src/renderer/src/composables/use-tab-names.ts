import { corePlugins } from '../../../shared/plugins'
import { pageTitleOf } from '../../../shared/plugins/registry'
import { pluginRibbonAreas } from '../../../shared/ribbon-areas'
import { areaName } from '../frame/ribbon'
import { isUserPage } from '../frame/pages'
import type { TabNames } from '../frame/tab-bar'
import { titleOf } from '../sessions/status'
import { useSessionsStore } from '../stores/sessions'
import { useShellsStore } from '../stores/shells'
import { useUserExtensionsStore } from '../stores/user-extensions'
import { useWorkspaceLibraryStore } from '../stores/workspace-library'
import { currentLanguage, useMessages } from './use-i18n'

/**
 * Die Namen der Tabs, die nicht im Katalog stehen (app-rahmen/92, 93; aus TabBar.vue gezogen, app-rahmen/97):
 * Sessions, Terminals, die Seiten der Erweiterungen und gespeicherte Workspaces aus der Bibliothek.
 */
export function useTabNames(): TabNames {
  const t = useMessages()
  const sessions = useSessionsStore()
  const shells = useShellsStore()
  const extensions = useUserExtensionsStore()
  const library = useWorkspaceLibraryStore()
  return {
    session: (id) => {
      const session = sessions.sessions?.find((one) => one.id === id)
      return session && titleOf(session)
    },
    shell: (id) => (shells.byId(id) ? shells.titleOf(id) : undefined),
    page: (kind) => {
      const own = pageTitleOf(corePlugins, kind, t.value)
      if (own) return own
      const area = pluginRibbonAreas.find(({ page }) => page === kind)
      if (area) return areaName(t.value.sidebar.ribbon.areas, area.id as Parameters<typeof areaName>[1])
      return isUserPage(kind) ? extensions.pageTitle(kind, currentLanguage()).text : undefined
    },
    workspace: (id) =>
      library.draft?.id === id ? library.draft.name : library.views.find((one) => one.id === id)?.name
  }
}
