<script setup lang="ts">
import { computed, defineAsyncComponent, ref, useId, useTemplateRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { sessionStatusWord, titleOf } from '../../sessions/status'
import { useDragStore } from '../../stores/drag'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import { useShellsStore } from '../../stores/shells'
import { shellStateWord } from '../../terminal/shell-facts'
import AppIcon from '../ui/AppIcon.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ sessions: Session[] }>()
/** Der Composer zieht den ganzen Chat-Baukasten nach; er lädt erst mit der leeren Leiste. */
const RightSidebarComposer = defineAsyncComponent(() => import('./RightSidebarComposer.vue'))
const t = useMessages()
const sidebar = useRightSidebarStore()
const drag = useDragStore()
const shells = useShellsStore()
const picker = ref<'session' | 'terminal'>()
const headingId = useId()
const actions = useTemplateRef('actions')
const words = computed(() => t.value.sidebar.emptyActions)

const runningSessions = computed(() =>
  props.sessions.filter((session) => !session.archived && session.status !== 'ended' && sidebar.canMoveSession(session))
)
const runningTerminals = computed(() =>
  shells.shells.filter(({ id, state }) => state === 'open' && sidebar.canMoveShell(id))
)
const options = computed(() =>
  picker.value === 'session'
    ? runningSessions.value.map((session) => ({
        id: session.id,
        title: titleOf(session),
        status: sessionStatusWord(session.status),
        open: () => void sidebar.showSession(session)
      }))
    : runningTerminals.value.map((shell) => ({
        id: shell.id,
        title: shells.titleOf(shell.id),
        status: shellStateWord(shell, t.value.environment.shell),
        open: () => sidebar.showShell(shell.id)
      }))
)

function choose(open: () => void): void {
  picker.value = undefined
  open()
}

defineExpose({
  focusFirstAction: () => actions.value?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
})
</script>

<template>
  <div class="empty-body">
    <div class="empty-sidebar">
      <div ref="actions" class="empty-actions" role="group" :aria-label="words.label">
        <button
          v-if="runningSessions.length"
          type="button"
          class="icon-button"
          :aria-label="words.runningSession"
          :title="words.runningSession"
          aria-haspopup="dialog"
          @click="picker = 'session'"
        >
          <AppIcon name="app" />
        </button>
        <button
          v-if="runningTerminals.length"
          type="button"
          class="icon-button"
          :aria-label="words.existingTerminal"
          :title="words.existingTerminal"
          aria-haspopup="dialog"
          @click="picker = 'terminal'"
        >
          <AppIcon name="terminal" />
        </button>
        <button
          type="button"
          class="icon-button create-session"
          :aria-label="t.sessionDialogs.newSession.native.newTerminalSession"
          :title="t.sessionDialogs.newSession.native.newTerminalSession"
          :disabled="sidebar.starting"
          @click="sidebar.createSession()"
        >
          <AppIcon name="appPlus" />
        </button>
        <button
          type="button"
          class="icon-button"
          :aria-label="t.environment.shell.newTerminal"
          :title="t.environment.shell.newTerminal"
          @click="sidebar.createShell()"
        >
          <AppIcon name="terminalPlus" />
        </button>
      </div>
      <LoadingNotice v-if="sidebar.starting" :label="t.environment.pane.starting" />
    </div>
    <RightSidebarComposer :dropped-path="drag.marks.droppedPath" />
  </div>
  <Teleport v-if="picker" to="body">
    <ModalDialog
      return-focus
      class="modal-dialog sidebar-chooser"
      :aria-labelledby="headingId"
      @close="picker = undefined"
    >
      <header class="dialog-heading">
        <h1 :id="headingId">{{ picker === 'session' ? words.runningSession : words.existingTerminal }}</h1>
        <button
          type="button"
          class="button quiet close"
          :aria-label="t.sessionDialogs.closeDialog"
          @click="picker = undefined"
        >
          <AppIcon name="close" />
        </button>
      </header>
      <ul v-if="options.length" class="choices" role="list">
        <li v-for="option in options" :key="option.id">
          <button type="button" class="choice" @click="choose(option.open)">
            <bdi class="truncate" :title="option.title">{{ option.title }}</bdi>
            <span class="status">{{ option.status }}</span>
          </button>
        </li>
      </ul>
      <p v-else class="unavailable">{{ picker === 'session' ? words.noSessions : words.noTerminals }}</p>
    </ModalDialog>
  </Teleport>
</template>

<style scoped>
.empty-body,
.empty-sidebar {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.empty-sidebar {
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 8px;
}

.empty-actions {
  display: flex;
  gap: 4px;
}

.empty-actions .icon-button {
  width: 36px;
  height: 36px;
  border-color: var(--line);
  border-radius: var(--radius-m);
  background: var(--surface);
}

.empty-actions .icon-button:hover:not(:disabled) {
  background: var(--hover);
}

.icon-button + .create-session {
  margin-inline-start: 4px;
}

.sidebar-chooser {
  width: min(440px, calc(100vw - 24px));
}

.sidebar-chooser[open] {
  display: flex;
  flex-direction: column;
}

.choices {
  min-height: 0;
  margin: 0;
  padding: 8px;
  overflow: auto;
  list-style: none;
}

.choice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: 36px;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--radius-s);
  background: transparent;
  color: var(--text);
  cursor: pointer;
  text-align: start;
}

.choice:hover {
  background: var(--hover);
}

.choice:focus-visible {
  outline-offset: -2px;
}

.status {
  flex: none;
  color: var(--muted);
  font-size: var(--text-s);
}

.unavailable {
  margin: 0;
  padding: 12px 16px;
  color: var(--muted);
}
</style>
