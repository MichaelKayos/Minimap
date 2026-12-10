<script setup lang="ts">
/**
 * Die Seitenleiste (sessions/42, app-rahmen/31): oben eine Zeile mit dem
 * Umschalter „Explorer | Sessions“ über die volle Breite und „Alle zuklappen“
 * für den offenen Reiter, darunter der Explorer oder der Session-Baum. Suche und
 * Ordnerwechsel stehen in der Titelzeile. Welcher Reiter offen ist, merkt sie sich
 * je Ordner. Am rechten Rand lässt sich die Breite ändern, außer im schmalen
 * Fenster: Dort ist sie eine Schublade. Über dem Session-Baum stehen „Alle
 * Sessions“ und „Features“ (SidebarViews.vue). Der dritte Reiter „Worktrees“
 * (WorktreeList.vue, worktree-management/09) hat kein Kürzel und nichts zum Zuklappen.
 */
import { computed, nextTick, useTemplateRef } from 'vue'
import type { SidebarTab } from '../../../../shared/contract/app'
import type { Session } from '../../../../shared/session'
import { ariaKeys } from '../../../../shared/commands'
import { acceleratorOf } from '../../../../shared/menu-keys'
import { api } from '../../app/api'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { useExplorerStore } from '../../stores/explorer'
import { useSidebarStore } from '../../stores/sidebar'
import AppIcon from './AppIcon.vue'
import FileExplorer from '../explorer/FileExplorer.vue'
import SessionTree from '../sessions/SessionTree.vue'
import WorktreeList from '../sessions/WorktreeList.vue'
import SidebarResizer from './SidebarResizer.vue'
import SidebarViews from './SidebarViews.vue'

const props = defineProps<{
  environmentName: string
  environmentPath: string
  currentId?: string | undefined
  narrow: boolean
  /** Welche Übersicht der Hauptbereich zeigt, für `aria-current` der Einträge über dem Baum. */
  place?: 'grid' | 'features' | undefined
}>()
const emit = defineEmits<{
  'open-file': [path: string]
  open: [session: Session]
  'open-beside': [session: Session]
  'open-ticket': [path: string]
  'new-ticket-session': [path: string]
  'new-session': []
  'all-sessions': []
  'new-session-dialog': []
  features: []
  /** Das Plus neben „Features“: dort den Dialog „Neues Feature“ öffnen. */
  'new-feature': []
  /** Ein Worktree im Reiter „Worktrees“; `null` der Hauptordner. */
  'open-worktree': [path: string | null]
}>()

const t = useMessages()
const explorer = useExplorerStore()
const sidebar = useSidebarStore()
const sessionTree = useTemplateRef('sessionTree')
const head = useTemplateRef('head')
const worktreeList = useTemplateRef('worktreeList')

/** Der zuletzt gewählte Reiter dieses Ordners, über einen Neustart hinweg (Speicher im Store, Hauptprozess). */
const tab = computed<SidebarTab>(() => sidebar.tabOf(props.environmentPath))

function focusTree(which: SidebarTab): void {
  if (which === 'sessions') return sessionTree.value?.focusTree()
  if (which === 'worktrees') return worktreeList.value?.focusList()
  document.querySelector<HTMLElement>('#environment-explorer .scroller [role="tree"]')?.focus()
}

/** Zeigt einen Reiter; mit `focus` geht der Fokus in seinen Baum. */
async function show(next: SidebarTab, focus = false): Promise<void> {
  sidebar.setTab(props.environmentPath, next)
  if (!focus) return
  await nextTick()
  focusTree(next)
}

const TABS: readonly SidebarTab[] = ['explorer', 'sessions', 'worktrees']

/** Kürzel haben nur Explorer und Sessions (Strg+Umschalt+E und S). */
const tabTitle = (one: SidebarTab): string =>
  one === 'worktrees' ? t.value.sidebar.worktrees : shortcut.titled(t.value.sidebar[one], one)
const tabKeys = (one: SidebarTab): string | undefined =>
  one === 'worktrees' ? undefined : ariaKeys(acceleratorOf(api.host.id, one))

/** Pfeiltasten im Umschalter wechseln den Reiter (Pos1/Ende: erster/letzter), wie bei `tablist` üblich. */
function onTabKey(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const at = TABS.indexOf(tab.value)
  const target = {
    ArrowLeft: (at + TABS.length - 1) % TABS.length,
    ArrowRight: (at + 1) % TABS.length,
    Home: 0,
    End: TABS.length - 1
  }[event.key]
  if (target === undefined) return
  event.preventDefault()
  const next = TABS[target]!
  void show(next)
  // Der Fokus folgt dem Reiter (rovender Tabindex).
  void nextTick(() => head.value?.querySelector<HTMLElement>(`#sidebar-tab-${next}`)?.focus())
}

function collapseAll(): void {
  if (tab.value === 'explorer') explorer.collapseAll()
  else if (tab.value === 'sessions') sessionTree.value?.collapseAll()
}

/** Strg+F (EnvironmentView.vue): der Reiter „Sessions“ mit dem Fokus in seiner Suche. */
async function searchSessions(): Promise<void> {
  await show('sessions')
  await nextTick()
  sessionTree.value?.focusSearch()
}

/** Strg+Umschalt+A: Ist der Reiter „Sessions“ offen, deckt er die Session auf. */
function reveal(sessionId: string): void {
  if (tab.value === 'sessions') void sessionTree.value?.reveal(sessionId)
}

/** Der Fokus in den Baum des offenen Reiters, etwa beim Öffnen der Schublade. */
async function focusCurrent(): Promise<void> {
  await nextTick()
  focusTree(tab.value)
}

defineExpose({ show, reveal, focusCurrent, searchSessions })
</script>

<template>
  <div class="side-panel">
    <div ref="head" class="panel-head">
      <div class="switch" role="tablist" :aria-label="t.sidebar.label" @keydown="onTabKey">
        <button
          v-for="one in TABS"
          :id="`sidebar-tab-${one}`"
          :key="one"
          type="button"
          role="tab"
          :aria-selected="tab === one"
          :aria-controls="`sidebar-panel-${one}`"
          :tabindex="tab === one ? 0 : -1"
          :title="tabTitle(one)"
          :aria-keyshortcuts="tabKeys(one)"
          @click="show(one)"
        >
          {{ t.sidebar[one] }}
        </button>
      </div>
    </div>
    <div
      v-show="tab === 'explorer'"
      id="sidebar-panel-explorer"
      class="tab-panel"
      role="tabpanel"
      aria-labelledby="sidebar-tab-explorer"
    >
      <FileExplorer :environment-name="environmentName" @open-file="emit('open-file', $event)">
        <template #beside-search>
          <button
            class="collapse"
            type="button"
            :aria-label="t.sidebar.collapseAll"
            :title="t.sidebar.collapseAll"
            @click="collapseAll"
          >
            <AppIcon name="collapseAll" />
          </button>
        </template>
      </FileExplorer>
    </div>
    <div
      v-show="tab === 'sessions'"
      id="sidebar-panel-sessions"
      class="tab-panel"
      role="tabpanel"
      aria-labelledby="sidebar-tab-sessions"
    >
      <SessionTree
        ref="sessionTree"
        :current-id="currentId"
        @open="emit('open', $event)"
        @open-beside="emit('open-beside', $event)"
        @open-ticket="emit('open-ticket', $event)"
        @new-ticket-session="emit('new-ticket-session', $event)"
        @new-session="emit('new-session')"
      >
        <template #beside-search>
          <button
            class="collapse"
            type="button"
            :aria-label="t.sidebar.collapseAll"
            :title="t.sidebar.collapseAll"
            @click="collapseAll"
          >
            <AppIcon name="collapseAll" />
          </button>
        </template>
        <template #above-tree>
          <SidebarViews
            :place="place"
            @all-sessions="emit('all-sessions')"
            @new-session-dialog="emit('new-session-dialog')"
            @features="emit('features')"
            @new-feature="emit('new-feature')"
          />
        </template>
      </SessionTree>
    </div>
    <div
      v-show="tab === 'worktrees'"
      id="sidebar-panel-worktrees"
      class="tab-panel"
      role="tabpanel"
      aria-labelledby="sidebar-tab-worktrees"
    >
      <WorktreeList
        ref="worktreeList"
        @open-worktree="emit('open-worktree', $event)"
        @open-session="emit('open', $event)"
      />
    </div>
    <SidebarResizer
      v-if="!narrow"
      :label="t.sidebar.resizer.label"
      :title="t.sidebar.resizer.title"
      :value-text="t.sidebar.resizer.value"
    />
  </div>
</template>

<style scoped>
.side-panel {
  display: contents;
}

.panel-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  /* Oben kein Abstand: Der Schalter beginnt auf der Höhe der Linie über dem Hauptbereich. */
  padding: 0 12px 10px;
}

/* Der Schalter über die volle Breite, als eingelassene Fläche (Klick-Dummy). */
.switch {
  display: flex;
  flex: 1;
  gap: 2px;
  min-width: 0;
  padding: 2px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.switch [role='tab'] {
  flex: 1;
  min-height: 26px;
  padding: 0 10px;
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: 5px;
  font: inherit;
  font-size: var(--text-m);
  cursor: pointer;
}

.switch [role='tab']:hover {
  color: var(--text);
}

.switch [role='tab'][aria-selected='true'] {
  color: var(--text);
  background: var(--hover);
  font-weight: 600;
}

.switch [role='tab']:focus-visible {
  outline-offset: -2px;
}

.collapse {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  padding: 0;
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.collapse:hover {
  color: var(--text);
  background: var(--hover);
}

.collapse:focus-visible {
  outline-offset: -2px;
}

.tab-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

@media (forced-colors: active) {
  .switch [role='tab'][aria-selected='true'] {
    outline: 2px solid Highlight;
    outline-offset: -2px;
  }
}
</style>
