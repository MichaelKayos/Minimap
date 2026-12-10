<script setup lang="ts">
/**
 * Der Reiter „Worktrees“ der Seitenleiste (worktree-management/09, Spec
 * „Anzeige und Verwaltung“, wie im Clickdummy): oben die Zahl, dann der
 * Hauptordner als schmale Zeile (zählt nicht mit, ohne Menü, Q29), die
 * Worktrees neueste zuerst und darunter „Zusammengeführt (n)“. Ohne Git steht
 * „Kein Git“. Die Liste ist eine Tab-Stelle: ↑/↓, Pos1/Ende wandern, Enter
 * öffnet die Ansicht, Umschalt+F10 oder die Kontextmenü-Taste das Menü ⋯,
 * ebenso Rechtsklick (Q30).
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { menuEntries, worktreeMenuCommands, type WorktreeMenuState } from '../../../../shared/commands'
import { worktreeName, type WorktreeView } from '../../../../shared/git/worktrees'
import type { Session } from '../../../../shared/session'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { toMenuItems, type MenuItem } from '../../shell/menu-items'
import { cleanable, sessionsIn, worktreeSections } from '../../sessions/worktree-list'
import { useGitBranchStore } from '../../stores/git-branch'
import { useSessionsStore } from '../../stores/sessions'
import { useViewStore } from '../../stores/view'
import { useWorkflowStore } from '../../stores/workflow'
import { useWorktreesStore } from '../../stores/worktrees'
import AppIcon from '../frame/AppIcon.vue'
import ContextMenu from '../frame/ContextMenu.vue'
import WorktreeItem from './WorktreeItem.vue'

const emit = defineEmits<{
  /** Die Ansicht eines Worktrees; `null` der Hauptordner. */
  'open-worktree': [path: string | null]
  'open-session': [session: Session]
}>()

const t = useMessages()
const store = useWorktreesStore()
const sessions = useSessionsStore()
const workflow = useWorkflowStore()
const gitBranch = useGitBranchStore()
const view = useViewStore()
const list = useTemplateRef('list')

/** Der Schlüssel des Hauptordners neben den Pfaden der Worktrees. */
const MAIN = '\0main'

const sections = computed(() => worktreeSections(store.worktrees))
const mainSessions = computed(() => sessionsIn(sessions.sessions, null))
const sessionsOf = (path: string): Session[] => sessionsIn(sessions.sessions, path)
/** Was läuft, steht im Raster; beendete nicht. */
const runningIn = (path: string): Session[] => sessionsIn(sessions.inRaster, path)
const featureTitle = (id: string): string | undefined => workflow.features.find((one) => one.id === id)?.title

/** Die offene Ansicht als Schlüssel; sonst keine. */
const currentKey = computed(() => {
  const shown = view.worktree
  return shown ? (shown.path ?? MAIN) : undefined
})
/** Wer zuletzt den Fokus hatte; ohne ihn der Eintrag der offenen Ansicht, sonst der Hauptordner. */
const focusedKey = ref<string>()
const activeKey = computed(() => {
  const known = (key: string | undefined) =>
    key !== undefined && (key === MAIN || store.worktrees.some(({ path }) => path === key))
  if (known(focusedKey.value)) return focusedKey.value
  return known(currentKey.value) ? currentKey.value : MAIN
})

const items = (): HTMLElement[] => [...(list.value?.querySelectorAll<HTMLElement>('[data-worktree-item]') ?? [])]
const keyOf = (item: HTMLElement): string => item.dataset['path'] ?? MAIN

function rememberFocus(event: FocusEvent): void {
  const item = (event.target as HTMLElement).closest<HTMLElement>('[data-worktree-item]')
  if (item) focusedKey.value = keyOf(item)
}

function open(key: string): void {
  emit('open-worktree', key === MAIN ? null : key)
}

/** ↑/↓, Pos1/Ende, Enter und das Menü, nur am Eintrag selbst, nicht an Knöpfen darin. */
function onKeydown(event: KeyboardEvent): void {
  const item = event.target as HTMLElement
  if (!item.matches('[data-worktree-item]') || event.altKey || event.ctrlKey || event.metaKey) return
  const all = items()
  const at = all.indexOf(item)
  const target = event.shiftKey
    ? undefined
    : { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key]
  if (target !== undefined) {
    event.preventDefault()
    all[Math.max(0, Math.min(all.length - 1, target))]?.focus()
  } else if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    open(keyOf(item))
  } else if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
    event.preventDefault()
    const key = keyOf(item)
    if (key === MAIN) return
    const box = item.getBoundingClientRect()
    showMenu(key, box.left + 24, box.top + 26, item)
  }
}

const menu = ref<{ id: number; path: string; x: number; y: number }>()
let menuCount = 0
let menuOpener: HTMLElement | undefined

function showMenu(path: string, x: number, y: number, opener: HTMLElement): void {
  menuOpener = opener.closest<HTMLElement>('[data-worktree-item]') ?? opener
  menu.value = { id: ++menuCount, path, x, y }
}

function closeMenu(restoreFocus: boolean): void {
  menu.value = undefined
  // Hat die Wahl einen Dialog geöffnet, bleibt der Fokus dort.
  if (restoreFocus)
    void nextTick(() => {
      if (menuOpener?.isConnected && !document.querySelector('dialog[open]')) menuOpener.focus()
    })
}

const menuWorktree = computed(() => store.worktrees.find(({ path }) => path === menu.value?.path))
const menuLabel = computed(() =>
  menuWorktree.value ? t.value.sidebar.worktreeList.actions(worktreeName(menuWorktree.value.path)) : ''
)
const menuItems = computed<MenuItem[]>(() => {
  const worktree = menuWorktree.value
  if (!worktree) return []
  const { path } = worktree
  const state: WorktreeMenuState = {
    host: api.host.id,
    missing: worktree.state?.kind === 'missing',
    merged: worktree.state?.kind === 'merged',
    cleanable: cleanable(worktree, runningIn(path)),
    offers: store.offers
  }
  return toMenuItems(menuEntries(worktreeMenuCommands, t.value, state, api.host.id), {
    'worktree-open-folder': () => void store.openFolder(path),
    'worktree-open-terminal': () => store.openShell(path),
    'worktree-copy-path': () => store.copyPath(path),
    'worktree-merge': () => store.merge(path),
    'worktree-clean-up': () => store.cleanUp(path),
    'worktree-remove-entry': () => store.removeEntry(path)
  })
})

const offerCleanUp = (worktree: WorktreeView): boolean =>
  store.offers.cleanUp && cleanable(worktree, runningIn(worktree.path))

// Der Branch des Hauptordners kommt vom selben Beobachter wie in der Statusleiste.
let releaseBranch: (() => void) | undefined
onMounted(() => (releaseBranch = gitBranch.watch()))
onBeforeUnmount(() => releaseBranch?.())

/** Der Fokus in die Liste, etwa beim Wechsel auf den Reiter: auf ihre eine Tab-Stelle. */
function focusList(): void {
  list.value?.querySelector<HTMLElement>('[data-worktree-item][tabindex="0"]')?.focus()
}

defineExpose({ focusList })
</script>

<template>
  <div class="worktree-list">
    <p v-if="store.support === 'none'" class="empty">{{ t.sidebar.worktreeList.noGit }}</p>
    <template v-else-if="store.support === 'git'">
      <p class="caption">{{ t.sidebar.worktreeList.count(store.worktrees.length) }}</p>
      <div ref="list" class="scroller" @keydown="onKeydown" @focusin="rememberFocus">
        <ul class="main-list">
          <li
            class="main-row"
            :class="{ current: currentKey === MAIN }"
            :tabindex="activeKey === MAIN ? 0 : -1"
            :aria-label="t.sidebar.worktreeList.mainLabel(gitBranch.branch ?? '', mainSessions.length)"
            :aria-current="currentKey === MAIN ? 'page' : undefined"
            data-worktree-item
            @click="open(MAIN)"
          >
            <AppIcon name="folder" />
            <span class="main-name">{{ t.sidebar.worktreeList.mainFolder }}</span>
            <bdi class="main-branch" :title="gitBranch.branch ?? undefined">{{ gitBranch.branch }}</bdi>
            <span class="count" aria-hidden="true">{{ mainSessions.length }}</span>
          </li>
        </ul>
        <p v-if="!store.worktrees.length" class="empty">{{ t.sidebar.worktreeList.none }}</p>
        <ul v-if="sections.open.length" class="items" :aria-label="t.sidebar.worktreeList.label">
          <WorktreeItem
            v-for="worktree in sections.open"
            :key="worktree.path"
            :worktree="worktree"
            :sessions="sessionsOf(worktree.path)"
            :feature-title="featureTitle"
            :active="activeKey === worktree.path"
            :current="currentKey === worktree.path"
            :offer-clean-up="offerCleanUp(worktree)"
            @open="open(worktree.path)"
            @open-session="emit('open-session', $event)"
            @menu="(x, y, opener) => showMenu(worktree.path, x, y, opener)"
            @clean-up="store.cleanUp(worktree.path)"
          />
        </ul>
        <template v-if="sections.merged.length">
          <h3 id="worktrees-merged" class="section">{{ t.sidebar.worktreeList.merged(sections.merged.length) }}</h3>
          <ul class="items" aria-labelledby="worktrees-merged">
            <WorktreeItem
              v-for="worktree in sections.merged"
              :key="worktree.path"
              :worktree="worktree"
              :sessions="sessionsOf(worktree.path)"
              :feature-title="featureTitle"
              :active="activeKey === worktree.path"
              :current="currentKey === worktree.path"
              :offer-clean-up="offerCleanUp(worktree)"
              @open="open(worktree.path)"
              @open-session="emit('open-session', $event)"
              @menu="(x, y, opener) => showMenu(worktree.path, x, y, opener)"
              @clean-up="store.cleanUp(worktree.path)"
            />
          </ul>
        </template>
      </div>
    </template>
    <ContextMenu
      v-if="menu"
      :key="menu.id"
      :items="menuItems"
      :x="menu.x"
      :y="menu.y"
      :label="menuLabel"
      @close="closeMenu"
    />
  </div>
</template>

<style scoped>
.worktree-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.caption {
  flex-shrink: 0;
  margin: 0;
  padding: 2px 20px 8px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.empty {
  margin: 0;
  padding: 24px;
  color: var(--muted);
  text-align: center;
}

.main-list {
  margin: 0 0 6px;
  padding: 0 8px;
  list-style: none;
}

.main-row {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 30px;
  padding: 0 8px;
  color: var(--text);
  border-radius: var(--radius-s);
  font-size: var(--text-m);
  white-space: nowrap;
  cursor: pointer;
}

.main-row:hover {
  background: var(--hover);
}

.main-row.current {
  background: var(--selected);
}

.main-row:focus {
  outline: none;
}

.main-row:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.main-row svg {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--hidden);
}

.main-name {
  flex: none;
  font-weight: 600;
}

.main-branch {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--hidden);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.count {
  flex: none;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.items {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 2px;
  margin: 0;
  padding: 0 8px 12px;
  list-style: none;
}

.section {
  margin: 12px 0 4px;
  padding: 0 20px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

@media (forced-colors: active) {
  .main-row.current {
    outline: 1px solid Highlight;
    outline-offset: -1px;
  }
}
</style>
