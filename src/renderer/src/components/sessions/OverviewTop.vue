<script setup lang="ts">
/**
 * Der Kopf über dem Raster (SessionOverview.vue): Überschrift, die Knöpfe zu
 * „Autopilot“, „Kosten“ (kosten/06), „Beendet“ und „Archiv“, vor dem Autopilot die Knöpfe der Erweiterungen
 * (`overviewButtons`), die Zähler je Status und der Hinweis zu
 * Sessions im Terminal. Den Workspace öffnen Ribbon, „Gehe zu“ und Seitenleiste, nicht das Raster.
 * Das Zahnrad springt zur Gruppe Anbieter der Seite Einstellungen (app-rahmen/76). Abstände
 * und Breite wie beim Raster (`--overview-padding` aus SessionOverview.vue).
 */
import { computed, useTemplateRef } from 'vue'
import type { SessionStatus } from '../../../../shared/session'
import type { StatusChoice } from '../../sessions/session-identity'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useSessionFilters } from '../../stores/session-filters'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useSessionsStore } from '../../stores/sessions'
import { useSettingsStore } from '../../stores/settings'
import { useViewStore } from '../../stores/view'
import AutopilotButton from '../autopilot/AutopilotButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import StatusCounts from './StatusCounts.vue'
import type { SimplePage } from '../../frame/pages'

defineProps<{
  tableMode: boolean
  counts: { status: SessionStatus; count: number | undefined }[]
  showCounts: boolean
  /** Der gewählte Status aus Zählern und Menü „Filtern“ (app-rahmen/74). */
  statusFilter: readonly StatusChoice[]
}>()
const emit = defineEmits<{
  list: [kind: SimplePage]
  toggle: [status: SessionStatus]
  showAll: []
}>()

const store = useSessionsStore()
const slots = usePluginSlotsStore()
const filters = useSessionFilters()
const settings = useSettingsStore()
const view = useViewStore()
const t = useMessages()
const actions = useSidebarActions()
const heading = useTemplateRef('heading')

/** Die beendeten, die zu Anbieter, Art und Konto passen (app-rahmen/74); das Archiv zählt alle. */
const ended = computed(() => store.ended?.filter(filters.acceptsIdentity).length ?? 0)
const archived = computed(() => store.archived?.length ?? 0)

/** Zurück ins Raster: Der Fokus landet auf der Überschrift, wenn nichts anderes ihn hatte. */
defineExpose({ focusHeading: () => heading.value?.focus({ preventScroll: true }) })
</script>

<template>
  <div class="top raster-top">
    <div class="overview-title">
      <h1 ref="heading" tabindex="-1" class="page-title">{{ t.environment.view.sessions }}</h1>
      <div class="list-buttons">
        <!-- Knöpfe der Erweiterungen, etwa „Entscheidungen“ der Interaktionsseiten (agent-driven-interactions/04). -->
        <component
          :is="button"
          v-for="(button, index) in slots.overviewButtons"
          :key="index"
          @list="(kind: SimplePage) => emit('list', kind)"
        />
        <!-- Der Autopilot vor „Beendet“, der Zustand als Wort (always-on-agents/08). -->
        <AutopilotButton />
        <!-- Die einzige Tür zu Beträgen im Raster (kosten/06): Kacheln und Baum zeigen keine. -->
        <button type="button" class="button" data-open-costs @click="view.navigate({ type: 'costs' })">
          <AppIcon name="table" /> {{ t.costs.title }}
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
        @click="actions.settings('providers')"
      >
        <AppIcon name="settings" />
      </button>
      <div class="view-switch segmented" role="group" :aria-label="t.environment.view.sessionsLayout.label">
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

/* Karten oder Tabelle: `.segmented` in styles/buttons.css. */
.view-switch {
  margin-inline-start: auto;
}

.view-switch button {
  font-size: var(--text-s);
  font-weight: 600;
}

@container (max-width: 480px) {
  .view-switch {
    margin-inline-start: 0;
  }
}
</style>
