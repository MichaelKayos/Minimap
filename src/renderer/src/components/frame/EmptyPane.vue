<script setup lang="ts">
/**
 * Ein leeres Feld (app-rahmen/38): Es entsteht mit Cmd/Ctrl+Shift+D oder
 * Cmd/Ctrl+Shift+U oder über „Rechts teilen“ und „Unten teilen“ im ⋯-Menü. Es
 * bietet „Session wählen“ (das Raster-Popup für dieses Feld), „Neue Session“
 * (Schnellstart in diesem Feld), „Neues Terminal“ (eine Shell in diesem Feld,
 * terminal/42) und „Datei wählen“ (die Dateisuche, Ziel ist
 * dieses Feld, weil es aktiv ist). Bricht man ab, bleibt es leer.
 */
import { computed } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { usePaneHandle } from '../../composables/use-pane-handle'
import type { Content } from '../../frame/layout'
import { useNewSessionStore } from '../../stores/new-session'
import { useViewStore } from '../../stores/view'
import EmptyPaneChoices from './EmptyPaneChoices.vue'
import PaneActions from './PaneActions.vue'
import './pane-bar.css'

const props = defineProps<{ pane: PaneId; unresolved?: Content | undefined }>()
const mainView = useViewStore()
const newSessions = useNewSessionStore()
const t = useMessages()

const starting = computed(() => newSessions.startingPanes.has(props.pane))
const handle = usePaneHandle(() => props.pane)
const active = computed(() => mainView.isSplit && mainView.activePane === props.pane)
const unavailable = computed(() => {
  const item = props.unresolved
  if (item?.kind === 'file') return t.value.environment.pane.unavailableFile(item.path)
  if (item?.kind === 'session') return t.value.environment.pane.unavailableSession
  if (item?.kind === 'shell') return t.value.environment.pane.unavailableTerminal
  return undefined
})
</script>

<template>
  <div class="pane-shell empty-pane">
    <header class="bar" :class="{ 'active-pane': active }" v-bind="handle">
      <div class="identity">
        <h1 class="title truncate">{{ t.environment.pane.empty }}</h1>
        <p v-if="!unavailable" class="facts inline-facts">
          <span class="fact">{{ t.environment.pane.emptyFacts }}</span>
        </p>
      </div>
      <PaneActions :pane="pane" />
    </header>
    <div class="body">
      <p v-if="starting" class="question" role="status">{{ t.environment.pane.starting }}</p>
      <template v-else>
        <p v-if="unavailable" class="question unavailable">{{ unavailable }}</p>
        <p v-else class="question">{{ t.environment.pane.emptyQuestion }}</p>
        <EmptyPaneChoices :pane="pane" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.empty-pane {
  container-type: inline-size;
}

.body {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 0;
  padding: 12px;
  text-align: center;
}

.question {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-m);
}

.unavailable {
  max-width: 100%;
  overflow-wrap: anywhere;
}
</style>
