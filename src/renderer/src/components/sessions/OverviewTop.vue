<script setup lang="ts">
/**
 * Der Kopf über dem Raster (SessionOverview.vue): Überschrift, die Knöpfe zu
 * „Beendet“ und „Archiv“, davor „Anordnung öffnen“, solange es eine gemerkte
 * Anordnung gibt (app-rahmen/43), die Zähler je Status und der Hinweis zu
 * Sessions im Terminal. Abstände und Breite wie beim Raster (`--overview-padding` aus SessionOverview.vue).
 */
import { computed, useTemplateRef } from 'vue'
import type { SessionStatus } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { miniature, MINIATURE } from '../../frame/layout-memory'
import { useSessionsStore } from '../../stores/sessions'
import { useViewStore } from '../../stores/view'
import AppIcon from '../ui/AppIcon.vue'
import StatusCounts from './StatusCounts.vue'
import type { SimplePage } from '../../frame/pages'

defineProps<{
  counts: { status: SessionStatus; count: number | undefined }[]
  showCounts: boolean
  statusFilter: SessionStatus | undefined
}>()
const emit = defineEmits<{
  list: [kind: SimplePage]
  openLayout: []
  toggle: [status: SessionStatus]
  showAll: []
}>()

const store = useSessionsStore()
const view = useViewStore()
const t = useMessages()
const heading = useTemplateRef('heading')

const ended = computed(() => store.ended?.length ?? 0)
const archived = computed(() => store.archived?.length ?? 0)
/** Die gemerkte Anordnung hinter dem Raster; die Miniatur zeigt ihre Felder, das aktive gefüllt. */
const kept = computed(() => view.parked)
const rects = computed(() => (kept.value ? miniature(kept.value) : []))

/** Zurück ins Raster: Der Fokus landet auf der Überschrift, wenn nichts anderes ihn hatte. */
defineExpose({ focusHeading: () => heading.value?.focus({ preventScroll: true }) })
</script>

<template>
  <div class="top">
    <div class="overview-title">
      <h1 ref="heading" tabindex="-1" class="page-title">{{ t.environment.view.sessions }}</h1>
      <div class="list-buttons">
        <button
          v-if="kept"
          type="button"
          class="button open-layout"
          :title="t.environment.view.openLayoutTitle"
          @click="emit('openLayout')"
        >
          <svg class="mini-layout" :viewBox="`0 0 ${MINIATURE.width} ${MINIATURE.height}`" aria-hidden="true">
            <rect
              v-for="(rect, at) in rects"
              :key="at"
              :class="{ on: rect.active }"
              :x="rect.x"
              :y="rect.y"
              :width="rect.width"
              :height="rect.height"
              rx="1"
            />
          </svg>
          {{ t.environment.view.openLayout }}
          <span class="count">{{ t.environment.view.layoutPanes(rects.length) }}</span>
        </button>
        <button type="button" class="button" :disabled="!ended" @click="emit('list', 'ended')">
          <AppIcon name="history" /> {{ t.environment.view.ended(ended) }}
        </button>
        <!-- Wie „Beendet“: mit Zahl, bei 0 aus (U13). -->
        <button type="button" class="button" :disabled="!archived" @click="emit('list', 'archive')">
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
  </div>
</template>

<style scoped>
.top {
  box-sizing: border-box;
  width: 100%;
  padding-inline: var(--overview-padding);
  padding-top: var(--page-top);
}

.overview-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  flex-wrap: wrap;
  margin-bottom: 17px;
}

.overview-title h1 {
  font-weight: 690;
}

.list-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.open-layout .count {
  color: var(--muted);
}

.mini-layout {
  flex: none;
  width: 22px;
  height: 15px;
}

.mini-layout rect {
  fill: none;
  stroke: currentColor;
  stroke-width: 1;
}

.mini-layout rect.on {
  fill: var(--accent);
  fill-opacity: 0.45;
  stroke: var(--accent);
}
</style>
