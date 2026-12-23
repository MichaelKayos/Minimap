<script setup lang="ts">
/**
 * Die Seitenleiste (sessions/42, app-rahmen/31, app-rahmen/65): der Inhalt des Bereichs,
 * den das Ribbon (AppRibbon.vue) gewählt hat. Workspace zeigt oben seine Workspaces
 * (`SidebarWorkspaceList.vue`) und darunter den Abschnitt Sessions mit dem Session-Baum,
 * seit die beiden Bereiche zusammengelegt sind; der Name „Sessions“ führt zum Raster „Alle
 * Sessions“. Dateien zeigt den Explorer, Arbeitsstände
 * ihre Liste und darunter die Gruppe Worktrees (`WorkContextsPanel.vue`, M15, Ticket 74). Feature
 * Backlog und Workflows zeigen ihre Seite im Hauptbereich und hier ihre Einträge
 * (`SidebarFeatureList.vue`, app-rahmen/70; `SidebarWorkflowList.vue`, app-rahmen/71). Jeder Bereich beginnt mit seiner
 * Kopfzeile (`SidebarHeading.vue`, app-rahmen/66): Name und Aktionen; die Region heißt
 * nach ihr. Solange die Seite Einstellungen steht, zeigt sie deren Gliederung
 * (`SettingsNavigation.vue`, app-rahmen/84). Was Baum und Explorer auslösen, führt sie selbst aus
 * (`use-sidebar-actions.ts`, app-rahmen/51). Am rechten Rand lässt sich die Breite
 * ändern, außer im schmalen Fenster: Dort ist sie eine Schublade. `/` öffnet im Session-Baum
 * die Suche mit „Sessions“, in Dateien mit „Dateien“ (suche/07, app-rahmen/63). Ein Ribbon-Bereich einer
 * Erweiterung zeigt ihre Liste aus dem Renderer-Teil (`sidebarLists`, erweiterungen/18) unter seiner Kopfzeile, etwa
 * das Studio seine Prototypen (`StudioPanel.vue`, erweiterungen/36).
 */
import { computed, defineAsyncComponent, nextTick, shallowReactive, useTemplateRef, watch } from 'vue'
import { isCoreRibbonArea, type CoreRibbonArea, type RibbonArea } from '../../../../shared/ribbon-areas'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { isTypingTarget } from '../../util/typing-target'
import { slashOpensSearch } from '../../search/app-search-keys'
import { useDialogsStore } from '../../stores/dialogs'
import { useDrawerStore } from '../../stores/drawer'
import { useDocumentFocusStore } from '../../stores/document-focus'
import { useExplorerStore } from '../../stores/explorer'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useSessionFilters } from '../../stores/session-filters'
import { useSidebarStore } from '../../stores/sidebar'
import { useViewStore } from '../../stores/view'
import FileExplorer from '../explorer/FileExplorer.vue'
import SessionTree from '../sessions/SessionTree.vue'
import SettingsNavigation from '../settings/SettingsNavigation.vue'
import WorkContextsPanel from '../work-contexts/WorkContextsPanel.vue'
import SidebarFeatureList from './SidebarFeatureList.vue'
import SidebarHeading from './SidebarHeading.vue'
import SidebarResizer from './SidebarResizer.vue'
import SidebarWorkflowList from './SidebarWorkflowList.vue'
import SidebarWorkspaceList from './SidebarWorkspaceList.vue'
import type { SessionId } from '../../../../shared/brands'
import type { AreaSection } from '../../frame/go-commands'

const props = defineProps<{
  environmentName: string
  environmentPath: string
  currentId?: string | undefined
}>()

const t = useMessages()
const explorer = useExplorerStore()
const sidebar = useSidebarStore()
const drawer = useDrawerStore()
const actions = useSidebarActions()
const dialogs = useDialogsStore()
const mainView = useViewStore()
const slots = usePluginSlotsStore()

/**
 * `/` im Abschnitt Sessions öffnet die Suche mit „Sessions“ (suche/07, Q27), im Bereich
 * Dateien mit „Dateien“ (app-rahmen/63). Der Session-Baum nimmt die Taste an seinen
 * Zeilen schon selbst; der Datei-Baum lässt sie durch.
 */
function slashSearch(event: KeyboardEvent, filter: 'sessions' | 'files'): void {
  const target = event.target instanceof HTMLElement ? event.target : null
  if (event.defaultPrevented || !slashOpensSearch(event, isTypingTarget(target))) return
  event.preventDefault()
  dialogs.openAppSearch(filter)
}
const ProjectMapPanel = defineAsyncComponent(() => import('../project-map/ProjectMapPanel.vue'))
const mapPanel = useTemplateRef('mapPanel')
const sessionTree = useTemplateRef('sessionTree')
const workContexts = useTemplateRef('workContexts')
const fileExplorer = useTemplateRef('fileExplorer')
const workspaceList = useTemplateRef('workspaceList')
const featureList = useTemplateRef('featureList')
const workflowList = useTemplateRef('workflowList')
const settingsOutline = useTemplateRef('settingsOutline')

/** Der gewählte Bereich dieses Ordners, über einen Neustart hinweg (Store `sidebar.ts`). */
const area = computed<RibbonArea>(() => sidebar.areaOf(props.environmentPath))
/**
 * Was die Seitenleiste zeigt: Solange die Seite Einstellungen steht, deren Gliederung
 * (Entscheidung 26), sonst den gewählten Bereich; der bleibt gemerkt und kehrt danach zurück.
 */
const shown = computed<RibbonArea | 'settings'>(() => (mainView.page === 'settings' ? 'settings' : area.value))
/**
 * Das Menü „Filtern“ steht im Abschnitt Sessions des Workspace; verschwindet der (anderer Bereich, Seite
 * Einstellungen, eingeklappt, Schublade zu, Fokusmodus), schließt es, statt versteckt offen
 * zu bleiben und den Fokus zu halten.
 */
const documentFocus = useDocumentFocusStore()
const filters = useSessionFilters()
const sessionsVisible = computed(
  () => shown.value === 'workspace' && !documentFocus.active && (drawer.narrow ? drawer.visible : !sidebar.collapsed)
)
watch(sessionsVisible, (visible) => {
  if (!visible) filters.menuOpen = false
})
/**
 * Die Listen der Bereiche der Erweiterungen, je Bereich; sie bieten `focusList()` (erweiterungen/18), mit „+“ in
 * der Kopfzeile auch `showAddMenu(opener)` und `addMenu` (erweiterungen/30). Reaktiv, weil die Kopfzeile `addMenu`
 * liest; gesetzt nur, wenn sich die Liste ändert.
 */
interface PluginList {
  focusList?: () => void
  showAddMenu?: (opener: HTMLElement) => void
  addMenu?: { open: boolean; id: string }
}
const pluginLists = shallowReactive(new Map<string, PluginList>())
const keepList = (area: string) => (list: unknown) => {
  if (!list) pluginLists.delete(area)
  else if (pluginLists.get(area) !== list) pluginLists.set(area, list as PluginList)
}
/** Je Bereich des Kerns, wie der Fokus in seinen Baum oder seine Liste kommt. */
const focusers: Record<CoreRibbonArea, () => void> = {
  projectMap: () => mapPanel.value?.focusList(),
  workContexts: () => workContexts.value?.focusList(),
  workspace: () => workspaceList.value?.focusList(),
  features: () => featureList.value?.focusList(),
  workflows: () => workflowList.value?.focusList(),
  explorer: () => fileExplorer.value?.focusTree()
}

function collapseAll(): void {
  if (area.value === 'explorer') explorer.collapseAll()
  else if (area.value === 'workspace') sessionTree.value?.collapseAll()
}

/** Strg+Umschalt+A: Ist der Workspace gewählt, deckt sein Session-Baum die Session auf. */
function reveal(sessionId: SessionId): void {
  if (area.value === 'workspace') void sessionTree.value?.reveal(sessionId)
}

/**
 * Der Fokus in den Baum des gewählten Bereichs, etwa beim Öffnen der Schublade; mit
 * `sessions` (Strg+Umschalt+S) in den Session-Baum des Workspace, mit `worktrees` („Gehe zu ›
 * Worktrees“) in die aufgeklappte Gruppe unter Arbeitsstände.
 */
async function focusCurrent(section?: AreaSection): Promise<void> {
  await nextTick()
  if (shown.value === 'settings') settingsOutline.value?.focusList()
  else if (section === 'sessions' && area.value === 'workspace') sessionTree.value?.focusTree()
  else if (section === 'worktrees' && area.value === 'workContexts') await workContexts.value?.focusWorktrees()
  else if (isCoreRibbonArea(area.value)) focusers[area.value]()
  else pluginLists.get(area.value)?.focusList?.()
}

defineExpose({ reveal, focusCurrent })
</script>

<template>
  <div class="side-panel">
    <div
      v-show="shown === 'explorer'"
      id="sidebar-panel-explorer"
      class="area-panel"
      role="region"
      aria-labelledby="sidebar-heading-name-explorer"
      @keydown="slashSearch($event, 'files')"
    >
      <SidebarHeading area="explorer" @collapse="collapseAll" />
      <FileExplorer ref="fileExplorer" :environment-name="environmentName" @open-file="actions.openedFile" />
    </div>
    <div v-show="shown === 'workspace'" class="area-panel workspace-panel">
      <div
        id="sidebar-panel-workspace"
        class="workspace-section"
        role="region"
        aria-labelledby="sidebar-heading-name-workspace"
      >
        <SidebarHeading area="workspace" @add-workspace="workspaceList?.saveNew()" />
        <SidebarWorkspaceList ref="workspaceList" :folder-name="environmentName" />
      </div>
      <div
        id="sidebar-panel-sessions"
        class="sessions-section"
        role="region"
        aria-labelledby="sidebar-heading-name-sessions"
        @keydown="slashSearch($event, 'sessions')"
      >
        <SidebarHeading area="sessions" @collapse="collapseAll" />
        <SessionTree
          ref="sessionTree"
          :current-id="currentId"
          :environment-path="environmentPath"
          @open="actions.open"
          @open-beside="actions.openBeside"
          @open-ticket="actions.openTicket"
          @new-ticket-session="actions.newTicketSession"
          @new-feature-session="actions.newFeatureSession"
          @new-session="actions.newSession"
        />
      </div>
    </div>
    <div
      v-show="shown === 'features'"
      id="sidebar-panel-features"
      class="area-panel"
      role="region"
      aria-labelledby="sidebar-heading-name-features"
    >
      <SidebarHeading area="features" />
      <SidebarFeatureList ref="featureList" />
    </div>
    <div
      v-if="shown === 'projectMap'"
      id="sidebar-panel-projectMap"
      class="area-panel"
      role="region"
      aria-labelledby="sidebar-heading-name-projectMap"
    >
      <SidebarHeading area="projectMap" />
      <ProjectMapPanel ref="mapPanel" :key="environmentPath" :folder="environmentPath" />
    </div>
    <div v-show="shown === 'workContexts'" id="sidebar-panel-workContexts" class="area-panel">
      <WorkContextsPanel ref="workContexts" :shown="shown === 'workContexts'" />
    </div>
    <div
      v-show="shown === 'workflows'"
      id="sidebar-panel-workflows"
      class="area-panel"
      role="region"
      aria-labelledby="sidebar-heading-name-workflows"
    >
      <SidebarHeading area="workflows" />
      <SidebarWorkflowList ref="workflowList" :shown="shown === 'workflows'" />
    </div>
    <div
      v-for="[id, list] in slots.sidebarLists"
      v-show="shown === id"
      :id="`sidebar-panel-${id}`"
      :key="id"
      class="area-panel"
      role="region"
      :aria-labelledby="`sidebar-heading-name-${id}`"
    >
      <SidebarHeading
        :area="id"
        :menu="pluginLists.get(id)?.addMenu"
        @add-in-area="(opener) => pluginLists.get(id)?.showAddMenu?.(opener)"
      />
      <component :is="list" :ref="keepList(id)" />
    </div>
    <div
      v-show="shown === 'settings'"
      id="sidebar-panel-settings"
      class="area-panel"
      role="region"
      aria-labelledby="sidebar-heading-name-settings"
    >
      <SidebarHeading area="settings" />
      <SettingsNavigation ref="settingsOutline" />
    </div>
    <SidebarResizer
      v-if="!drawer.narrow"
      :label="t.sidebar.resizer.label"
      :title="t.sidebar.resizer.title"
      :value-text="t.sidebar.resizer.value"
    />
  </div>
</template>

<style scoped>
.side-panel {
  display: contents;
}

.area-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

/*
 * Workspace: oben die Workspaces mit den Feldern des aktiven, so hoch wie nötig und höchstens
 * zwei Fünftel; darunter der Abschnitt Sessions mit dem Baum im Rest. Beide rollen für sich.
 */
.workspace-section {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  min-height: 0;
  max-height: 40%;
}

.sessions-section {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--line);
}
</style>
