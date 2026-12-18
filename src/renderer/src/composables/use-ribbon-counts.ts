import { computed, type ComputedRef } from 'vue'
import { matchesFilter } from '../agent-inbox/threads'
import { areaCounts, ribbonBadges, type AreaCounts } from '../frame/ribbon-counts'
import type { RibbonArea } from '../../../shared/ribbon-areas'
import { useInboxStore } from '../stores/inbox'
import { useInboxAttentionStore } from '../stores/inbox-attention'
import { useSessionsStore } from '../stores/sessions'
import { useStudioStore } from '../stores/studio'
import { useViewStore } from '../stores/view'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useWorkflowRunsStore } from '../stores/workflow-runs'
import { useWorkflowSessionsStore } from '../stores/workflow-sessions'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorktreesStore } from '../stores/worktrees'
import { visibleFeatures } from '../workflow/feature-list'

/**
 * Die Zähler des Ribbons aus den Stores (app-rahmen/69): Wort je Bereich und die Zahl
 * auf dem Symbol bei Sessions und Inbox. Die Regel steht rein in `frame/ribbon-counts.ts`;
 * hier kommen die Quellen dazu, ungefiltert (Entscheidung 10).
 */
export function useRibbonCounts(): {
  counts: ComputedRef<AreaCounts>
  badges: ComputedRef<Partial<Record<RibbonArea, number>>>
} {
  const sessions = useSessionsStore()
  const inbox = useInboxStore()
  const attention = useInboxAttentionStore()
  const board = useWorkflowStateStore()
  const boardSessions = useWorkflowSessionsStore()
  const waiting = computed(() =>
    [...boardSessions.featureAttention.values()].reduce((sum, item) => sum + item.needsYou, 0)
  )
  const navigation = useWorkflowNavigationStore()
  const runs = useWorkflowRunsStore()
  const view = useViewStore()
  const worktrees = useWorktreesStore()
  const studio = useStudioStore()

  const sources = computed(() => ({
    sessions: sessions.sessions,
    inboxNeeds: attention.items.length,
    inboxUnread: inbox.rows.filter((row) => matchesFilter(row, 'unread')).length,
    featureNeeds: waiting.value,
    pendingReviews: board.reviewTickets.length,
    features: visibleFeatures(board.features, navigation.showSunset).length,
    runs: runs.active.length,
    panes: view.arrangementPanes.length,
    worktrees: worktrees.worktrees.length,
    prototypes: studio.prototypes.length,
    openNotes: studio.prototypes.reduce((sum, entry) => sum + entry.openNotes, 0)
  }))
  return { counts: computed(() => areaCounts(sources.value)), badges: computed(() => ribbonBadges(sources.value)) }
}
