<script setup lang="ts">
import type { SessionId } from '../../../../shared/brands'
import { useDrawerStore } from '../../stores/drawer'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import { useShellsStore } from '../../stores/shells'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import ShellTerminal from '../terminal/ShellTerminal.vue'
import TerminalPane from '../terminal/TerminalPane.vue'

const props = defineProps<{
  tileSlots: ReadonlyMap<string, HTMLElement>
  shellSlots: ReadonlyMap<string, HTMLElement>
  paneStages: ReadonlyMap<string, HTMLElement>
  sidebarStage: HTMLElement | null | undefined
}>()
const terminals = useTerminalsStore()
const shells = useShellsStore()
const view = useViewStore()
const sidebar = useRightSidebarStore()
const drawer = useDrawerStore()

function targetOf(id: SessionId): HTMLElement | undefined {
  if (sidebar.terminalId === id) return props.sidebarStage ?? undefined
  const pane = view.paneOfTerminal(id)
  return pane === undefined ? props.tileSlots.get(id) : props.paneStages.get(pane)
}

function shellTargetOf(id: string): HTMLElement | undefined {
  if (sidebar.shellId === id) return props.sidebarStage ?? undefined
  const pane = shells.paneOf(id)
  return pane === undefined ? props.shellSlots.get(id) : props.paneStages.get(pane)
}
</script>

<template>
  <!-- Dasselbe Terminal zieht zwischen Kachel, Feld und Seitenleiste um. -->
  <div class="parking" inert>
    <TerminalPane
      v-for="id in terminals.openIds"
      :key="`${id}#${terminals.attempts.get(id) ?? 0}`"
      :session-id="id"
      :fullscreen="view.paneOfTerminal(id) !== undefined || sidebar.terminalId === id"
      :sidebar-active="sidebar.terminalId === id ? drawer.rightExpanded : undefined"
      :target="targetOf(id)"
    />
    <ShellTerminal
      v-for="shell in shells.shells"
      :key="`shell:${shell.id}`"
      :shell-id="shell.id"
      :fullscreen="shells.paneOf(shell.id) !== undefined || sidebar.shellId === shell.id"
      :sidebar-active="sidebar.shellId === shell.id ? drawer.rightExpanded : undefined"
      :target="shellTargetOf(shell.id)"
    />
  </div>
</template>

<style scoped>
.parking {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
  visibility: hidden;
}
</style>
