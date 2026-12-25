<script setup lang="ts">
/**
 * Der Bereich Feature Backlog der Seitenleiste (app-rahmen/70, Clickdummy Variante D,
 * `backlogList` und `backlogSideMeta`): je sichtbarem Feature eine Zeile, in der Folge
 * des Feature Backlogs (Priorität, workflow-board/60: Epics in ihrer Reihenfolge mit ihren
 * Features, dann die ohne Epic; vor der Konfiguration wie gelesen) und mit denselben
 * Features, die das Ribbon zählt. Rechts „n läuft“
 * in Blau, wenn eine Session darin läuft, sonst die Zahl der Tickets; kein Amber
 * (Zählregel, Entscheidung 3). Klick oder Enter öffnet das Board; das offene Feature
 * trägt `aria-current`.
 */
import { computed, reactive, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { featureRows } from '../../frame/sidebar-lists'
import { useViewStore } from '../../stores/view'
import { useViewTabsStore } from '../../stores/view-tabs'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowSessionsStore } from '../../stores/workflow-sessions'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { visibleFeatures } from '../../workflow/feature-list'
import { priorityOrder } from '../../../../shared/workflow/priority'
import { useDrawerStore } from '../../stores/drawer'
import AppIcon from '../ui/AppIcon.vue'
import SidebarReviewList from './SidebarReviewList.vue'
import SidebarPlaceList from './SidebarPlaceList.vue'

const t = useMessages()
const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const boardSessions = useWorkflowSessionsStore()
const view = useViewStore()
const viewTabs = useViewTabsStore()
const actions = useSidebarActions()
const list = useTemplateRef('list')
const queue = useTemplateRef('queue')
const drawer = useDrawerStore()
const expanded = reactive(new Set<string>())
const reviewing = computed(() => (view.view.kind === 'review' ? view.view.path : undefined))
const waiting = computed(() => {
  const groups = new Map<string, typeof board.reviewTickets>()
  for (const ticket of board.reviewTickets) {
    const group = groups.get(ticket.feature)
    if (group) group.push(ticket)
    else groups.set(ticket.feature, [ticket])
  }
  return groups
})
function toggle(feature: string) {
  if (expanded.has(feature)) expanded.delete(feature)
  else expanded.add(feature)
}
function visit(path: string) {
  drawer.close()
  if (reviewing.value !== path) navigation.openReview(path)
}
function open(key: string) {
  if (board.reviewTickets.some((ticket) => ticket.path === key)) visit(key)
  else actions.openFeature(key)
}
/** Mod+Klick und Mittelklick (app-rahmen/92): das Board des Features in einem neuen Tab; ein Ticket zur Prüfung nicht. */
function openInNewTab(key: string): void {
  if (board.reviewTickets.some((ticket) => ticket.path === key)) return visit(key)
  drawer.close()
  void viewTabs.openInNewTab({ view: { kind: 'board', feature: key } })
}
function expandKey(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const key = (event.target as HTMLElement).dataset['key']
  if (!key || !waiting.value.has(key)) return
  if (event.key === 'ArrowRight') expanded.add(key)
  else if (event.key === 'ArrowLeft') expanded.delete(key)
  else return
  event.preventDefault()
}

/** Tickets je Feature, einmal gezählt. */
const ticketCounts = computed(() => {
  const counts = new Map<string, number>()
  for (const { feature } of board.tickets) counts.set(feature, (counts.get(feature) ?? 0) + 1)
  return counts
})

/** Die sichtbaren Features in der Folge des Feature Backlogs. */
const ordered = computed(() => {
  const visible = visibleFeatures(board.features, navigation.showSunset)
  return board.config ? priorityOrder(visible, board.config) : visible
})

const rows = computed(() =>
  featureRows(
    ordered.value,
    {
      tickets: (id) => ticketCounts.value.get(id) ?? 0,
      running: (id) => boardSessions.attentionOf(id).running,
      current: view.view.kind === 'board' ? view.view.feature : undefined
    },
    { running: t.value.workflow.needsYou.running, tickets: t.value.sidebar.lists.tickets }
  )
)

const entries = computed(() =>
  rows.value.flatMap((row) => {
    const tickets = expanded.has(row.key) ? waiting.value.get(row.key) : undefined
    if (!tickets) return [row]
    return [
      row,
      ...tickets.map((ticket) => ({ key: ticket.path, title: '#' + ticket.number + ' ' + ticket.title, depth: 1 }))
    ]
  })
)
defineExpose({ focusList: () => (queue.value ?? list.value)?.focusList() })
</script>

<template>
  <SidebarReviewList v-if="reviewing" ref="queue" :path="reviewing" @open="visit" />
  <SidebarPlaceList
    v-else
    ref="list"
    :rows="entries"
    @keydown="expandKey"
    :label="t.sidebar.lists.features"
    :empty="t.sidebar.lists.noFeatures"
    :open-in-new-tab="openInNewTab"
    @open="open"
  >
    <template #prefix="{ row }">
      <button
        v-if="waiting.has(row.key)"
        type="button"
        class="expand-reviews"
        tabindex="-1"
        :aria-expanded="expanded.has(row.key)"
        :aria-label="t.workflow.reviewList.expand(row.title, waiting.get(row.key)?.length ?? 0)"
        :title="t.workflow.reviewList.expand(row.title, waiting.get(row.key)?.length ?? 0)"
        @click.stop="toggle(row.key)"
      >
        <AppIcon :name="expanded.has(row.key) ? 'down' : 'right'" />
      </button>
    </template>
  </SidebarPlaceList>
</template>
<style scoped>
.expand-reviews {
  display: grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  margin-left: -6px;
  padding: 0;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}
.expand-reviews:hover {
  background: var(--selected);
}
</style>
