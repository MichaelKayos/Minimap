<script setup lang="ts">
import { onWindowNotice } from '../window-notices'
import { appShortcut as shortcut } from '../app/shortcut'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import type { Environment } from '../../../shared/environment'
import { sessionStatuses, type SessionStatus } from '../../../shared/session'
import { announce, buildAnnouncement } from '../announcer'
import { api } from '../app/api'
import { useMessages } from '../i18n'
import { measureAfterPaint } from '../performance'
import { rasterTiles, type RasterTile } from '../raster-tiles'
import { isGridKey, nextTile } from '../grid-navigation'
import { isComplete, type Build } from '../start-steps'
import { useEditingStore } from '../stores/editing'
import { useDeletingStore } from '../stores/deleting'
import { useExplorerStore } from '../stores/explorer'
import { useSessionsStore } from '../stores/sessions'
import { useSidebarStore } from '../stores/sidebar'
import { drawerWidth } from '../sidebar-width'
import type { Session } from '../../../shared/session'
import { canOpen, useTerminalsStore } from '../stores/terminals'
import { useWorkflowStore } from '../stores/workflow'
import WorkflowView from './workflow/WorkflowView.vue'
import type { GoCommand } from '../../../shared/contract/go'
import AppIcon from './AppIcon.vue'
import ReadingView from './ReadingView.vue'
import ArchiveList from './ArchiveList.vue'
import EndedList from './EndedList.vue'
import EdgeDropZones from './EdgeDropZones.vue'
import EnvironmentDialogs from './EnvironmentDialogs.vue'
import EnvironmentHeader from './EnvironmentHeader.vue'
import EnvironmentStatusBar from './EnvironmentStatusBar.vue'
import FilePreview from './FilePreview.vue'
import NewSessionCard from './NewSessionCard.vue'
import OperationStack from './OperationStack.vue'
import OverviewTop from './OverviewTop.vue'
import RasterNotice from './RasterNotice.vue'
import SessionPicker from './SessionPicker.vue'
import SessionSwitcher from './SessionSwitcher.vue'
import SecondHalf from './SecondHalf.vue'
import SidePanel, { type SidebarTab } from './SidePanel.vue'
import SessionTile from './SessionTile.vue'
import SplitDivider from './SplitDivider.vue'
import TerminalHalf from './TerminalHalf.vue'
import TerminalPane from './TerminalPane.vue'

defineProps<{ environment: Environment }>()

const store = useSessionsStore()
const sidebarWidth = useSidebarStore()
const terminals = useTerminalsStore()
const explorer = useExplorerStore()
const workflow = useWorkflowStore()
const t = useMessages()
const edits = useEditingStore()
const deleting = useDeletingStore()
const drawerLayout = matchMedia('(max-width: 760px)')
const narrow = ref(drawerLayout.matches)
const sidebarOpen = ref(false)
const drawerVisible = computed(() => narrow.value && sidebarOpen.value)
const header = useTemplateRef('header')
const content = ref<HTMLElement>()
const overview = ref<HTMLElement>()
const overviewTop = useTemplateRef('overviewTop')
let overviewFocus: HTMLElement | undefined
/** Zeigt statt des Rasters die archivierten oder die beendeten Sessions. */
const list = ref<'archive' | 'ended'>()
/** Die Hälfte für das Terminal im Vollbild. */
const primaryHalf = useTemplateRef('primaryHalf')
/** Die zweite Hälfte, mit der Stelle für ihr Terminal. */
const secondHalf = useTemplateRef('secondHalf')
const secondSessionShown = computed(() => terminals.secondTerminalId)
const sessions = computed(() => store.sessions ?? [])
const rasterSessions = computed(() => store.inRaster ?? [])

function targetOf(sessionId: string): HTMLElement | undefined {
  if (sessionId === terminals.activeId) return primaryHalf.value?.stage ?? undefined
  if (sessionId === secondSessionShown.value) return secondHalf.value?.stage ?? undefined
  return terminals.tileSlots.get(sessionId)
}

/** Ein neuer Wert baut das Terminal neu, nach jedem Neuverbinden. */
function terminalKey(sessionId: string): string {
  return `${sessionId}#${terminals.attempts.get(sessionId) ?? 0}`
}

/** Das Terminal steht in einer Hälfte des Hauptbereichs, nicht als Vorschau auf der Kachel. */
function inHalf(sessionId: string): boolean {
  return sessionId === terminals.activeId || sessionId === secondSessionShown.value
}

// Auch beim Verlassen des Vollbilds: Ein gescheitertes Terminal ist dann weg,
// und die App versucht es einmal neu. Erst nach dem Zeichnen, sonst behielte
// Vue das alte Terminal ohne Prozess.
watch(
  [() => store.sessions, () => terminals.activeId],
  ([sessions]) => {
    if (sessions) terminals.syncWithSessions(sessions)
  },
  { immediate: true, flush: 'post' }
)

// Terminals hängen in der Reihenfolge des Rasters an (`attach-queue.ts`).
watch(() => (store.inRaster ?? []).map(({ id }) => id), (ids) => terminals.setTileOrder(ids), { immediate: true })

/** Ist der Hauptbereich geteilt, oder halbiert er sich schon beim Ziehen? */
const halved = computed(() => terminals.layout.primary !== 'full')
/** Wohin die erste Hälfte rückt und ob sie die aktive ist. */
const primaryClass = computed(() => ({
  half: halved.value,
  'at-left': terminals.layout.primary === 'left',
  'at-right': terminals.layout.primary === 'right',
  current: !!terminals.splitView.second && terminals.splitView.active === 'primary'
}))
const secondaryClass = computed(() => ({
  half: true,
  'at-left': terminals.layout.secondary === 'left',
  'at-right': terminals.layout.secondary === 'right',
  current: terminals.splitView.active === 'secondary'
}))
/** Anteil am Hauptbereich, neben- oder untereinander. */
function widthOf(side: 'full' | 'left' | 'right' | undefined): Record<string, string> {
  if (side === undefined || side === 'full') return {}
  return { '--main-share': `${terminals.shares[side]}%` }
}
const primaryStyle = computed(() => widthOf(terminals.layout.primary))
const secondaryStyle = computed(() => widthOf(terminals.layout.secondary))

/** Etwas anderes füllt den Hauptbereich statt Raster oder Archiv. */
const fullscreen = computed(
  () =>
    !!terminals.activeId ||
    !!terminals.readingId ||
    !!terminals.previewPath ||
    terminals.newSessionShown
)
const contextToolbar = fullscreen
/** Nur unsichtbar statt ausgeblendet, siehe Template. */
const overviewHidden = computed(() => fullscreen.value || !!list.value || !!workflow.view)
/** Die erste Hälfte zeigt eine Session, auch die neue ohne ID. */
const primaryTerminal = computed(() => !!terminals.activeId || terminals.newSessionShown)
/** Der Aufbau, solange er läuft oder scheiterte. Danach ist das Terminal zu sehen. */
function building(build: Build | undefined): Build | undefined {
  return build && !isComplete(build) ? build : undefined
}
const primaryBuild = computed(() => building(terminals.activeId
  ? terminals.builds.get(terminals.activeId)
  : terminals.newSessionShown ? terminals.newSession?.build : undefined))
const secondBuild = computed(() =>
  building(secondSessionShown.value ? terminals.builds.get(secondSessionShown.value) : undefined))
/** Ohne Session in der ersten Hälfte bleibt sie unsichtbar und ohne Lage. */
const primaryPlacement = computed(() => [{ hidden: !primaryTerminal.value }, primaryTerminal.value && primaryClass.value])
const primaryPlacementStyle = computed(() => (primaryTerminal.value ? primaryStyle.value : undefined))
/** Geteilt: Leseansicht und Vorschau zeigen das in ihrer Leiste. */
const split = computed(() => !!terminals.splitView.second)

// Jeder sichtbare Aufbau sagt Schritte, Abschluss und Fehler im Live-Bereich an (T17).
watch(
  () => terminals.activeId
    ? terminals.builds.get(terminals.activeId)
    : terminals.newSessionShown ? terminals.newSession?.build : undefined,
  (next, previous) => announce(buildAnnouncement(previous, next, t.value))
)
watch(
  () => secondSessionShown.value ? terminals.builds.get(secondSessionShown.value) : undefined,
  (next, previous) => announce(buildAnnouncement(previous, next, t.value))
)

/**
 * Die Schritte blenden nur über dem Terminal ihrer eigenen Session aus. Wechselt
 * die Hälfte zu einer anderen Session, verschwinden sie sofort (T18). Die neue
 * Session, die ihre ID bekommt, bleibt dieselbe.
 */
function fadeOnlyWithin(sessionId: () => string | undefined): () => string {
  const fade = ref(true)
  let frame = 0
  watch(sessionId, (_now, before) => {
    if (before === undefined) return
    fade.value = false
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => (fade.value = true))
  }, { flush: 'pre' })
  return () => (fade.value ? 'steps' : 'steps-switch')
}
const primaryFade = fadeOnlyWithin(() => terminals.activeId)
const secondFade = fadeOnlyWithin(() => secondSessionShown.value)

/** Die Kacheln des Rasters, mit der startenden Session an ihrem späteren Platz. */
const tiles = computed(() => store.inRaster === undefined ? [] : rasterTiles({
  sessions: store.inRaster,
  newSession: terminals.newSession,
  builds: terminals.builds
}))

/** Was im Raster den Fokus trägt: „Neue Session“ und je sichtbare Kachel ihr Titel. */
const tileTargets = '.new-session, .raster > article:not(.filtered-out) .open-session'

/** Pfeiltasten, Pos1 und Ende führen von Kachel zu Kachel, in der Lage des Rasters. */
function moveInRaster(event: KeyboardEvent): void {
  if (!isGridKey(event.key) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const targets = [...(overview.value?.querySelectorAll<HTMLElement>(tileTargets) ?? [])]
  const from = targets.findIndex((target) => target === event.target)
  if (from < 0) return
  // Die Lage der Karte, nicht die des Knopfs darin: So liegen Kacheln einer Zeile gleich hoch.
  const boxes = targets.map((target) => (target.closest('article, .new-card') ?? target).getBoundingClientRect())
  const to = nextTile(boxes, from, event.key)
  event.preventDefault()
  if (to !== undefined) targets[to]?.focus()
}

function openTile({ session, provisional }: RasterTile): void {
  if (!session.id) terminals.showStarting()
  else if (provisional) terminals.show(session.id)
  else terminals.openSession(session)
}

/** Der Start läuft im Terminal der App, weil Claude Code dort selbst nach einer Bestätigung fragt. */
const startsInTerminal = computed(() => !terminals.activeId && terminals.newSessionShown &&
  !!terminals.newSession?.inTerminal && !terminals.newSession.failure)
/** Die Anfrage des Starts im Terminal der App; sonst keine. */
const startRequestId = computed(() => (startsInTerminal.value ? terminals.newSession!.requestId : undefined))
/** Startet die neue Session im Terminal der App, zeigt das Terminal statt der Schritte. */
const primarySteps = computed(() => (startsInTerminal.value ? undefined : primaryBuild.value))
/** Ein Fehler beim Start der neuen Session; die Schritte einer vorhandenen Session kennen ihn selbst. */
const primaryFailure = computed(() => (terminals.activeId ? undefined : terminals.newSession?.failure))

/** „Erneut versuchen“ am gescheiterten Schritt: Start oder Verbinden. */
function retryPrimary(): void {
  if (terminals.activeId) terminals.retryAttach(terminals.activeId)
  else void terminals.retryNewSession()
}

/** Tasten während des Aufbaus gehen an das Terminal, sobald es steht. */
function typeAheadPrimary(event: KeyboardEvent): void {
  terminals.typeAhead(event, terminals.activeId)
}
const primarySessionId = computed(() => terminals.activeId ?? terminals.readingId)
const activeContextSessionId = computed(() =>
  terminals.primaryHasKeys ? primarySessionId.value : terminals.secondSession?.id
)
const otherHalfSessionId = computed(() => {
  if (!terminals.splitView.second) return undefined
  return terminals.primaryHasKeys ? terminals.secondSession?.id : primarySessionId.value
})

/** Aus der Suche: die Vorschau öffnen und die Datei im Baum zeigen. */
async function openFound(path: string): Promise<void> {
  terminals.closeSearch()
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

/** „Nächste Session, die dich braucht“: reihum in der Folge des Rasters. */
function openNextNeedingYou(): void {
  const waiting = tiles.value.map(({ session }) => session)
    .filter((session) => session.id && session.status === 'needs-you' && canOpen(session))
  const current = waiting.findIndex(({ id }) => id === activeContextSessionId.value)
  const next = waiting[(current + 1) % Math.max(waiting.length, 1)]
  if (!next || next.id === activeContextSessionId.value) {
    terminals.showNotice(t.value.environment.view.noneNeedsYou)
    return
  }
  list.value = undefined
  if (fullscreen.value) void openById(next.id)
  else terminals.openSession(next)
  sidePanel.value?.reveal(next.id)
}

const sidePanel = ref<InstanceType<typeof SidePanel>>()

/** Strg+Umschalt+E und Strg+Umschalt+S: der Reiter, mit dem Fokus in seinem Baum; im schmalen Fenster in der Schublade. */
async function showSidebarTab(tab: SidebarTab): Promise<void> {
  if (narrow.value && !drawerVisible.value) {
    sidebarOpen.value = true
    await nextTick()
  }
  await sidePanel.value?.show(tab, true)
}

/** Ein Klick im Session-Baum: die Session im Vollbild, aus jeder Ansicht. */
function openFromTree(session: Session): void {
  list.value = undefined
  if (fullscreen.value) void openById(session.id)
  else terminals.openSession(session)
  closeSidebarForSession()
}

/** „Daneben öffnen“ im Baum: neben dem, was offen ist; ohne Vollbild wie ein Klick. */
function openBesideFromTree(session: Session): void {
  if (!fullscreen.value || terminals.splitView.second) return openFromTree(session)
  terminals.openSessionAtEdge('right', session.id)
  closeSidebarForSession()
}

/** Ein Ticket aus dem Baum im Board, auch aus dem Vollbild. */
async function openTicketFromTree(path: string): Promise<void> {
  list.value = undefined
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

/** „Neue Session“ im leeren Baum: wie die Karte im Raster. */
function newSessionFromTree(): void {
  closeSidebar()
  void terminals.startNewSession()
}

/** „Daneben öffnen …“: das Popup mit dem Raster, wie der Knopf in der Kopfzeile. */
function openBeside(): void {
  if (!terminals.activeId && !terminals.readingId && !terminals.previewPath) {
    terminals.showNotice(t.value.environment.view.besideNeedsContent)
    return
  }
  terminals.openPicker()
}

/** Die Einträge unter „Gehe zu“, auch über ihr Kürzel aus dem Terminal. */
function goTo(command: GoCommand): void {
  // Ein Dialog oder die Suche liegt darüber und behält die Tastatur.
  if (terminals.dialogOpen || terminals.searchOpen || terminals.renameId) return
  if (command === 'backToGrid') {
    terminals.closePicker()
    void backToGrid()
  } else if (command === 'features') void showFeaturesFromMenu()
  else if (command === 'explorer' || command === 'sessions') void showSidebarTab(command)
  else if (command === 'nextNeedsYou') openNextNeedingYou()
  else openBeside()
}

/** „Gehe zu → Features“: auch aus dem Vollbild; eine Canvas mit Änderungen fragt erst. */
async function showFeaturesFromMenu(): Promise<void> {
  terminals.closePicker()
  await terminals.back()
  if (fullscreen.value) return
  list.value = undefined
  workflow.showFeatures()
}

/**
 * Wohin „◀“ im Vollbild führt, sagt der Knopf: ins Board, aus dem die Session
 * kam, in die Features oder ins Raster (workflow-board/38).
 */
const backTarget = computed(() => {
  const words = t.value.environment.view
  if (workflow.view === 'board' && workflow.feature) {
    return { label: words.board(workflow.feature.title), title: words.backToBoard(workflow.feature.title) }
  }
  if (workflow.view === 'features') return { label: words.features, title: words.backToFeatures }
  return { label: words.grid, title: words.backToGrid }
})

async function toggleSidebar(): Promise<void> {
  if (!narrow.value) return
  if (drawerVisible.value) return closeSidebar(true)
  sidebarOpen.value = true
  await nextTick()
  if (!drawerVisible.value) return
  // Gleich in den Baum des offenen Reiters: Pfeiltasten und Tippen wirken sofort.
  await sidePanel.value?.focusCurrent()
}

function closeSidebar(restoreFocus = false): void {
  if (!drawerVisible.value) return
  sidebarOpen.value = false
  if (restoreFocus) header.value?.focusToggle()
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
    const half = terminals.primaryHasKeys ? ':not(.second-half)' : '.second-half'
    const field = content.value?.querySelector<HTMLElement>(`.fullscreen${half} .xterm-helper-textarea`)
    // Ein Terminal, das erst anhängt, holt sich die Tastatur selbst; bis dahin bleibt sie am Knopf.
    if (field) field.focus({ preventScroll: true })
    else header.value?.focusToggle()
  })
}

function updateDrawerLayout(event: MediaQueryListEvent): void {
  narrow.value = event.matches
  if (!event.matches) sidebarOpen.value = false
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented || !drawerVisible.value) return
  if (document.querySelector('dialog:modal') || terminals.searchOpen || terminals.pickerOpen) return
  event.preventDefault()
  closeSidebar(true)
}

async function focusFilePreview(): Promise<void> {
  await nextTick()
  content.value?.querySelector<HTMLElement>(
    '.file-preview.current .body, .file-preview:not(.half) .body'
  )?.focus({ preventScroll: true })
}

function openFileFromDrawer(): void {
  if (!drawerVisible.value) return
  closeSidebar()
  void focusFilePreview()
}

function rememberOverviewFocus(event: FocusEvent): void {
  if (event.target instanceof HTMLElement) overviewFocus = event.target
}

async function showSessionList(kind: 'archive' | 'ended'): Promise<void> {
  workflow.close()
  list.value = kind
  await nextTick()
  if (list.value !== kind || fullscreen.value) return
  const heading = content.value?.querySelector<HTMLHeadingElement>(`.${kind} h1`)
  if (heading) {
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }
}

async function backToGrid(): Promise<void> {
  // Aus dem Vollbild zurück dorthin, wo es geöffnet wurde, etwa ins Board.
  // Vom Board selbst zurück ins Raster.
  if (!fullscreen.value) workflow.close()
  list.value = undefined
  // Eine Canvas mit Änderungen schreibt erst; der Fokus kommt zurück, wenn das Raster da ist.
  await terminals.back()
  await nextTick()
  if (fullscreen.value || list.value || workflow.view || terminals.dialogOpen || drawerVisible.value) return
  if (overviewFocus && overview.value?.contains(overviewFocus) && !overviewFocus.matches(':disabled')) {
    overviewFocus.focus()
  } else overviewTop.value?.focusHeading()
}

/** „Features“ über dem Raster: statt der Session-Listen das Board des Ordners. */
function showFeatures(): void {
  list.value = undefined
  workflow.showFeatures()
}

// Aus dem Vollbild führt „◀ Raster“ immer ins Raster, auch wenn es von außerhalb
// des Rasters kam, während das Archiv zu sehen war: aus einem anderen Fenster
// oder über Cmd+N.
watch(fullscreen, (shown) => {
  if (shown) list.value = undefined
})

// Der Dialog liegt über dem Raster.
watch(
  () => terminals.dialogOpen,
  (open) => {
    if (open) list.value = undefined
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

// Im Template gibt es `window` nicht.
const { choose: chooseEnvironment } = api.environments

// Bricht man ab oder lässt irgendwo sonst los, geht die Ansicht zurück ins
// Vollbild. Das Ende meldet der Browser an der Quelle; verschwindet sie, kommt es
// nicht an. Darum auch am Fenster, und zwar immer: Sonst bliebe das Ziehen hängen,
// solange keine Randzonen da sind.
const endFileDrag = (): void => terminals.fileDragEnded()
onMounted(() => {
  drawerLayout.addEventListener('change', updateDrawerLayout)
  window.addEventListener('dragend', endFileDrag)
  window.addEventListener('drop', endFileDrag)
  window.addEventListener('keydown', onKeydown, true)
})
onBeforeUnmount(() => {
  drawerLayout.removeEventListener('change', updateDrawerLayout)
  window.removeEventListener('dragend', endFileDrag)
  window.removeEventListener('drop', endFileDrag)
  window.removeEventListener('keydown', onKeydown, true)
})

let stopGo: (() => void) | undefined
let stopNotices: (() => void) | undefined
onMounted(() => {
  edits.follow()
  deleting.follow()
  terminals.follow()
  workflow.follow()
  void store.follow()
  sidebarWidth.follow()
  stopGo = api.go.onRequested(goTo)
  // Meldungen des Hauptprozesses für dieses Fenster (U8).
  stopNotices = onWindowNotice(({ message, detail }) => terminals.showNotice(message, detail))
})
onBeforeUnmount(() => {
  stopGo?.()
  stopNotices?.()
})

/** Je Status die Zahl der Sessions. Ohne bekannten Stand fehlt sie. */
const counts = computed(() => {
  // Alle, auch archivierte: Auch ihr Status zeigt, dass die Abfrage gelang.
  const all = store.sessions
  // Ohne gelungene Abfrage fehlen bei allen Sessions Status und Ort. Den Ort
  // *App* kennt die App auch ohne Abfrage.
  const known =
    all &&
    (!all.length || all.some((s) => s.status || (s.location && s.location !== 'app')))
  // Die beendeten stehen hinter ihrem Button.
  return sessionStatuses.filter((status) => status !== 'ended').map((status) => ({
    status,
    count: known ? store.inRaster?.filter((session) => session.status === status).length : undefined
  }))
})
const showCounts = computed(() => !!store.inRaster?.length && counts.value.every(({ count }) => count !== undefined))
/**
 * Die Zähler filtern das Raster, je Fenster (U6): Ein Klick zeigt nur Sessions
 * mit diesem Status, ein zweiter wieder alle. Ausgeblendete Kacheln bleiben
 * im Raster, damit ihre Terminals angehängt bleiben.
 */
const statusFilter = ref<SessionStatus>()
function toggleFilter(status: SessionStatus): void {
  statusFilter.value = statusFilter.value === status ? undefined : status
}
// Hat kein Session mehr diesen Status, zeigt das Raster wieder alle.
watch(counts, (latest) => {
  const active = latest.find(({ status }) => status === statusFilter.value)
  if (statusFilter.value && !active?.count) statusFilter.value = undefined
})
/** „Alle zeigen“ hebt den Filter auf; der Fokus geht an den Zähler, der ihn gesetzt hatte (F14). */
async function showAll(): Promise<void> {
  const status = statusFilter.value
  statusFilter.value = undefined
  await nextTick()
  overview.value?.querySelector<HTMLElement>(`.counts .status-${status} .count-filter`)?.focus()
}
/** Esc im Raster hebt einen Filter auf (F14). Ohne Filter geht Esc weiter. */
function clearFilterOnEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented || !statusFilter.value) return
  event.preventDefault()
  void showAll()
}
/**
 * Läuft eine Session in einem Terminal, sagt der Hinweis über dem Raster einmal,
 * wie sie live erscheint, statt auf jeder Kachel (app-rahmen/21, Q4).
 */
const runsInTerminal = computed(() =>
  !!store.inRaster?.some((session) => session.location === 'terminal' && !session.hostApp))
/** Eine neue Session, deren Status noch fehlt, bleibt immer sichtbar. */
function filteredOut(session: { status?: SessionStatus | undefined }): boolean {
  return !!statusFilter.value && !!session.status && session.status !== statusFilter.value
}
</script>

<template>
  <div class="environment" :style="sidebarStyle">
    <EnvironmentHeader ref="header" :environment="environment" :drawer-visible="drawerVisible" @toggle-sidebar="toggleSidebar" />
    <button v-if="drawerVisible" class="sidebar-scrim" tabindex="-1" aria-hidden="true"
      type="button" @click="closeSidebar(true)"></button>
    <aside id="environment-explorer" class="explorer" :class="{ 'drawer-open': drawerVisible }"
      :aria-label="t.sidebar.label" tabindex="-1">
      <SidePanel
        ref="sidePanel"
        :environment-name="environment.name"
        :environment-path="environment.path"
        :current-id="activeContextSessionId"
        :narrow="narrow"
        @open-file="openFileFromDrawer"
        @open="openFromTree"
        @open-beside="openBesideFromTree"
        @open-ticket="openTicketFromTree"
        @new-ticket-session="newTicketSessionFromTree"
        @new-session="newSessionFromTree"
      >
        <template #folder-action>
          <button type="button" class="button quiet switch-folder" :title="shortcut.titled(t.environment.view.switchFolder, 'openFolder')" @click="chooseEnvironment()">
            <AppIcon name="folder" /> {{ t.environment.view.switchFolder }}
          </button>
        </template>
      </SidePanel>
    </aside>
    <main class="workspace" :aria-label="t.environment.view.workspace" :inert="drawerVisible">
      <div v-if="contextToolbar" class="context-top" :inert="terminals.pickerOpen">
        <button type="button" class="button quiet back" :title="shortcut.titled(backTarget.title, 'backToGrid')" @click="backToGrid">
          <AppIcon name="back" /> <span class="back-label">{{ backTarget.label }}</span>
        </button>
        <SessionSwitcher
          :sessions="rasterSessions"
          :active-id="activeContextSessionId"
          :other-half-id="otherHalfSessionId"
          @open="openById"
        />
      </div>
      <div ref="content" class="content" :class="{ 'with-toolbar': contextToolbar }">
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
        <OverviewTop
          ref="overviewTop"
          :counts="counts"
          :show-counts="showCounts"
          :status-filter="statusFilter"
          :runs-in-terminal="runsInTerminal"
          @features="showFeatures"
          @list="showSessionList"
          @toggle="toggleFilter"
          @show-all="showAll"
        />
        <div class="raster" @keydown="moveInRaster">
          <NewSessionCard />
          <RasterNotice :empty="!tiles.length" />
          <!-- Die neue Session steht sofort im Raster, dort, wo sie nach dem Start steht (T16). -->
          <SessionTile
            v-for="tile in tiles"
            :key="tile.key"
            :class="{ 'filtered-out': filteredOut(tile.session) }"
            :session="tile.session"
            :provisional="tile.provisional"
            @open="openTile(tile)"
          />
        </div>
      </div>
      <ArchiveList v-if="list === 'archive'" v-show="!fullscreen" @back="backToGrid" />
      <EndedList v-if="list === 'ended'" v-show="!fullscreen" @back="backToGrid" />
      <WorkflowView v-if="workflow.view" v-show="!fullscreen" @back="backToGrid" />
      <TerminalHalf
        ref="primaryHalf"
        :placement="primaryPlacement"
        :placement-style="primaryPlacementStyle"
        :headed="primaryTerminal"
        :session-id="terminals.activeId"
        :sessions="sessions"
        :build="primarySteps"
        :fade="primaryFade()"
        :failure="primaryFailure"
        :takes-keys="!terminals.activeId"
        :start-request-id="startRequestId"
        @pointerdown.capture="terminals.activateHalf('primary')"
        @focusin="terminals.activateHalf('primary')"
        @ready="terminals.startInTerminal"
        @retry="retryPrimary"
        @confirm="terminals.confirmNewSession"
        @key="typeAheadPrimary"
      />
      <ReadingView
        v-if="terminals.readingId"
        :session-id="terminals.readingId"
        :sessions="sessions"
        :class="primaryClass"
        :style="primaryStyle"
        :split="split"
        :active="terminals.primaryHasKeys"
        @pointerdown.capture="terminals.activateHalf('primary')"
        @focusin="terminals.activateHalf('primary')"
        @back="backToGrid"
        @close="terminals.closeHalf('primary')"
      />
      <FilePreview
        v-if="terminals.previewPath"
        :key="terminals.previewPath"
        :path="terminals.previewPath"
        :class="primaryClass"
        :style="primaryStyle"
        :split="split"
        :active="terminals.primaryHasKeys"
        shared-toolbar
        @pointerdown.capture="terminals.activateHalf('primary')"
        @focusin="terminals.activateHalf('primary')"
        @back="backToGrid"
        @close="terminals.closeHalf('primary')"
      />
      <SecondHalf
        ref="secondHalf"
        :placement="secondaryClass"
        :placement-style="secondaryStyle"
        :sessions="sessions"
        :build="secondBuild"
        :fade="secondFade()"
        @back="backToGrid"
      />
      <SplitDivider v-if="terminals.splitView.second" />
      <EdgeDropZones v-if="terminals.zonesShown" />
      <SessionPicker v-if="terminals.pickerOpen" :sessions="rasterSessions" />
      <EnvironmentDialogs @open-found="openFound" />
      <!-- Hier entstehen die Terminals und warten, solange sie keinen Platz haben. -->
      <div class="parking" inert>
        <TerminalPane
          v-for="id in terminals.openIds"
          :key="terminalKey(id)"
          :session-id="id"
          :fullscreen="inHalf(id)"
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
.environment {
  position: relative;
  display: grid;
  grid-template-columns: var(--sidebar-width, 252px) minmax(0, 1fr);
  grid-template-rows: 53px minmax(0, 1fr) 30px;
  grid-template-areas: 'header header' 'explorer workspace' 'status status';
  height: 100vh;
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
  background: var(--sidebar);
  border-right: 1px solid var(--line);
}

.switch-folder {
  min-height: 30px;
  padding: 4px 8px;
  font-size: var(--text-s);
}

.workspace {
  --workspace-toolbar-height: 48px;
  grid-area: workspace;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  container-type: inline-size;
}

.context-top {
  position: relative;
  z-index: 25;
  display: flex;
  flex: 0 0 var(--workspace-toolbar-height);
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  padding: 6px 14px;
  border-bottom: 1px solid var(--line);
}

.context-top .back {
  padding-inline: 8px;
}

/* Ein langer Feature-Name kürzt sich; der Tooltip nennt ihn ganz. */
.context-top .back-label {
  max-width: 22ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.content {
  --header-height: 62px;
  --preview-toolbar-reserve: var(--workspace-toolbar-height);
  /* Rand des Rahmens (2 × 8px), Linie (2 × 1px) und Innenabstand (2 × 12px). */
  --terminal-frame-inset: 42px;
  flex: 1;
  position: relative;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  min-height: 0;
  /* Daraus berechnen die Terminals ihre Größe. */
  container-type: size;
}

.content.with-toolbar {
  --preview-toolbar-reserve: 0px;
}

/* Alle Ansichten liegen übereinander. */
.content > :not(.parking) {
  grid-area: 1 / 1;
}

/* `.fullscreen` ist die Wurzel von TerminalHalf.vue; sie trägt auch den Scope dieser Datei. */
.overview,
.fullscreen {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.overview {
  --overview-padding: clamp(22px, 3.2cqw, 48px);
  overflow: auto;
  /* Kommt oder geht die Scrollleiste, etwa mit einem Filter, bleibt das Raster stehen (F27). */
  scrollbar-gutter: stable;
}

.overview.hidden {
  --status-motion: paused;
}

/*
 * Geteilt oder beim Ziehen halbiert: Jede Hälfte nimmt ihren Anteil der Breite,
 * die erste an dem Rand, der der freien Hälfte gegenüberliegt. Den Anteil setzt
 * `widthOf` als `--main-share`.
 */
.half {
  width: var(--main-share);
}

.at-left {
  justify-self: start;
}

.at-right {
  justify-self: end;
}

/* Nur wenn geteilt ist: Genau eine Hälfte ist aktiv. */
.current {
  box-shadow: inset 0 2px var(--line-accent);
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
  padding-top: 32px;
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

@media (max-width: 760px) {
  .environment {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'header' 'workspace' 'status';
  }

  .explorer,
  .sidebar-scrim {
    position: absolute;
    inset: 53px 0 30px;
    z-index: 40;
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

  .explorer.drawer-open { display: flex; }

  .top { padding-top: 24px; }
}

@container (max-width: 560px) {
  .overview { --overview-padding: 14px; }
  .raster { grid-template-columns: minmax(0, 1fr); grid-auto-rows: auto; }
  .context-top { padding-inline: 9px; }
}

@media (max-width: 560px) {
  .half { width: auto; height: var(--main-share); justify-self: stretch; }
  .at-left { align-self: start; }
  .at-right { align-self: end; }
}
</style>
