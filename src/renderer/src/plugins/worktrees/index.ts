/**
 * Renderer-Teil der Kern-Erweiterung Worktrees (erweiterungen/08, nur die Verwaltung): ihre Beiträge zu den
 * Behältern des Rahmens, jeweils an dem Platz, an dem sie vorher im Rahmen standen: Liste und Zahl ihres
 * Ribbon-Bereichs, die Quelle der Suche, die Rückfragen der Verwaltung, die Hinweise an Tickets und Kopf und
 * Abschnitte der Ansicht eines Worktrees. Die Liste der Worktrees und ihr Store bleiben im Kern (Start in Worktrees).
 */
import { worktreesPlugin } from '../../../../shared/plugins/worktrees'
import SidebarWorktreeList from '../../components/worktrees/SidebarWorktreeList.vue'
import TicketWorktreeHint from '../../components/worktrees/TicketWorktreeHint.vue'
import WorktreeDialogs from '../../components/worktrees/WorktreeDialogs.vue'
import WorktreeViewBelow from '../../components/worktrees/WorktreeViewBelow.vue'
import WorktreeTop from '../../components/sessions/WorktreeTop.vue'
import { useWorktreeSearchSources } from '../../composables/use-worktree-search-sources'
import { useWorktreesStore } from '../../stores/worktrees'
import { defineRendererPlugin } from '../define'

export const worktreesRenderer = defineRendererPlugin(worktreesPlugin, {
  pages: {},
  commands: {},
  searchSources: useWorktreeSearchSources,
  sidebarLists: { worktrees: SidebarWorktreeList },
  // Die Zahl der Worktrees, nicht vorgelesen, wie vorher im Rahmen (app-rahmen/69).
  ribbonCount: { worktrees: () => ({ count: useWorktreesStore().worktrees.length }) },
  dialogs: [WorktreeDialogs],
  ticketHints: [TicketWorktreeHint],
  worktreeView: { top: WorktreeTop, below: WorktreeViewBelow }
})
