<script setup lang="ts">
/**
 * Die Planungsfläche der offenen Releases (D14): links der Backlog, rechts die ungültigen Dateien und je offenem Release
 * eine Bahn mit dem geplanten Umfang, darunter die gesammelten Züge.
 */
import { useReleasePlanningStore } from '../../../stores/release-planning'
import type { ReleaseSource } from '../../../workflow/releases-view'
import BacklogTree from './BacklogTree.vue'
import InvalidReleases from './InvalidReleases.vue'
import PendingChanges from './PendingChanges.vue'
import ReleaseLane from './ReleaseLane.vue'

defineProps<{ source: ReleaseSource }>()

const planning = useReleasePlanningStore()
</script>

<template>
  <div class="planning-surface">
    <BacklogTree :source="source" />
    <div class="side">
      <InvalidReleases v-if="planning.lists.invalid.length" :files="planning.lists.invalid" />
      <div class="lanes">
        <ReleaseLane v-for="one in planning.lists.open" :key="one.fileName" :entry="one" :source="source" />
      </div>
    </div>
  </div>
  <PendingChanges />
</template>

<style scoped>
.planning-surface {
  display: flex;
  flex: 1;
  gap: 12px;
  min-height: 240px;
}

.side {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

/* Die Bahnen rollen nebeneinander, jede für sich senkrecht. */
.lanes {
  display: flex;
  flex: 1;
  gap: 12px;
  min-height: 0;
  padding-bottom: 4px;
  overflow-x: auto;
}

/* Bei 1030px Fenster und offener Seitenleiste bleiben gut 730px: Die Bahnen brechen um und rollen gemeinsam. */
@container workflow (max-width: 760px) {
  .lanes {
    flex-wrap: wrap;
    align-content: flex-start;
    overflow: hidden auto;
  }
}

/* Zu schmal für zwei Spalten: Der Backlog steht über den Bahnen, und die ganze Ansicht rollt. */
@container workflow (max-width: 560px) {
  .planning-surface {
    flex: none;
    flex-direction: column;
  }

  .lanes {
    overflow: visible;
  }
}
</style>
