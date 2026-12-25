<script setup lang="ts">
/** Der Umschalter im Kopf des Feature Backlogs: Features | Releases (releases/04). */
import { useMessages } from '../../../composables/use-i18n'
import { useViewStore } from '../../../stores/view'
import { useWorkflowNavigationStore } from '../../../stores/workflow-navigation'

const navigation = useWorkflowNavigationStore()
const view = useViewStore()
const t = useMessages()
</script>

<template>
  <div class="segmented" role="group" :aria-label="t.workflow.releases.view.label">
    <button type="button" :aria-pressed="!view.releasePlace" @click="view.releasePlace && navigation.showFeatures()">
      {{ t.workflow.releases.view.features }}
    </button>
    <button type="button" :aria-pressed="!!view.releasePlace" @click="view.releasePlace || navigation.showReleases()">
      {{ t.workflow.releases.view.releases }}
    </button>
  </div>
</template>

<style scoped>
.segmented button {
  padding: 2px 14px;
  font-size: var(--text-m);
}
</style>
