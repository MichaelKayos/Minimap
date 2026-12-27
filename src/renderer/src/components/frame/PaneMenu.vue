<script setup lang="ts">
/**
 * ⋯ in der Kopfzeile eines Feldes (app-rahmen/38, Plan „Kopfzeile eines
 * Feldes“): öffnet die Aktionen des Feldes als Menü in der Oberfläche
 * (`ContextMenu.vue`). Jedes Feld hat das Raster-Popup, Rechts teilen, Unten
 * teilen. „Feld schließen“ steht bei Teilung und in Shell-Feldern zur Verfügung;
 * „Terminal schließen“ und „Beenden“ stehen am Ende. Die Einträge kommen aus dem Register
 * (`paneMenuCommands`, user-interface/05). Schließt das Menü mit Esc oder Tab, kommt
 * der Fokus zurück an ⋯. Bei einer Agenten-Session (`native`) stehen ihre Aktionen und
 * Beenden darin; was sie tun, entscheidet die Kopfzeile (`native`, native-agent-sessions/80).
 */
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { menuEntries } from '../../../../shared/commands'
import {
  paneMenuCommands,
  type NativePaneCommand,
  type NativePaneMenu,
  type PaneMenuState
} from '../../../../shared/pane-menu-commands'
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
import { useViewTabsStore } from '../../stores/view-tabs'
import { useViewPanesStore } from '../../stores/view-panes'
import { shellOf } from '../../frame/main-view'
import AppIcon from '../ui/AppIcon.vue'
import ContextMenu from '../ui/ContextMenu.vue'
import MovePaneDialog from './MovePaneDialog.vue'
import MoveToTabMenu from './MoveToTabMenu.vue'

const props = withDefaults(
  defineProps<{
    /** Das Feld; ohne (die Kopfzeile außerhalb der Anordnung) nur die Einträge der Session. */
    pane?: PaneId | undefined
    /** Die Session im Feld: Umbenennen und, mit `stoppable`, Beenden. */
    session?: Session | undefined
    stoppable?: boolean
    /** Mit „Eine Session daneben öffnen“; nicht im leeren Feld. */
    popup?: boolean
    /** Im Dokument unterscheidet das Feldsymbol dieses Menü vom Dateimenü. */
    icon?: 'more' | 'panel'
    /** Eine Agenten-Session: ihre Aktionen und Beenden; gewählt kommt `native`. */
    native?: NativePaneMenu | undefined
  }>(),
  { pane: undefined, session: undefined, stoppable: false, popup: true, icon: 'more', native: undefined }
)
const emit = defineEmits<{ native: [command: NativePaneCommand, trigger: HTMLElement | null] }>()
const view = useViewStore()
const viewPanes = useViewPanesStore()
const viewTabs = useViewTabsStore()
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
/** Das Feld, für das „In Tab verschieben …“ seine Ziele zeigt (app-rahmen/100). */
const tabMoving = ref<PaneId>()

const items = computed(() => {
  const { pane, session, popup } = props
  const shell = shellOf(view.contentOf(pane))
  const state: PaneMenuState = {
    locked: viewPanes.isPaneLocked(pane),
    inPane: pane !== undefined,
    session: !!session,
    shell: shell !== undefined,
    movableToTab: viewTabs.canMoveToTab(pane),
    canMoveToSidebar:
      pane !== undefined &&
      (shell !== undefined ? sidebar.canMoveShell(shell) : !!session && sidebar.canMoveSession(session)),
    renameBlocked: session && renameBlock(session, t.value),
    stoppable: !!session && props.stoppable,
    stopping: !!session && notices.pendingStops.has(session.id),
    popup,
    closable: viewPanes.canClosePane(pane),
    maximized: viewPanes.maximized === pane,
    native: props.native
  }
  const native = (command: NativePaneCommand) => () => emit('native', command, button.value)
  return toMenuItems(menuEntries(paneMenuCommands, t.value, state, api.host.id), {
    'pane-rename': () => {
      if (shell !== undefined) dialogs.show({ kind: 'rename-shell', shellId: shell })
      else if (session) dialogs.openRename(session)
    },
    'pane-stop': () => session && void sessionMenu.stop(session),
    'pane-native-preview': native('preview'),
    'pane-native-handoff': native('handoff'),
    'pane-native-excerpts': native('excerpts'),
    'pane-native-team': native('team'),
    'pane-native-automation': native('automation'),
    'pane-native-changes': native('changes'),
    'pane-native-terminal': native('terminal'),
    'pane-native-plan': native('plan'),
    'pane-native-close': native('close'),
    'pane-native-archive': native('archive'),
    'pane-native-unarchive': native('unarchive'),
    'pane-native-delete-history': native('delete-history'),
    'pane-beside': () => pane !== undefined && drag.openPicker(pane),
    'pane-right-sidebar': () => {
      if (shell !== undefined) sidebar.showShell(shell)
      else if (session) void sidebar.showSession(session)
    },
    'pane-split-right': () => viewPanes.splitPane('right', pane),
    'pane-split-down': () => viewPanes.splitPane('bottom', pane),
    'pane-move': () => (moving.value = pane),
    'pane-move-tab': () => (tabMoving.value = pane),
    'pane-balance': () => viewPanes.balancePanes(),
    'pane-maximize': () => viewPanes.toggleMaximized(pane),
    'pane-close': () => pane !== undefined && void terminals.closePane(pane),
    'pane-lock': () => pane !== undefined && viewPanes.setPaneLocked(pane, !state.locked),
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
    <AppIcon :name="icon" />
  </button>
  <Teleport v-if="at" to="body">
    <ContextMenu :items="items" :x="at.x" :y="at.y" :label="t.environment.pane.menu" @close="close" />
  </Teleport>
  <MoveToTabMenu v-if="tabMoving !== undefined" :pane="tabMoving" :anchor="button" @close="tabMoving = undefined" />
  <Teleport v-if="moving !== undefined" to="body">
    <MovePaneDialog :pane="moving" @close="closeMove" />
  </Teleport>
</template>
