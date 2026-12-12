<script setup lang="ts">
/**
 * Der Reiter „Worktrees“ der Seitenleiste (worktree-management/09, Spec
 * „Anzeige und Verwaltung“, wie im Clickdummy): Suche und Anzahl, dann der
 * Hauptordner als schmale Zeile (zählt nicht mit, ohne Menü, Q29), die
 * Worktrees neueste zuerst und darunter „Zusammengeführt (n)“. Ohne Git steht
 * „Kein Git“. Die Liste ist eine Tab-Stelle: ↑/↓, Pos1/Ende wandern, Enter
 * öffnet die Ansicht, Umschalt+F10 oder die Kontextmenü-Taste das Menü ⋯,
 * ebenso Rechtsklick (Q30).
 */
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { menuEntries, worktreeMenuCommands } from '../../../../shared/commands'
import { worktreeName, type WorktreeView } from '../../../../shared/git/worktrees'
import type { Session } from '../../../../shared/session'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { toMenuItems, type MenuItem } from '../../menus/menu-items'
import { ticketDone } from '../../../../shared/git/worktree-preselect'
import { sessionsIn, worktreeSections } from '../../sessions/worktree-list'
import { useWorktreeOffers } from '../../composables/use-worktree-offers'
import { heldLabels, heldOf, worktreeMenuState } from '../../sessions/worktree-offers'
import { nextEntryIndex } from '../../start/start-page'
import { useGitBranchStore } from '../../stores/git-branch'
import { useSessionsStore } from '../../stores/sessions'
import { useViewStore } from '../../stores/view'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorktreesStore } from '../../stores/worktrees'
import { useWorktreePreparationStore } from '../../stores/worktree-preparation'
import ContextMenu from '../ui/ContextMenu.vue'
import SidebarSearch from '../ui/SidebarSearch.vue'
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
const preparation = useWorktreePreparationStore()
const sessions = useSessionsStore()
const workflow = useWorkflowStateStore()
const gitBranch = useGitBranchStore()
const view = useViewStore()
const offersOf = useWorktreeOffers()
const list = useTemplateRef('list')
const search = useTemplateRef('search')
const query = ref('')
const wanted = computed(() => query.value.trim().toLocaleLowerCase())

/** Der Schlüssel des Hauptordners neben den Pfaden der Worktrees. */
const MAIN = '\0main'

function matchesSearch(...texts: (string | null)[]): boolean {
  return !wanted.value || texts.some((text) => text?.toLocaleLowerCase().includes(wanted.value))
}

const showMain = computed(() => matchesSearch(t.value.sidebar.worktreeList.mainFolder, gitBranch.branch))
const matches = computed(() => store.worktrees.filter(({ path, branch }) => matchesSearch(path, branch)))

/** Offene Worktrees, darunter „Zusammengeführt (n)“; leere Gruppen fehlen. */
const groups = computed(() => {
  const { open, merged } = worktreeSections(matches.value)
  return [
    { id: 'worktrees-open', heading: '', worktrees: open, aria: { 'aria-label': t.value.sidebar.worktreeList.label } },
    {
      id: 'worktrees-merged',
      heading: t.value.sidebar.worktreeList.merged(merged.length),
      worktrees: merged,
      aria: { 'aria-labelledby': 'worktrees-merged' }
    }
  ].filter(({ worktrees }) => worktrees.length)
})
const visibleKeys = computed(() => [
  ...(showMain.value ? [MAIN] : []),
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

function clearSearch(): void {
  query.value = ''
  search.value?.focus()
}

function searchKeydown(event: KeyboardEvent): void {
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key === 'Escape' && query.value) {
    event.preventDefault()
    event.stopPropagation()
    clearSearch()
  } else if (event.key === 'ArrowDown') {
    event.preventDefault()
    items()[0]?.focus()
  } else if (event.key === 'Enter' && visibleKeys.value[0] !== undefined) {
    event.preventDefault()
    if (event.target instanceof HTMLElement) event.target.blur()
    open(visibleKeys.value[0])
  }
}

/** Was eine Taste am Eintrag tut: wandern (wie auf der Startseite), öffnen oder das Menü. */
function actionOf(event: KeyboardEvent): 'move' | 'open' | 'menu' | undefined {
  if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) return 'menu'
  if (event.shiftKey) return undefined
  return event.key === 'Enter' ? 'open' : 'move'
}

/** ↑/↓, Pos1/Ende, Enter und das Menü, nur am Eintrag selbst, nicht an Knöpfen darin. */
function onKeydown(event: KeyboardEvent): void {
  const item = event.target as HTMLElement
  if (!item.matches('[data-worktree-item]') || event.altKey || event.ctrlKey || event.metaKey) return
  const action = actionOf(event)
  if (action === 'move') return moveFrom(item, event)
  if (!action) return
  event.preventDefault()
  if (action === 'open') open(keyOf(item))
  else menuFromKeyboard(item)
}

function moveFrom(item: HTMLElement, event: KeyboardEvent): void {
  const all = items()
  const to = nextEntryIndex(event.key, all.indexOf(item), all.length)
  if (to === undefined) return
  event.preventDefault()
  all[to]?.focus()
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
const menuItems = computed<MenuItem[]>(() => {
  const worktree = menuWorktree.value
  if (!worktree) return []
  const { path } = worktree
  // Gesperrt mit dem Wort, warum; neben der Basis statt „Aufräumen“ „Worktree entfernen …“ (worktree-management/18).
  const offers = offersOf(worktree)
  const state = worktreeMenuState(worktree, offers, store.offers, api.host.id)
  return toMenuItems(heldLabels(menuEntries(worktreeMenuCommands, t.value, state, api.host.id), offers), {
    'worktree-open-folder': () => void store.openFolder(path),
    'worktree-open-terminal': () => store.openShell(path),
    'worktree-copy-path': () => store.copyPath(path),
    'worktree-merge': () => store.merge(path),
    'worktree-clean-up': () => store.cleanUp(path),
    'worktree-remove-entry': () => store.removeEntry(path),
    'worktree-remove': () => store.removeWorktree(path),
    'worktree-prepare': () => void preparation.open(path)
  })
})

/** Was an jedem Worktree geht, einmal je Änderung, nicht je Zeile und Frage. */
const rowOffers = computed(() => new Map(store.worktrees.map((worktree) => [worktree.path, offersOf(worktree)])))
const rowOffersOf = (worktree: WorktreeView) => rowOffers.value.get(worktree.path) ?? offersOf(worktree)
const offerCleanUp = (worktree: WorktreeView): boolean =>
  store.offers.cleanUp && rowOffersOf(worktree).cleanUp === 'offered'
/** Ohne Suche und ohne Worktree: „Keine Worktrees“. */
const noWorktrees = computed(() => !wanted.value && !store.worktrees.length)
/** Das Ticket des Worktrees ist erledigt (worktree-management/24). */
const doneTicket = (worktree: WorktreeView): boolean => ticketDone(worktree.owner, workflow.tickets)
/** Gesperrtes „Aufräumen“ sagt, warum (worktree-management/18); leer, wenn es nicht gesperrt ist. */
const cleanUpHeld = (worktree: WorktreeView): string => heldOf('worktree-clean-up', rowOffersOf(worktree))

// Der Branch des Hauptordners kommt vom selben Beobachter wie in der Statusleiste.
let releaseBranch: (() => void) | undefined
onMounted(() => (releaseBranch = gitBranch.watch()))
onBeforeUnmount(() => releaseBranch?.())

/** Der Fokus in die Liste, etwa beim Wechsel auf den Reiter: auf ihre eine Tab-Stelle. */
function focusList(): void {
  const active = list.value?.querySelector<HTMLElement>('[data-worktree-item][tabindex="0"]')
  if (active) active.focus()
  else search.value?.focus()
}

defineExpose({ focusList })
</script>

<template>
  <div class="worktree-list">
    <p v-if="store.support === 'none'" class="empty">{{ t.sidebar.worktreeList.noGit }}</p>
    <template v-else-if="store.support === 'git'">
      <SidebarSearch
        ref="search"
        v-model="query"
        :label="t.sidebar.worktreeList.search"
        controls="sidebar-worktree-list"
        @keydown="searchKeydown"
      />
      <p class="caption">{{ t.sidebar.worktreeList.count(matches.length) }}</p>
      <div id="sidebar-worktree-list" ref="list" class="scroller" @keydown="onKeydown" @focusin="rememberFocus">
        <WorktreeMainRow
          v-if="showMain"
          :sessions="mainSessions"
          :active="activeKey === MAIN"
          :current="currentKey === MAIN"
          @open="open(MAIN)"
        />
        <div v-if="!visibleKeys.length" class="empty">
          <p role="status">{{ t.sidebar.worktreeList.noMatch(query.trim()) }}</p>
          <button type="button" class="button quiet" @click="clearSearch">{{ t.sidebar.clearSearch }}</button>
        </div>
        <p v-else-if="noWorktrees" class="empty">{{ t.sidebar.worktreeList.none }}</p>
        <template v-for="group in groups" :key="group.id">
          <h3 v-if="group.heading" :id="group.id" class="section">{{ group.heading }}</h3>
          <ul class="items" v-bind="group.aria">
            <WorktreeItem
              v-for="worktree in group.worktrees"
              :key="worktree.path"
              :worktree="worktree"
              :sessions="sessionsOf(worktree.path)"
              :feature-title="featureTitle"
              :active="activeKey === worktree.path"
              :current="currentKey === worktree.path"
              :offer-clean-up="offerCleanUp(worktree)"
              :clean-up-held="cleanUpHeld(worktree)"
              :ticket-done="doneTicket(worktree)"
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

.empty p {
  margin: 0 0 8px;
  overflow-wrap: anywhere;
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
</style>
