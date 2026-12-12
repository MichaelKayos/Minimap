<script setup lang="ts">
/**
 * ⋯ in der Kopfzeile eines Feldes (app-rahmen/38, Plan „Kopfzeile eines
 * Feldes“): öffnet die Aktionen des Feldes als Menü in der Oberfläche
 * (`ContextMenu.vue`). Jedes Feld hat das Raster-Popup, Rechts teilen, Unten
 * teilen. „Feld schließen“ steht bei Teilung und in Shell-Feldern zur Verfügung;
 * „Terminal schließen“ und „Beenden“ stehen am Ende. Die Einträge kommen aus dem Register
 * (`paneMenuCommands`, technik/140). Schließt das Menü mit Esc oder Tab, kommt
 * der Fokus zurück an ⋯.
 */
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { menuEntries } from '../../../../shared/commands'
import { paneMenuCommands, type PaneMenuState } from '../../../../shared/pane-menu-commands'
import type { PaneId } from '../../../../shared/pane'
import { renameBlock, type Session } from '../../../../shared/session'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { toMenuItems } from '../../menus/menu-items'
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useNoticesStore } from '../../stores/notices'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import { useSessionMenuStore } from '../../stores/session-menu'
import { useShellsStore } from '../../stores/shells'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import { shellOf } from '../../frame/main-view'
import AppIcon from '../ui/AppIcon.vue'
import ContextMenu from '../ui/ContextMenu.vue'
import MovePaneDialog from './MovePaneDialog.vue'

const props = withDefaults(
  defineProps<{
    /** Das Feld; ohne (die Kopfzeile außerhalb der Anordnung) nur die Einträge der Session. */
    pane?: PaneId | undefined
    /** Die Session im Feld: Umbenennen und, mit `stoppable`, Beenden. */
    session?: Session | undefined
    stoppable?: boolean
    /** Mit „Eine Session daneben öffnen“; nicht im leeren Feld. */
    popup?: boolean
  }>(),
  { pane: undefined, session: undefined, stoppable: false, popup: true }
)
const view = useViewStore()
const drag = useDragStore()
const terminals = useTerminalsStore()
const dialogs = useDialogsStore()
const notices = useNoticesStore()
const sessionMenu = useSessionMenuStore()
const shells = useShellsStore()
const sidebar = useRightSidebarStore()
const t = useMessages()
const button = useTemplateRef('button')
const at = ref<{ x: number; y: number }>()
const moving = ref<PaneId>()

const items = computed(() => {
  const { pane, session, popup } = props
  const shell = shellOf(view.contentOf(pane))
  const state: PaneMenuState = {
    locked: view.isPaneLocked(pane),
    fixed: !!view.layout?.fixed,
    occupied: !!view.contentOf(pane),
    inPane: pane !== undefined,
    session: !!session,
    shell: shell !== undefined,
    canMoveToSidebar:
      pane !== undefined &&
      (shell !== undefined ? sidebar.canMoveShell(shell) : !!session && sidebar.canMoveSession(session)),
    renameBlocked: session && renameBlock(session, t.value),
    stoppable: !!session && props.stoppable,
    stopping: !!session && notices.pendingStops.has(session.id),
    popup,
    closable: view.isSplit,
    maximized: view.maximized === pane
  }
  return toMenuItems(menuEntries(paneMenuCommands, t.value, state, api.host.id), {
    'pane-rename': () => {
      if (shell !== undefined) dialogs.show({ kind: 'rename-shell', shellId: shell })
      else if (session) dialogs.openRename(session)
    },
    'pane-stop': () => session && void sessionMenu.stop(session),
    'pane-beside': () => pane !== undefined && drag.openPicker(pane),
    'pane-right-sidebar': () => {
      if (shell !== undefined) sidebar.showShell(shell)
      else if (session) void sidebar.showSession(session)
    },
    'pane-split-right': () => view.splitPane('right', pane),
    'pane-split-down': () => view.splitPane('bottom', pane),
    'pane-move': () => (moving.value = pane),
    'pane-balance': () => view.balancePanes(),
    'pane-maximize': () => view.toggleMaximized(pane),
    'pane-close': () => pane !== undefined && void terminals.closePane(pane),
    'pane-free-layout': () => void view.navigate({ type: 'free-layout' }),
    'pane-lock': () => pane !== undefined && view.setPaneLocked(pane, !state.locked),
    'pane-close-shell': () => shell !== undefined && void shells.close(shell)
  })
})

/** Schon offen: bleibt, wie es ist. Ein Klick daneben (auch auf ⋯) hat es sonst schon geschlossen. */
function open(): void {
  if (at.value) return
  const box = button.value?.getBoundingClientRect()
  at.value = box ? { x: box.right - 200, y: box.bottom + 4 } : { x: 0, y: 0 }
}

function close(restoreFocus: boolean): void {
  at.value = undefined
  if (restoreFocus) button.value?.focus({ preventScroll: true })
}

function closeMove(): void {
  moving.value = undefined
  // Nach dem Verschieben steht derselbe Knopf an seiner neuen Stelle.
  void nextTick(() => button.value?.focus({ preventScroll: true }))
}

function openAt(event: MouseEvent): void {
  event.preventDefault()
  at.value = { x: event.clientX, y: event.clientY }
}

defineExpose({ openAt })
</script>

<template>
  <button
    ref="button"
    type="button"
    class="button quiet square pane-more"
    :title="t.environment.pane.more"
    :aria-label="t.environment.pane.more"
    aria-haspopup="menu"
    :aria-expanded="!!at"
    @click="open"
  >
    <AppIcon name="more" />
  </button>
  <Teleport v-if="at" to="body">
    <ContextMenu :items="items" :x="at.x" :y="at.y" :label="t.environment.pane.menu" @close="close" />
  </Teleport>
  <Teleport v-if="moving !== undefined" to="body">
    <MovePaneDialog :pane="moving" @close="closeMove" />
  </Teleport>
</template>
