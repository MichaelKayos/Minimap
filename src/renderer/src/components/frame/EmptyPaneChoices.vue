<script setup lang="ts">
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useNewSessionStore } from '../../stores/new-session'
import { useShellsStore } from '../../stores/shells'
import { useViewStore } from '../../stores/view'

const props = defineProps<{ pane: PaneId; fixed: boolean }>()
const mainView = useViewStore()
const drag = useDragStore()
const dialogs = useDialogsStore()
const newSessions = useNewSessionStore()
const shells = useShellsStore()
const t = useMessages()

function chooseSession(kind?: 'session' | 'shell'): void {
  mainView.activate(props.pane)
  drag.openPicker(props.pane, 'into', kind)
}

function chooseFile(): void {
  mainView.activate(props.pane)
  dialogs.openSearchIn(props.pane, mainView.restorations)
}
</script>

<template>
  <div class="choices" :class="{ fixed }">
    <button type="button" class="button choose-session" @click="chooseSession(fixed ? 'session' : undefined)">
      {{ fixed ? t.environment.pane.chooseOnlySession : t.environment.pane.chooseSession }}
    </button>
    <button v-if="fixed" type="button" class="button choose-terminal" @click="chooseSession('shell')">
      {{ t.environment.pane.chooseTerminal }}
    </button>
    <button v-if="fixed" type="button" class="button choose-file" @click="chooseFile">
      {{ t.environment.pane.chooseFile }}
    </button>
    <div v-if="fixed" class="choice-break" aria-hidden="true"></div>
    <button type="button" class="button new-session-here" @click="newSessions.startInPane(pane)">
      {{ t.environment.pane.newSession }}
    </button>
    <button type="button" class="button new-terminal-here" @click="shells.openInto(pane)">
      {{ t.environment.shell.newTerminal }}
    </button>
    <button v-if="!fixed" type="button" class="button choose-file" @click="chooseFile">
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

.choices.fixed {
  row-gap: 4px;
}

.choice-break {
  flex-basis: 100%;
}
</style>
