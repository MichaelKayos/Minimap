import { computed, type ComputedRef } from 'vue'
import { areaCounts, ribbonBadges, type AreaCounts } from '../frame/ribbon-counts'
import type { RibbonArea } from '../../../shared/ribbon-areas'
import { usePluginSlotsStore } from '../stores/plugin-slots'
import { useSessionsStore } from '../stores/sessions'
import { useStudioStore } from '../stores/studio'
import { useViewStore } from '../stores/view'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useWorkflowRunsStore } from '../stores/workflow-runs'
import { useWorkflowSessionsStore } from '../stores/workflow-sessions'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { visibleFeatures } from '../workflow/feature-list'

/**
 * Die Zähler des Ribbons aus den Stores (app-rahmen/69): Wort je Bereich und die Zahl
 * auf dem Symbol bei Sessions und den Bereichen der Erweiterungen (etwa der Inbox) (`ribbonCount`, Store `plugin-slots`). Die Regel steht rein in `frame/ribbon-counts.ts`;
 * hier kommen die Quellen dazu, ungefiltert (Entscheidung 10).
 */
export function useRibbonCounts(): {
  counts: ComputedRef<AreaCounts>
  badges: ComputedRef<Partial<Record<RibbonArea, number>>>
} {
  const sessions = useSessionsStore()
  const board = useWorkflowStateStore()
  const boardSessions = useWorkflowSessionsStore()
  const waiting = computed(() =>
    [...boardSessions.featureAttention.values()].reduce((sum, item) => sum + item.needsYou, 0)
  )
  const navigation = useWorkflowNavigationStore()
  const runs = useWorkflowRunsStore()
  const view = useViewStore()
  const studio = useStudioStore()
  const slots = usePluginSlotsStore()

  const sources = computed(() => ({
    sessions: sessions.sessions,
    featureNeeds: waiting.value,
    pendingReviews: board.reviewTickets.length,
    features: visibleFeatures(board.features, navigation.showSunset).length,
    runs: runs.active.length,
    panes: view.arrangementPanes.length,
    prototypes: studio.prototypes.length,
    openNotes: studio.prototypes.reduce((sum, entry) => sum + entry.openNotes, 0),
    plugins: slots.counts
  }))
  return { counts: computed(() => areaCounts(sources.value)), badges: computed(() => ribbonBadges(sources.value)) }
}
