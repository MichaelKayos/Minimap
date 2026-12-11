<script setup lang="ts">
/**
 * Der Reiter „Sessions“ der Seitenleiste (sessions/42): ein Feld „Session
 * suchen“ und darunter die Sessions des Ordners als Baum. Zeilen zeigen nur
 * den Status-Punkt; das Wort steht im `aria-label` und im Tooltip. Ein Klick
 * öffnet eine Session im Vollbild, Rechtsklick zeigt das Kontextmenü.
 * Eine oberste Session lässt sich auf eine Feature- oder Ticket-Zeile ziehen
 * und hängt danach dort, auf „Ohne Ticket“ an nichts mehr (sessions/54,
 * sessions/55); „Verknüpfen …“ im Kontextmenü öffnet die Auswahl. Ganz
 * unten stehen die Shells des Fensters unter „Terminals“ (terminal/45); ein
 * Klick öffnet sie wie ihre Kachel.
 */
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { menuEntries, treeHeadingCommands, type TreeHeadingState } from '../../../../shared/commands'
import type { Session } from '../../../../shared/session'
import { api } from '../../app/api'
import { toMenuItems, type MenuItem } from '../../menus/menu-items'
import { useMessages } from '../../composables/use-i18n'
import { useShellMenu } from '../../composables/use-shell-menu'
import { useSidebarDragSource } from '../../composables/use-sidebar-drag-source'
import { useNow } from '../../composables/use-now'
import { reportError } from '../../errors/report-error'
import { readableError } from '../../errors/readable-error'
import {
  ancestorKeys,
  carriedKeys,
  firstOpenable,
  renamedKeys,
  sessionTree,
  shellKey,
  sessionsUnder,
  typeAheadIndex,
  visibleRows,
  type TreeNode as AnyTreeNode,
  type TreeRow as AnyTreeRow
} from '../../sessions/session-tree'
import { treeKey, type TreeKeyAction } from '../../sessions/session-tree-keys'
import { activityWords, descendantActivityCounts, groupActivityWords } from '../../sessions/tree-activity'
import { tipSpot, tipTop } from '../../sessions/session-tree-tip'
import { TypedWord } from '../../terminal/typed-word'
import { sessionStatusWord, titleOf, waitingWord } from '../../sessions/status'
import { useSessionsStore } from '../../stores/sessions'
import { useSessionTreeCollapsedStore } from '../../stores/session-tree-collapsed'
import { useShellsStore } from '../../stores/shells'
import { shellStateWord } from '../../terminal/shell-facts'
import { useStartupStore } from '../../stores/startup'
import { useTerminalsStore } from '../../stores/terminals'
import { canOpen } from '../../sessions/session-facts'
import { useDialogsStore } from '../../stores/dialogs'
import { useNoticesStore } from '../../stores/notices'
import { useSessionMenuStore } from '../../stores/session-menu'
import { useDragStore } from '../../stores/drag'
import { useDrawerStore } from '../../stores/drawer'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import { useViewStore } from '../../stores/view'
import { startSessionDrag, startShellDrag } from '../../explorer/file-drag'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useTreeLinkDrag } from '../../composables/use-tree-link-drag'
import { linkableRow } from '../../sessions/session-tree-link'
import AppIcon from '../ui/AppIcon.vue'
import SessionTreeRow from './SessionTreeRow.vue'
import SessionTreeSearch from './SessionTreeSearch.vue'
import SessionTreeTip from './SessionTreeTip.vue'
import ContextMenu from '../ui/ContextMenu.vue'

type TreeNode = AnyTreeNode<Session>
type TreeRow = AnyTreeRow<Session>
type SessionRow = TreeRow & { node: Extract<TreeNode, { kind: 'session' }> }
type ShellNode = Extract<TreeNode, { kind: 'shell' }>

const props = defineProps<{
  currentId?: string | undefined
  /** Bezug für die gemerkten zugeklappten Zeilen; ohne sie gilt der Zustand nur, solange das Fenster offen ist. */
  environmentPath?: string | undefined
}>()
const emit = defineEmits<{
  open: [session: Session]
  'open-beside': [session: Session]
  'open-ticket': [path: string]
  'new-ticket-session': [path: string]
  'new-feature-session': [id: string]
  'new-session': []
}>()

const store = useSessionsStore()
/** Nur für die Gruppe „Terminals“: Shells zählen nirgends mit (Entscheidung 12). */
const shells = useShellsStore()
const shellMenuItems = useShellMenu()
const sidebar = useRightSidebarStore()
const sidebarDrag = useSidebarDragSource()
const terminals = useTerminalsStore()
const dialogs = useDialogsStore()
const notices = useNoticesStore()
const sessionMenu = useSessionMenuStore()
/** Neue Session und Fortsetzen sind aus, solange Claude Code nicht bereit ist (app-rahmen/32). */
const startup = useStartupStore()
const board = useWorkflowStateStore()
const drag = useDragStore()
const drawer = useDrawerStore()
const linkDrag = useTreeLinkDrag()
const mainView = useViewStore()
const t = useMessages()
const now = useNow()

const tree = useTemplateRef('tree')
const search = useTemplateRef('search')
/** Der Knopf eines leeren Baums („Neue Session“, „Suche leeren“). */
const emptyAction = useTemplateRef('emptyAction')
const query = ref('')
const searching = computed(() => !!query.value.trim())
const collapsedStore = useSessionTreeCollapsedStore()
/** Zugeklappte Überschriften und Sessions, gemerkt je Umgebung. „n beendet“ ist neu immer zu. */
const collapsed = computed<ReadonlySet<string>>({
  get: () => collapsedStore.collapsedOf(props.environmentPath),
  set: (keys) => collapsedStore.setCollapsed(props.environmentPath, keys)
})
const openFolds = ref(new Set<string>())
/** Die Zeile mit dem wandernden Tabindex. */
const focusKey = ref<string>()
/** Die Session, die sich zuletzt nicht öffnen ließ: Ihre Zeile zeigt den Grund. */
const failedId = ref<string>()
/** Zählt die Fehlschläge, damit Vorleser auch einen wiederholten melden. */
const failures = ref(0)

const nodes = computed(() =>
  sessionTree<Session>(
    {
      sessions: store.sessions ?? [],
      tickets: board.tickets,
      features: board.features,
      titleOf,
      shells: shells.shells.map(({ id, state }) => ({ id, title: shells.titleOf(id), ended: state !== 'open' })),
      query: query.value,
      now: now.value
    },
    { loose: t.value.sidebar.loose, hosted: t.value.sidebar.hosted, terminals: t.value.sidebar.shells.group }
  )
)
const hasEntries = computed(() => nodes.value.some((node) => node.kind !== 'terminals' || node.children.length > 0))

const rows = computed(() =>
  visibleRows(nodes.value, {
    collapsed: collapsed.value,
    openFolds: openFolds.value,
    searching: searching.value
  })
)

const currentKey = computed(() => props.currentId && `s:${props.currentId}`)
const activeKey = computed(() => {
  const keys = rows.value.map(({ node }) => node.key)
  if (focusKey.value && keys.includes(focusKey.value)) return focusKey.value
  if (currentKey.value && keys.includes(currentKey.value)) return currentKey.value
  return keys[0]
})

const rowOf = (key: string | undefined): TreeRow | undefined =>
  key === undefined ? undefined : rows.value.find(({ node }) => node.key === key)
const rowElement = (key: string | undefined): HTMLElement | undefined =>
  (key && tree.value?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)) || undefined

function focusRow(key: string | undefined): void {
  if (!key) return
  focusKey.value = key
  void nextTick(() => {
    const element = rowElement(key)
    element?.focus()
    element?.scrollIntoView({ block: 'nearest' })
  })
}

/** Ändert sich der Baum, bleibt der Fokus in ihm, auch wenn seine Zeile wegfällt. */
watch(rows, async () => {
  const focused = document.activeElement
  const inTree = !!focused && !!tree.value?.contains(focused)
  await nextTick()
  if (inTree && !tree.value?.contains(document.activeElement)) rowElement(activeKey.value)?.focus()
})

// ---------- Texte je Zeile ----------

const sessionOf = (node: TreeNode): Session | undefined => (node.kind === 'session' ? node.session : undefined)

/** Steht die Session schon in einem Feld der Anordnung (app-rahmen/39)? */
const inField = (session: Session): boolean => mainView.sessionsInPanes.has(session.id)

const shellOf = (node: TreeNode): ShellNode | undefined => (node.kind === 'shell' ? node : undefined)

/** Wie bei Sessions: im Feld, wenn sie in einem Feld der gezeigten Anordnung steht. */
const shellInField = (id: string): boolean => shells.paneOf(id) !== undefined

const inFieldRow = (row: TreeRow): boolean => {
  const shell = shellOf(row.node)
  if (shell) return shellInField(shell.shell.id)
  return !!sessionOf(row.node) && inField(sessionOf(row.node)!)
}

/** Die Shell im aktiven Feld ist hervorgehoben wie die aktuelle Session. */
const currentRow = (row: TreeRow): boolean => {
  const shell = shellOf(row.node)
  return shell ? shells.hasKeys(shell.shell.id) : row.node.key === currentKey.value
}

/** Titel und Zustand als Wort, ohne Farbe allein (Entscheidung 8). */
function shellWord(id: string): string {
  return shellStateWord(shells.byId(id) ?? { state: 'ended' }, t.value.environment.shell)
}

function shellLabel(node: ShellNode): string {
  const placed = shellInField(node.shell.id) ? t.value.sidebar.inField : ''
  return [node.title, t.value.sidebar.shells.kind, shellWord(node.shell.id), placed].filter(Boolean).join(', ')
}

/** Eine Session, die in keinem Feld steht und sich öffnen lässt, kann man an den Rand eines Feldes ziehen. */
function draggableSession(row: TreeRow): boolean {
  const session = sessionOf(row.node)
  if (!session || (inField(session) && !mainView.arrangement?.fixed) || !mainView.layout) return false
  return canOpen(session) || terminals.openIds.includes(session.id)
}

/** Zum Verknüpfen ziehbar: eine oberste Session, die in keinem Feld steht (sessions/54, sessions/55). */
const linkableSession = (row: TreeRow): boolean => linkableRow(row) && !inFieldRow(row)

const shellFillsWorkspace = (): boolean => !!mainView.layout && !!mainView.arrangement?.fixed

function draggableRow(row: TreeRow): boolean | undefined {
  const { node } = row
  if (node.kind === 'shell') return shellFillsWorkspace() || sidebar.canDock({ shellId: node.shell.id })
  if (node.kind !== 'session') return undefined
  return draggableSession(row) || linkableSession(row) || sidebar.canDock({ sessionId: node.session.id })
}

function dragStarted(row: TreeRow, event: DragEvent): void {
  hideTip()
  const shell = shellOf(row.node)
  if (shell) {
    const item = { shellId: shell.shell.id }
    if (!shellFillsWorkspace() || !event.dataTransfer) return sidebarDrag.start(event, item)
    startShellDrag(event.dataTransfer, item.shellId)
    drag.contentDragStarted(item)
    return
  }
  const session = sessionOf(row.node)
  if (!session || !event.dataTransfer) return event.preventDefault()
  const item = { sessionId: session.id }
  const toEdge = draggableSession(row)
  const toLink = linkableSession(row) && linkDrag.start(row, event.dataTransfer)
  const toSidebar = sidebar.canDock(item)
  if (!toEdge && !toLink && !toSidebar) return event.preventDefault()
  if (toEdge || toSidebar) {
    startSessionDrag(event.dataTransfer, session.id)
    drag.contentDragStarted(item, !toEdge)
  }
  if (toLink) event.dataTransfer.effectAllowed = toEdge || toSidebar ? 'linkMove' : 'link'
}

function dragEnded(): void {
  linkDrag.end()
  drag.fileDragEnded()
}

function sessionLabel(session: Session, title: string): string {
  const words = t.value.sidebar
  const count = session.subagents?.length ?? 0
  const placed = inField(session) ? words.inField : ''
  const busy = sessionBusyWord(session.id)
  return [
    title,
    sessionStatusWord(session.status),
    waitingWord(session),
    count ? words.subagents(count) : '',
    placed,
    busy
  ]
    .filter(Boolean)
    .join(', ')
}

function labelOf(row: TreeRow): string {
  const { node } = row
  const words = t.value.sidebar
  if (node.kind === 'session') {
    // Eingeklappt sagt sie auch, was unter ihr geschieht: Ihr Punkt fasst es zusammen.
    const below = row.expanded === false ? activityWords(descendantActivityCounts(node), t.value).join(', ') : ''
    return [sessionLabel(node.session, node.title), below && `${words.beneath} ${below}`].filter(Boolean).join(', ')
  }
  if (node.kind === 'shell') return shellLabel(node)
  if (node.kind === 'fold') {
    const busy = busyWord(node)
    return [words.endedLabel(node.children.length), busy].filter(Boolean).join(', ')
  }
  const activity = headingActivity(node)
  if (node.kind === 'ticket') {
    const prefix = node.featureTitle ? `${node.featureTitle}, ` : ''
    return `${prefix}${words.ticket(node.ticket.number, node.ticket.title)}${activity}`
  }
  return `${node.title}${activity}`
}

/** Was unter einer Überschrift geschieht, als Wörter zum Punkt: „, 1 braucht dich, 2 laufen“. */
function headingActivity(node: TreeNode): string {
  return groupActivityWords(node, t.value)
    .map((part) => `, ${part}`)
    .join('')
}

// ---------- Auf- und Zuklappen ----------

function setOpen(node: TreeNode, open: boolean): void {
  if (node.kind === 'fold') {
    const next = new Set(openFolds.value)
    if (open) next.add(node.key)
    else next.delete(node.key)
    openFolds.value = next
    return
  }
  const next = new Set(collapsed.value)
  if (open) next.delete(node.key)
  else next.add(node.key)
  collapsed.value = next
}

function toggle(row: TreeRow): void {
  if (row.expanded === undefined || searching.value) return
  setOpen(row.node, !row.expanded)
}

/** „Alle zuklappen“: jede Überschrift und Session mit Kindern, auch „n beendet“. */
function collapseAll(): void {
  const keys = new Set<string>()
  const walk = (list: readonly TreeNode[]): void =>
    list.forEach((node) => {
      if (node.kind !== 'fold' && node.children.length) keys.add(node.key)
      walk(node.children)
    })
  walk(nodes.value)
  collapsed.value = keys
  openFolds.value = new Set()
}

/** Deckt eine Session im Baum auf (Strg+Umschalt+A), ohne den Fokus zu nehmen. */
async function reveal(sessionId: Session['id']): Promise<void> {
  const key = `s:${sessionId}`
  // Verbirgt die Suche die Session, gilt die Suche nicht mehr.
  if (searching.value && !ancestorKeys(nodes.value, key)) {
    query.value = ''
    // Erst danach den Fokus setzen: Das Leeren der Suche setzt ihn zurück.
    await nextTick()
  }
  const above = ancestorKeys(nodes.value, key)
  if (!above) return
  collapsed.value = new Set([...collapsed.value].filter((one) => !above.includes(one)))
  openFolds.value = new Set([...openFolds.value, ...above.filter((one) => one.startsWith('fold:'))])
  focusKey.value = key
  await nextTick()
  rowElement(key)?.scrollIntoView({ block: 'nearest' })
}

// ---------- Öffnen ----------

function openSession(session: Session): void {
  hideTip()
  if (!canOpen(session) && !terminals.openIds.includes(session.id)) {
    failedId.value = session.id
    failures.value++
    focusRow(`s:${session.id}`)
    return
  }
  failedId.value = undefined
  focusKey.value = `s:${session.id}`
  emit('open', session)
}

/** Ein Terminal aus dem Baum öffnet sich in der Detailansicht. */
function openShell(id: string): void {
  hideTip()
  failedId.value = undefined
  focusKey.value = shellKey(id)
  void mainView
    .showDetail({ kind: 'shell', shell: id })
    .then((shown) => shown && drawer.close({ focusWorkspace: true }))
}

function newTerminal(node: TreeNode): void {
  setOpen(node, true)
  shells.openNew()
  drawer.close({ focusWorkspace: true })
}

/** „Erneut versuchen“: Kennt Minimap den Ort inzwischen, geht sie auf. */
function retry(sessionId: Session['id']): void {
  const session = store.sessions?.find(({ id }) => id === sessionId)
  if (session) openSession(session)
  else failedId.value = undefined
}

function activate(row: TreeRow): void {
  const session = sessionOf(row.node)
  const shell = shellOf(row.node)
  if (session) openSession(session)
  else if (shell) openShell(shell.shell.id)
  else toggle(row)
}

function clicked(row: TreeRow, event: MouseEvent): void {
  focusKey.value = row.node.key
  const onChevron = (event.target as Element).closest('.chevron')
  if (row.node.kind === 'session' && !onChevron) openSession(row.node.session)
  else if (row.node.kind === 'shell') openShell(row.node.shell.id)
  else toggle(row)
}

// ---------- Tastatur ----------

const typed = new TypedWord()

/** Womit eine Zeile sichtbar beginnt; bei Tickets auch Nummer und Titel allein. */
function startsOf(row: TreeRow): string[] {
  const { node } = row
  if (node.kind === 'session' || node.kind === 'shell') return [node.title]
  if (node.kind === 'ticket') return [node.featureTitle ?? '', node.ticket.number, node.ticket.title].filter(Boolean)
  if (node.kind === 'fold') return [t.value.sidebar.ended(node.children.length)]
  return [node.title]
}

function typeAhead(key: string, index: number): void {
  const found = typeAheadIndex(rows.value.map(startsOf), typed.add(key), index)
  if (found !== undefined) focusRow(rows.value[found]!.node.key)
}

function navigate(event: KeyboardEvent): void {
  // Tasten auf „Erneut versuchen“ gehören dem Knopf.
  if (!(event.target as Element).matches('[role="treeitem"]')) return
  hideTip()
  const action = treeKey(event, rows.value, activeKey.value, { searching: searching.value, typing: typed.typing() })
  if (!action) return
  if (action.kind === 'menu') return openMenuFromKeyboard(event, action.row)
  event.preventDefault()
  apply(action)
}

type Applied = Exclude<TreeKeyAction<TreeRow>, { kind: 'menu' }>
const applying: { [K in Applied['kind']]: (action: Extract<Applied, { kind: K }>) => void } = {
  focus: ({ key }) => focusRow(key),
  open: ({ rows: opened, open }) => opened.forEach(({ node }) => setOpen(node, open)),
  activate: ({ row }) => activate(row),
  search: () => focusSearch(),
  type: ({ key }) =>
    typeAhead(
      key,
      rows.value.findIndex(({ node }) => node.key === activeKey.value)
    ),
  stay: () => undefined
}

function apply<K extends Applied['kind']>(action: Extract<Applied, { kind: K }>): void {
  applying[action.kind as K](action)
}

/** Auf die Aktion bei leerer Liste, sonst in den Baum oder ins Suchfeld. */
function focusTree(): void {
  const key = activeKey.value
  if (emptyAction.value && !emptyAction.value.disabled) emptyAction.value.focus()
  else if (key) focusRow(key)
  else focusSearch()
}

function focusSearch(): void {
  search.value?.focus()
  search.value?.select()
}

// ---------- Suchfeld ----------

function searchKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    const first = firstOpenable(rows.value)
    focusRow(first?.key ?? rows.value[0]?.node.key)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    openFirst(event.target)
  } else if (event.key === 'Escape' && query.value) {
    event.preventDefault()
    event.stopPropagation()
    query.value = ''
  }
}

/** Enter im Suchfeld: die erste Session oder Shell. */
function openFirst(search: EventTarget | null): void {
  const first = firstOpenable(rows.value)
  if (!first) return
  // Die geöffnete Session soll die Tastatur bekommen; die Suche hält sie sonst fest (TerminalPane.vue).
  if (search instanceof HTMLElement) search.blur()
  if (first.kind === 'shell') openShell(first.shell.id)
  else openSession(first.session)
}

function clearSearch(): void {
  query.value = ''
  focusSearch()
}

watch(query, () => {
  focusKey.value = undefined
  failedId.value = undefined
})

/**
 * Bekommt eine Session eine neue ID (Fortsetzen, `/bg`), wandert die alte in `replaces`.
 * Fokus, Zugeklapptes, offenes Menü und Tooltip und der Fehler ihrer Zeile ziehen mit um.
 */
watch(
  () => store.sessions,
  (sessions) => {
    const renamed = renamedKeys(sessions ?? [])
    if (renamed.size) carryRenamed(renamed)
    dropStaleFailure(sessions)
  }
)

function carryRenamed(renamed: ReadonlyMap<string, string>): void {
  const moved = (key: string): string => renamed.get(key) ?? key
  // Nur bei einer Änderung schreiben: Jedes Setzen landet in den Einstellungen.
  const carried = carriedKeys(collapsed.value, renamed)
  if (carried) collapsed.value = carried
  openFolds.value = carriedKeys(openFolds.value, renamed) ?? openFolds.value
  if (focusKey.value) focusKey.value = moved(focusKey.value)
  if (failedId.value) failedId.value = moved(`s:${failedId.value}`).slice(2)
  if (menu.value) menu.value = { ...menu.value, key: moved(menu.value.key) }
  if (tip.value) tip.value = { ...tip.value, key: moved(tip.value.key) }
}

/** Ist die Session weg oder lässt sie sich inzwischen öffnen, gilt ihr Fehler nicht mehr. */
function dropStaleFailure(sessions: readonly Session[] | undefined): void {
  const failed = failedId.value && sessions?.find(({ id }) => id === failedId.value)
  if (failedId.value && (!failed || canOpen(failed))) failedId.value = undefined
}

// ---------- Tooltip ----------

/** Nur die Stelle; was der Tooltip zeigt, kommt live aus der Zeile. */
const tip = ref<{ key: string; top: number; left: number }>()
const tipBox = useTemplateRef('tipBox')
/** Jede Zeile hat einen Tooltip, nur „n beendet“ nicht: Ihr Text sagt schon alles. */
const tipNodeOf = (row: TreeRow | undefined) => (row && row.node.kind !== 'fold' ? row.node : undefined)
const tipNode = computed(() => tipNodeOf(rowOf(tip.value?.key)))
/** Der Zustand der Shell im Tooltip, als Wort. */
const tipShellWord = computed(() => (tipNode.value?.kind === 'shell' ? shellWord(tipNode.value.shell.id) : undefined))
let tipTimer: ReturnType<typeof setTimeout> | undefined
const TIP_DELAY_MS = 500

// Fällt die Zeile weg (archiviert, gefiltert), geht ihr Tooltip mit.
watch(tipNode, (node) => {
  if (tip.value && !node) hideTip()
})

function scheduleTip(row: TreeRow, element: HTMLElement | null): void {
  clearTimeout(tipTimer)
  if (tip.value?.key !== row.node.key) tip.value = undefined
  if (!tipNodeOf(row) || !element || menu.value) return
  const key = row.node.key
  tipTimer = setTimeout(() => {
    // Nur, wenn die Zeile noch da ist und Maus oder Fokus noch auf ihr stehen.
    if (!element.isConnected || !(element.matches(':hover') || element === document.activeElement)) return
    tip.value = { key, ...tipSpot(element.getBoundingClientRect(), window.innerWidth) }
    void nextTick(keepTipOnScreen)
  }, TIP_DELAY_MS)
}

/** Der Tooltip bleibt im Fenster. */
function keepTipOnScreen(): void {
  const height = tipBox.value?.height()
  if (!tip.value || !height) return
  const top = tipTop(tip.value.top, height, window.innerHeight)
  if (top !== tip.value.top) tip.value = { ...tip.value, top }
}

/** Rollen schließt einen sichtbaren Tooltip; ein wartender bleibt (Fokus mit Pfeiltasten rollt mit). */
function scrolled(): void {
  if (tip.value) hideTip()
}

/** Zeigt die Zeile darunter, warum sich ihre Session nicht öffnen ließ? */
const failedHere = (row: TreeRow): row is SessionRow =>
  row.node.kind === 'session' && failedId.value === row.node.session.id

function describedBy(row: TreeRow): string | undefined {
  const ids = [
    tipNode.value?.key === row.node.key && 'session-tree-tip',
    failedHere(row) && 'session-tree-error'
  ].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
}

function hideTip(): void {
  clearTimeout(tipTimer)
  tip.value = undefined
}

function focusedRow(row: TreeRow, event: FocusEvent): void {
  focusKey.value = row.node.key
  const element = event.target as HTMLElement
  if (element.matches(':focus-visible')) scheduleTip(row, element)
}

onBeforeUnmount(() => clearTimeout(tipTimer))

// ---------- Kontextmenü ----------

/** Wo und für welche Zeile; `id` zählt die Menüs, damit ein neues frisch beginnt. */
const menu = ref<{ id: number; key: string; x: number; y: number; keyboard: boolean }>()
let menuCount = 0
/** Einträge und Name kommen live aus der Zeile, etwa ein gesperrtes „Session beenden“ oder „Aufklappen“. */
const menuView = computed(() => {
  const row = rowOf(menu.value?.key)
  if (!row) return undefined
  const session = sessionOf(row.node)
  const shell = shellOf(row.node)
  const title = row.node.kind === 'session' ? row.node.title : (shell?.title ?? labelOf(row))
  return {
    label: t.value.sidebar.menuLabel(title),
    items: session ? sessionItems(session, title) : shell ? shellItems(shell.shell.id) : headingItems(row)
  }
})

// Fällt die Zeile weg (archiviert, umgezogen), schließt ihr Menü; der Fokus bleibt im Baum.
watch(menuView, (view) => {
  if (menu.value && !view) closeMenu(true)
})

/** Wie auf der Kachel (`sessionMenu.entries`), mit allen Einträgen. */
function sessionItems(session: Session, title: string): MenuItem[] {
  const ticket = sessionMenu.ticketOf(session)
  return toMenuItems(sessionMenu.entries(session, 'tree'), {
    'session-open': () => openSession(session),
    'session-beside': () => emit('open-beside', session),
    'session-right-sidebar': () => sessionMenu.choose({ sessionId: session.id, action: 'session-right-sidebar' }),
    'session-rename': () => {
      // Der Dialog gibt den Fokus beim Schließen dorthin zurück, wo er beim Öffnen stand: auf die Zeile.
      rowElement(`s:${session.id}`)?.focus()
      dialogs.openRename(session)
    },
    'session-archive': () => void archive(session, title),
    'session-ticket': () => ticket && emit('open-ticket', ticket),
    'session-link': () => {
      // Wie beim Umbenennen: Der Dialog gibt den Fokus beim Schließen an die Zeile zurück.
      rowElement(`s:${session.id}`)?.focus()
      dialogs.show({ kind: 'link', sessionId: session.id })
    },
    'session-resume': () => resume(session),
    'session-stop': () => void sessionMenu.stop(session)
  })
}

/** Wie ✕ und „Neu öffnen“ auf Kachel und Feld (terminal/45): Schließen fragt, solange ein Programm läuft. */
function shellItems(id: string): MenuItem[] {
  return shellMenuItems(id, () => rowElement(shellKey(id))?.focus())
}

function headingItems(row: TreeRow): MenuItem[] {
  const { node } = row
  const fold = node.kind === 'fold' ? node : undefined
  const sessions = fold ? sessionsUnder(fold) : []
  const ticket = node.kind === 'ticket' ? node.ticket.path : undefined
  const feature = node.kind === 'feature' ? board.features.find(({ id }) => id === node.feature) : undefined
  const state: TreeHeadingState = {
    kind: node.kind === 'hosted' || node.kind === 'session' || node.kind === 'shell' ? 'other' : node.kind,
    expanded: row.expanded,
    searching: searching.value,
    count: sessions.length,
    archiving: !!fold && archivingFolds.value.has(fold.key),
    startBlocked: feature?.sunset ? t.value.workflow.features.menu.sunset : startup.sessionBlockText
  }
  return toMenuItems(menuEntries(treeHeadingCommands, t.value, state, api.host.id), {
    'tree-archive-all': () => fold && void archiveAll(fold.key, sessions),
    'ticket-open': () => ticket && emit('open-ticket', ticket),
    'tree-new-session': () => {
      if (ticket) emit('new-ticket-session', ticket)
      else if (feature) emit('new-feature-session', feature.id)
      else if (node.kind === 'loose') emit('new-session')
    },
    'tree-new-terminal': () => newTerminal(node),
    'tree-toggle': () => toggle(row)
  })
}

function showMenu(row: TreeRow, x: number, y: number, keyboard = false): void {
  hideTip()
  focusKey.value = row.node.key
  menu.value = { id: ++menuCount, key: row.node.key, x, y, keyboard }
}

function openMenuFromKeyboard(event: KeyboardEvent, row: TreeRow): void {
  event.preventDefault()
  const box = rowElement(row.node.key)?.getBoundingClientRect()
  showMenu(row, (box?.left ?? 0) + 24, box?.bottom ?? 0, true)
}

function closeMenu(restoreFocus: boolean): void {
  const key = menu.value?.key
  menu.value = undefined
  if (!restoreFocus) return
  if (rowOf(key)) focusRow(key)
  // Ist die Zeile weg, dorthin, wo Strg+Umschalt+S den Fokus hinsetzt, sobald der Baum neu steht.
  else void nextTick(focusTree)
}

function resume(session: Session): void {
  void sessionMenu.choose({ sessionId: session.id, action: 'session-resume' })
}

/** Sessions, die gerade archiviert werden: Ihre Zeile zeigt Kreis und „wird archiviert …“. */
const archivingIds = ref(new Set<Session['id']>())

/** Was an einer Zeile gerade läuft, als Wort; `undefined`, solange nichts läuft. */
function busyWord(node: TreeNode): string | undefined {
  if (node.kind === 'fold') return archivingFolds.value.has(node.key) ? t.value.sidebar.archiving : undefined
  return node.kind === 'session' ? sessionBusyWord(node.session.id) : undefined
}

function sessionBusyWord(id: Session['id']): string | undefined {
  if (archivingIds.value.has(id)) return t.value.sidebar.archiving
  return terminals.resuming.has(id) ? t.value.sidebar.resuming : undefined
}

/** Archiviert eine Session; gibt den Grund zurück, wenn es nicht ging. */
async function archiveOne(sessionId: Session['id']): Promise<string | undefined> {
  archivingIds.value = new Set([...archivingIds.value, sessionId])
  try {
    const result = await store.archive(sessionId)
    return result.ok ? undefined : result.failure.message
  } catch (error) {
    reportError('Session archivieren', error)
    return readableError(error).text
  } finally {
    archivingIds.value = new Set([...archivingIds.value].filter((one) => one !== sessionId))
  }
}

async function archive(session: Session, title: string): Promise<void> {
  const reason = await archiveOne(session.id)
  if (reason) notices.showNotice(t.value.sidebar.archiveFailed(reason), title)
}

/** „n beendet“, deren Sessions gerade archiviert werden: Ihr Eintrag ist so lange gesperrt. */
const archivingFolds = ref(new Set<string>())

/** „Alle archivieren“ auf „n beendet“: eine nach der anderen, am Ende höchstens ein Hinweis. */
async function archiveAll(key: string, sessions: readonly Session[]): Promise<void> {
  archivingFolds.value = new Set([...archivingFolds.value, key])
  const reasons: string[] = []
  try {
    for (const session of sessions) {
      const reason = await archiveOne(session.id)
      if (reason) reasons.push(reason)
    }
  } finally {
    archivingFolds.value = new Set([...archivingFolds.value].filter((one) => one !== key))
  }
  const [reason] = reasons
  if (!reason) return
  const words = t.value.sidebar
  notices.showNotice(
    sessions.length === 1
      ? words.archiveFailed(reason)
      : words.archiveSomeFailed(reasons.length, sessions.length, reason)
  )
}

defineExpose({ focusTree, focusSearch, collapseAll, reveal })
</script>

<template>
  <div class="session-tree-panel">
    <SessionTreeSearch ref="search" v-model="query" @keydown="searchKeydown">
      <slot name="beside-search" />
    </SessionTreeSearch>
    <!-- Zwischen Suche und Baum: „Alle Sessions“ und „Features“ der Seitenleiste (SidePanel.vue). -->
    <slot name="above-tree" />
    <div class="scroller" @scroll="scrolled">
      <p v-if="failedId" id="session-tree-error" :key="failures" class="visually-hidden" role="alert">
        {{ t.sidebar.cannotOpen }} {{ t.sidebar.retryHint }}
      </p>
      <template v-if="!hasEntries">
        <!-- Ein Fehler beim Laden zählt vor der Suche: Sonst hieße er „Keine Session passt“. -->
        <div v-if="store.failure" class="empty" role="alert">
          <p>{{ store.failure.text }}</p>
        </div>
        <div v-else-if="searching" class="empty">
          <p>{{ t.sidebar.noMatch(query.trim()) }}</p>
          <button ref="emptyAction" type="button" class="button quiet" @click="clearSearch">
            {{ t.sidebar.clearSearch }}
          </button>
        </div>
        <div v-else-if="store.sessions" class="empty">
          <p>{{ t.sidebar.empty }}</p>
          <button
            ref="emptyAction"
            type="button"
            class="button quiet"
            :disabled="!!startup.sessionBlock"
            :title="startup.sessionBlockText"
            @click="emit('new-session')"
          >
            <AppIcon name="plus" /> {{ t.sidebar.newSession }}
          </button>
        </div>
      </template>
      <ul
        id="session-tree"
        ref="tree"
        role="tree"
        :aria-label="t.sidebar.sessions"
        @keydown="navigate"
        @mouseleave="hideTip"
        @mousedown="hideTip"
      >
        <template v-for="row in rows" :key="row.node.key">
          <SessionTreeRow
            :row="row"
            :query="query"
            :active="row.node.key === activeKey"
            :current="currentRow(row)"
            :in-field="inFieldRow(row)"
            :busy="busyWord(row.node)"
            :draggable="draggableRow(row)"
            :aria-label="labelOf(row)"
            :aria-describedby="describedBy(row)"
            :class="{ 'drop-target': row.node.key === linkDrag.dropKey.value }"
            @open-ticket="emit('open-ticket', $event)"
            @new-terminal="newTerminal(row.node)"
            @click="clicked(row, $event)"
            @contextmenu.prevent="showMenu(row, $event.clientX, $event.clientY)"
            @mouseenter="scheduleTip(row, $event.currentTarget as HTMLElement)"
            @dragstart="dragStarted(row, $event)"
            @dragend="dragEnded"
            @dragover="linkDrag.over(row, $event)"
            @dragleave="linkDrag.leave(row)"
            @drop="linkDrag.drop(row, $event)"
            @focus="focusedRow(row, $event)"
            @blur="hideTip"
          />
          <!-- Nur für die Maus: Vorleser hören den Grund über `aria-describedby`, Enter auf der Zeile versucht es erneut. -->
          <li v-if="failedHere(row)" role="none" aria-hidden="true" class="row-error">
            <span>{{ t.sidebar.cannotOpen }}</span>
            <button type="button" class="button quiet" tabindex="-1" @click="retry(row.node.session.id)">
              {{ t.sidebar.retry }}
            </button>
          </li>
        </template>
      </ul>
    </div>
    <SessionTreeTip
      v-if="tip && tipNode"
      ref="tipBox"
      :node="tipNode"
      :top="tip.top"
      :left="tip.left"
      :shell-word="tipShellWord"
    />
    <ContextMenu
      v-if="menu && menuView"
      :key="menu.id"
      :items="menuView.items"
      :x="menu.x"
      :y="menu.y"
      :label="menuView.label"
      :focus-first="menu.keyboard"
      @close="closeMenu"
    />
  </div>
</template>

<style scoped>
.session-tree-panel {
  --sidebar-row-end: 4px;
  --sidebar-action-inset: 2px;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
}

ul {
  margin: 0;
  padding: 0 var(--sidebar-row-end) 8px 8px;
  list-style: none;
}

/* Eine Feature- oder Ticket-Zeile, die die gezogene Session aufnähme. */
.drop-target {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
  background: var(--selected);
}

.row-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 2px 0 4px;
  padding: 4px 8px;
  color: var(--red);
  background: var(--red-bg);
  border: 1px solid var(--red-line);
  border-radius: var(--radius-s);
  font-size: var(--text-s);
}

.row-error span {
  flex: 1;
  min-width: 0;
}

.row-error .button {
  flex: none;
  min-height: 26px;
  padding: 2px 8px;
  color: var(--text);
  font-size: var(--text-s);
}

.empty {
  display: grid;
  justify-items: start;
  gap: 10px;
  padding: 6px 16px;
  color: var(--muted);
}

.empty p {
  margin: 0;
}
</style>
