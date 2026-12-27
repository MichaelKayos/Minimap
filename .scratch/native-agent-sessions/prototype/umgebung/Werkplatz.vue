<script setup lang="ts">
// Rahmen des Clickdummys: Chatspur und Begleitfläche wie in NativeWorkspace.vue, mit dem neuen Reiter „Umgebung“.
// Nur der Reiter ist Entwurf; Chatspur und die übrigen Reiter stehen hier vereinfacht.
import { computed, ref, watch } from 'vue'
import { Files, FolderTree, Monitor, PanelRightClose, PanelRightOpen, Users } from '@lucide/vue'
import { useClickdummy } from '@clickdummy/kit'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import NativeEnvironment from './NativeEnvironment.vue'
import {
  facts,
  files,
  loadFacts,
  loadFiles,
  loadTasks,
  longFacts,
  longFiles,
  noGitFacts,
  tasks,
  worktreeFacts,
  type ProducedFile,
  type Task
} from './model'
import { useEnvironmentTexts } from './texte'

const dummy = useClickdummy()
const messages = useMessages()
const t = useEnvironmentTexts()
type Tab = 'preview' | 'changes' | 'team' | 'environment'
const tabs: { id: Tab; icon: unknown }[] = [
  { id: 'preview', icon: Monitor },
  { id: 'changes', icon: Files },
  { id: 'team', icon: Users },
  { id: 'environment', icon: FolderTree }
]
const label = (id: Tab) =>
  id === 'environment'
    ? t.value.tab
    : id === 'changes'
      ? messages.value.nativeDesk.changes
      : messages.value.nativeActions[id]
const active = ref<Tab>('environment')
const collapsed = ref(false)

const shownFacts = computed(() => {
  if (dummy.isOn('ohne-git')) return noGitFacts
  if (dummy.isOn('lange-namen')) return longFacts
  if (dummy.load) return loadFacts
  return dummy.state.value === 'worktree' ? worktreeFacts : facts
})
const shownFiles = computed(() => {
  if (dummy.state.value === 'ohne-aufgaben') return []
  if (dummy.isOn('lange-namen')) return longFiles
  return dummy.load ? loadFiles : files
})
const list = ref<Task[]>([])
watch(
  () => dummy.state.value,
  (state) => {
    active.value = state === 'chat' ? 'preview' : 'environment'
    collapsed.value = state === 'chat'
    list.value = state === 'ohne-aufgaben' ? [] : (dummy.load ? loadTasks : tasks).map((task) => ({ ...task }))
  },
  { immediate: true }
)

function open(target: string, name: string) {
  dummy.record({ channel: `umgebung:${target}`, payload: { name } })
}
function openFile(file: ProducedFile) {
  dummy.record({ channel: 'umgebung:file', payload: { path: file.path } })
}
function stop(task: Task) {
  dummy.record({ channel: 'native:stopTask', payload: { id: task.id, title: task.title } })
  const row = list.value.find(({ id }) => id === task.id)
  if (row) row.status = 'stopped'
}
</script>

<template>
  <div class="frame">
    <div class="lane">
      <header>
        <strong>Kontakte orchestrieren</strong><span class="muted">Claude Code · Läuft</span>
      </header>
      <div class="transcript">
        <p class="user">Setz die vier Kontakte-Tickets parallel um, jedes in seinem Worktree.</p>
        <p>Drei Subagents arbeiten an 01, 02 und 04, der Clickdummy-Server läuft für 01.</p>
      </div>
      <div class="composer muted">Antworten …</div>
    </div>
    <button
      v-if="collapsed"
      class="button restore-desk"
      type="button"
      :aria-label="messages.nativeDesk.restore"
      @click="collapsed = false"
    >
      <PanelRightOpen :size="14" />{{ label(active) }}
    </button>
    <aside v-show="!collapsed" class="native-desk" :aria-label="messages.nativeDesk.workspace">
      <nav :aria-label="messages.nativeDesk.workspace">
        <button
          v-for="tab of tabs"
          :key="tab.id"
          type="button"
          class="button quiet"
          :title="label(tab.id)"
          :aria-label="label(tab.id)"
          :aria-pressed="active === tab.id"
          @click="active = tab.id"
        >
          <component :is="tab.icon" :size="15" aria-hidden="true" /><span v-if="active === tab.id">{{
            label(tab.id)
          }}</span>
        </button>
        <button
          class="button quiet square fold"
          type="button"
          :title="messages.nativeDesk.hide"
          :aria-label="messages.nativeDesk.hide"
          @click="collapsed = true"
        >
          <PanelRightClose :size="15" />
        </button>
      </nav>
      <NativeEnvironment
        v-if="active === 'environment'"
        :facts="shownFacts"
        :tasks="list"
        :files="shownFiles"
        @file="openFile"
        @review="active = 'changes'"
        @open="open"
        @add="open('instructions', 'AGENTS.md')"
        @stop="stop"
      />
    </aside>
  </div>
</template>

<style scoped>
.frame {
  display: flex;
  position: relative;
  height: 100vh;
  background: var(--bg, var(--surface));
  color: var(--text);
  container: workspace / inline-size;
}
.lane {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
header {
  display: flex;
  gap: 10px;
  align-items: baseline;
  padding: 10px 16px;
  border-bottom: 1px solid var(--line);
  font-size: var(--text-m);
}
.muted {
  color: var(--muted);
}
.transcript {
  flex: 1;
  padding: 16px;
  font-size: var(--text-base);
}
.user {
  margin-inline-start: auto;
  max-width: 70%;
  padding: 8px 12px;
  border-radius: var(--radius-m);
  background: var(--selected);
}
.composer {
  margin: 12px 16px 16px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font-size: var(--text-base);
}
/* Wie NativeWorkspace.vue. */
.native-desk {
  width: 42%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border-left: 1px solid var(--line);
}
nav {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 5px 8px;
  border-bottom: 1px solid var(--line);
  flex-wrap: wrap;
}
nav .button {
  min-height: 28px;
  padding: 3px 8px;
  font-size: var(--text-s);
  gap: 6px;
  color: var(--muted);
}
nav .button[aria-pressed='true'] {
  background: var(--selected);
  color: var(--accent);
}
.fold {
  margin-left: auto;
}
.restore-desk {
  position: absolute;
  right: 12px;
  top: 50px;
  z-index: 2;
  gap: 6px;
  font-size: var(--text-s);
  min-height: 28px;
}
@container workspace (max-width: 820px) {
  .native-desk {
    position: absolute;
    inset: 0;
    z-index: 3;
    width: auto;
    border: 0;
  }
}
</style>
