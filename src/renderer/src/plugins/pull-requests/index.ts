import { pullRequestsPlugin } from '../../../../shared/plugins/pull-requests'
import SidebarPullRequests from '../../components/pull-requests/SidebarPullRequests.vue'
import { usePrEntryFollower } from '../../composables/use-pr-entry'
import { followCommands } from '../../menus/window-commands'
import { defineRendererPlugin } from '../define'

export const pullRequestsRenderer = defineRendererPlugin(pullRequestsPlugin, {
  pages: { pullRequests: { load: () => import('../../components/pull-requests/PullRequestsPage.vue') } },
  sidebarLists: {
    'pull-requests': SidebarPullRequests
  },
  // „Neuer Arbeitsstand mit PR“ beginnt den Entwurf, nicht nur die Seite (`prEntryFollowers`).
  followers: prEntryFollowers
})
/**
 * „Neuer Arbeitsstand mit PR“ aus Menü und Kürzel: Er öffnet nicht nur die Seite, er beginnt den Entwurf. Darum folgt
 * die Erweiterung dem Befehl als Store im eigenen Bereich (`followers`); abgeschaltet endet das Folgen (erweiterungen/19).
 */
function prEntryFollowers() {
  return usePrEntryFollower((begin) => followCommands({ 'new-pr-work-context': begin }))
}
