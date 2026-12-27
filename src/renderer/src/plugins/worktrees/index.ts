/**
 * Renderer-Teil der Kern-Erweiterung Worktrees (erweiterungen/08, nur die Verwaltung): ihre Beiträge zu den
 * Behältern des Rahmens, jeweils an dem Platz, an dem sie vorher im Rahmen standen: die Quelle der Suche, die
 * Rückfragen der Verwaltung, die Hinweise an Tickets und, als Fähigkeit `worktree-view` (erweiterungen/26), Kopf und
 * Abschnitte der Ansicht eines Worktrees. Die Liste der Worktrees und ihr Store bleiben im Kern (Start in
 * Worktrees); die Liste steht als Gruppe unter Arbeitsstände (M15, Ticket 74), darum bringt die Erweiterung weder
 * Liste noch Zahl eines Ribbon-Bereichs mit.
 */
import { worktreesPlugin } from '../../../../shared/plugins/worktrees'
import TicketWorktreeHint from '../../components/worktrees/TicketWorktreeHint.vue'
import WorktreeDialogs from '../../components/worktrees/WorktreeDialogs.vue'
import WorktreeViewBelow from '../../components/worktrees/WorktreeViewBelow.vue'
import WorktreeGroup from '../../components/work-contexts/WorktreeGroup.vue'
import WorktreeTop from '../../components/sessions/WorktreeTop.vue'
import { useWorktreeSearchSources } from '../../composables/use-worktree-search-sources'
import { defineRendererPlugin } from '../define'

export const worktreesRenderer = defineRendererPlugin(worktreesPlugin, {
  pages: {},
  panes: { worktreeGroup: () => Promise.resolve(WorktreeGroup) },
  searchSources: useWorktreeSearchSources,
  dialogs: [WorktreeDialogs],
  ticketHints: [TicketWorktreeHint],
  capabilities: { 'worktree-view': { top: WorktreeTop, below: WorktreeViewBelow } }
})
