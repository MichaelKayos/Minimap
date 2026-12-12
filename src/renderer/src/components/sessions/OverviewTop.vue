<script setup lang="ts">
/**
 * Der Kopf über dem Raster (SessionOverview.vue): Überschrift, die Knöpfe zu
 * „Beendet“ und „Archiv“, davor „Workspace öffnen“, solange es eine gemerkte
 * Anordnung gibt (app-rahmen/43), die Zähler je Status und der Hinweis zu
 * Sessions im Terminal. Abstände und Breite wie beim Raster (`--overview-padding` aus SessionOverview.vue).
 */
import { ref, computed, useTemplateRef } from 'vue'
import type { SessionStatus } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { miniature, MINIATURE } from '../../frame/layout-memory'
import { useSessionsStore } from '../../stores/sessions'
import { useSettingsStore } from '../../stores/settings'
import { useViewStore } from '../../stores/view'
import { useWorkspaceSwitcherStore, workspaceSwitcherId } from '../../stores/workspace-switcher'
import AppIcon from '../ui/AppIcon.vue'
import SessionPreferences from '../dialogs/SessionPreferences.vue'
import StatusCounts from './StatusCounts.vue'
import type { SimplePage } from '../../frame/pages'

defineProps<{
  tableMode: boolean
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
const settings = useSettingsStore()
const view = useViewStore()
const switcher = useWorkspaceSwitcherStore()
const t = useMessages()
const preferences = ref(false)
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
  <div class="top raster-top">
    <div class="overview-title">
      <h1 ref="heading" tabindex="-1" class="page-title">{{ t.environment.view.sessions }}</h1>
      <div class="list-buttons">
        <div class="workspace-split" role="group" :aria-label="t.environment.pane.workspace">
          <button
            type="button"
            class="button open-layout"
            :aria-label="t.environment.view.openLayout"
            :title="t.environment.view.openLayoutTitle"
            @click="emit('openLayout')"
          >
            <svg
              v-if="kept"
              class="mini-layout"
              :viewBox="`0 0 ${MINIATURE.width} ${MINIATURE.height}`"
              aria-hidden="true"
            >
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
            <AppIcon v-else name="panel" />
            {{ t.environment.pane.workspace }}
          </button>
          <button
            type="button"
            class="button workspace-options"
            data-workspace-quick
            :aria-label="t.workspace.menu"
            :title="t.workspace.menu"
            :aria-expanded="switcher.expanded('end')"
            aria-haspopup="dialog"
            :aria-controls="workspaceSwitcherId"
            @click="switcher.show($event.currentTarget as HTMLElement, 'end')"
          >
            <AppIcon name="right" />
          </button>
        </div>
        <button type="button" class="button" :disabled="!ended" @click="emit('list', 'ended')">
          <AppIcon name="history" /> {{ t.environment.view.ended(ended) }}
        </button>
        <!-- Wie „Beendet“: mit Zahl, bei 0 aus (U13). -->
        <button type="button" class="button" :disabled="!archived" @click="emit('list', 'archive')">
          <AppIcon name="archive" /> {{ t.environment.view.archive(archived) }}
        </button>
      </div>
    </div>
    <div class="overview-controls">
      <!-- Ohne Sessions oder bekannten Stand keine Zeile aus Nullen und Strichen (L7). -->
      <StatusCounts
        v-if="showCounts"
        :counts="counts"
        :status-filter="statusFilter"
        @toggle="(status) => emit('toggle', status)"
        @show-all="emit('showAll')"
      />
      <button
        type="button"
        class="button quiet preferences"
        :aria-label="t.sessionDialogs.newSession.native.settings"
        :title="t.sessionDialogs.newSession.native.preference"
        @click="preferences = true"
      >
        <AppIcon name="settings" />
      </button>
      <SessionPreferences v-if="preferences" @close="preferences = false" />
      <div class="view-switch" role="group" :aria-label="t.environment.view.sessionsLayout.label">
        <button type="button" :aria-pressed="!tableMode" @click="settings.set('sessionsLayout', 'cards')">
          <AppIcon name="cards" class="small" /> {{ t.environment.view.sessionsLayout.cards }}
        </button>
        <button type="button" :aria-pressed="tableMode" @click="settings.set('sessionsLayout', 'table')">
          <AppIcon name="table" class="small" /> {{ t.environment.view.sessionsLayout.table }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overview-title {
  margin-bottom: 14px;
}

.overview-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.overview-controls :deep(.counts) {
  margin: 0;
  padding: 0;
  border: 0;
}

.view-switch {
  display: flex;
  gap: 2px;
  margin-inline-start: auto;
  padding: 2px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--inset);
}

.view-switch button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: var(--radius-s);
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-s);
  font-weight: 600;
  cursor: pointer;
}

.view-switch button:hover {
  background: var(--hover);
  color: var(--text);
}

.view-switch button[aria-pressed='true'] {
  border-color: var(--line-accent);
  background: var(--selected);
  color: var(--text);
}

@container (max-width: 480px) {
  .view-switch {
    margin-inline-start: 0;
  }
}

@media (forced-colors: active) {
  .view-switch button[aria-pressed='true'] {
    border-color: Highlight;
    color: Highlight;
  }
}

.workspace-split {
  display: inline-flex;
  align-items: stretch;
}

.workspace-split .open-layout {
  border-start-end-radius: 0;
  border-end-end-radius: 0;
}

.workspace-options {
  width: 34px;
  justify-content: center;
  margin-inline-start: -1px;
  padding-inline: 5px;
  border-start-start-radius: 0;
  border-end-start-radius: 0;
}

.workspace-options .ui-icon {
  width: 14px;
  height: 14px;
  transform: rotate(90deg);
}

.workspace-options[aria-expanded='true'] {
  background: var(--accent-bg);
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
