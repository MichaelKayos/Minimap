<script setup lang="ts">
/**
 * Die Gruppe eines Boards aus der Übersicht (whiteboards/04, Spec Entscheidung 14; Clickdummy
 * „Name und Gruppe“): Das Kontextmenü einer Kachel öffnet am Mauszeiger, über die Tastatur an
 * der Kachel, und führt zum Dialog, der das Board einer Gruppe oder „Ohne Gruppe“ zuordnet. Die
 * Datei des Boards bleibt, wie sie ist. Dazu Anheften oder Loslösen und „Nach vorne“/„Nach hinten“
 * im eigenen Abschnitt der gezeigten Ansicht: dieselbe Reihenfolge wie beim Ziehen (whiteboards/05).
 * Weitere Einträge des Kachelmenüs folgen in whiteboards/10.
 */
import { computed, shallowRef } from 'vue'
import type { WhiteboardLibrary } from '../../../../shared/contract/whiteboard-library'
import { menuEntries } from '../../../../shared/commands'
import { whiteboardTileCommands } from '../../../../shared/whiteboards/group-commands'
import { whiteboardSaveTemplateCommands } from '../../../../shared/whiteboards/template-commands'
import { whiteboardTransferCommands } from '../../../../shared/whiteboards/transfer-commands'
import { otherScope } from '../../../../shared/whiteboards/transfer'
import { useWhiteboardTransfer } from '../../composables/use-whiteboard-transfer'
import WhiteboardTransferDialog from './WhiteboardTransferDialog.vue'
import { useWhiteboardTemplates } from '../../composables/use-whiteboard-templates'
import WhiteboardTemplateDialog from './WhiteboardTemplateDialog.vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useWhiteboardGroups } from '../../composables/use-whiteboard-groups'
import { useWhiteboardPriority } from '../../composables/use-whiteboard-priority'
import { toMenuItems } from '../../menus/menu-items'
import { useWhiteboardScopeStore } from '../../stores/whiteboard-scope'
import ContextMenu from '../ui/ContextMenu.vue'
import WhiteboardGroupDialog from './WhiteboardGroupDialog.vue'

type Board = WhiteboardLibrary['boards'][number]

const t = useMessages()
// Zuordnen wechselt keine Ansicht: Die Kachel bleibt, wo sie ist, oder verlässt die Gruppe.
const grouping = useWhiteboardGroups(() => {})
const priority = useWhiteboardPriority()
/** „Als Vorlage sichern …“ (whiteboard-vorlagen/01). */
const templates = useWhiteboardTemplates()
const scope = useWhiteboardScopeStore()
/** „Nach … kopieren“ und „Nach … verschieben“ (whiteboards/07). */
const transfer = useWhiteboardTransfer()

interface Menu {
  board: Board
  opener: HTMLElement | undefined
  x: number
  y: number
}
const menu = shallowRef<Menu>()

/** Öffnet das Menü am Mauszeiger; ohne Mausposition (Kontextmenütaste) an der Kachel. */
function showMenu(board: Board, event: MouseEvent): void {
  const opener = event.target instanceof HTMLElement ? event.target : undefined
  const box = opener?.getBoundingClientRect()
  const byKey = event.clientX === 0 && event.clientY === 0 && box
  menu.value = { board, opener, x: byKey ? box.left : event.clientX, y: byKey ? box.bottom : event.clientY }
}

function closeMenu(restoreFocus: boolean): void {
  const opener = menu.value?.opener
  menu.value = undefined
  if (restoreFocus && opener?.isConnected) opener.focus()
}

const menuItems = computed(() => {
  const board = menu.value?.board
  if (!board) return []
  const state = {
    pinned: priority.isPinned(board.id),
    forward: priority.neighbourOf(board.id, -1) !== undefined,
    backward: priority.neighbourOf(board.id, 1) !== undefined
  }
  const saving = toMenuItems(menuEntries(whiteboardSaveTemplateCommands, t.value, undefined, api.host.id), {
    'whiteboard-tile-save-template': () => templates.askSave(board)
  }).map((item) => ({ ...item, separated: true }))
  const tile = toMenuItems(menuEntries(whiteboardTileCommands, t.value, state, api.host.id), {
    'whiteboard-tile-pin': () => void priority.toggle(board.id),
    'whiteboard-tile-group': () => grouping.askAssign(board),
    'whiteboard-tile-forward': () => priority.step(board.id, -1),
    'whiteboard-tile-backward': () => priority.step(board.id, 1)
  })
  const transferring = toMenuItems(
    menuEntries(whiteboardTransferCommands, t.value, { target: otherScope(scope.scope) }, api.host.id),
    {
      'whiteboard-tile-copy-to': () => transfer.askCopy(board),
      'whiteboard-tile-move-to': () => transfer.askMove(board)
    }
  ).map((item, index) => (index === 0 ? { ...item, separated: true } : item))
  return [...tile, ...saving, ...transferring]
})

defineExpose({ showMenu })
</script>

<template>
  <ContextMenu
    v-if="menu"
    :items="menuItems"
    :x="menu.x"
    :y="menu.y"
    :label="t.whiteboards.grouping.actions(menu.board.name)"
    @close="closeMenu"
  />
  <WhiteboardGroupDialog
    v-if="grouping.request.value"
    :request="grouping.request.value"
    :choices="grouping.choices.value"
    :busy="grouping.busy.value"
    :error="grouping.error.value"
    @close="grouping.cancel"
    @save="(name, target) => void grouping.submit(name, target)"
  />
  <WhiteboardTemplateDialog
    v-if="templates.request.value"
    :request="templates.request.value"
    :scope="scope.scope"
    :templates="templates.templates.value"
    :preview="templates.preview.value"
    :checking="templates.checking.value"
    :busy="templates.busy.value"
    :error="templates.error.value"
    @close="templates.cancel"
    @submit="(name) => void templates.submit(name)"
  />
  <WhiteboardTransferDialog
    v-if="transfer.request.value"
    :request="transfer.request.value"
    :preview="transfer.preview.value"
    :choices="transfer.choices.value"
    :target-paths="transfer.targetPaths.value"
    :target-folder="transfer.targetFolder.value"
    :checking="transfer.checking.value"
    :busy="transfer.busy.value"
    :error="transfer.error.value"
    @close="transfer.cancel"
    @submit="(name, group) => void transfer.submit(name, group)"
  />
</template>
