<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import type { Session } from '../../../../shared/session'
import { useItemDetail } from '../../composables/use-item-detail'
import { useMessages } from '../../composables/use-i18n'
import { startSessionDrag, startShellDrag } from '../../explorer/file-drag'
import { startTitle } from '../../sessions/session-facts'
import { sessionStatusWord } from '../../sessions/status'
import { useDrawerStore } from '../../stores/drawer'
import { useDragStore } from '../../stores/drag'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import { useShellsStore } from '../../stores/shells'
import { useTerminalsStore } from '../../stores/terminals'
import { shellStateWord } from '../../terminal/shell-facts'
import ReadingView from '../sessions/ReadingView.vue'
import AppIcon from '../ui/AppIcon.vue'
import RightSidebarEmpty from './RightSidebarEmpty.vue'

const props = defineProps<{ sessions: Session[] }>()
const sidebar = useRightSidebarStore()
const drawer = useDrawerStore()
const drag = useDragStore()
const shells = useShellsStore()
const terminals = useTerminalsStore()
const { focus } = useItemDetail()
const t = useMessages()
const stage = useTemplateRef<HTMLElement>('stage')
const returnButton = useTemplateRef('returnButton')
const empty = useTemplateRef('empty')
const session = computed(() => props.sessions.find(({ id }) => id === sidebar.sessionId))
const shell = computed(() => (sidebar.shellId ? shells.byId(sidebar.shellId) : undefined))
const reading = computed(() => session.value && !sidebar.terminalId)
const title = computed(() => {
  if (shell.value) return shells.titleOf(shell.value.id)
  const id = sidebar.sessionId
  if (id) return startTitle(session.value, terminals.builds.get(id), !session.value)
  return undefined
})
const status = computed(() =>
  shell.value
    ? shellStateWord(shell.value, t.value.environment.shell)
    : session.value
      ? sessionStatusWord(session.value.status)
      : t.value.environment.common.starting
)
watch(
  () => sidebar.sessionId,
  () => {
    if (reading.value) returnButton.value?.focus({ preventScroll: true })
  },
  { flush: 'post' }
)

async function toWorkspace(): Promise<void> {
  if (await sidebar.toWorkspace()) await focus()
}

async function clear(): Promise<void> {
  sidebar.clear()
  await nextTick()
  empty.value?.focusFirstAction()
}

function startReturnDrag(event: DragEvent): void {
  const data = event.dataTransfer
  if (!data) return event.preventDefault()
  if (sidebar.sessionId) startSessionDrag(data, sidebar.sessionId)
  else if (sidebar.shellId) startShellDrag(data, sidebar.shellId)
  else return event.preventDefault()
  drag.sidebarReturnStarted()
}

defineExpose({ stage })
</script>

<template>
  <div v-if="title" class="sidebar-content">
    <div class="sidebar-heading">
      <div
        class="sidebar-handle"
        draggable="true"
        :title="t.sidebar.dragToWorkspace"
        @dragstart="startReturnDrag"
        @dragend="drag.fileDragEnded()"
      >
        <AppIcon name="grip" />
        <div v-if="!reading" class="identity">
          <strong class="truncate" :title="title">{{ title }}</strong>
          <span>{{ status }}</span>
        </div>
      </div>
      <div class="sidebar-actions">
        <button
          ref="returnButton"
          class="button quiet square return-to-workspace"
          type="button"
          :aria-label="t.sidebar.toWorkspace"
          :title="t.sidebar.toWorkspace"
          @click="toWorkspace"
        >
          <AppIcon name="left" />
        </button>
        <button
          class="button quiet square clear-sidebar"
          type="button"
          :aria-label="t.sidebar.clearRightSidebar"
          :title="t.sidebar.clearRightSidebar"
          @click="clear"
        >
          <AppIcon name="close" />
        </button>
      </div>
    </div>
    <ReadingView
      v-if="reading && session"
      :key="session.id"
      class="sidebar-reading"
      :session-id="session.id"
      :sessions="sessions"
      :active="false"
    />
    <div v-else ref="stage" class="sidebar-terminal"></div>
  </div>
  <RightSidebarEmpty v-else-if="drawer.rightExpanded" ref="empty" :sessions="sessions" />
</template>

<style scoped>
.sidebar-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  container-type: inline-size;
}

.sidebar-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 8px;
  border-bottom: 1px solid var(--line);
}

.identity {
  display: grid;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.sidebar-handle {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 4px;
  min-width: 0;
  cursor: grab;
}

.sidebar-handle .ui-icon {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--muted);
}

.identity strong {
  color: var(--text);
  font-size: var(--text-base);
}

.sidebar-actions {
  display: flex;
  flex: none;
  gap: 2px;
  margin-inline-start: auto;
}

.sidebar-reading,
.sidebar-terminal {
  flex: 1;
  min-height: 0;
}

.sidebar-content > .sidebar-reading {
  --reading-inline: 12px;
}

.sidebar-terminal {
  position: relative;
  margin: 8px;
  overflow: hidden;
  background: var(--base);
}
</style>
