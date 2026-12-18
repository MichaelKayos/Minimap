<script setup lang="ts">
/**
 * Die Seitenleiste (sessions/42, app-rahmen/31, app-rahmen/65): der Inhalt des Bereichs,
 * den das Ribbon (AppRibbon.vue) gewählt hat. Workspace zeigt oben seine Workspaces
 * (`SidebarWorkspaceList.vue`) und darunter den Abschnitt Sessions mit dem Session-Baum,
 * seit die beiden Bereiche zusammengelegt sind; der Name „Sessions“ führt zum Raster „Alle
 * Sessions“. Dateien zeigt den Explorer, Worktrees und Studio ihre Listen (WorktreeList.vue,
 * StudioPanel.vue). Feature Backlog, Inbox und Workflows zeigen ihre Seite im Hauptbereich und
 * hier ihre Einträge (`SidebarFeatureList.vue`, app-rahmen/70;
 * `SidebarInboxList.vue`, `SidebarWorkflowList.vue`, app-rahmen/71). Jeder Bereich beginnt mit seiner
 * Kopfzeile (`SidebarHeading.vue`, app-rahmen/66): Name und Aktionen; die Region heißt
 * nach ihr. Solange die Seite Einstellungen steht, zeigt sie deren Gliederung
 * (`SettingsOutline.vue`, app-rahmen/75). Was Baum und Explorer auslösen, führt sie selbst aus
 * (`use-sidebar-actions.ts`, app-rahmen/51). Am rechten Rand lässt sich die Breite
 * ändern, außer im schmalen Fenster: Dort ist sie eine Schublade. `/` öffnet im Session-Baum
 * die Suche mit „Sessions“, in Dateien mit „Dateien“ (suche/07, app-rahmen/63).
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import type { RibbonArea } from '../../../../shared/ribbon-areas'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { isTypingTarget } from '../../util/typing-target'
import { slashOpensSearch } from '../../search/app-search-keys'
import { useDialogsStore } from '../../stores/dialogs'
import { useDrawerStore } from '../../stores/drawer'
import { useDocumentFocusStore } from '../../stores/document-focus'
import { useExplorerStore } from '../../stores/explorer'
import { useSessionFilters } from '../../stores/session-filters'
import { useSidebarStore } from '../../stores/sidebar'
import { useViewStore } from '../../stores/view'
import AppIcon from '../ui/AppIcon.vue'
import FileExplorer from '../explorer/FileExplorer.vue'
import SessionTree from '../sessions/SessionTree.vue'
import WorktreeList from '../sessions/WorktreeList.vue'
import SettingsOutline from '../settings/SettingsOutline.vue'
import StudioPanel from '../studio/StudioPanel.vue'
import SidebarFeatureList from './SidebarFeatureList.vue'
import SidebarHeading from './SidebarHeading.vue'
import SidebarInboxList from './SidebarInboxList.vue'
import SidebarResizer from './SidebarResizer.vue'
import SidebarWorkflowList from './SidebarWorkflowList.vue'
import SidebarWorkspaceList from './SidebarWorkspaceList.vue'
import type { SessionId } from '../../../../shared/brands'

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
const sessionTree = useTemplateRef('sessionTree')
const worktreeList = useTemplateRef('worktreeList')
const studioPanel = useTemplateRef('studioPanel')
const fileExplorer = useTemplateRef('fileExplorer')
const workspaceList = useTemplateRef('workspaceList')
const featureList = useTemplateRef('featureList')
const inboxList = useTemplateRef('inboxList')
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
/** Je Bereich, wie der Fokus in seinen Baum oder seine Liste kommt. */
const focusers: Record<RibbonArea, () => void> = {
  worktrees: () => worktreeList.value?.focusList(),
  studio: () => studioPanel.value?.focusList(),
  workspace: () => workspaceList.value?.focusList(),
  features: () => featureList.value?.focusList(),
  inbox: () => inboxList.value?.focusList(),
  workflows: () => workflowList.value?.focusList(),
  explorer: () => fileExplorer.value?.focusTree()
}

/** Das Plus im Studio öffnet das Menü der Liste (`StudioPanel.vue`). */
function addPrototype(opener: HTMLElement): void {
  studioPanel.value?.showAddMenu(opener)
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
 * `sessions` (Strg+Umschalt+S) in den Session-Baum des Workspace.
 */
async function focusCurrent(section?: 'sessions'): Promise<void> {
  await nextTick()
  if (shown.value === 'settings') settingsOutline.value?.focusList()
  else if (section === 'sessions' && area.value === 'workspace') sessionTree.value?.focusTree()
  else focusers[area.value]()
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
      <button
        type="button"
        class="button quiet dashboard-link"
        :aria-current="mainView.page === 'dashboard' ? 'page' : undefined"
        @click="actions.dashboard()"
      >
        <AppIcon name="app" />{{ t.dashboard.name }}
      </button>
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
      v-show="shown === 'worktrees'"
      id="sidebar-panel-worktrees"
      class="area-panel"
      role="region"
      aria-labelledby="sidebar-heading-name-worktrees"
    >
      <SidebarHeading area="worktrees" />
      <WorktreeList ref="worktreeList" @open-worktree="actions.openWorktree" @open-session="actions.open" />
    </div>
    <div
      v-show="shown === 'studio'"
      id="sidebar-panel-studio"
      class="area-panel"
      role="region"
      aria-labelledby="sidebar-heading-name-studio"
    >
      <SidebarHeading area="studio" :menu="studioPanel?.addMenu" @add-prototype="addPrototype" />
      <StudioPanel ref="studioPanel" />
    </div>
    <div
      v-show="shown === 'inbox'"
      id="sidebar-panel-inbox"
      class="area-panel"
      role="region"
      aria-labelledby="sidebar-heading-name-inbox"
    >
      <SidebarHeading area="inbox" />
      <SidebarInboxList ref="inboxList" />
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
      v-show="shown === 'settings'"
      id="sidebar-panel-settings"
      class="area-panel"
      role="region"
      aria-labelledby="sidebar-heading-name-settings"
    >
      <SidebarHeading area="settings" />
      <SettingsOutline ref="settingsOutline" />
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
.dashboard-link {
  margin: 4px 8px;
  justify-content: flex-start;
}
.dashboard-link[aria-current] {
  background: var(--selected);
  color: var(--accent);
}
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
