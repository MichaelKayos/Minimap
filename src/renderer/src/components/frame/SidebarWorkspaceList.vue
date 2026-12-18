<script setup lang="ts">
/**
 * Die Liste der Workspaces im Bereich Workspace der Seitenleiste (app-rahmen/70, seit dem
 * Zusammenlegen mit Sessions): die Arbeitsanordnung, eine ungespeicherte Ansicht und die
 * gespeicherten Ansichten (`frame/sidebar-workspace-rows.ts`). Ein Klick oder Enter wechselt
 * in den Workspace wie im Umschalter. Unter dem aktiven stehen eingerückt die Felder seiner
 * Anordnung, auch wenn sie gerade hinter dem Raster oder einem Board behalten ist: Eine
 * Session mit Titel und Statuswort in seiner Farbe, eine Datei mit ihrem Namen; ein Klick
 * macht das Feld aktiv und zeigt die Anordnung (`useSidebarActions().activatePane`). Eine
 * gespeicherte Ansicht hat ein Kontextmenü mit Umbenennen, Duplizieren und Löschen.
 */
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useWorkspacePickerActions } from '../../composables/use-workspace-picker-actions'
import { toStored } from '../../frame/layout-memory'
import { paneRows } from '../../frame/sidebar-lists'
import { workspaceRows, workspaceTarget } from '../../frame/sidebar-workspace-rows'
import { titleOf } from '../../sessions/status'
import { useNoticesStore } from '../../stores/notices'
import { useSessionsStore } from '../../stores/sessions'
import { useShellsStore } from '../../stores/shells'
import { useViewStore } from '../../stores/view'
import { useWorkspaceLibraryStore } from '../../stores/workspace-library'
import { shellStateWord } from '../../terminal/shell-facts'
import ContextMenu from '../ui/ContextMenu.vue'
import WorkspaceNameDialog from './WorkspaceNameDialog.vue'
import SidebarPlaceList from './SidebarPlaceList.vue'

defineProps<{ folderName: string }>()

const t = useMessages()
const view = useViewStore()
const sessions = useSessionsStore()
const shells = useShellsStore()
const library = useWorkspaceLibraryStore()
const notices = useNoticesStore()
const actions = useSidebarActions()
const picker = useWorkspacePickerActions(() => {})
const list = useTemplateRef('list')

const panes = computed(() =>
  paneRows(
    view.arrangementPanes,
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
      activeId: library.activeId,
      shown: view.view.kind === 'open',
      panes: panes.value
    },
    { current: t.value.workspace.current, unsaved: t.value.sidebar.lists.unsaved, count: t.value.workspace.count }
  )
)

/** Wechselt in den Workspace oder macht das Feld aktiv; solange die Bibliothek arbeitet, nichts. */
function open(key: string): void {
  const target = workspaceTarget(key)
  if (target?.kind === 'pane') void actions.activatePane(target.id)
  else if (target && library.ready && !library.pending) void picker.select(target.id)
}

interface Menu {
  entry: { id: string; name: string; kind: 'view' }
  opener: HTMLElement
  x: number
  y: number
}
const menu = shallowRef<Menu>()

/** Nur eine gespeicherte Ansicht hat ein Menü; die Arbeitsanordnung und der Entwurf nicht. */
function showMenu(key: string, opener: HTMLElement): void {
  const target = workspaceTarget(key)
  const entry = target?.kind === 'workspace' && library.views.find(({ id }) => id === target.id)
  if (!entry || library.pending || !library.ready) return
  const box = opener.getBoundingClientRect()
  menu.value = { entry: { id: entry.id, name: entry.name, kind: 'view' }, opener, x: box.left, y: box.bottom }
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

/** „Neuer Workspace …“ in der Kopfzeile: die aktuelle Anordnung unter neuem Namen speichern; danach ist sie aktiv. */
function saveNew(): void {
  if (view.arrangement && library.ready && !library.pending)
    picker.askName('view', undefined, toStored(view.arrangement, true))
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
    :source-name="library.activeName ?? t.workspace.current"
    :folder-name="folderName"
    :busy="library.pending"
    :error="picker.error.value"
    @close="picker.cancel"
    @save="picker.submit"
  />
</template>
