<script setup lang="ts">
/**
 * Die Seitenleiste (sessions/42, app-rahmen/31): oben eine Zeile mit dem
 * Umschalter „Explorer | Sessions“ über die volle Breite und „Alle zuklappen“
 * für den offenen Reiter, darunter der Explorer oder der Session-Baum. Suche und
 * Ordnerwechsel stehen in der Titelzeile. Welcher Reiter offen ist, merkt sie sich
 * je Ordner. Am rechten Rand lässt sich die Breite ändern, außer im schmalen
 * Fenster: Dort ist sie eine Schublade. Über dem Session-Baum stehen „Alle
 * Sessions“ und „Features“ (SidebarViews.vue).
 */
import { nextTick, ref, useTemplateRef } from 'vue'
import type { Session } from '../../../shared/session'
import { appShortcut as shortcut } from '../app/shortcut'
import { useMessages } from '../i18n'
import { useExplorerStore } from '../stores/explorer'
import FileExplorer from './FileExplorer.vue'
import SessionTree from './SessionTree.vue'
import SidebarResizer from './SidebarResizer.vue'
import SidebarViews from './SidebarViews.vue'

export type SidebarTab = 'explorer' | 'sessions'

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
  features: []
  /** Das Plus neben „Features“: dort den Dialog „Neues Feature“ öffnen. */
  'new-feature': []
}>()

const t = useMessages()
const explorer = useExplorerStore()
const sessionTree = useTemplateRef('sessionTree')
const head = useTemplateRef('head')

const TABS_KEY = 'minimap.sidebar.tab'

function storedTabs(): Record<string, unknown> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(TABS_KEY) ?? '{}')
    return stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** Der zuletzt gewählte Reiter dieses Ordners, über einen Neustart hinweg. */
const tab = ref<SidebarTab>(storedTabs()[props.environmentPath] === 'sessions' ? 'sessions' : 'explorer')

function remember(next: SidebarTab): void {
  try {
    localStorage.setItem(TABS_KEY, JSON.stringify({ ...storedTabs(), [props.environmentPath]: next }))
  } catch {
    // Dann gilt der Reiter nur bis zum Schließen.
  }
}

function focusTree(which: SidebarTab): void {
  if (which === 'sessions') return sessionTree.value?.focusTree()
  document.querySelector<HTMLElement>('#environment-explorer .scroller [role="tree"]')?.focus()
}

/** Zeigt einen Reiter; mit `focus` geht der Fokus in seinen Baum. */
async function show(next: SidebarTab, focus = false): Promise<void> {
  tab.value = next
  remember(next)
  if (!focus) return
  await nextTick()
  focusTree(next)
}

const TABS: readonly SidebarTab[] = ['explorer', 'sessions']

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
  else sessionTree.value?.collapseAll()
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
          :title="shortcut.titled(t.sidebar[one], one)"
          :aria-keyshortcuts="shortcut.command(one).replace('Ctrl', 'Control').replace('Cmd', 'Meta')"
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
          <button class="collapse" type="button" :aria-label="t.sidebar.collapseAll" :title="t.sidebar.collapseAll" @click="collapseAll">
            <svg class="icon" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M6 4h9a1 1 0 0 1 1 1v9M4 7h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm2 5h4" />
            </svg>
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
          <button class="collapse" type="button" :aria-label="t.sidebar.collapseAll" :title="t.sidebar.collapseAll" @click="collapseAll">
            <svg class="icon" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M6 4h9a1 1 0 0 1 1 1v9M4 7h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm2 5h4" />
            </svg>
          </button>
        </template>
        <template #above-tree>
          <SidebarViews
            :place="place"
            @all-sessions="emit('all-sessions')"
            @features="emit('features')"
            @new-feature="emit('new-feature')"
          />
        </template>
      </SessionTree>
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
  outline: 2px solid var(--accent);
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
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.icon {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.45;
  stroke-linecap: round;
  stroke-linejoin: round;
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
