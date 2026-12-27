<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, useTemplateRef } from 'vue'
import type { Environment } from '../../../../shared/environment'
import { useMessages } from '../../composables/use-i18n'
import StartupChecklist from './StartupChecklist.vue'
import { useEnvironmentFollowers } from '../../composables/use-environment-followers'
import { useEnvironmentLifecycle } from '../../composables/use-environment-lifecycle'
import { useGoCommands } from '../../composables/use-go-commands'
import { useRibbonAreas } from '../../composables/use-ribbon-areas'
import { pluginWindowCommands, providePluginSlots } from '../../plugins'
import { useSidebarDrawer } from '../../composables/use-sidebar-drawer'
import { useTerminalSlots } from '../../composables/use-terminal-slots'
import { useUserExtensionCommands } from '../../composables/use-user-extension-commands'
import { useWorkspaceSidebarDrop } from '../../composables/use-workspace-sidebar-drop'
import { workspaceFocus } from '../../frame/workspace-focus'
import { useMainArea } from '../../composables/use-main-area'
import { activePaneElement } from '../../frame/pane-element'
import { TAB_PANEL_ID, tabElementId } from '../../frame/tab-bar'
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useDrawerStore } from '../../stores/drawer'
import { usePickerOpener } from '../../composables/use-picker-opener'
import { useGitBarStore } from '../../stores/git-bar'
import { useSessionsStore } from '../../stores/sessions'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import { useViewTabsStore } from '../../stores/view-tabs'
import { useWorkspaceSwitcherStore } from '../../stores/workspace-switcher'
import EnvironmentDialogs from '../dialogs/EnvironmentDialogs.vue'
import AppRibbon from './AppRibbon.vue'
import EnvironmentStatusBar from './EnvironmentStatusBar.vue'
import DropPreview from './DropPreview.vue'
import EnvironmentTerminals from './EnvironmentTerminals.vue'
import LayoutArea from './LayoutArea.vue'
import MainPages from './MainPages.vue'
import OperationStack from './OperationStack.vue'
import EnvironmentRightSidebar from './EnvironmentRightSidebar.vue'
import RightSidebarContent from './RightSidebarContent.vue'
import RightSidebarDrop from './RightSidebarDrop.vue'
import SessionOverview from '../sessions/SessionOverview.vue'
import SidePanel from './SidePanel.vue'
import StartingSessionPane from './StartingSessionPane.vue'
import TabBar from './TabBar.vue'

/** Das Raster-Popup lädt erst, wenn es sich öffnet (Budget für den Einstieg, performance/02). */
const SessionPicker = defineAsyncComponent(() => import('../sessions/SessionPicker.vue'))
const WorkspaceSwitcher = defineAsyncComponent(() => import('./WorkspaceSwitcher.vue'))

const props = defineProps<{ environment: Environment }>()

const store = useSessionsStore()
const terminals = useTerminalsStore()
const dialogs = useDialogsStore()
const drag = useDragStore()
const drawer = useDrawerStore()
const mainView = useViewStore()
const mainViewTabs = useViewTabsStore()
const workspaceSwitcher = useWorkspaceSwitcherStore()
const t = useMessages()
const content = ref<HTMLElement>()
const overview = useTemplateRef('overview')
const sidePanel = useTemplateRef('sidePanel')
const rightSidebar = useTemplateRef('rightSidebar')
const pickerOpener = usePickerOpener()
const sessions = computed(() => store.sessions ?? [])

const { tileSlots, paneStages, shellSlots, setSlot } = useTerminalSlots({
  sessions: () => store.sessions,
  terminalIds: () => mainView.terminalIds,
  sync: (list) => terminals.syncWithSessions(list)
})
const { newSessionOpen, fullscreen, overviewHidden, showLayout, activeContextSessionId } = useMainArea(
  mainView,
  dialogs
)

const { focusWorkspace, focusActiveWorkspace, backToGrid } = workspaceFocus({
  paneElement: (inside) => (content.value ? activePaneElement(mainView.activePane, inside, content.value) : undefined),
  fullscreen: () => fullscreen.value,
  overviewHidden: () => overviewHidden.value,
  overlaid: () => newSessionOpen.value || drawerVisible.value,
  alone: () => !!mainView.layout && mainViewTabs.frontTab?.kind !== 'workspace',
  restoreOverview: () => overview.value?.restoreFocus(),
  navigate: (type) => mainView.navigate({ type }),
  closeDrawers: () => sidebarDrawer.closeDrawers(),
  rendered: () => nextTick()
})

const sidebarDrawer = useSidebarDrawer(() => sidePanel.value ?? undefined, focusWorkspace)
const { drawerVisible, sidebarClosed, sidebarStyle, dismissDrawer, drawerBlocksWorkspace, statusBarInert } =
  sidebarDrawer
// Bereiche über Ribbon und „Gehe zu“ (app-rahmen/65); schmal öffnet das Ribbon die Schublade (app-rahmen/68).
const areas = useRibbonAreas({
  folder: () => props.environment.path,
  reveal: sidebarDrawer.revealSidebar,
  toggle: sidebarDrawer.toggleFromRibbon,
  focusPanel: sidebarDrawer.focusPanel
})
const {
  hovered: workspaceDropShown,
  over: overWorkspace,
  leave: leaveWorkspace,
  drop: dropInWorkspace
} = useWorkspaceSidebarDrop()

const { project, background } = useEnvironmentLifecycle(() => props.environment.path)
// Stores, Suche und Einstellungen bekommen die Beiträge der Erweiterungen (erweiterungen/05).
providePluginSlots()
// Kürzel und Menü-Einträge der Nutzer-Erweiterungen (erweiterungen/28), mit „Gehe zu“ ihrer Bereiche (29).
useUserExtensionCommands(areas.show)
useEnvironmentFollowers({
  'sidebar-toggle': () => void sidebarDrawer.toggleSidebar(),
  'git-bar-toggle': () => useGitBarStore().toggle(),
  ...pluginWindowCommands(),
  ...useGoCommands({
    backToGrid,
    showArea: areas.show,
    reveal: (sessionId) => sidePanel.value?.reveal(sessionId),
    sessions: () => overview.value?.tileSessions() ?? [],
    currentId: () => activeContextSessionId.value
  })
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
    <AppRibbon :environment-path="environment.path" :choose="areas.choose" :inert="drag.pickerBlocks" />
    <aside
      v-show="!sidebarClosed"
      id="environment-explorer"
      class="explorer"
      :class="{ 'drawer-open': drawerVisible }"
      :aria-label="t.sidebar.label"
      :inert="drag.pickerBlocks"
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
      <!-- Die Tabs über dem Hauptbereich, immer zu sehen (app-rahmen/92); außerhalb von `.content` und seiner Größe. -->
      <TabBar :folder-name="environment.name" />
      <div
        :id="TAB_PANEL_ID"
        ref="content"
        class="content"
        role="tabpanel"
        :aria-labelledby="mainViewTabs.frontTab ? tabElementId(mainViewTabs.frontTab.id) : undefined"
      >
        <SessionOverview
          ref="overview"
          :hidden="overviewHidden"
          :environment-path="environment.path"
          @slot="(id, slot) => setSlot(tileSlots, id, slot)"
          @shell-slot="(id, slot) => setSlot(shellSlots, id, slot)"
        />
        <!-- Archiv, Beendete, Features oder Board aus dem Register (`frame/pages.ts`). -->
        <MainPages :environment-path="environment.path" :hidden="fullscreen" @back="backToGrid" />
        <!-- Die neue Session beim Start: noch ohne ID und ohne Feld. -->
        <StartingSessionPane :sessions="sessions" />
        <!-- Auch hinter dem Raster: Die Anordnung bleibt mit allem darin erhalten (app-rahmen/43). -->
        <LayoutArea
          v-if="showLayout"
          :sessions="sessions"
          :inert="drag.pickerBlocks"
          @back="backToGrid"
          @stage="(pane, stage) => setSlot(paneStages, pane, stage)"
        />
        <SessionPicker v-if="drag.pickerOpen" :sessions="store.inRaster ?? []" :opener="pickerOpener" />
        <EnvironmentDialogs />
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
      :inert="drag.pickerBlocks"
    >
      <EnvironmentRightSidebar><RightSidebarContent ref="rightSidebar" :sessions="sessions" /></EnvironmentRightSidebar>
    </aside>
    <RightSidebarDrop />
    <EnvironmentStatusBar :path="environment.path" :sandbox="environment.sandbox" :inert="statusBarInert" />
    <OperationStack />
    <StartupChecklist
      v-if="project.current && !project.hidden"
      :label="t.environment.app.loadingProject(environment.name)"
      :rows="project.rows"
    >
      <button class="button quiet" type="button" @click="background">{{ t.environment.app.steps.background }}</button>
    </StartupChecklist>
  </div>
</template>

<style scoped src="./environment-view.css"></style>
