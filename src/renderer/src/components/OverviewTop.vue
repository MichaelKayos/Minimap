<script setup lang="ts">
/**
 * Der Kopf über dem Raster (EnvironmentView.vue): Überschrift, die Knöpfe zu
 * Features, „Beendet“ und „Archiv“, die Zähler je Status und der Hinweis zu
 * Sessions im Terminal. Abstände und Breite des Kopfs setzt EnvironmentView (`.top`).
 */
import { computed, useTemplateRef } from 'vue'
import type { SessionStatus } from '../../../shared/session'
import { useMessages } from '../i18n'
import { useSessionsStore } from '../stores/sessions'
import { useWorkflowStore } from '../stores/workflow'
import AppIcon from './AppIcon.vue'
import StatusCounts from './StatusCounts.vue'

defineProps<{
  counts: { status: SessionStatus; count: number | undefined }[]
  showCounts: boolean
  statusFilter: SessionStatus | undefined
  runsInTerminal: boolean
}>()
const emit = defineEmits<{
  features: []
  list: [kind: 'archive' | 'ended']
  toggle: [status: SessionStatus]
  showAll: []
}>()

const store = useSessionsStore()
const workflow = useWorkflowStore()
const t = useMessages()
const heading = useTemplateRef('heading')

const ended = computed(() => store.ended?.length ?? 0)
const archived = computed(() => store.archived?.length ?? 0)
/** Mit der Zahl, die dich braucht, auch für den Screenreader. */
const featuresLabel = computed(() => {
  const waiting = workflow.needsYouTotal
  return waiting ? t.value.workflow.needsYou.featuresButton(waiting) : undefined
})

/** Zurück ins Raster: Der Fokus landet auf der Überschrift, wenn nichts anderes ihn hatte. */
defineExpose({ focusHeading: () => heading.value?.focus({ preventScroll: true }) })
</script>

<template>
  <div class="top">
    <div class="overview-title">
      <h1 ref="heading" tabindex="-1">{{ t.environment.view.sessions }}</h1>
      <div class="list-buttons">
        <!-- Ein anderer Ort als die Session-Listen daneben: zuerst und mit Abstand; mit der Zahl, die dich braucht. -->
        <button
          type="button"
          class="button features-button"
          :title="t.workflow.features.openHint"
          :aria-label="featuresLabel"
          @click="emit('features')"
        >
          <AppIcon name="board" /> {{ t.workflow.features.open }}
          <span v-if="workflow.needsYouTotal" class="status-needs-you status-word">{{ t.workflow.needsYou.count(workflow.needsYouTotal) }}</span>
        </button>
        <button
          type="button"
          class="button"
          :disabled="!ended"
          @click="emit('list', 'ended')"
        >
          <AppIcon name="history" /> {{ t.environment.view.ended(ended) }}
        </button>
        <!-- Wie „Beendet“: mit Zahl, bei 0 aus (U13). -->
        <button
          type="button"
          class="button"
          :disabled="!archived"
          @click="emit('list', 'archive')"
        >
          <AppIcon name="archive" /> {{ t.environment.view.archive(archived) }}
        </button>
      </div>
    </div>
    <!-- Ohne Sessions oder bekannten Stand keine Zeile aus Nullen und Strichen (L7). -->
    <StatusCounts
      v-if="showCounts"
      :counts="counts"
      :status-filter="statusFilter"
      @toggle="(status) => emit('toggle', status)"
      @show-all="emit('showAll')"
    />
    <p v-if="runsInTerminal" class="bg-hint">
      {{ t.environment.view.bgHintBefore }} <code>/bg</code> {{ t.environment.view.bgHintAfter }}
    </p>
  </div>
</template>

<style scoped>
.overview-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  flex-wrap: wrap;
  margin-bottom: 17px;
}

.overview-title h1 {
  margin: 0;
  font-size: var(--text-display);
  font-weight: 690;
  letter-spacing: -.035em;
  line-height: 1.2;
}

/* Einmal für alle Kacheln im Terminal (Q4): ruhig, unter den Zählern. */
.bg-hint {
  margin: -8px 0 20px;
  color: var(--muted);
  font-size: var(--text-s);
}

.list-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* Ein anderer Ort als die beiden Session-Listen: mit Abstand davor. */
.features-button {
  margin-inline-end: 16px;
}
</style>
