<script setup lang="ts">
/**
 * Features und Board statt des Session-Rasters, neben dem Explorer
 * (.scratch/workflow-board/issues/03-feature-uebersicht-und-board.md). Die
 * Ticket-Details stehen neben dem Board; bei schmaler Ansicht darüber.
 */
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, watch } from 'vue'
import { useViewStore } from '../../stores/view'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import EditFeatureDialog from './EditFeatureDialog.vue'
import EpicDialogs from './EpicDialogs.vue'
import FeatureList from './FeatureList.vue'
import NewFeatureDialog from './NewFeatureDialog.vue'
import NewTicketDialog from './NewTicketDialog.vue'
import ReleaseDialogs from './releases/ReleaseDialogs.vue'
import ReleasesView from './releases/ReleasesView.vue'
import StartQuestionDialog from './StartQuestionDialog.vue'
import SunsetFeatureDialog from './SunsetFeatureDialog.vue'
import TicketDetails from './TicketDetails.vue'
import WorkflowBoard from './WorkflowBoard.vue'

defineProps<{ environmentPath?: string | undefined }>()

// Erst beim Öffnen von „Anforderungen importieren …“ (workflow-board/62).
const RequirementsImport = defineAsyncComponent(() => import('./RequirementsImport.vue'))

const board = useWorkflowStateStore()
const mainView = useViewStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const workflow = useWorkflowBoardStore()
const dialog = computed(() => workflowDialogs.current?.kind)
// Ohne das Board kein Dialog des Boards: Er stünde sonst unsichtbar im Stapel der Overlays.
onBeforeUnmount(workflowDialogs.close)

// Ein Wechsel der Ansicht setzt den Fokus auf ihre Überschrift. In der Übersicht wählt
// „Feature bearbeiten“ ein Feature, ohne dass sich die Ansicht ändert: kein Sprung.
// Das Öffnen und Verlassen eines Epics ist ein Wechsel (ein Epic ist eine eigene Seite), ebenso der Releases und
// der Seite eines Releases, nicht aber „Offen | Abgeschlossen“ (releases/04).
watch(
  [
    () => board.view,
    () => (board.view === 'board' ? board.featureId : undefined),
    () => (board.view === 'features' ? navigation.backEpic?.id : undefined),
    () => !!mainView.releasePlace,
    () => mainView.releasePlace?.fileName
  ],
  async () => {
    await nextTick()
    const heading = document.querySelector<HTMLElement>(board.view === 'board' ? '#board-title' : '#features-title')
    heading?.focus({ preventScroll: true })
  },
  { immediate: true }
)
</script>

<template>
  <div class="workflow" :class="{ 'with-details': board.view === 'board' && !!board.ticketPath }">
    <ReleasesView v-if="mainView.releasePlace" />
    <FeatureList v-else-if="board.view === 'features'" :environment-path="environmentPath" />
    <template v-else-if="board.view === 'board'">
      <WorkflowBoard />
      <TicketDetails />
    </template>
    <NewFeatureDialog v-if="dialog === 'new-feature'" @close="workflowDialogs.close" />
    <NewTicketDialog v-else-if="dialog === 'new-ticket'" @close="workflowDialogs.close" />
    <NewTicketDialog v-else-if="dialog === 'new-bug'" bug @close="workflowDialogs.close" />
    <SunsetFeatureDialog v-else-if="dialog === 'sunset'" @close="workflowDialogs.close" />
    <EditFeatureDialog v-else-if="dialog === 'edit-feature'" @close="workflowDialogs.close" />
    <RequirementsImport v-else-if="dialog === 'import'" @close="workflowDialogs.close" />
    <EpicDialogs />
    <ReleaseDialogs />
    <StartQuestionDialog
      v-if="workflow.startQuestion"
      :key="workflow.startQuestion.path"
      :question="workflow.startQuestion"
    />
  </div>
</template>

<style scoped>
/* Übersicht oder Board, daneben die Details. Seitengerüst: `page` in styles/pages.css. */
.workflow {
  container: workflow / inline-size;
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-height: 0;
}

.workflow.with-details {
  /* Breit genug für Auftrag und eine Zeile Aktionen; mit dem Arbeitsbereich bis 640 px. */
  grid-template-columns: minmax(0, 1fr) minmax(380px, clamp(440px, 40cqw, 640px));
}

@container workflow (max-width: 820px) {
  .workflow.with-details {
    grid-template-columns: minmax(0, 1fr);
  }

  .workflow.with-details > .ticket-details {
    position: absolute;
    inset: 0;
    z-index: 2;
    border-left: 0;
  }
}
</style>
