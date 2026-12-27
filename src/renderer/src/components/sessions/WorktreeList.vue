<script setup lang="ts">
/**
 * Der Bereich „Worktrees“ der Seitenleiste (worktree-management/09, Spec
 * „Anzeige und Verwaltung“, wie im Clickdummy): unter der Kopfzeile (app-rahmen/66,
 * ohne die frühere Zeile mit der Anzahl, Clickdummy Variante D) der
 * Hauptordner als schmale Zeile (zählt nicht mit, ohne Menü, Q29), die
 * Worktrees neueste zuerst und darunter „Zusammengeführt (n)“. Ohne Git steht
 * „Kein Git“. Ein Suchfeld hat der Reiter nicht mehr (suche/07, Q14). Die Liste ist eine Tab-Stelle: ↑/↓, Pos1/Ende wandern, Enter
 * öffnet die Ansicht, Umschalt+F10 oder die Kontextmenü-Taste das Menü ⋯,
 * ebenso Rechtsklick (Q30). Für Vorleser ein Baum mit einer Ebene wie im
 * Session-Baum (worktree-management/33): Seine Einträge dürfen, anders als
 * `option`, Knöpfe enthalten.
 */
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { toMenuItems, type MenuItem } from '../../menus/menu-items'
import { sessionsIn, worktreeGroups, worktreeKeyAction } from '../../sessions/worktree-list'
import { useWorktreeActions } from '../../composables/use-worktree-actions'
import { focusNextEntry } from '../../menus/roving-focus'
import { useGitBranchStore } from '../../stores/git-branch'
import { useSessionsStore } from '../../stores/sessions'
import { useViewStore } from '../../stores/view'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorktreesStore } from '../../stores/worktrees'
import ContextMenu from '../ui/ContextMenu.vue'
import WorktreeItem from './WorktreeItem.vue'
import WorktreeMainRow from './WorktreeMainRow.vue'
import { focusMenuOpener } from '../../composables/use-menu-focus'

const emit = defineEmits<{
  /** Die Ansicht eines Worktrees; `null` der Hauptordner. */
  'open-worktree': [path: string | null]
  'open-session': [session: Session]
}>()

const t = useMessages()
const store = useWorktreesStore()
const sessions = useSessionsStore()
const workflow = useWorkflowStateStore()
const gitBranch = useGitBranchStore()
const view = useViewStore()
const { actionsOf, runsOf } = useWorktreeActions()
const list = useTemplateRef('list')

/** Der Schlüssel des Hauptordners neben den Pfaden der Worktrees. */
const MAIN = '\0main'

/** Offene Worktrees, darunter „Zusammengeführt (n)“; leere Gruppen fehlen. */
const groups = computed(() => worktreeGroups(store.worktrees, t.value.sidebar.worktreeList.merged))
const visibleKeys = computed(() => [
  MAIN,
  ...groups.value.flatMap(({ worktrees }) => worktrees.map(({ path }) => path))
])
const mainSessions = computed(() => sessionsIn(sessions.sessions, null))
const sessionsOf = (path: string): Session[] => sessionsIn(sessions.sessions, path)
const featureTitle = (id: string): string | undefined => workflow.features.find((one) => one.id === id)?.title

/** Die offene Ansicht als Schlüssel; sonst keine. */
const currentKey = computed(() => {
  const shown = view.worktree
  return shown ? (shown.path ?? MAIN) : undefined
})
/** Unter den sichtbaren Einträgen: letzter Fokus, offene Ansicht, erster Eintrag. */
const focusedKey = ref<string>()
const activeKey = computed(() => {
  const keys = visibleKeys.value
  return [focusedKey.value, currentKey.value].find((key) => key !== undefined && keys.includes(key)) ?? keys[0]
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
  const action = worktreeKeyAction(event.key, event.shiftKey)
  if (action === 'move') return focusNextEntry(event, items(), item)
  if (!action) return
  event.preventDefault()
  if (action === 'open') open(keyOf(item))
  else menuFromKeyboard(item)
}

/** Das Menü am Eintrag; der Hauptordner hat keins (Q29). */
function menuFromKeyboard(item: HTMLElement): void {
  const key = keyOf(item)
  if (key === MAIN) return
  const box = item.getBoundingClientRect()
  showMenu(key, box.left + 24, box.top + 26, item)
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
  if (restoreFocus) focusMenuOpener(() => menuOpener)
}

const menuWorktree = computed(() => store.worktrees.find(({ path }) => path === menu.value?.path))
const menuLabel = computed(() =>
  menuWorktree.value ? t.value.sidebar.worktreeList.actions(worktreeName(menuWorktree.value.path)) : ''
)
/** Der Schritt zuerst (worktree-management/32); Gesperrtes mit dem Wort, warum (worktree-management/18). */
const menuItems = computed<MenuItem[]>(() => {
  const worktree = menuWorktree.value
  if (!worktree) return []
  return toMenuItems(actionsOf(worktree).entries, runsOf(worktree.path))
})
/** Der Schritt je Zeile, einmal je Änderung und nicht bei jedem Wechsel des Fokus. */
const steps = computed(() => new Map(store.worktrees.map((worktree) => [worktree.path, actionsOf(worktree).step])))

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
      <div class="scroller">
        <div
          id="sidebar-worktree-list"
          ref="list"
          role="tree"
          :aria-label="t.sidebar.worktreeList.label"
          @keydown="onKeydown"
          @focusin="rememberFocus"
        >
          <WorktreeMainRow
            :sessions="mainSessions"
            :active="activeKey === MAIN"
            :current="currentKey === MAIN"
            @open="open(MAIN)"
          />
          <template v-for="group in groups" :key="group.id">
            <h3 v-if="group.heading" :id="group.id" role="none" class="side-section">{{ group.heading }}</h3>
            <ul class="side-items" v-bind="group.aria">
              <WorktreeItem
                v-for="worktree in group.worktrees"
                :key="worktree.path"
                :worktree="worktree"
                :sessions="sessionsOf(worktree.path)"
                :feature-title="featureTitle"
                :active="activeKey === worktree.path"
                :current="currentKey === worktree.path"
                :step="steps.get(worktree.path)"
                :ticket="workflow.ticketProgressOf(worktree.owner)"
                @open="open(worktree.path)"
                @open-session="emit('open-session', $event)"
                @menu="(x, y, opener) => showMenu(worktree.path, x, y, opener)"
              />
            </ul>
          </template>
        </div>
        <p v-if="!store.worktrees.length" class="empty">{{ t.sidebar.worktreeList.none }}</p>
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

<style scoped src="./worktree-list-empty.css"></style>

<style scoped>
.worktree-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
</style>
