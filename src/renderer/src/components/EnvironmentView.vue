<script setup lang="ts">
import { onWindowNotice } from '../window-notices'
import { appShortcut as shortcut } from '../app/shortcut'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { choiceSummary } from '../new-session-options'
import type { Environment } from '../../../shared/environment'
import { sessionStatuses, type SessionStatus } from '../../../shared/session'
import { announce, buildAnnouncement } from '../announcer'
import { api } from '../app/api'
import { useMessages } from '../i18n'
import { measureAfterPaint } from '../performance'
import { rasterTiles, type RasterTile } from '../raster-tiles'
import { isGridKey, nextTile } from '../grid-navigation'
import { isComplete, type Build } from '../start-steps'
import { statusClass, statusCountWord, stopPhaseLabel } from '../status'
import { useEditingStore } from '../stores/editing'
import { useDeletingStore } from '../stores/deleting'
import { useExplorerStore } from '../stores/explorer'
import { useSessionsStore } from '../stores/sessions'
import { useSidebarStore } from '../stores/sidebar'
import { drawerWidth } from '../sidebar-width'
import type { Session } from '../../../shared/session'
import { canOpen, useTerminalsStore } from '../stores/terminals'
import { useWorkflowStore, type TemplateChoice } from '../stores/workflow'
import TemplatePicker from './workflow/TemplatePicker.vue'
import TemplateSplitButton from './workflow/TemplateSplitButton.vue'
import WorkflowView from './workflow/WorkflowView.vue'
import ProjectSetup from './setup/ProjectSetup.vue'
import type { GoCommand } from '../../../shared/contract/go'
import AppIcon from './AppIcon.vue'
import BrandLogo from './BrandLogo.vue'
import ReadingView from './ReadingView.vue'
import ArchiveList from './ArchiveList.vue'
import AskDialog from './AskDialog.vue'
import EndedList from './EndedList.vue'
import EdgeDropZones from './EdgeDropZones.vue'
import ErrorDetails from './ErrorDetails.vue'
import FilePreview from './FilePreview.vue'
import FileSearch from './FileSearch.vue'
import LoadingNotice from './LoadingNotice.vue'
import NewSessionDialog from './NewSessionDialog.vue'
import RenameDialog from './RenameDialog.vue'
import StopQuestionDialog from './StopQuestionDialog.vue'
import SessionHeader from './SessionHeader.vue'
import SessionPicker from './SessionPicker.vue'
import SessionSwitcher from './SessionSwitcher.vue'
import SidePanel, { type SidebarTab } from './SidePanel.vue'
import SessionTile from './SessionTile.vue'
import SplitDivider from './SplitDivider.vue'
import StartSteps from './StartSteps.vue'
import StartTerminal from './StartTerminal.vue'
import TerminalPane from './TerminalPane.vue'
import { reportError } from '../report-error'

defineProps<{ environment: Environment }>()

/** Der Git-Branch der Umgebung, solange sie zu einem Repo gehört. */
const gitBranch = ref<string>()
let stopGitBranch: (() => void) | undefined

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
const sidebar = ref<HTMLElement>()
const sidebarToggle = ref<HTMLButtonElement>()
const content = ref<HTMLElement>()
const overview = ref<HTMLElement>()
const overviewHeading = ref<HTMLHeadingElement>()
let overviewFocus: HTMLElement | undefined
/** Zeigt statt des Rasters die archivierten oder die beendeten Sessions. */
const list = ref<'archive' | 'ended'>()
/** Die Stelle für das Terminal im Vollbild. */
const stage = ref<HTMLElement>()
/** Die Stelle für das Terminal in der zweiten Hälfte. */
const secondStage = ref<HTMLElement>()
const secondSessionShown = computed(() => terminals.secondTerminalId)

function targetOf(sessionId: string): HTMLElement | undefined {
  if (sessionId === terminals.activeId) return stage.value
  if (sessionId === secondSessionShown.value) return secondStage.value
  return terminals.tileSlots.get(sessionId)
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

/** „Erneut versuchen“ am gescheiterten Schritt: Start oder Verbinden. */
function retryPrimary(): void {
  if (terminals.activeId) terminals.retryAttach(terminals.activeId)
  else void terminals.retryNewSession()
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
  if (restoreFocus) sidebarToggle.value?.focus()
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
    else sidebarToggle.value?.focus()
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
  } else overviewHeading.value?.focus({ preventScroll: true })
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

/** Mit Alt öffnet sich der Dialog, sonst startet sofort eine Session. */
function newSessionClicked(event: MouseEvent): void {
  if (event.altKey) return terminals.openDialog()
  // Der Rahmen soll unter 100 ms stehen: in einer Aufzeichnung zu sehen.
  const clickedAt = performance.now()
  void terminals.startNewSession()
  measureAfterPaint('minimap.sessions.new-frame', clickedAt)
}

/**
 * Der Pfeil neben „Mit Optionen“ (session-templates/07): Die gewählte Vorlage
 * für eine Session ohne Feature füllt den Prompt im Dialog „Neue Session“;
 * Ordner, Worktree und Modell wählt man dort.
 */
function continueWithTemplate(choice: TemplateChoice): void {
  terminals.openDialog({ name: '', prompt: workflow.promptOf(choice, { kind: 'session' }) })
}

/**
 * „Neue Session mit Datei…“ im Explorer (session-templates/08): Die Datei steht
 * als Erwähnung im Prompt, an der Stelle von `{{datei}}` oder am Anfang. Bei
 * mehreren markierten Dateien stehen alle dort, durch Leerzeichen getrennt (10).
 */
/** Der Satz unter dem Titel der Auswahl: die Datei, oder wie viele es sind. */
function fileSessionContext(paths: string[]): string {
  const words = t.value.workflow.templates.picker
  return paths.length === 1 ? words.forFile(paths[0]!) : words.forFiles(paths.length)
}

function continueWithFile(choice: TemplateChoice): void {
  const file = terminals.fileSession?.mention
  terminals.closeFileSession()
  terminals.openDialog({ name: '', prompt: workflow.promptOf(choice, { kind: 'session', file }) })
}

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
const { showStartPage } = api.app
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
  stopGitBranch?.()
  drawerLayout.removeEventListener('change', updateDrawerLayout)
  window.removeEventListener('dragend', endFileDrag)
  window.removeEventListener('drop', endFileDrag)
  window.removeEventListener('keydown', onKeydown, true)
})

let stopGo: (() => void) | undefined
let stopNotices: (() => void) | undefined
let stopChoices: (() => void) | undefined
/** Die gemerkte Wahl für den Schnellstart, kurz: „opus · plan · src/api“. Leer bei „Standard“. */
const quickChoices = ref('')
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
  stopChoices = api.newSession.onChoicesChanged((choices) => (quickChoices.value = choiceSummary(choices)))
  api.newSession.choices()
    .then((choices) => (quickChoices.value = choiceSummary(choices)))
    .catch((error: unknown) => reportError('Gemerkte Wahl lesen', error))
  stopGitBranch = api.git.onBranch((branch) => (gitBranch.value = branch))
  api.git.watchBranch()
})
onBeforeUnmount(() => {
  stopGo?.()
  stopNotices?.()
  stopChoices?.()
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
    <header class="app-header">
      <button type="button" class="brand" :title="t.environment.view.startPage" :inert="drawerVisible" @click="showStartPage()">
        <BrandLogo /> Minimap
      </button>
      <!-- Unter Windows steht der Ordner schon im Fenstertitel und in der Fußzeile (U5). -->
      <span v-if="api.host.id !== 'win32'" class="environment-label" :title="environment.path" :inert="drawerVisible">
        <AppIcon name="folder" /> <span>{{ environment.name }}</span>
      </span>
      <!-- Hinweis und Dialog „Projekt einrichten …“ (app-rahmen/22). -->
      <div class="inert-slot" :inert="drawerVisible">
        <ProjectSetup :environment-name="environment.name" />
      </div>
      <button
        ref="sidebarToggle"
        type="button"
        class="button quiet sidebar-toggle"
        :aria-label="t.sidebar.label"
        aria-controls="environment-explorer"
        :aria-expanded="drawerVisible"
        @click="toggleSidebar"
      >
        <AppIcon name="panel" />
      </button>
    </header>
    <button v-if="drawerVisible" class="sidebar-scrim" tabindex="-1" aria-hidden="true"
      type="button" @click="closeSidebar(true)"></button>
    <aside id="environment-explorer" ref="sidebar" class="explorer" :class="{ 'drawer-open': drawerVisible }"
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
          :sessions="store.inRaster ?? []"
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
        :class="{ hidden: fullscreen || !!list || !!workflow.view }"
        @focusin="rememberOverviewFocus"
        @keydown="clearFilterOnEscape"
      >
        <div class="top">
          <div class="overview-title">
            <h1 ref="overviewHeading" tabindex="-1">{{ t.environment.view.sessions }}</h1>
            <div class="list-buttons">
              <!-- Ein anderer Ort als die Session-Listen daneben: zuerst und mit Abstand; mit der Zahl, die dich braucht. -->
              <button
                type="button"
                class="button features-button"
                :title="t.workflow.features.openHint"
                :aria-label="workflow.needsYouTotal ? t.workflow.needsYou.featuresButton(workflow.needsYouTotal) : undefined"
                @click="list = undefined; workflow.showFeatures()"
              >
                <AppIcon name="board" /> {{ t.workflow.features.open }}
                <span v-if="workflow.needsYouTotal" class="status-needs-you status-word">{{ t.workflow.needsYou.count(workflow.needsYouTotal) }}</span>
              </button>
              <button
                type="button"
                class="button"
                :disabled="!store.ended?.length"
                @click="showSessionList('ended')"
              >
                <AppIcon name="history" /> {{ t.environment.view.ended(store.ended?.length ?? 0) }}
              </button>
              <!-- Wie „Beendet“: mit Zahl, bei 0 aus (U13). -->
              <button
                type="button"
                class="button"
                :disabled="!store.archived?.length"
                @click="showSessionList('archive')"
              >
                <AppIcon name="archive" /> {{ t.environment.view.archive(store.archived?.length ?? 0) }}
              </button>
            </div>
          </div>
          <!-- Ohne Sessions oder bekannten Stand keine Zeile aus Nullen und Strichen (L7). -->
          <span v-if="showCounts" id="count-filter-hint" class="visually-hidden">{{ t.environment.view.filterHint }}</span>
          <ul v-if="showCounts" class="counts" :aria-label="t.environment.view.countsLabel">
            <li v-for="{ status, count } in counts" :key="status" :class="statusClass(status)">
              <button
                type="button"
                class="count-filter"
                :aria-pressed="statusFilter === status"
                :disabled="!count && statusFilter !== status"
                :title="status === 'needs-you'
                  ? t.environment.view.filterHintNext(shortcut.command('nextNeedsYou'))
                  : t.environment.view.filterHint"
                aria-describedby="count-filter-hint"
                @click="toggleFilter(status)"
              >
                <span class="status-dot" aria-hidden="true"></span>
                <span><strong class="status-word">{{ count }}</strong> {{ statusCountWord(status, count ?? 0) }}</span>
              </button>
            </li>
            <!-- Mit Filter: der Weg zurück zu allen, sichtbar statt nur im Tooltip (F14). -->
            <li v-if="statusFilter" class="show-all">
              <button type="button" class="count-filter" :title="`${t.environment.view.showAll} (Esc)`" @click="showAll">
                {{ t.environment.view.showAll }}
              </button>
            </li>
          </ul>
          <p v-if="runsInTerminal" class="bg-hint">
            {{ t.environment.view.bgHintBefore }} <code>/bg</code> {{ t.environment.view.bgHintAfter }}
          </p>
        </div>
        <div class="raster" @keydown="moveInRaster">
          <div class="new-card">
            <button
              type="button"
              class="new-session"
              :title="t.environment.view.newSessionHint(shortcut.command('newSession'), shortcut.command('newSessionDialog'))"
              aria-describedby="new-session-hint"
              @click="newSessionClicked"
            >
              <span class="new-icon"><AppIcon name="plus" /></span>
              {{ t.environment.common.newSession }}
              <!-- Was der Schnellstart nimmt, wenn es vom Standard abweicht (U10). -->
              <small v-if="quickChoices" class="quick-choices">{{ quickChoices }}</small>
            </button>
            <!-- Der Pfeil öffnet die Vorlagen für eine Session ohne Feature; „Weiter“ führt in den Dialog. -->
            <TemplateSplitButton
              class="new-options-split"
              entry="session"
              :subject="() => ({ kind: 'session' })"
              arrow-class="button quiet"
              :context="t.workflow.templates.picker.forSession"
              :start-label="t.workflow.templates.picker.continue"
              :picker-title="t.workflow.templates.picker.sessionTitle"
              @start="continueWithTemplate"
            >
              <button type="button" class="button quiet new-options main" @click="terminals.openDialog()">
                {{ t.environment.view.withOptions }}
              </button>
            </TemplateSplitButton>
            <!-- Was sonst nur der Tooltip sagt, auch für die Tastatur (U25). -->
            <span id="new-session-hint" class="visually-hidden">
              {{ t.environment.view.newSessionHint(shortcut.command('newSession'), shortcut.command('newSessionDialog')) }}
            </span>
          </div>
          <div v-if="store.failure" class="notice" role="alert">
            {{ t.environment.view.loadFailed(store.failure.text) }}
            <ErrorDetails :error="store.failure" />
          </div>
          <LoadingNotice v-else-if="!store.sessions" :label="t.environment.view.loading" />
          <!-- Ein leeres Raster sagt den nächsten Schritt (L7, U4). -->
          <p v-else-if="!tiles.length" class="notice empty-raster">{{ t.environment.view.empty }}</p>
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
      <div
        class="fullscreen"
        :class="[{ hidden: !primaryTerminal }, primaryTerminal && primaryClass]"
        :style="primaryTerminal ? primaryStyle : undefined"
        @pointerdown.capture="terminals.activateHalf('primary')"
        @focusin="terminals.activateHalf('primary')"
      >
        <SessionHeader
          v-if="primaryTerminal"
          :session-id="terminals.activeId"
          :sessions="store.sessions ?? []"
        />
        <div class="terminal-frame">
          <div ref="stage" class="stage"></div>
          <!-- Verlangt Claude Code eine Bestätigung, fragt es in diesem Terminal selbst. -->
          <StartTerminal
            v-if="startsInTerminal"
            :key="terminals.newSession!.requestId"
            :request-id="terminals.newSession!.requestId"
            @ready="terminals.startInTerminal"
          />
          <Transition :name="primaryFade()">
            <StartSteps
              v-if="primaryBuild && !startsInTerminal"
              :build="primaryBuild"
              :failure="terminals.activeId ? undefined : terminals.newSession?.failure"
              :takes-keys="!terminals.activeId"
              @retry="retryPrimary"
              @confirm="terminals.confirmNewSession"
              @key="(event) => terminals.typeAhead(event, terminals.activeId)"
            />
          </Transition>
        </div>
      </div>
      <ReadingView
        v-if="terminals.readingId"
        :session-id="terminals.readingId"
        :sessions="store.sessions ?? []"
        :class="primaryClass"
        :style="primaryStyle"
        :split="!!terminals.splitView.second"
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
        :split="!!terminals.splitView.second"
        :active="terminals.primaryHasKeys"
        shared-toolbar
        @pointerdown.capture="terminals.activateHalf('primary')"
        @focusin="terminals.activateHalf('primary')"
        @back="backToGrid"
        @close="terminals.closeHalf('primary')"
      />
      <FilePreview
        v-if="terminals.secondPath"
        :key="`second:${terminals.secondPath}`"
        :path="terminals.secondPath"
        half="secondary"
        :class="secondaryClass"
        :style="secondaryStyle"
        split
        :active="!terminals.primaryHasKeys"
        shared-toolbar
        @pointerdown.capture="terminals.activateHalf('secondary')"
        @focusin="terminals.activateHalf('secondary')"
        @back="backToGrid"
        @close="terminals.closeHalf('secondary')"
      />
      <div
        v-if="secondSessionShown"
        class="fullscreen second-half"
        :class="secondaryClass"
        :style="secondaryStyle"
        @pointerdown.capture="terminals.activateHalf('secondary')"
        @focusin="terminals.activateHalf('secondary')"
      >
        <SessionHeader
          :session-id="secondSessionShown"
          :sessions="store.sessions ?? []"
          half="secondary"
        />
        <div class="terminal-frame">
          <div ref="secondStage" class="stage"></div>
          <Transition :name="secondFade()">
            <StartSteps
              v-if="secondBuild"
              :build="secondBuild"
              @retry="terminals.retryAttach(secondSessionShown!)"
              @key="(event) => terminals.typeAhead(event, secondSessionShown)"
            />
          </Transition>
        </div>
      </div>
      <ReadingView
        v-if="terminals.secondSession?.reading"
        :key="`second:${terminals.secondSession.id}`"
        :session-id="terminals.secondSession.id"
        :sessions="store.sessions ?? []"
        secondary
        split
        :active="!terminals.primaryHasKeys"
        :class="secondaryClass"
        :style="secondaryStyle"
        @pointerdown.capture="terminals.activateHalf('secondary')"
        @focusin="terminals.activateHalf('secondary')"
        @back="backToGrid"
        @close="terminals.closeHalf('secondary')"
      />
      <SplitDivider v-if="terminals.splitView.second" />
      <EdgeDropZones v-if="terminals.zonesShown" />
      <SessionPicker v-if="terminals.pickerOpen" :sessions="store.inRaster ?? []" />
      <TemplatePicker
        v-if="terminals.fileSession"
        entry="session"
        none
        :subject="{ kind: 'session', file: terminals.fileSession.mention }"
        :files="terminals.fileSession.paths.length"
        :title="t.workflow.templates.picker.sessionTitle"
        :context="fileSessionContext(terminals.fileSession.paths)"
        :start-label="t.workflow.templates.picker.continue"
        @close="terminals.closeFileSession"
        @start="continueWithFile"
      />
      <NewSessionDialog
        v-if="terminals.dialogOpen"
        :preset="terminals.dialogPreset"
        @cancel="terminals.closeDialog"
        @start="terminals.submitDialog"
      />
      <RenameDialog
        v-if="terminals.renameId"
        :key="terminals.renameId"
        :session-id="terminals.renameId"
        :sessions="store.sessions ?? []"
        @close="terminals.closeRename"
      />
      <StopQuestionDialog
        v-if="terminals.stopQuestion"
        :key="terminals.stopQuestion.requestId"
        :question="terminals.stopQuestion"
        @answer="terminals.answerStop"
      />
      <AskDialog v-if="edits.asking" :key="edits.asking.id" :ask="edits.asking" />
      <FileSearch
        v-if="terminals.searchOpen"
        @close="terminals.closeSearch"
        @open="openFound"
      />
      <!-- Hier entstehen die Terminals und warten, solange sie keinen Platz haben. -->
      <div class="parking" inert>
        <TerminalPane
          v-for="id in terminals.openIds"
          :key="`${id}#${terminals.attempts.get(id) ?? 0}`"
          :session-id="id"
          :fullscreen="id === terminals.activeId || id === secondSessionShown"
          :target="targetOf(id)"
        />
      </div>
      </div>
    </main>
    <footer class="statusbar" :inert="drawerVisible">
      <AppIcon name="folder" /> <span :title="environment.path">{{ environment.path }}</span>
      <span v-if="gitBranch" class="branch" :title="t.environment.view.branch(gitBranch)">
        <AppIcon name="branch" /> <span>{{ gitBranch }}</span>
      </span>
    </footer>
    <aside
      v-if="terminals.pendingStops.size || terminals.stopNotice || terminals.notice"
      class="operation-stack"
      :aria-label="t.environment.view.operations"
      @mouseenter="terminals.holdNotices(true)"
      @mouseleave="terminals.holdNotices(false)"
    >
      <section v-if="terminals.notice" class="operation window-notice" role="status">
        <p>{{ terminals.notice.text }}</p>
        <p v-if="terminals.notice.detail" class="notice-detail">{{ terminals.notice.detail }}</p>
        <button type="button" class="button quiet" @click="terminals.closeNotice">{{ t.environment.view.closeNotice }}</button>
      </section>
      <section v-for="[id, pending] in terminals.pendingStops" :key="id" class="operation">
        <strong>{{ pending.title }}</strong>
        <LoadingNotice :label="stopPhaseLabel(pending.phase)" />
      </section>
      <section v-if="terminals.stopNotice" class="operation" role="status">
        <strong>{{ terminals.stopNotice.title }}</strong>
        <p>{{ terminals.stopNotice.success ? t.environment.view.stopped : t.environment.view.stopFailed }}</p>
        <!-- Rückgängig: Die Unterhaltung blieb, sie läuft wieder an. -->
        <button
          v-if="terminals.stopNotice.success"
          type="button"
          class="button quiet undo-stop"
          @click="terminals.undoStop"
        >
          <AppIcon name="play" />
          {{ t.sessionDialogs.resume.resume }}
        </button>
      </section>
    </aside>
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

.app-header {
  grid-area: header;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 18px;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 4px 0;
  color: var(--text);
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  font-size: var(--text-l);
  font-weight: 720;
  letter-spacing: -.025em;
  cursor: pointer;
}

.brand:hover {
  color: var(--accent);
}

.brand .brand-logo {
  width: 24px;
  height: 24px;
  flex: none;
}

.environment-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding-left: 18px;
  border-left: 1px solid var(--line);
  color: var(--muted);
  font-size: var(--text-s);
}

.environment-label span,
.statusbar span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sidebar-toggle,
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

.statusbar {
  grid-area: status;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 0 15px;
  background: var(--sidebar);
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: var(--text-s);
}

.operation-stack {
  position: absolute;
  right: 12px;
  bottom: 42px;
  z-index: 24;
  display: grid;
  gap: 6px;
  width: min(340px, calc(100vw - 24px));
  pointer-events: none;
}

.operation {
  display: grid;
  gap: 4px;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow-wrap: anywhere;
}

.operation p {
  margin: 0;
  color: var(--muted);
}

/*
 * Der Stapel lässt Klicks durch. Hinweise nicht: Sie haben Knöpfe, und solange
 * die Maus auf ihnen liegt, bleiben sie stehen.
 */
.operation[role='status'] {
  pointer-events: auto;
  justify-items: start;
}

.operation .notice-detail {
  font-family: var(--mono);
  font-size: var(--text-s);
  /* Etwa eine Zeile je Eintrag, der sich nicht löschen ließ. */
  white-space: pre-line;
}

.statusbar .branch {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 40%;
  margin-left: 10px;
}

.statusbar .branch span {
  min-width: 0;
}

.statusbar .ui-icon {
  flex: none;
  width: 13px;
  height: 13px;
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

.terminal-frame {
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  margin: 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  overflow: hidden;
}

.terminal-frame:focus-within {
  border-color: var(--line-hover);
}

.terminal-frame:has(.drop-ready) {
  outline: 2px solid var(--accent);
}

.stage {
  position: relative;
  min-width: 0;
  min-height: 0;
}

/* Die Schritte liegen über dem Terminal und blenden aus, sobald sein Bild steht. */
.terminal-frame > .start-steps {
  grid-area: 1 / 1;
}

.steps-leave-active {
  transition: opacity 120ms ease-out;
}

.steps-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .steps-leave-active {
    transition: none;
  }
}

.top,
.raster {
  box-sizing: border-box;
  width: 100%;
  padding-inline: var(--overview-padding);
}

.top {
  padding-top: 32px;
}

.overview-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  flex-wrap: wrap;
  margin-bottom: 17px;
}

.overview-title h1 {
  margin: 0;
  font-size: var(--text-display);
  font-weight: 690;
  letter-spacing: -.035em;
  line-height: 1.2;
}

.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 17px;
  margin: 0 0 20px;
  padding: 0 0 17px;
  border-bottom: 1px solid var(--line);
  list-style: none;
  color: var(--muted);
  font-size: var(--text-s);
}

.count-filter {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: -3px -7px;
  padding: 3px 7px;
  color: inherit;
  font: inherit;
  background: none;
  border: 1px solid transparent;
  border-radius: var(--radius-round);
  cursor: pointer;
}

.count-filter:hover:not(:disabled) {
  background: var(--hover);
}

.count-filter[aria-pressed='true'] {
  color: var(--text);
  background: var(--surface);
  border-color: var(--status-color, var(--line));
}

.count-filter:disabled {
  cursor: default;
}

/* „Alle zeigen“: hinter den Zählern, ohne Punkt, im Ton des Texts. */
.show-all .count-filter {
  color: var(--text);
}

/* Einmal für alle Kacheln im Terminal (Q4): ruhig, unter den Zählern. */
.bg-hint {
  margin: -8px 0 20px;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Nur unsichtbar: Die Kachel bleibt im Raster, ihr Terminal angehängt. */
.raster > .filtered-out {
  display: none;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--status-color, var(--muted));
}

.counts strong {
  font-variant-numeric: tabular-nums;
}

.list-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* Ein anderer Ort als die beiden Session-Listen: mit Abstand davor. */
.features-button {
  margin-inline-end: 16px;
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

.notice {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}

/* Neben der Karte „Neue Session“, mittig zu ihr. */
.empty-raster {
  align-self: center;
  max-width: 36ch;
  line-height: 1.5;
}

.new-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 178px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-l);
  background: var(--inset);
}

.new-session {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 16px;
  color: var(--text);
  background: transparent;
  border: 0;
  font-size: var(--text-l);
  font-weight: 670;
  cursor: pointer;
}

.new-session::after {
  position: absolute;
  inset: 0;
  border-radius: var(--radius-l);
  content: '';
}

.new-session:focus-visible {
  outline: 0;
}

.new-session:focus-visible::after {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.new-card:hover {
  border-color: var(--line-accent);
  background: var(--accent-bg);
}

.new-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-m);
  color: var(--accent);
  background: var(--selected);
}

.quick-choices {
  max-width: 100%;
  overflow: hidden;
  color: var(--muted);
  font: 400 var(--text-s) var(--mono);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.new-options-split {
  /* Über der Fläche von „Neue Session“ (::after): Ein Klick hier startet keine Session. */
  position: relative;
  margin-top: -12px;
}

.new-options,
.new-options-split :deep(.arrow) {
  min-height: 26px;
  font-size: var(--text-s);
}

.new-options {
  padding: 3px 8px;
}

@media (max-width: 760px) {
  .environment {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'header' 'workspace' 'status';
  }

  .app-header {
    gap: 11px;
    padding-inline: 12px;
  }

  .environment-label { padding-left: 11px; }

  .sidebar-toggle {
    display: inline-flex;
    flex: none;
    margin-left: auto;
    padding-inline: 8px;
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
  .new-card { min-height: 116px; }
  .context-top { padding-inline: 9px; }
}

@media (max-width: 560px) {
  .half { width: auto; height: var(--main-share); justify-self: stretch; }
  .at-left { align-self: start; }
  .at-right { align-self: end; }
}

/* Im Kontrastmodus von Windows fällt die Füllung weg; der Rand hält den Punkt sichtbar (U25). */
/* Umschlag, nur damit die Kopfzeile ohne den Knopf `inert` sein kann. */
.inert-slot { display: contents; }

@media (forced-colors: active) {
  .status-dot {
    border: 1px solid CanvasText;
  }
}
</style>
