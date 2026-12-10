<script setup lang="ts">
import { onWindowNotice } from '../../shell/window-notices'
import { appShortcut as shortcut } from '../../app/shortcut'
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowReactive,
  useTemplateRef,
  watch
} from 'vue'
import type { Environment } from '../../../../shared/environment'
import { announce, buildAnnouncement } from '../../composables/use-announcer'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { measureAfterPaint } from '../../shell/performance'
import { rasterTiles, tileAction, type RasterTile } from '../../shell/raster-tiles'
import { gridKeyOf, nextTile } from '../../sessions/grid-navigation'
import { useStatusFilter } from '../../composables/use-status-filter'
import { clearsFilterOn, countsShown, statusCounts } from '../../sessions/status-filter'
import {
  closesDrawerOn,
  isFullscreen,
  showsFeaturesAfterBack,
  startsInTerminal as startsInAppTerminal,
  unfinishedBuild
} from '../../shell/workspace-view'
import { useEditingStore } from '../../stores/editing'
import { useDeletingStore } from '../../stores/deleting'
import { useExplorerStore } from '../../stores/explorer'
import { useSessionsStore } from '../../stores/sessions'
import { useSidebarStore } from '../../stores/sidebar'
import { useDrawerStore } from '../../stores/drawer'
import { drawerWidth } from '../../shell/sidebar-width'
import type { SidebarTab } from '../../../../shared/contract/app'
import type { Session } from '../../../../shared/session'
import { useTerminalsStore } from '../../stores/terminals'
import { canOpen } from '../../sessions/session-facts'
import { sessionsIn } from '../../sessions/worktree-list'
import { NO_WORKTREE } from '../../sessions/worktree-choice'
import { useDialogsStore } from '../../stores/dialogs'
import { useEntryMenuStore } from '../../stores/entry-menu'
import { useSessionMenuStore } from '../../stores/session-menu'
import { useDragStore } from '../../stores/drag'
import { useViewStore } from '../../stores/view'
import { useNewSessionStore } from '../../stores/new-session'
import { useNoticesStore } from '../../stores/notices'
import { useWorkflowStore } from '../../stores/workflow'
import { useWorktreesStore } from '../../stores/worktrees'
import { useOverlaysStore } from '../../stores/overlays'
import { useLayoutMemoryStore } from '../../stores/layout-memory'
import type { GoCommand } from '../../../../shared/contract/go'
import { planGo, type PaneAction } from '../../shell/go-commands'
import { useViewHistory } from '../../composables/use-view-history'
import { useWindowKey } from '../../composables/use-window-key'
import ArchiveList from '../sessions/ArchiveList.vue'
import EndedList from '../sessions/EndedList.vue'
import EnvironmentDialogs from '../dialogs/EnvironmentDialogs.vue'
import EnvironmentStatusBar from './EnvironmentStatusBar.vue'
import LayoutArea from './LayoutArea.vue'
import NewSessionCard from '../sessions/NewSessionCard.vue'
import OperationStack from './OperationStack.vue'
import RasterTop from '../sessions/RasterTop.vue'
import RasterNotice from './RasterNotice.vue'
import SidePanel from './SidePanel.vue'
import SessionTile from '../sessions/SessionTile.vue'
import PaneTerminal from '../terminal/PaneTerminal.vue'
import TerminalPane from '../terminal/TerminalPane.vue'
import WorktreeEnded from '../sessions/WorktreeEnded.vue'

// Erst beim Öffnen des Boards.
const WorkflowView = defineAsyncComponent(() => import('../workflow/WorkflowView.vue'))
/** Das Raster-Popup lädt erst, wenn es sich öffnet (Budget für den Einstieg, technik/142). */
const SessionPicker = defineAsyncComponent(() => import('../sessions/SessionPicker.vue'))

const props = defineProps<{ environment: Environment }>()

const store = useSessionsStore()
const sidebarWidth = useSidebarStore()
const terminals = useTerminalsStore()
const dialogs = useDialogsStore()
const entryMenu = useEntryMenuStore()
const sessionMenu = useSessionMenuStore()
const drag = useDragStore()
const mainView = useViewStore()
const newSessions = useNewSessionStore()
const notices = useNoticesStore()
const explorer = useExplorerStore()
const workflow = useWorkflowStore()
/** Die Worktrees der Umgebung: Erst mit ihnen gehören Sessions neben dem Ordner dazu (worktree-management/08). */
const worktrees = useWorktreesStore()
const overlays = useOverlaysStore()
const layoutMemory = useLayoutMemoryStore()
const t = useMessages()
const edits = useEditingStore()
const deleting = useDeletingStore()
const drawerLayout = matchMedia('(max-width: 760px)')
// Den Knopf der Schublade trägt die Titelzeile (app-rahmen/28).
const drawer = useDrawerStore()
drawer.narrow = drawerLayout.matches
drawer.open = false
const drawerVisible = computed(() => drawer.visible)
/** Im breiten Fenster eingeklappt: keine Spalte, der Arbeitsbereich hat die volle Breite (app-rahmen/31). */
const sidebarClosed = computed(() => !drawer.narrow && sidebarWidth.collapsed)
const content = ref<HTMLElement>()
const overview = ref<HTMLElement>()
const rasterTop = useTemplateRef('rasterTop')
let overviewFocus: HTMLElement | undefined
/** Zeigt statt des Rasters die archivierten oder die beendeten Sessions. */
const list = computed(() => mainView.list)
/** Die neue Session beim Start, mit der Stelle für ihr Terminal; sie hat noch kein Feld. */
const baseTerminal = useTemplateRef('baseTerminal')
/** Statt aller Sessions die eines Worktrees oder des Hauptordners, im selben Raster (worktree-management/09). */
const worktreeShown = computed(() => mainView.worktree)
const sessions = computed(() => store.sessions ?? [])
const rasterSessions = computed(() => store.inRaster ?? [])

/** Nach der ID der Session die Stelle auf ihrer Kachel für das Terminal (`SessionTile.vue`). */
const tileSlots = shallowReactive(new Map<string, HTMLElement>())
function setTileSlot(sessionId: string, slot: HTMLElement | undefined): void {
  if (slot) tileSlots.set(sessionId, slot)
  else tileSlots.delete(sessionId)
}

/** Nach der ID des Feldes die Stelle für sein Terminal (`LayoutPane.vue`). */
const paneStages = shallowReactive(new Map<string, HTMLElement>())
function setPaneStage(pane: string, stage: HTMLElement | undefined): void {
  if (stage) paneStages.set(pane, stage)
  else paneStages.delete(pane)
}

/** Wohin das Terminal der Session gehört: in sein Feld, sonst auf seine Kachel. */
function targetOf(sessionId: string): HTMLElement | undefined {
  const pane = mainView.paneOfTerminal(sessionId)
  return pane === undefined ? tileSlots.get(sessionId) : paneStages.get(pane)
}

/** Ein neuer Wert baut das Terminal neu, nach jedem Neuverbinden. */
function terminalKey(sessionId: string): string {
  return `${sessionId}#${terminals.attempts.get(sessionId) ?? 0}`
}

/** Das Terminal steht in einem Feld des Hauptbereichs, nicht als Vorschau auf der Kachel. */
function inPane(sessionId: string): boolean {
  return mainView.paneOfTerminal(sessionId) !== undefined
}

// Auch beim Verlassen des Vollbilds: Ein gescheitertes Terminal ist dann weg,
// und die App versucht es einmal neu. Erst nach dem Zeichnen, sonst behielte
// Vue das alte Terminal ohne Prozess.
watch(
  [() => store.sessions, () => mainView.terminalIds],
  ([sessions]) => {
    if (sessions) terminals.syncWithSessions(sessions)
  },
  { immediate: true, flush: 'post' }
)

// Terminals hängen in der Reihenfolge des Rasters an (`attach-queue.ts`).
watch(
  () => (store.inRaster ?? []).map(({ id }) => id),
  (ids) => terminals.setTileOrder(ids),
  { immediate: true }
)

/** Etwas anderes füllt den Hauptbereich statt Raster oder Archiv. */
const fullscreen = computed(() => isFullscreen(mainView))
/** Nur unsichtbar statt ausgeblendet, siehe Template. */
const overviewHidden = computed(() => fullscreen.value || !!list.value || !!workflow.view)
/** Der Aufbau der neuen Session, solange sie startet. */
const baseShownBuild = computed(() => (mainView.newSessionShown ? terminals.newSession?.build : undefined))
/** Der Aufbau, solange er läuft oder scheiterte. Danach ist das Terminal zu sehen. */
const baseBuild = computed(() => unfinishedBuild(baseShownBuild.value))

// Jeder sichtbare Aufbau sagt Schritte, Abschluss und Fehler im Live-Bereich an (T17).
watch(baseShownBuild, (next, previous) => announce(buildAnnouncement(previous, next, t.value)))

/** Die Kacheln des Rasters, mit der startenden Session an ihrem späteren Platz. */
const tiles = computed(() =>
  store.inRaster === undefined
    ? []
    : rasterTiles({
        sessions: store.inRaster,
        all: store.sessions ?? [],
        newSession: terminals.newSession,
        builds: terminals.builds
      })
)

/** In der Ansicht eines Worktrees bleiben die Kacheln der anderen nur unsichtbar, samt Terminal. */
function outsideWorktree(session: Session): boolean {
  const shown = worktreeShown.value
  return !!shown && (session.worktree ?? null) !== shown.path
}

/** Verborgen, samt Terminal: vom Filter der Status oder, in der Ansicht eines Worktrees, aus einem anderen. */
const tileHidden = (session: Session): boolean => filteredOut(session) || outsideWorktree(session)
/** In der Ansicht eines Worktrees oder des Hauptordners steht der Worktree nicht auf den Kacheln. */
const inWorktreeView = computed(() => !!worktreeShown.value)
/** Wo „Neue Session“ startet: im gezeigten Worktree, `NO_WORKTREE` im Hauptordner (Q29), leer im ganzen Raster. */
const newSessionWorktree = computed(() => worktreeShown.value && (worktreeShown.value.path ?? NO_WORKTREE))
/** Die Sessions sind gelesen, und keine steht im Raster. */
const rasterEmpty = computed(() => !!store.sessions && !tiles.value.length)
/** Der Hinweis zum leeren Raster, nicht in der Ansicht eines Worktrees. */
const noticeEmpty = computed(() => !worktreeShown.value && !tiles.value.length)

/** Die beendeten Sessions des gezeigten Worktrees, unter seinem Raster. */
const endedInWorktree = computed(() => (worktreeShown.value ? sessionsIn(store.ended, worktreeShown.value.path) : []))

/**
 * Ein Worktree oder, mit `null`, der Hauptordner aus dem Reiter „Worktrees“
 * (Q28, Q29): seine Sessions im Raster, auch aus dem Vollbild; eine Canvas mit
 * Änderungen fragt erst.
 */
async function openWorktree(path: string | null): Promise<void> {
  closeSidebar()
  drag.closePicker()
  await terminals.back()
  if (fullscreen.value) return
  workflow.close()
  mainView.dispatch({ type: 'worktree', path })
}

/** Aus der Ansicht eines Worktrees ins ganze Raster. */
function leaveWorktree(): void {
  if (worktreeShown.value) mainView.dispatch({ type: 'grid' })
}

// Wird der gezeigte Worktree aufgeräumt oder taugt Git nicht mehr, bleibt das ganze Raster.
watch([() => worktrees.worktrees, () => worktreeShown.value?.path], ([now, path]) => {
  if (path && worktrees.support !== undefined && !now.some((one) => one.path === path)) leaveWorktree()
})

/** Was im Raster den Fokus trägt: „Neue Session“ und je sichtbare Kachel ihr Titel. */
const tileTargets = '.new-session, .raster > article:not(.filtered-out) .open-session'

/** Pfeiltasten, Pos1 und Ende führen von Kachel zu Kachel, in der Lage des Rasters. */
function moveInRaster(event: KeyboardEvent): void {
  const key = gridKeyOf(event)
  if (!key) return
  const targets = [...(overview.value?.querySelectorAll<HTMLElement>(tileTargets) ?? [])]
  const from = targets.findIndex((target) => target === event.target)
  if (from < 0) return
  // Die Lage der Karte, nicht die des Knopfs darin: So liegen Kacheln einer Zeile gleich hoch.
  const boxes = targets.map((target) => (target.closest('article, .new-card') ?? target).getBoundingClientRect())
  const to = nextTile(boxes, from, key)
  event.preventDefault()
  if (to !== undefined) targets[to]?.focus()
}

function openTile(tile: RasterTile): void {
  const action = tileAction(tile)
  if (action === 'starting') newSessions.showStarting()
  else if (action === 'show') terminals.show(tile.session.id)
  else void terminals.openSession(tile.session)
}

/** Der Start läuft im Terminal der App, weil Claude Code dort selbst nach einer Bestätigung fragt. */
const startsInTerminal = computed(() =>
  startsInAppTerminal({ newSessionShown: mainView.newSessionShown, newSession: terminals.newSession })
)
/** Die Anfrage des Starts im Terminal der App; sonst keine. */
const startRequestId = computed(() => (startsInTerminal.value ? terminals.newSession!.requestId : undefined))
/** Startet die neue Session im Terminal der App, zeigt das Terminal statt der Schritte. */
const baseSteps = computed(() => (startsInTerminal.value ? undefined : baseBuild.value))
/** Ein Fehler beim Start der neuen Session. */
const baseFailure = computed(() => terminals.newSession?.failure)

/** Tasten während des Aufbaus gehen an das Terminal, sobald es steht. */
function typeAheadBase(event: KeyboardEvent): void {
  terminals.typeAhead(event, undefined)
}
/** Die Session des aktiven Feldes, im Session-Baum hervorgehoben. */
const activeContextSessionId = computed(() => mainView.activeTerminal ?? mainView.activeReading)

/** Aus der Suche: die Vorschau öffnen und die Datei im Baum zeigen. */
async function openFound(path: string): Promise<void> {
  dialogs.closeSearch()
  // Eine Canvas mit Änderungen fragt erst; der Fokus folgt der neuen Vorschau.
  await terminals.showFile(path)
  explorer.reveal(path)
  closeSidebar()
  await focusFilePreview()
}

/** Die gemeinsame Leiste wechselt die aktive Hälfte. */
async function openById(sessionId: string): Promise<void> {
  const session = store.sessions?.find(({ id }) => id === sessionId)
  if (!session) return
  const startedAt = performance.now()
  await terminals.switchSession(session)
  measureAfterPaint('minimap.sessions.switch', startedAt)
}

/** „Nächste Session, die dich braucht“ (aus `planGo`): öffnen und im Baum aufdecken. */
function openNextNeedingYou(next: Session): void {
  leaveList()
  if (fullscreen.value) void openById(next.id)
  else void terminals.openSession(next)
  sidePanel.value?.reveal(next.id)
}

const sidePanel = ref<InstanceType<typeof SidePanel>>()

/** Zeigt die Seitenleiste oder die Schublade. */
async function revealSidebar(): Promise<void> {
  if (drawer.narrow && !drawerVisible.value) {
    drawer.open = true
    await nextTick()
  } else if (sidebarClosed.value) {
    sidebarWidth.setCollapsed(false)
    await nextTick()
  }
}

/** Strg+Umschalt+E und Strg+Umschalt+S: der Reiter, mit dem Fokus in seinem Baum. */
async function showSidebarTab(tab: SidebarTab): Promise<void> {
  await revealSidebar()
  await sidePanel.value?.show(tab, true)
}

/** Strg+F: die Session-Suche der Seitenleiste, aus jeder Ansicht. */
async function searchSessions(): Promise<void> {
  await revealSidebar()
  await sidePanel.value?.searchSessions()
}

/**
 * Strg+F sucht überall Sessions, wie Strg+P Dateien. Nur die Feature-Übersicht hat eine eigene Suche
 * unter Strg+F; mit dem Fokus in der Seitenleiste gilt aber auch dort die Session-Suche.
 */
function searchesSessions(event: KeyboardEvent): boolean {
  if (!event[shortcut.modifier] || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'f') return false
  const inSidebar =
    event.target instanceof Node && !!document.getElementById('environment-explorer')?.contains(event.target)
  return inSidebar || workflow.view !== 'features'
}

/** Ein Klick im Session-Baum: die Session im Vollbild, aus jeder Ansicht. */
function openFromTree(session: Session): void {
  leaveList()
  if (fullscreen.value) void openById(session.id)
  else void terminals.openSession(session)
  closeSidebarForSession()
}

/** „Daneben öffnen“ im Baum: rechts neben dem aktiven Feld; ohne Anordnung wie ein Klick. */
function openBesideFromTree(session: Session): void {
  if (!mainView.layout) return openFromTree(session)
  terminals.openSessionBeside(session.id)
  closeSidebarForSession()
}

/** Ein Ticket aus dem Baum im Board, auch aus dem Vollbild. */
async function openTicketFromTree(path: string): Promise<void> {
  leaveList()
  await terminals.back()
  workflow.openTicket(path)
  closeSidebar()
}

/** „Neue Session zum Ticket …“: das Ticket im Board und der Start wie dort mit Optionen. */
async function newTicketSessionFromTree(path: string): Promise<void> {
  await openTicketFromTree(path)
  workflow.requestStart(path, true)
}

/** Die Breite der Seitenleiste; die Schublade höchstens bis 24 px vor den Rand. */
const sidebarStyle = computed(() => ({
  '--sidebar-width': `${sidebarWidth.shown}px`,
  '--drawer-width': `${drawerWidth(sidebarWidth.width, sidebarWidth.windowWidth)}px`
}))

/** „Neue Session“ dort, wo man ist, wie die Karte: `true`, wenn ein Worktree den Start übernimmt. */
const quickStartHere = (): boolean => worktrees.quickStartIn(newSessionWorktree.value, workflow.worktreeDefault)

/** „Neue Session“ im leeren Baum: wie die Karte im Raster. */
function newSessionFromTree(): void {
  closeSidebar()
  if (!quickStartHere()) void newSessions.startNewSession()
}

/** „Nächste Session, die dich braucht“ und „Rechts teilen“ ohne Anordnung: ein Hinweis. */
function showGoNotice(notice: 'noneNeedsYou' | 'besideNeedsContent'): void {
  notices.showNotice(t.value.environment.view[notice])
}

/** Die Einträge unter „Gehe zu“, auch über ihr Kürzel aus dem Terminal (`go-commands.ts`). */
function goTo(command: GoCommand): void {
  const plan = planGo(command, {
    // Die Dateisuche lädt nach und steht bis dahin nicht im Stapel.
    covered: overlays.has('dialog', 'search') || dialogs.searchOpen,
    hasLayout: !!mainView.layout,
    multiplePanes: mainView.isSplit,
    sessions: tiles.value.map(({ session }) => session),
    currentId: activeContextSessionId.value,
    canOpen
  })
  switch (plan.do) {
    case 'nothing':
      return
    case 'backToGrid':
      drag.closePicker()
      void backToGrid()
      return
    case 'features':
      void showFeaturesFromMenu()
      return
    case 'sidebarTab':
      void showSidebarTab(plan.tab)
      return
    case 'openSession':
      openNextNeedingYou(plan.session)
      return
    case 'notice':
      showGoNotice(plan.notice)
      return
    case 'pane':
      goInPane(plan.action)
  }
}

/** Teilen, Vergrößern, Schließen und Nachbarfeld wählen am aktiven Feld (aus `planGo`). */
function goInPane(action: PaneAction): void {
  if (action === 'maximize') {
    mainView.toggleMaximized()
    return
  }
  if (action === 'close') {
    void terminals.closePane(mainView.activePane)
    return
  }
  if ('focus' in action) {
    mainView.activateNeighbour(action.focus)
    return
  }
  // Das neue Feld ist leer und aktiv; es zeigt „Session wählen“, „Neue Session“ und „Datei wählen“.
  drag.closePicker()
  mainView.dispatch({ type: 'split', edge: action.split })
}

/**
 * „Gehe zu → Features“: auch aus dem Vollbild; eine Canvas mit Änderungen fragt erst.
 * `false`, wenn man dort geblieben ist.
 */
async function showFeaturesFromMenu(): Promise<boolean> {
  drag.closePicker()
  await terminals.back()
  if (!showsFeaturesAfterBack(mainView)) return false
  workflow.showFeatures()
  return true
}

/** Welche Übersicht zu sehen ist, für die Einträge über dem Session-Baum. */
const place = computed(() => {
  if (fullscreen.value || list.value || worktreeShown.value) return undefined
  return workflow.view ? 'features' : 'grid'
})

/** „Alle Sessions“ über dem Session-Baum: immer ins Raster, auch aus einem Board. */
function showGridFromTree(): void {
  closeSidebar()
  workflow.close()
  void backToGrid()
}

/**
 * Das Plus neben „Alle Sessions“: der Dialog „Neue Session“ über dem Raster, nie
 * über den Features. Aus einer Session, die man aus den Features geöffnet hat,
 * stünde sonst nach dem Vollbild das Feature Backlog darunter. Fragt eine Canvas
 * mit Änderungen und man bleibt, bleibt alles, wie es war.
 */
async function newSessionDialogFromTree(): Promise<void> {
  closeSidebar()
  drag.closePicker()
  await terminals.back()
  if (fullscreen.value) return
  workflow.close()
  leaveList()
  newSessions.openDialog()
}

/** „Features“ über dem Session-Baum, wie „Gehe zu → Features“. */
function showFeaturesFromTree(): void {
  closeSidebar()
  void showFeaturesFromMenu()
}

/**
 * Das Plus neben „Features“: in die Features und dort „Neues Feature“, denn der
 * Dialog gehört zur Feature-Ansicht (WorkflowView.vue). Bleibt man, wo man war, kein Dialog.
 */
async function newFeatureFromTree(): Promise<void> {
  closeSidebar()
  if (await showFeaturesFromMenu()) workflow.openNewFeature()
}

/**
 * Der Knopf der Seitenleiste in der Titelzeile (app-rahmen/28) und „Ansicht →
 * Seitenleiste“: im schmalen Fenster die Schublade, im breiten die Spalte.
 */
async function toggleSidebar(): Promise<void> {
  if (!drawer.narrow) {
    sidebarWidth.setCollapsed(!sidebarWidth.collapsed)
    if (sidebarWidth.collapsed) return
    // Wie bei der Schublade gleich in den Baum des offenen Reiters.
    await nextTick()
    return sidePanel.value?.focusCurrent()
  }
  if (drawerVisible.value) return closeSidebar(true)
  drawer.open = true
  await nextTick()
  if (!drawerVisible.value) return
  // Gleich in den Baum des offenen Reiters: Pfeiltasten und Tippen wirken sofort.
  await sidePanel.value?.focusCurrent()
}

/** Beim Einklappen geht der Fokus aus der Seitenleiste auf den Knopf, auch wenn ein anderes Fenster einklappt. */
watch(sidebarClosed, (closed) => {
  if (closed && document.getElementById('environment-explorer')?.contains(document.activeElement)) drawer.focusToggle()
})

function closeSidebar(restoreFocus = false): void {
  if (!drawerVisible.value) return
  drawer.open = false
  if (restoreFocus) drawer.focusToggle()
}

/**
 * Schließt die Schublade, nachdem eine Session geöffnet wurde: Der Fokus geht
 * in deren Terminal, nicht zurück zum Knopf. Solange die Schublade offen ist,
 * ist der Hauptbereich `inert`; erst nach dem Zeichnen nimmt das Terminal ihn an.
 */
function closeSidebarForSession(): void {
  if (!drawerVisible.value) return
  closeSidebar()
  void nextTick(() => {
    const field = content.value?.querySelector<HTMLElement>(
      `[data-pane="${mainView.activePane}"] .xterm-helper-textarea`
    )
    // Ein Terminal, das erst anhängt, holt sich die Tastatur selbst; bis dahin bleibt sie am Knopf.
    if (field) field.focus({ preventScroll: true })
    else drawer.focusToggle()
  })
}

function updateDrawerLayout(event: MediaQueryListEvent): void {
  drawer.narrow = event.matches
  if (!event.matches) drawer.open = false
}

/** Strg+F und Esc für die Schublade, im Erfassen; unter einem Overlay kommen sie nicht an (`useWindowKey`). */
function onKeydown(event: KeyboardEvent): void {
  if (searchesSessions(event)) {
    event.preventDefault()
    event.stopPropagation()
    void searchSessions()
    return
  }
  if (!closesDrawerOn(event, drawerVisible.value)) return
  event.preventDefault()
  closeSidebar(true)
}

async function focusFilePreview(): Promise<void> {
  await nextTick()
  content.value
    ?.querySelector<HTMLElement>(`[data-pane="${mainView.activePane}"] .file-preview .body`)
    ?.focus({ preventScroll: true })
}

function openFileFromDrawer(): void {
  if (!drawerVisible.value) return
  closeSidebar()
  void focusFilePreview()
}

function rememberOverviewFocus(event: FocusEvent): void {
  if (event.target instanceof HTMLElement) overviewFocus = event.target
}

/** Statt der Liste das Raster, falls eine Liste zu sehen ist. */
function leaveList(): void {
  if (list.value) mainView.dispatch({ type: 'grid' })
}

/**
 * „Anordnung öffnen“ (app-rahmen/43): die behaltene Anordnung, wie sie war; die
 * Tastatur geht an ihr zuletzt aktives Feld.
 */
async function openArrangement(): Promise<void> {
  mainView.unpark()
  await nextTick()
  const pane = content.value?.querySelector<HTMLElement>(`[data-pane="${mainView.activePane}"]`)
  const target = pane?.querySelector<HTMLElement>('.xterm-helper-textarea, .file-preview .body') ?? pane
  target?.focus({ preventScroll: true })
}

function showSessionList(kind: 'archive' | 'ended'): void {
  workflow.close()
  mainView.dispatch({ type: 'list', kind })
}

/** Zeigt sich eine Liste, auch per Zurück und Vor, bekommt ihre Überschrift den Fokus. */
watch(list, async (kind) => {
  if (!kind) return
  await nextTick()
  if (list.value !== kind || fullscreen.value) return
  const heading = content.value?.querySelector<HTMLHeadingElement>(`.${kind} h1`)
  if (heading) {
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }
})

async function backToGrid(): Promise<void> {
  // Aus dem Vollbild zurück dorthin, wo es geöffnet wurde, etwa ins Board.
  // Vom Board selbst zurück ins Raster.
  if (!fullscreen.value) {
    workflow.close()
    leaveList()
    leaveWorktree()
  }
  // Eine Canvas mit Änderungen schreibt erst; der Fokus kommt zurück, wenn das Raster da ist.
  await terminals.back()
  await nextTick()
  if (fullscreen.value || list.value || workflow.view || dialogs.dialogOpen || drawerVisible.value) return
  if (overviewFocus && overview.value?.contains(overviewFocus) && !overviewFocus.matches(':disabled')) {
    overviewFocus.focus()
  } else focusTopHeading()
}

/** Die Überschrift über dem Raster: die aller Sessions oder die des gezeigten Worktrees. */
function focusTopHeading(): void {
  rasterTop.value?.focusHeading()
}

// Zurück und Vor in der Titelzeile (app-rahmen/30).
useViewHistory()

// Der Dialog liegt über dem Raster.
watch(
  () => dialogs.dialogOpen,
  (open) => {
    if (open) leaveList()
  }
)

// Rückt eine Kachel oder ein Session-Schalter an eine neue Stelle, nimmt ihm der
// Umzug im Dokument den Fokus. Dieser Watcher läuft vor dem Zeichnen.
watch(
  () => store.inRaster,
  async () => {
    const focused = document.activeElement
    if (!(focused instanceof HTMLElement) || focused === document.body) return
    await nextTick()
    // Ohne Scrollen: Das Raster bleibt, wo es ist.
    if (document.activeElement === document.body) focused.focus({ preventScroll: true })
  }
)

// Bricht man ab oder lässt irgendwo sonst los, geht die Ansicht zurück ins
// Vollbild. Das Ende meldet der Browser an der Quelle; verschwindet sie, kommt es
// nicht an. Darum auch am Fenster, und zwar immer: Sonst bliebe das Ziehen hängen,
// solange keine Randzonen da sind.
const endFileDrag = (): void => drag.fileDragEnded()
useWindowKey(onKeydown, { capture: true })
let stopToggle: (() => void) | undefined
onMounted(() => {
  stopToggle = drawer.handleToggle(toggleSidebar)
  drawerLayout.addEventListener('change', updateDrawerLayout)
  window.addEventListener('dragend', endFileDrag)
  window.addEventListener('drop', endFileDrag)
})
onBeforeUnmount(() => {
  stopToggle?.()
  drawer.open = false
  drawerLayout.removeEventListener('change', updateDrawerLayout)
  window.removeEventListener('dragend', endFileDrag)
  window.removeEventListener('drop', endFileDrag)
})

let stopGo: (() => void) | undefined
let stopNotices: (() => void) | undefined
let stopSidebarToggle: (() => void) | undefined
onMounted(() => {
  edits.follow()
  deleting.follow()
  terminals.follow()
  newSessions.follow()
  // Menü und Kürzel „Neue Session“ starten wie die Karte: in der gezeigten Ansicht, im Raster nach dem Schalter.
  newSessions.onQuickStart(quickStartHere)
  dialogs.follow()
  sessionMenu.follow()
  entryMenu.follow()
  workflow.follow()
  worktrees.follow()
  store.follow()
  layoutMemory.follow()
  sidebarWidth.follow()
  stopSidebarToggle = api.app.onSidebarToggleRequested(() => void toggleSidebar())
  stopGo = api.go.onRequested(goTo)
  // Meldungen des Hauptprozesses für dieses Fenster (U8).
  stopNotices = onWindowNotice(({ message, detail }) => notices.showNotice(message, detail))
})
// Ein geöffnetes Epic wird nicht in eine andere Umgebung mitgenommen (workflow-board/49).
watch(
  () => props.environment.path,
  () => workflow.withoutEpic()
)
onBeforeUnmount(() => {
  workflow.withoutEpic()
  stopGo?.()
  stopNotices?.()
  stopSidebarToggle?.()
})

/** Was das Raster zeigt: alle laufenden Sessions oder die des gezeigten Worktrees. */
const rasterShown = computed(() =>
  worktreeShown.value && store.inRaster ? sessionsIn(store.inRaster, worktreeShown.value.path) : store.inRaster
)
/** Je Status die Zahl der Sessions; ohne bekannten Stand fehlt sie (`status-filter.ts`). */
const counts = computed(() => statusCounts(store.sessions, rasterShown.value))
const showCounts = computed(() => countsShown(rasterShown.value, counts.value))
/** Die Zähler filtern das Raster, je Fenster (U6). */
const {
  filter: statusFilter,
  toggle: toggleFilter,
  clear: clearFilter,
  filteredOut
} = useStatusFilter(() => counts.value)
/** „Alle zeigen“ hebt den Filter auf; der Fokus geht an den Zähler, der ihn gesetzt hatte (F14). */
async function showAll(): Promise<void> {
  const status = clearFilter()
  await nextTick()
  overview.value?.querySelector<HTMLElement>(`.counts .status-${status} .count-filter`)?.focus()
}
/** Esc im Raster hebt einen Filter auf (F14). Ohne Filter geht Esc weiter. */
function clearFilterOnEscape(event: KeyboardEvent): void {
  if (!clearsFilterOn(event, statusFilter.value)) return
  event.preventDefault()
  void showAll()
}
</script>

<template>
  <div class="environment" :class="{ 'side-closed': sidebarClosed }" :style="sidebarStyle">
    <button
      v-if="drawerVisible"
      class="sidebar-scrim"
      tabindex="-1"
      aria-hidden="true"
      type="button"
      @click="closeSidebar(true)"
    ></button>
    <aside
      id="environment-explorer"
      class="explorer"
      :class="{ 'drawer-open': drawerVisible }"
      :aria-label="t.sidebar.label"
      tabindex="-1"
    >
      <SidePanel
        ref="sidePanel"
        :environment-name="environment.name"
        :environment-path="environment.path"
        :current-id="activeContextSessionId"
        :narrow="drawer.narrow"
        @open-file="openFileFromDrawer"
        @open="openFromTree"
        @open-beside="openBesideFromTree"
        @open-ticket="openTicketFromTree"
        @new-ticket-session="newTicketSessionFromTree"
        @new-session="newSessionFromTree"
        :place="place"
        @all-sessions="showGridFromTree"
        @features="showFeaturesFromTree"
        @new-session-dialog="newSessionDialogFromTree"
        @new-feature="newFeatureFromTree"
        @open-worktree="openWorktree"
      />
    </aside>
    <main class="workspace" :aria-label="t.environment.view.workspace" :inert="drawerVisible">
      <div ref="content" class="content">
        <!--
        Nur unsichtbar statt ausgeblendet: So behält das Raster seinen Stand,
        und die Kacheln samt Terminals behalten Platz und Größe.
      -->
        <div
          ref="overview"
          class="overview"
          :class="{ hidden: overviewHidden }"
          @focusin="rememberOverviewFocus"
          @keydown="clearFilterOnEscape"
        >
          <RasterTop
            ref="rasterTop"
            :worktree="worktreeShown"
            :environment-path="environment.path"
            :counts="counts"
            :show-counts="showCounts"
            :status-filter="statusFilter"
            @back="backToGrid"
            @list="showSessionList"
            @open-layout="openArrangement"
            @toggle="toggleFilter"
            @show-all="showAll"
          />
          <div class="raster" :class="{ empty: rasterEmpty }" @keydown="moveInRaster">
            <NewSessionCard :worktree="newSessionWorktree" />
            <RasterNotice :empty="noticeEmpty" />
            <!-- Die neue Session steht sofort im Raster, dort, wo sie nach dem Start steht (T16). -->
            <SessionTile
              v-for="tile in tiles"
              :key="tile.key"
              :class="{ 'filtered-out': tileHidden(tile.session) }"
              :session="tile.session"
              :without-worktree="inWorktreeView"
              :provisional="tile.provisional"
              @open="openTile(tile)"
              @slot="setTileSlot"
            />
          </div>
          <WorktreeEnded :sessions="endedInWorktree" @open="openFromTree" />
        </div>
        <ArchiveList v-if="list === 'archive'" v-show="!fullscreen" @back="backToGrid" />
        <EndedList v-if="list === 'ended'" v-show="!fullscreen" @back="backToGrid" />
        <WorkflowView v-if="workflow.view" v-show="!fullscreen" :environment-path="environment.path" />
        <!-- Die neue Session beim Start: noch ohne ID und ohne Feld. -->
        <PaneTerminal
          v-if="mainView.newSessionShown"
          ref="baseTerminal"
          :placement="undefined"
          :placement-style="undefined"
          headed
          :session-id="undefined"
          :sessions="sessions"
          :build="baseSteps"
          fade="steps"
          :failure="baseFailure"
          :pane="undefined"
          takes-keys
          :start-request-id="startRequestId"
          @ready="newSessions.startInTerminal"
          @retry="newSessions.retryNewSession"
          @confirm="newSessions.confirmNewSession"
          @anyway="newSessions.startAnyway"
          @run="newSessions.runSetup"
          @cancel="newSessions.cancelNewSession"
          @key="typeAheadBase"
        />
        <!-- Auch hinter dem Raster: Die Anordnung bleibt mit allem darin erhalten (app-rahmen/43). -->
        <LayoutArea v-if="mainView.arrangement" :sessions="sessions" @back="backToGrid" @stage="setPaneStage" />
        <SessionPicker v-if="drag.pickerOpen" :sessions="rasterSessions" />
        <EnvironmentDialogs @open-found="openFound" />
        <!-- Hier entstehen die Terminals und warten, solange sie keinen Platz haben. -->
        <div class="parking" inert>
          <TerminalPane
            v-for="id in terminals.openIds"
            :key="terminalKey(id)"
            :session-id="id"
            :fullscreen="inPane(id)"
            :target="targetOf(id)"
          />
        </div>
      </div>
    </main>
    <EnvironmentStatusBar :path="environment.path" :inert="drawerVisible" />
    <OperationStack />
  </div>
</template>

<style scoped>
/* Unter der Titelzeile (TitleBar.vue in App.vue): Seitenleiste, Arbeitsbereich, Fußzeile. */
.environment {
  position: relative;
  display: grid;
  /* Siehe `.app-view.fixed` in styles/layout.css: Nichts in der Umgebung schiebt den Rahmen. */
  overflow: clip;
  grid-template-columns: var(--sidebar-width, 252px) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr) 30px;
  grid-template-areas: 'explorer workspace' 'status status';
  height: 100%;
}

.sidebar-scrim {
  display: none;
}

.explorer {
  position: relative;
  grid-area: explorer;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  /* Seamless mit der Titelzeile; zum Arbeitsbereich trennt eine Linie, die in der Titelzeile weiterläuft. */
  background: var(--sidebar);
  border-right: 1px solid var(--line);
}

/*
 * Die Scrollleisten von Explorer und Session-Baum zeigen sich erst, wenn die Maus über der Seitenleiste
 * steht oder der Fokus in ihr ist. Unsichtbar statt weg: Der Platz bleibt, nichts verrutscht.
 */
.explorer {
  scrollbar-color: transparent transparent;
}

.explorer:hover,
.explorer:focus-within {
  /* Wieder die Farbe der Seite (styles/tokens.css). */
  scrollbar-color: inherit;
}

/* Im breiten Fenster eingeklappt: keine Spalte, der Arbeitsbereich nimmt die volle Breite. */
.environment.side-closed {
  grid-template-columns: 0 minmax(0, 1fr);
}

.environment.side-closed .explorer {
  display: none;
}

.workspace {
  grid-area: workspace;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  container-type: inline-size;
  /* Die Linie unter der Titelzeile steht nur über dem Arbeitsbereich, nicht über der Seitenleiste. */
  border-top: 1px solid var(--line);
}

.content {
  --header-height: 62px;
  /* Rand des Rahmens (2 × 8px) und Innenabstand (2 × 12px); der Rahmen hat keine Linie. */
  --terminal-frame-inset: 40px;
  flex: 1;
  position: relative;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  min-height: 0;
  /* Daraus berechnen die Terminals ihre Größe. */
  container-type: size;
}

/* Alle Ansichten liegen übereinander. */
.content > :not(.parking) {
  grid-area: 1 / 1;
}

/* `.fullscreen` ist die Wurzel von PaneTerminal.vue; sie trägt auch den Scope dieser Datei. */
.overview,
.fullscreen {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.overview {
  --overview-padding: var(--page-inline);
  overflow: auto;
  /* Kommt oder geht die Scrollleiste, etwa mit einem Filter, bleibt das Raster stehen (F27). */
  scrollbar-gutter: stable;
}

.overview.hidden {
  --status-motion: paused;
}

.hidden,
.parking {
  visibility: hidden;
}

.parking {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
}

/* `.top` ist die Wurzel von OverviewTop.vue: Breite und Abstände wie beim Raster. */
.top,
.raster {
  box-sizing: border-box;
  width: 100%;
  padding-inline: var(--overview-padding);
}

.top {
  padding-top: var(--page-top);
}

/* Nur unsichtbar: Die Kachel bleibt im Raster, ihr Terminal angehängt. */
.raster > .filtered-out {
  display: none;
}

/*
 * So viele Spalten, wie Platz ist (U6). 428 px: Mit dem Maßstab 0,64 der
 * Vorschau (TerminalPane.vue) zeigt eine Kachel 80 Spalten des Terminals
 * (80 × 7,62 px × 0,64 + Ränder), und bei 1200 × 800 bleiben es zwei Spalten.
 */
.raster {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(428px, 100%), 1fr));
  grid-auto-rows: minmax(240px, auto);
  align-content: start;
  gap: 14px;
  padding-bottom: 36px;
}

/* Noch keine Sessions: eine Spalte, die Karte so breit wie eine Kachel und nur so hoch wie nötig, der Hinweis darunter. */
.raster.empty {
  grid-template-columns: minmax(0, 428px);
  grid-auto-rows: auto;
}

@media (max-width: 760px) {
  .environment {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'workspace' 'status';
  }

  /* Ziehflächen kennen keinen z-index: Was über der Titelzeile liegen kann, zieht nie das Fenster. */
  .explorer,
  .sidebar-scrim {
    position: absolute;
    inset: 0 0 30px;
    z-index: 40;
    -webkit-app-region: no-drag;
  }

  .sidebar-scrim {
    display: block;
    background: var(--backdrop);
    border: 0;
  }

  .explorer {
    display: none;
    right: auto;
    width: var(--drawer-width, 252px);
    z-index: 41;
  }

  .explorer.drawer-open {
    display: flex;
  }
}

@container (max-width: 560px) {
  .overview {
    --overview-padding: 14px;
  }
  .raster {
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: auto;
  }
}
</style>
