<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowReactive,
  useTemplateRef,
  watch
} from 'vue'
import type { Environment } from '../../../../shared/environment'
import { announce, buildAnnouncement } from '../../composables/use-announcer'
import { useMessages } from '../../composables/use-i18n'
import { useDomEvent } from '../../composables/use-dom-event'
import { useEnvironmentFollowers } from '../../composables/use-environment-followers'
import { useGoCommands } from '../../composables/use-go-commands'
import { useOpenFile } from '../../composables/use-open-file'
import { useNewTerminalKey } from '../../composables/use-new-terminal-key'
import { useQuickStartHere } from '../../composables/use-quick-start-here'
import { useSidebarDrawer } from '../../composables/use-sidebar-drawer'
import { useViewHistory } from '../../composables/use-view-history'
import { useWorkspaceSidebarDrop } from '../../composables/use-workspace-sidebar-drop'
import { useWorkspaceSwitcherKey } from '../../composables/use-workspace-switcher'
import { isFullscreen, startsInTerminal as startsInAppTerminal, unfinishedBuild } from '../../frame/workspace-view'
import { isSimplePage } from '../../frame/pages'
import { activePaneElement } from '../../frame/pane-element'
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useDrawerStore } from '../../stores/drawer'
import { useNewSessionStore } from '../../stores/new-session'
import { useSessionsStore } from '../../stores/sessions'
import { useShellsStore } from '../../stores/shells'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkspaceLibraryStore } from '../../stores/workspace-library'
import { useWorkspaceSwitcherStore } from '../../stores/workspace-switcher'
import EnvironmentDialogs from '../dialogs/EnvironmentDialogs.vue'
import EnvironmentStatusBar from './EnvironmentStatusBar.vue'
import DropPreview from './DropPreview.vue'
import EnvironmentTerminals from './EnvironmentTerminals.vue'
import LayoutArea from './LayoutArea.vue'
import MainPages from './MainPages.vue'
import OperationStack from './OperationStack.vue'
import RightSidebarContent from './RightSidebarContent.vue'
import RightSidebarDrop from './RightSidebarDrop.vue'
import SidebarResizer from './SidebarResizer.vue'
import SessionOverview from '../sessions/SessionOverview.vue'
import SidePanel from './SidePanel.vue'
import PaneTerminal from '../terminal/PaneTerminal.vue'

/** Das Raster-Popup lädt erst, wenn es sich öffnet (Budget für den Einstieg, technik/142). */
const SessionPicker = defineAsyncComponent(() => import('../sessions/SessionPicker.vue'))
const WorkspaceSwitcher = defineAsyncComponent(() => import('./WorkspaceSwitcher.vue'))

const props = defineProps<{ environment: Environment }>()

const store = useSessionsStore()
const terminals = useTerminalsStore()
const shells = useShellsStore()
const dialogs = useDialogsStore()
const drag = useDragStore()
const drawer = useDrawerStore()
const mainView = useViewStore()
const newSessions = useNewSessionStore()
const navigation = useWorkflowNavigationStore()
const workspaceSwitcher = useWorkspaceSwitcherStore()
const workspace = useWorkspaceLibraryStore()
const t = useMessages()
/** Der Dialog „Neue Session“ liegt über dem Raster. */
const newSessionOpen = computed(() => dialogs.open?.kind === 'new-session')
const content = ref<HTMLElement>()
const overview = useTemplateRef('overview')
const sidePanel = useTemplateRef('sidePanel')
const rightSidebar = useTemplateRef('rightSidebar')
const pickerOpener = ref<HTMLElement>()
const sessions = computed(() => store.sessions ?? [])

watch(
  () => drag.picker,
  (next, previous) => {
    if (next === 'open' && previous === 'closed') {
      pickerOpener.value = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
    }
  },
  { flush: 'sync' }
)

/** Nach der ID der Session die Stelle auf ihrer Kachel für das Terminal (`SessionTile.vue`). */
const tileSlots = shallowReactive(new Map<string, HTMLElement>())
/** Nach der ID des Feldes die Stelle für sein Terminal (`LayoutPane.vue`). */
const paneStages = shallowReactive(new Map<string, HTMLElement>())
function setSlot(slots: Map<string, HTMLElement>, key: string, slot: HTMLElement | undefined): void {
  if (slot) slots.set(key, slot)
  else slots.delete(key)
}

/** Nach der Nummer der Shell die Stelle auf ihrer Kachel (`ShellTile.vue`, terminal/42). */
const shellSlots = shallowReactive(new Map<string, HTMLElement>())

// Auch beim Verlassen des Vollbilds: Ein gescheitertes Terminal ist dann weg,
// und die App versucht es einmal neu. Erst nach dem Zeichnen, sonst behielte
// Vue das alte Terminal ohne Prozess.
watch(
  [() => store.sessions, () => mainView.terminalIds],
  ([sessions]) => {
    if (sessions) terminals.syncWithSessions(sessions)
  },
  { immediate: true, flush: 'post' }
)

/** Etwas anderes füllt den Hauptbereich statt Raster oder Archiv. */
const fullscreen = computed(() => isFullscreen(mainView))
/** Der Aufbau der neuen Session, solange sie startet. */
const baseShownBuild = computed(() => (mainView.newSessionShown ? terminals.newSession?.build : undefined))
// Jeder sichtbare Aufbau sagt Schritte, Abschluss und Fehler im Live-Bereich an (T17).
watch(baseShownBuild, (next, previous) => announce(buildAnnouncement(previous, next, t.value)))
/** Der Start läuft im Terminal der App, weil Claude Code dort selbst nach einer Bestätigung fragt. */
const startsInTerminal = computed(() =>
  startsInAppTerminal({ newSessionShown: mainView.newSessionShown, newSession: terminals.newSession })
)
/** Die Anfrage des Starts im Terminal der App; sonst keine. */
const startRequestId = computed(() => (startsInTerminal.value ? terminals.newSession!.requestId : undefined))
/** Die Schritte des Aufbaus, solange er läuft oder scheiterte; startet sie im Terminal der App, das Terminal. */
const baseSteps = computed(() => (startsInTerminal.value ? undefined : unfinishedBuild(baseShownBuild.value)))
/** Die Session des aktiven Feldes, im Session-Baum hervorgehoben. */
const activeContextSessionId = computed(() => mainView.activeTerminal ?? mainView.activeReading)

/** Das aktive Feld; mit `inside` sein Terminal oder seine Vorschau. */
function activePane(inside = false): HTMLElement | undefined {
  return content.value ? activePaneElement(mainView.activePane, inside, content.value) : undefined
}

/** Nach der Schublade: ins aktive Feld oder zurück ins Raster; `false`, wenn es kein Ziel gibt. */
function focusWorkspace(): boolean {
  const target = fullscreen.value ? (activePane(true) ?? (mainView.detail ? activePane() : undefined)) : undefined
  target?.focus({ preventScroll: true })
  // Eine Seite setzt den Fokus selbst auf ihre Überschrift (`MainPages.vue`).
  if (!fullscreen.value && !mainView.page) overview.value?.restoreFocus()
  return !fullscreen.value || !!target
}

const { drawerVisible, sidebarClosed, sidebarStyle, dismissDrawer, toggleSidebar, showSidebarTab } = useSidebarDrawer(
  () => sidePanel.value ?? undefined,
  focusWorkspace
)
const anyDrawer = computed(() => drawerVisible.value || drawer.rightDrawerVisible)
const drawerBlocksWorkspace = computed(() => anyDrawer.value && !drag.fromSidebar)
const {
  hovered: workspaceDropShown,
  over: overWorkspace,
  leave: leaveWorkspace,
  drop: dropInWorkspace
} = useWorkspaceSidebarDrop()

const openFile = useOpenFile()

/** Aus der Suche: die Vorschau öffnen und die Datei im Baum zeigen; der Fokus folgt der Vorschau. */
async function openFound(path: string): Promise<void> {
  const search = dialogs.open?.kind === 'search' ? dialogs.open.target : undefined
  dialogs.close('search')
  if (search && search.owner !== mainView.restorations) return
  await openFile(path, undefined, search?.pane)
}

/**
 * „Workspace öffnen“ (app-rahmen/43): die behaltene Anordnung, wie sie war; die
 * Tastatur geht an ihr zuletzt aktives Feld.
 */
async function openArrangement(): Promise<void> {
  if ((await workspace.openActive()).ok) await focusActiveWorkspace()
}

async function focusActiveWorkspace(): Promise<void> {
  drawer.close()
  drawer.closeRightDrawer()
  await nextTick()
  ;(activePane(true) ?? activePane())?.focus()
}

/**
 * Aus dem Vollbild zurück dorthin, wo es geöffnet wurde, etwa ins Board; von
 * einer Seite selbst zurück ins Raster. Der Fokus kommt zurück, wenn das Raster da ist.
 */
async function backToGrid(): Promise<void> {
  await mainView.navigate(fullscreen.value ? { type: 'park' } : { type: 'grid' })
  await nextTick()
  if (fullscreen.value || mainView.page || newSessionOpen.value || drawerVisible.value) return
  overview.value?.restoreFocus()
}

// Zurück und Vor in der Titelzeile (app-rahmen/30).
useViewHistory()
useWorkspaceSwitcherKey()
useNewTerminalKey(() => shells.openNew())

// Der Dialog liegt über dem Raster; eine Liste statt des Rasters geht dafür.
watch(newSessionOpen, (open) => {
  if (open && isSimplePage(mainView.page)) void mainView.navigate({ type: 'grid' })
})

// Bricht man ab oder lässt irgendwo sonst los, geht die Ansicht zurück ins
// Vollbild. Das Ende meldet der Browser an der Quelle; verschwindet sie, kommt es
// nicht an. Darum auch am Fenster, und zwar immer: Sonst bliebe das Ziehen hängen,
// solange keine Randzonen da sind.
useDomEvent('window', 'dragend', () => drag.fileDragEnded())
useDomEvent('window', 'drop', () => drag.fileDragEnded())

// Die Shells vom Neuladen kommen zurück (terminal/48); neue tragen den Vorsatz der Seite und warten nicht darauf.
onMounted(() => void shells.restore())
// Menü und Kürzel „Neue Session“ starten wie die Karte: in der gezeigten Ansicht, im Raster nach dem Schalter.
newSessions.onQuickStart(useQuickStartHere())
useEnvironmentFollowers({
  'sidebar-toggle': () => void toggleSidebar(),
  ...useGoCommands({
    backToGrid,
    showSidebarTab,
    reveal: (sessionId) => sidePanel.value?.reveal(sessionId),
    sessions: () => overview.value?.tileSessions() ?? [],
    currentId: () => activeContextSessionId.value
  })
})
// Ein geöffnetes Epic wird nicht in eine andere Umgebung mitgenommen (workflow-board/49).
watch(
  () => props.environment.path,
  () => navigation.withoutEpic()
)
onBeforeUnmount(() => {
  navigation.withoutEpic()
  workspaceSwitcher.close()
})
</script>

<template>
  <div
    class="environment"
    :class="{ 'side-closed': sidebarClosed, 'right-open': drawer.rightExpanded }"
    :style="sidebarStyle"
  >
    <button
      v-if="drawerBlocksWorkspace"
      class="sidebar-scrim"
      tabindex="-1"
      aria-hidden="true"
      type="button"
      @click="dismissDrawer"
    ></button>
    <aside
      v-show="!sidebarClosed"
      id="environment-explorer"
      class="explorer"
      :class="{ 'drawer-open': drawerVisible }"
      :aria-label="t.sidebar.label"
      :inert="drag.picker === 'open'"
      tabindex="-1"
    >
      <SidePanel
        ref="sidePanel"
        :environment-name="environment.name"
        :environment-path="environment.path"
        :current-id="activeContextSessionId"
      />
    </aside>
    <main
      class="workspace"
      :aria-label="t.environment.view.mainArea"
      :inert="drawerBlocksWorkspace"
      @dragover="overWorkspace"
      @dragleave="leaveWorkspace"
      @drop="dropInWorkspace"
    >
      <div ref="content" class="content">
        <SessionOverview
          ref="overview"
          :hidden="fullscreen || !!mainView.page"
          :environment-path="environment.path"
          @open-layout="openArrangement"
          @slot="(id, slot) => setSlot(tileSlots, id, slot)"
          @shell-slot="(id, slot) => setSlot(shellSlots, id, slot)"
        />
        <!-- Archiv, Beendete, Features oder Board aus dem Register (`frame/pages.ts`). -->
        <MainPages :environment-path="environment.path" :hidden="fullscreen" @back="backToGrid" />
        <!-- Die neue Session beim Start: noch ohne ID und ohne Feld. -->
        <PaneTerminal
          v-if="mainView.newSessionShown"
          :placement="undefined"
          :placement-style="undefined"
          headed
          :session-id="undefined"
          :sessions="sessions"
          :build="baseSteps"
          fade="steps"
          :failure="terminals.newSession?.failure"
          :pane="undefined"
          takes-keys
          :start-request-id="startRequestId"
          @ready="newSessions.startInTerminal"
          @retry="newSessions.retryNewSession"
          @confirm="newSessions.confirmNewSession"
          @anyway="newSessions.startAnyway"
          @run="newSessions.runSetup"
          @cancel="newSessions.cancelNewSession"
          @key="(event) => terminals.typeAhead(event, undefined)"
        />
        <!-- Auch hinter dem Raster: Die Anordnung bleibt mit allem darin erhalten (app-rahmen/43). -->
        <LayoutArea
          v-if="mainView.arrangement || mainView.detail"
          :sessions="sessions"
          :inert="drag.picker === 'open'"
          @back="backToGrid"
          @stage="(pane, stage) => setSlot(paneStages, pane, stage)"
        />
        <SessionPicker v-if="drag.pickerOpen" :sessions="store.inRaster ?? []" :opener="pickerOpener" />
        <EnvironmentDialogs @open-found="openFound" />
        <DropPreview v-if="workspaceDropShown" class="workspace-sidebar-drop" :label="t.sidebar.dropWorkspace" />
      </div>
    </main>
    <WorkspaceSwitcher v-if="workspaceSwitcher.anchor" :folder-name="environment.name" @opened="focusActiveWorkspace" />
    <EnvironmentTerminals
      :tile-slots="tileSlots"
      :shell-slots="shellSlots"
      :pane-stages="paneStages"
      :sidebar-stage="rightSidebar?.stage"
    />
    <aside
      v-show="drawer.rightExpanded"
      id="environment-right-sidebar"
      class="right-sidebar"
      :aria-label="t.sidebar.rightLabel"
      :inert="drag.picker === 'open'"
    >
      <RightSidebarContent ref="rightSidebar" :sessions="sessions" />
      <SidebarResizer
        v-if="drawer.rightExpanded"
        right
        :label="t.sidebar.resizer.rightLabel"
        :title="t.sidebar.resizer.title"
        :value-text="t.sidebar.resizer.value"
      />
    </aside>
    <RightSidebarDrop />
    <EnvironmentStatusBar :path="environment.path" :inert="anyDrawer || drag.picker === 'open'" />
    <OperationStack />
  </div>
</template>

<style scoped>
/* Unter der Titelzeile (TitleBar.vue in App.vue): Seitenleiste, Arbeitsbereich, Fußzeile. */
.environment {
  --side-width: var(--sidebar-width, 252px);
  --left-track: var(--side-width);
  --right-track: 0px;
  position: relative;
  display: grid;
  /* Siehe `.app-view.fixed` in styles/layout.css: Nichts in der Umgebung schiebt den Rahmen. */
  overflow: clip;
  grid-template-columns: var(--left-track) minmax(0, 1fr) var(--right-track);
  grid-template-rows: minmax(0, 1fr) 30px;
  grid-template-areas: 'explorer workspace right' 'status status status';
  height: 100%;
}

.sidebar-scrim {
  display: none;
}

.explorer,
.right-sidebar {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  /* Seamless mit der Titelzeile; zum Arbeitsbereich trennt eine Linie, die in der Titelzeile weiterläuft. */
  background: var(--sidebar);
}

.explorer {
  grid-area: explorer;
  border-right: 1px solid var(--line);
}

.right-sidebar {
  grid-area: right;
  border-left: 1px solid var(--line);
}

.environment.right-open {
  --right-track: var(--right-sidebar-width, 252px);
}

/*
 * Die Scrollleisten von Explorer und Session-Baum zeigen sich erst, wenn die Maus über der Seitenleiste
 * steht oder der Fokus in ihr ist. Unsichtbar statt weg: Der Platz bleibt, nichts verrutscht.
 */
.explorer {
  scrollbar-color: transparent transparent;
}

.explorer:hover,
.explorer:focus-within {
  /* Wieder die Farbe der Seite (styles/tokens.css). */
  scrollbar-color: inherit;
}

/* Im breiten Fenster eingeklappt: keine Spalte, der Arbeitsbereich nimmt die volle Breite. */
.environment.side-closed {
  --left-track: 0px;
}

.workspace {
  grid-area: workspace;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  container-type: inline-size;
  /* Die Linie unter der Titelzeile steht nur über dem Arbeitsbereich, nicht über der Seitenleiste. */
  border-top: 1px solid var(--line);
}

.content {
  --header-height: 62px;
  /* Rand des Rahmens (2 × 8px) und Innenabstand (2 × 12px); der Rahmen hat keine Linie. */
  --terminal-frame-inset: 40px;
  flex: 1;
  position: relative;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  min-height: 0;
  /* Daraus berechnen die Terminals ihre Größe. */
  container-type: size;
}

/* Alle Ansichten liegen übereinander. */
.content > * {
  grid-area: 1 / 1;
}

.workspace-sidebar-drop {
  inset: 0;
  z-index: 20;
}

/* `.fullscreen` ist die Wurzel von PaneTerminal.vue; sie trägt auch den Scope dieser Datei. */
.fullscreen {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

@media (max-width: 760px) {
  .environment {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'workspace' 'status';
  }

  /* Ziehflächen kennen keinen z-index: Was über der Titelzeile liegen kann, zieht nie das Fenster. */
  .explorer,
  .right-sidebar,
  .sidebar-scrim {
    position: absolute;
    inset: 0 0 30px;
    z-index: 40;
    -webkit-app-region: no-drag;
  }

  .sidebar-scrim {
    display: block;
    background: var(--backdrop);
    border: 0;
  }

  .explorer,
  .right-sidebar {
    width: var(--drawer-width, 252px);
    z-index: 41;
  }

  .explorer {
    display: none;
    right: auto;
  }

  .right-sidebar {
    left: auto;
    width: var(--right-sidebar-width, 252px);
  }

  .explorer.drawer-open {
    display: flex;
  }
}
</style>
