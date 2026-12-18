<script setup lang="ts">
/**
 * Der Bereich Feature Backlog der Seitenleiste (app-rahmen/70, Clickdummy Variante D,
 * `backlogList` und `backlogSideMeta`): je sichtbarem Feature eine Zeile, in der Folge
 * des Feature Backlogs und mit denselben Features, die das Ribbon zählt. Rechts „n läuft“
 * in Blau, wenn eine Session darin läuft, sonst die Zahl der Tickets; kein Amber
 * (Zählregel, Entscheidung 3). Klick oder Enter öffnet das Board; das offene Feature
 * trägt `aria-current`.
 */
import { computed, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { featureRows } from '../../frame/sidebar-lists'
import { useViewStore } from '../../stores/view'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowSessionsStore } from '../../stores/workflow-sessions'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { visibleFeatures } from '../../workflow/feature-list'
import SidebarPlaceList from './SidebarPlaceList.vue'

const t = useMessages()
const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const boardSessions = useWorkflowSessionsStore()
const view = useViewStore()
const actions = useSidebarActions()
const list = useTemplateRef('list')

/** Tickets je Feature, einmal gezählt. */
const ticketCounts = computed(() => {
  const counts = new Map<string, number>()
  for (const { feature } of board.tickets) counts.set(feature, (counts.get(feature) ?? 0) + 1)
  return counts
})

const rows = computed(() =>
  featureRows(
    visibleFeatures(board.features, navigation.showSunset),
    {
      tickets: (id) => ticketCounts.value.get(id) ?? 0,
      running: (id) => boardSessions.attentionOf(id).running,
      current: view.view.kind === 'board' ? view.view.feature : undefined
    },
    { running: t.value.workflow.needsYou.running, tickets: t.value.sidebar.lists.tickets }
  )
)

defineExpose({ focusList: () => list.value?.focusList() })
</script>

<template>
  <SidebarPlaceList
    ref="list"
    :rows="rows"
    :label="t.sidebar.lists.features"
    :empty="t.sidebar.lists.noFeatures"
    @open="actions.openFeature"
  />
</template>
