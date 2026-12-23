<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch, type FunctionalComponent } from 'vue'
import type { Session } from '../../../../shared/session'
import { useItemDetail } from '../../composables/use-item-detail'
import { useMessages } from '../../composables/use-i18n'
import { useRightDraft } from '../../composables/use-right-draft'
import { useShownBuild } from '../../composables/use-shown-build'
import { startSessionDrag, startShellDrag } from '../../explorer/file-drag'
import { startTitle } from '../../sessions/session-facts'
import { sessionStatusWord } from '../../sessions/status'
import { useDrawerStore } from '../../stores/drawer'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useDragStore } from '../../stores/drag'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import { useShellsStore } from '../../stores/shells'
import { useTerminalsStore } from '../../stores/terminals'
import { shellStateWord } from '../../terminal/shell-facts'
import StartOverlay from '../sessions/StartOverlay.vue'
import AppIcon from '../ui/AppIcon.vue'
import RightSidebarEmpty from './RightSidebarEmpty.vue'
import RightSidebarReading from './RightSidebarReading.vue'
import WorkContextBrief from '../work-contexts/WorkContextBrief.vue'
import { useViewStore } from '../../stores/view'

const props = defineProps<{ sessions: Session[] }>()
const sidebar = useRightSidebarStore()
const drawer = useDrawerStore()
// Eine offene Leiste einer Erweiterung (Git: die Git-Leiste, architecture/130) steht statt des Inhalts.
const slots = usePluginSlotsStore()
const mainView = useViewStore()
const bar = computed(() => slots.openRightBar?.component)
/**
 * Ohne eigene Seitenleiste der Seite: die Vorgabe des Rahmens, zu sehen, solange keine Leiste offen ist. Zeigt der Hauptbereich eine Seite einer
 * Erweiterung mit `pageAside` (erweiterungen/30), steht sie an dieser Stelle; die Vorgabe reicht der Rahmen ihr als
 * Slot mit `shown` (das Studio zeigt sie unter seinen Reitern, erweiterungen/36), `occupied` sagt, ob eine Session
 * oder Shell in der Leiste liegt. Eine offene Leiste geht vor.
 */
const Standard: FunctionalComponent<{ occupied: boolean }> = (_props, { slots: own }) =>
  own['default']?.({ shown: !bar.value })
const aside = computed(() => (bar.value ? undefined : slots.pageAside(mainView.page)) ?? Standard)
const drag = useDragStore()
const shells = useShellsStore()
const terminals = useTerminalsStore()
const { focus } = useItemDetail()
const t = useMessages()
// Auch geschlossen eingehängt: Die Titelzeile zeigt dann einen Entwurf hier am Schalter (M15, D53).
useRightDraft()
// Der offene Arbeitsstand im Hauptbereich: Seine Kurzansicht steht im freien rechten Bereich (M15, Ticket 54).
const briefId = computed(() => (mainView.view.kind === 'workContext' ? mainView.view.id : undefined))
const stage = useTemplateRef<HTMLElement>('stage')
const returnButton = useTemplateRef('returnButton')
const empty = useTemplateRef('empty')
const session = computed(() => props.sessions.find(({ id }) => id === sidebar.sessionId))
const shell = computed(() => (sidebar.shellId ? shells.byId(sidebar.shellId) : undefined))
const reading = computed(() => session.value && !sidebar.terminalId)
/** Eine native Session hat kein Terminal-Protokoll: Sie zeigt immer ihren Chat, ohne Terminal kommt die Lesesicht. */
const readable = computed(() => (session.value?.kind === 'native' || reading.value ? session.value : undefined))
const title = computed(() => {
  if (shell.value) return shells.titleOf(shell.value.id)
  const id = sidebar.sessionId
  if (id) return startTitle(session.value, terminals.builds.get(id), !session.value)
  return undefined
})
const status = computed(() =>
  shell.value
    ? shellStateWord(shell.value, t.value.environment.shell)
    : session.value
      ? sessionStatusWord(session.value.status)
      : t.value.environment.common.starting
)
/** Der Aufbau des Terminals der Session hier, wie im Feld (`LayoutPane.vue`): Bis sein Bild steht, die Schritte. */
const { build } = useShownBuild(() => sidebar.terminalId)

function retry(): void {
  if (sidebar.terminalId) terminals.retryAttach(sidebar.terminalId)
}

/** Tasten während des Aufbaus gehen an das Terminal, sobald es steht. */
function typeAhead(event: KeyboardEvent): void {
  terminals.typeAhead(event, sidebar.terminalId)
}

watch(
  () => sidebar.sessionId,
  () => {
    // Folgt die Leiste dem Tab des Studios, bleibt der Fokus, wo er ist (design-studio/16). Verdeckt (`v-show`) nimmt
    // der Knopf keinen Fokus.
    if (!bar.value && reading.value && !sidebar.followsTab) returnButton.value?.focus({ preventScroll: true })
  },
  { flush: 'post' }
)

async function toWorkspace(): Promise<void> {
  if (await sidebar.toWorkspace()) await focus()
}

async function clear(): Promise<void> {
  sidebar.clear()
  await nextTick()
  empty.value?.focusFirstAction()
}

function startReturnDrag(event: DragEvent): void {
  const data = event.dataTransfer
  if (!data) return event.preventDefault()
  if (sidebar.sessionId) startSessionDrag(data, sidebar.sessionId)
  else if (sidebar.shellId) startShellDrag(data, sidebar.shellId)
  else return event.preventDefault()
  drag.sidebarReturnStarted()
}

defineExpose({ stage })
</script>

<template>
  <div class="right-body">
    <component :is="bar" v-if="bar" />
    <component :is="aside" v-slot="{ shown }" :occupied="Boolean(title)">
      <div v-if="title" v-show="shown" class="sidebar-content">
        <div class="sidebar-heading">
          <div
            class="sidebar-handle"
            draggable="true"
            :title="t.sidebar.dragToWorkspace"
            @dragstart="startReturnDrag"
            @dragend="drag.fileDragEnded()"
          >
            <AppIcon name="grip" />
            <div v-if="!reading" class="identity">
              <strong class="truncate" :title="title">{{ title }}</strong>
              <span>{{ status }}</span>
            </div>
          </div>
          <div class="sidebar-actions">
            <button
              ref="returnButton"
              class="button quiet square return-to-workspace"
              type="button"
              :aria-label="t.sidebar.toWorkspace"
              :title="t.sidebar.toWorkspace"
              @click="toWorkspace"
            >
              <AppIcon name="left" />
            </button>
            <button
              class="button quiet square clear-sidebar"
              type="button"
              :aria-label="t.sidebar.clearRightSidebar"
              :title="t.sidebar.clearRightSidebar"
              @click="clear"
            >
              <AppIcon name="close" />
            </button>
          </div>
        </div>
        <RightSidebarReading
          v-if="readable"
          :key="readable.id"
          class="sidebar-reading"
          :session="readable"
          :sessions="sessions"
        />
        <div v-else class="sidebar-terminal-frame">
          <div ref="stage" class="sidebar-terminal"></div>
          <StartOverlay :build="build" fade="steps" @retry="retry" @key="typeAhead" />
        </div>
      </div>
      <template v-else-if="shown && drawer.rightExpanded">
        <WorkContextBrief v-if="briefId" :id="briefId" />
        <RightSidebarEmpty ref="empty" :sessions="sessions" />
      </template>
    </component>
  </div>
</template>

<style scoped>
.right-body {
  min-width: 0;
}
.right-body,
.sidebar-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.sidebar-content {
  container-type: inline-size;
}

.sidebar-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 8px;
  border-bottom: 1px solid var(--line);
}

.identity {
  display: grid;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.sidebar-handle {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 4px;
  min-width: 0;
  cursor: grab;
}

.sidebar-handle .ui-icon {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--muted);
}

.identity strong {
  color: var(--text);
  font-size: var(--text-base);
}

.sidebar-actions {
  display: flex;
  flex: none;
  gap: 2px;
  margin-inline-start: auto;
}

.sidebar-reading,
.sidebar-terminal-frame,
.sidebar-terminal {
  flex: 1;
  min-height: 0;
}

.sidebar-content > .sidebar-reading {
  --reading-inline: 12px;
}

/* Wie der Rahmen im Feld (PaneTerminal.vue): die Schritte des Aufbaus liegen über dem Terminal. */
.sidebar-terminal-frame {
  position: relative;
  display: flex;
  margin: 8px;
  overflow: hidden;
}

.sidebar-terminal {
  position: relative;
  background: var(--base);
}
</style>
