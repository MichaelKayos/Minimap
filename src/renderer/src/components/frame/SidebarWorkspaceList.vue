<script setup lang="ts">
/**
 * Die Liste der Workspaces im Bereich Workspace der Seitenleiste (app-rahmen/70, 93, seit dem
 * Zusammenlegen mit Sessions): die unbenannten Workspace-Tabs, eine ungespeicherte Ansicht und die
 * gespeicherten Ansichten (`frame/sidebar-workspace-rows.ts`); was als Tab offen ist, sagt „offen“.
 * Ein Klick oder Enter öffnet den Workspace als Tab oder bringt seinen Tab nach vorn, wie im
 * Umschalter. Unter dem aktuellen stehen eingerückt die Felder seiner Anordnung, auch wenn sie
 * gerade hinter dem Raster oder einem Board behalten ist: Eine
 * Session mit Titel und Statuswort in seiner Farbe, eine Datei mit ihrem Namen; ein Klick
 * macht das Feld aktiv und zeigt die Anordnung (`useSidebarActions().activatePane`). Eine
 * gespeicherte Ansicht hat ein Kontextmenü mit Umbenennen, Duplizieren und Löschen, die
 * ungespeicherte eines mit Löschen.
 */
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useWorkspacePickerActions } from '../../composables/use-workspace-picker-actions'
import { toStored } from '../../frame/layout-memory'
import { layoutOf } from '../../frame/view-reducer'
import { paneRows } from '../../frame/sidebar-lists'
import { workspaceRows, workspaceTarget } from '../../frame/sidebar-workspace-rows'
import type { WorkspaceMenuEntry } from '../../frame/workspace-switcher'
import { titleOf } from '../../sessions/status'
import { useNoticesStore } from '../../stores/notices'
import { useSessionsStore } from '../../stores/sessions'
import { useShellsStore } from '../../stores/shells'
import { useViewTabsStore } from '../../stores/view-tabs'
import { useViewPanesStore } from '../../stores/view-panes'
import { useWorkspaceLibraryStore } from '../../stores/workspace-library'
import { shellStateWord } from '../../terminal/shell-facts'
import ContextMenu from '../ui/ContextMenu.vue'
import WorkspaceNameDialog from './WorkspaceNameDialog.vue'
import SidebarPlaceList from './SidebarPlaceList.vue'

defineProps<{ folderName: string }>()

const t = useMessages()
const viewPanes = useViewPanesStore()
const viewTabs = useViewTabsStore()
const sessions = useSessionsStore()
const shells = useShellsStore()
const library = useWorkspaceLibraryStore()
const notices = useNoticesStore()
const actions = useSidebarActions()
const picker = useWorkspacePickerActions(() => {})
const list = useTemplateRef('list')

const panes = computed(() =>
  paneRows(
    viewPanes.arrangementPanes,
    {
      session: (id) => {
        const session = sessions.sessions?.find((candidate) => candidate.id === id)
        return { title: titleOf(session), status: session?.status }
      },
      shell: (id) => ({
        title: shells.titleOf(id),
        status: shellStateWord(shells.byId(id) ?? { state: 'ended' }, t.value.environment.shell)
      }),
      worktree: (path) => t.value.workflow.board.inWorktreeLabel(worktreeName(path))
    },
    { status: t.value.status.session, empty: t.value.environment.pane.empty }
  )
)

const rows = computed(() =>
  workspaceRows(
    {
      draft: library.draft,
      views: library.views,
      tabs: viewTabs.tabList.flatMap(({ id, kind, workspaceId, number }) =>
        kind === 'workspace' ? [{ id, workspaceId, title: t.value.tabs.workspace(number ?? 1) }] : []
      ),
      currentTab: viewTabs.arrangementTab?.id,
      shown: viewTabs.arrangementTab !== undefined && viewTabs.arrangementTab === viewTabs.frontTab,
      panes: panes.value
    },
    { unsaved: t.value.sidebar.lists.unsaved, open: t.value.workspace.open, count: t.value.workspace.count }
  )
)
/** Der Name des aktuellen Workspace: aus der Bibliothek oder der Titel des unbenannten Tabs. */
const currentName = computed(() => library.activeName ?? t.value.tabs.workspace(viewTabs.arrangementTab?.number ?? 1))

/** Öffnet den Workspace als Tab, zeigt den unbenannten Tab oder macht das Feld aktiv; solange die Bibliothek arbeitet, keinen Workspace. */
function open(key: string): void {
  const target = workspaceTarget(key)
  if (target?.kind === 'pane') void actions.activatePane(target.id)
  else if (target?.kind === 'tab') void viewTabs.showTab(target.id)
  else if (target && library.ready && !library.pending) void picker.select(target.id)
}

interface Menu {
  entry: WorkspaceMenuEntry
  opener: HTMLElement
  x: number
  y: number
}
const menu = shallowRef<Menu>()

/** Der Eintrag zur Zeile mit Menü: eine gespeicherte oder die ungespeicherte Ansicht. */
function menuEntry(key: string): WorkspaceMenuEntry | undefined {
  const target = workspaceTarget(key)
  if (target?.kind !== 'workspace') return undefined
  const draft = library.draft
  if (draft?.id === target.id) return { id: draft.id, name: draft.name, kind: 'draft' }
  const saved = library.views.find(({ id }) => id === target.id)
  return saved && { id: saved.id, name: saved.name, kind: 'view' }
}

/** Ein unbenannter Tab hat hier kein Menü (das hat sein Tab); eine Ansicht, gespeichert oder nicht, eines. */
function showMenu(key: string, opener: HTMLElement): void {
  const entry = menuEntry(key)
  if (!entry || library.pending || !library.ready) return
  const box = opener.getBoundingClientRect()
  menu.value = { entry, opener, x: box.left, y: box.bottom }
}

/** Esc gibt den Fokus an die Zeile zurück; eine gewählte Aktion öffnet ihren Dialog. */
function closeMenu(restoreFocus: boolean): void {
  const opener = menu.value?.opener
  menu.value = undefined
  if (restoreFocus && opener?.isConnected) opener.focus()
}

const menuItems = computed(() => {
  const entry = menu.value?.entry
  if (!entry) return []
  return picker.entryMenu(entry)
})

/** Ein Fehler beim Wechseln oder Löschen erscheint als Hinweis; im Namensdialog steht er dort. */
watch(picker.error, (error) => {
  if (error && !picker.name.value) notices.showNotice(error)
})

/** „Neuer Workspace …“ in der Kopfzeile: den vorderen Workspace-Tab unter neuem Namen speichern; danach gehört er dazu. */
function saveNew(): void {
  const tab = viewTabs.arrangementTab
  const layout = tab && layoutOf(tab.view)
  if (tab && layout && library.ready && !library.pending)
    picker.askName('view', undefined, toStored(layout, true), tab.id)
}

defineExpose({ focusList: () => list.value?.focusList(), saveNew })
</script>

<template>
  <SidebarPlaceList
    ref="list"
    class="workspace-list"
    :rows="rows"
    :label="t.sidebar.lists.workspaces"
    :empty="t.sidebar.lists.noPanes"
    @open="open"
    @menu="showMenu"
  />
  <ContextMenu
    v-if="menu"
    :items="menuItems"
    :x="menu.x"
    :y="menu.y"
    :label="t.workspace.actions(menu.entry.name)"
    @close="closeMenu"
  />
  <WorkspaceNameDialog
    v-if="picker.name.value"
    :request="picker.name.value"
    :source-name="currentName"
    :folder-name="folderName"
    :busy="library.pending"
    :error="picker.error.value"
    @close="picker.cancel"
    @save="picker.submit"
  />
</template>
