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
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useNewSessionStore } from '../../stores/new-session'
import { useShellsStore } from '../../stores/shells'
import { useViewStore } from '../../stores/view'
import AppIcon from '../ui/AppIcon.vue'
import PaneActions from './PaneActions.vue'

const props = defineProps<{ pane: PaneId; unresolved?: Content | undefined }>()
const mainView = useViewStore()
const drag = useDragStore()
const dialogs = useDialogsStore()
const newSessions = useNewSessionStore()
const shells = useShellsStore()
const t = useMessages()

const starting = computed(() => newSessions.startingPanes.has(props.pane))
const handle = usePaneHandle(() => props.pane)
const active = computed(() => mainView.isSplit && mainView.activePane === props.pane)
const fixed = computed(() => !!mainView.layout?.fixed)
const unavailable = computed(() => {
  const item = props.unresolved
  if (item?.kind === 'file') return t.value.environment.pane.unavailableFile(item.path)
  if (item?.kind === 'session') return t.value.environment.pane.unavailableSession
  if (item?.kind === 'shell') return t.value.environment.pane.unavailableTerminal
  return undefined
})

function chooseSession(kind?: 'session' | 'shell'): void {
  mainView.activate(props.pane)
  drag.openPicker(props.pane, 'into', kind)
}

function chooseFile(): void {
  mainView.activate(props.pane)
  dialogs.openSearchIn(props.pane, mainView.restorations)
}
</script>

<template>
  <div class="empty-pane">
    <header class="bar" :class="{ 'active-pane': active }" v-bind="handle">
      <div class="identity">
        <h1 class="title truncate">{{ t.environment.pane.empty }}</h1>
        <p v-if="!fixed && !unavailable" class="facts truncate">{{ t.environment.pane.emptyFacts }}</p>
      </div>
      <PaneActions :pane="pane" />
    </header>
    <div class="body">
      <p v-if="starting" class="question" role="status">{{ t.environment.pane.starting }}</p>
      <template v-else>
        <AppIcon v-if="fixed" class="empty-icon" name="panel" />
        <p v-if="unavailable" class="question unavailable">{{ unavailable }}</p>
        <p v-else-if="!fixed" class="question">{{ t.environment.pane.emptyQuestion }}</p>
        <div class="choices" :class="{ fixed }">
          <button type="button" class="button choose-session" @click="chooseSession(fixed ? 'session' : undefined)">
            {{ fixed ? t.environment.pane.chooseOnlySession : t.environment.pane.chooseSession }}
          </button>
          <button v-if="fixed" type="button" class="button choose-terminal" @click="chooseSession('shell')">
            {{ t.environment.pane.chooseTerminal }}
          </button>
          <button v-if="fixed" type="button" class="button choose-file" @click="chooseFile">
            {{ t.environment.pane.chooseFile }}
          </button>
          <div v-if="fixed" class="choice-break" aria-hidden="true"></div>
          <button type="button" class="button new-session-here" @click="newSessions.startInPane(pane)">
            {{ t.environment.pane.newSession }}
          </button>
          <button type="button" class="button new-terminal-here" @click="shells.openInto(pane)">
            {{ t.environment.shell.newTerminal }}
          </button>
          <button v-if="!fixed" type="button" class="button choose-file" @click="chooseFile">
            {{ t.environment.pane.chooseFile }}
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.empty-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  container-type: inline-size;
}

/* Wie die Kopfzeile einer Session (SessionHeader.vue). */
.bar {
  box-sizing: border-box;
  display: flex;
  flex: 0 0 var(--header-height, 62px);
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  min-width: 0;
  padding: 0 12px;
  overflow: hidden;
  border-bottom: 1px solid var(--line);
  background: var(--sidebar);
}

.bar.active-pane {
  background: var(--accent-bg);
  box-shadow: inset 0 2px var(--accent);
}

.identity {
  min-width: 0;
}

.title {
  margin: 0;
  font-size: var(--text-l);
  font-weight: 670;
  line-height: 1.3;
}

.facts {
  margin: 3px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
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

.choices {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.empty-icon {
  width: 22px;
  height: 22px;
  color: var(--muted);
}

.unavailable {
  max-width: 100%;
  overflow-wrap: anywhere;
}

.choices.fixed {
  row-gap: 4px;
}

.choice-break {
  flex-basis: 100%;
}
</style>
