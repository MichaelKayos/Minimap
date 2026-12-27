<script setup lang="ts">
/**
 * Der Bereich Workflows der Seitenleiste (app-rahmen/71, Clickdummy Variante D,
 * `workflowsList`): je Workflow eine Zeile mit Symbol und Name, darunter eingerückt seine
 * laufenden Läufe mit ihrem Zustandswort, „Läuft“ in Blau. Ein Workflow öffnet die Seite
 * Workflows mit ihm, ein Lauf den Lauf; der offene trägt `aria-current`. Die Bibliothek
 * lädt, sobald der Bereich zu sehen ist; die Läufe folgen dem Hauptprozess schon
 * (`workflow-runs.ts`). Ohne Workflows der Satz der Seite; lädt die Bibliothek nicht
 * (geworfen oder mit Grund), steht „Laden gescheitert“.
 */
import { computed, ref, useTemplateRef, watch } from 'vue'
import { haltOf } from '../../../../shared/workflows/halt'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { workflowListTarget, workflowRows } from '../../frame/sidebar-activity-rows'
import { useViewStore } from '../../stores/view'
import { useViewTabsStore } from '../../stores/view-tabs'
import { useWorkflowRunsStore } from '../../stores/workflow-runs'
import { useWorkflowsStore } from '../../stores/workflows'
import SidebarPlaceList from './SidebarPlaceList.vue'

const props = defineProps<{ shown: boolean }>()

const t = useMessages()
const library = useWorkflowsStore()
const runs = useWorkflowRunsStore()
const view = useViewStore()
const viewTabs = useViewTabsStore()
const actions = useSidebarActions()
const list = useTemplateRef('list')
const failed = ref(false)

async function load(): Promise<void> {
  try {
    failed.value = 'reason' in (await library.refresh())
  } catch {
    failed.value = true
  }
}

watch(
  () => props.shown,
  (shown) => {
    if (shown) void load()
  },
  { immediate: true }
)

const rows = computed(() => {
  const states = t.value.workflows.canvas.simulation.states
  return workflowRows(
    library.listing.items,
    runs.active.map(({ run }) => ({ ...run, halted: !!haltOf(run) })),
    view.view.kind === 'workflows' ? view.view : undefined,
    {
      state: (status) => states[(status ?? 'unknown') as keyof typeof states] ?? states.unknown,
      halted: t.value.workflows.monitor.halted
    }
  )
})

function open(key: string): void {
  const target = workflowListTarget(key)
  if (target) void actions.openWorkflowItem(target)
}

/** Mod+Klick und Mittelklick (app-rahmen/92): der Workflow oder Lauf auf der Seite Workflows in einem neuen Tab. */
function openInNewTab(key: string): void {
  const target = workflowListTarget(key)
  if (target) void viewTabs.openInNewTab({ view: { kind: 'workflows', ...target } })
}

defineExpose({ focusList: () => list.value?.focusList() })
</script>

<template>
  <SidebarPlaceList
    ref="list"
    :rows="rows"
    :label="t.workflows.title"
    :empty="failed ? t.workflows.loadFailed : t.workflows.empty"
    :open-in-new-tab="openInNewTab"
    @open="open"
  />
</template>
