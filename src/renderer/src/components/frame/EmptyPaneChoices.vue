<script setup lang="ts">
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useNewSessionStore } from '../../stores/new-session'
import { useShellsStore } from '../../stores/shells'
import { useViewStore } from '../../stores/view'
import { useViewPanesStore } from '../../stores/view-panes'

const props = defineProps<{ pane: PaneId }>()
const mainView = useViewStore()
const mainViewPanes = useViewPanesStore()
const drag = useDragStore()
const dialogs = useDialogsStore()
const newSessions = useNewSessionStore()
const shells = useShellsStore()
const t = useMessages()

function chooseSession(): void {
  mainViewPanes.activate(props.pane)
  drag.openPicker(props.pane, 'into')
}

function chooseFile(): void {
  mainViewPanes.activate(props.pane)
  dialogs.openAppSearch('files', { pane: props.pane, owner: mainView.restorations })
}
</script>

<template>
  <div class="choices">
    <button type="button" class="button choose-session" @click="chooseSession()">
      {{ t.environment.pane.chooseSession }}
    </button>
    <button type="button" class="button new-session-here" @click="newSessions.startInPane(pane)">
      {{ t.sessionDialogs.newSession.native.newTerminalSession }}
    </button>
    <button type="button" class="button new-terminal-here" @click="shells.openInto(pane)">
      {{ t.environment.shell.newTerminal }}
    </button>
    <button type="button" class="button choose-file" @click="chooseFile">
      {{ t.environment.pane.chooseFile }}
    </button>
  </div>
</template>

<style scoped>
.choices {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
</style>
