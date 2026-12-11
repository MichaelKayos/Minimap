<script setup lang="ts">
/**
 * Die Canvas-Datei einer Hälfte. Der Zustand liegt in `composables/use-canvas-document.ts`; hier kommen Wächter,
 * Dateiknoten und Markdown dazu, Vue Flow zeichnet, und das Bearbeiten (Ziehen, Größe, Kanten,
 * Textfeld, Leisten, Tasten) ruft nur die Schritte aus `shared/canvas/edit.ts` auf. Der Ausschnitt
 * passt sich nur beim ersten Stand an.
 */
import {
  Background,
  VueFlow,
  useVueFlowStore,
  type ConnectEndEvent,
  type Connection,
  type EdgeReconnectEvent,
  type EdgeReconnectStartEvent,
  type Node as FlowNode,
  type Edge as FlowEdge
} from '@xyflow/vue'
import '@xyflow/vue/dist/base.css'
import { computed, markRaw, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import {
  addEdge,
  addNode,
  flipEdge,
  moveNodes,
  resizeNode,
  setEdgeFields,
  setEdgeStyle,
  setNodeFields,
  setNodeStyle,
  type Patch
} from '../../../../shared/canvas/edit'
import type {
  CanvasEdge as CanvasEdgeRecord,
  CanvasNode as CanvasNodeRecord,
  Side
} from '../../../../shared/canvas/model'
import type { PaneId } from '../../../../shared/pane'
import { MAX_CANVAS_FILES, type CanvasFilePreview } from '../../../../shared/contract/canvas'
import { api } from '../../app/api'
import { canvasSlots } from '../../frame/pane-slots'
import { useDomEvent } from '../../composables/use-dom-event'
import { useExternalOpen } from '../../composables/use-external-open'
import { useWindowKey } from '../../composables/use-window-key'
import type { CanvasTheme } from '../../canvas/colors'
import { canvasContextKey, type CanvasContext } from '../../composables/use-canvas-context'
import { useCanvasFlow } from '../../composables/use-canvas-flow'
import { createCanvasDocument } from '../../composables/use-canvas-document'
import type { CanvasMode } from '../../canvas/notice'
import { createConnector, type ConnectAction } from '../../canvas/connect'
import { createDragSession, type DragEvent } from '../../canvas/drag'
import { createPendingFileFixes } from '../../canvas/file-fix'
import {
  collapsedGroups,
  createFirstFit,
  fitPadding,
  keepSelected,
  toFlow,
  viewRect,
  visiblePaths,
  type CanvasEdgeData,
  type CanvasNodeData
} from '../../canvas/flow'
import { createImageUrls } from '../../canvas/images'
import {
  FILE_NODE_SIZE,
  GROUP_NODE_SIZE,
  LINK_NODE_SIZE,
  TEXT_NODE_SIZE,
  centeredBox,
  deleteSelection,
  doubleClickAddsText,
  fileValueFor,
  isTypingTarget,
  keyAction,
  keyBelongsHere,
  moveSelection,
  reconnectEdge,
  sideAt,
  vaultFrom,
  type KeyAction
} from '../../canvas/interaction'
import { canLeave, flushWithRetries } from '../../canvas/leave'
import { noticeActions, noticeView, type NoticeAction } from '../../canvas/notice'
import { markdownSources, markerColors as colorsOfEdges } from '../../canvas/sources'
import { createTextEdit } from '../../composables/use-text-edit'
import { createWatchReporter } from '../../canvas/watch-files'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { useEditingStore } from '../../stores/editing'
import { useLeaveGuardsStore } from '../../stores/leave-guards'
import type { RenderJob } from '../../preview/render-job'
import { createRenderer } from '../../preview/renderer'
import FileSearch from '../search/FileSearch.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import CanvasEdge from './CanvasEdge.vue'
import CanvasMarkers from './CanvasMarkers.vue'
import CanvasNode from './CanvasNode.vue'
import CanvasStyleBar from './CanvasStyleBar.vue'
import CanvasToolbar from './CanvasToolbar.vue'

const props = defineProps<{
  path: string
  /** Das Feld, in dem die Canvas steht: seine ID, auch der Slot der Canvas. */
  pane: PaneId
  /** Nur das aktive Feld reagiert auf die Tastatur. */
  active: boolean
}>()
const emit = defineEmits<{ mode: [mode: CanvasMode]; close: [] }>()

const t = useMessages()
const guards = useLeaveGuardsStore()
const editing = useEditingStore()
/** Die App ist immer dunkel (`nativeTheme.themeSource`). */
const theme: CanvasTheme = 'dark'

/** Macht Kennungen je Ansicht eindeutig, auch wenn beide Hälften eine Canvas zeigen. */
const uid = `canvas-${Math.random().toString(36).slice(2, 10)}`

const canvas = createCanvasDocument({
  save: (text, baseHash, create) => editing.saveCanvas({ path: props.path, baseHash, text, create }),
  setTimer: (fn, ms) => {
    const id = setTimeout(fn, ms)
    return () => clearTimeout(id)
  }
})
watch(canvas.mode, (mode) => emit('mode', mode), { immediate: true })

const firstFit = createFirstFit()
// Die Ansicht legt den Speicher selbst an, `<VueFlow>` darunter übernimmt ihn.
const {
  fitView,
  screenToFlowPosition,
  updateNode,
  getSelectedNodes,
  getSelectedEdges,
  addSelectedNodes,
  addSelectedEdges,
  removeSelectedNodes,
  removeSelectedEdges,
  getNode,
  getInternalNode,
  viewport
} = useCanvasFlow(uid)
/** Der rohe Zustand: alle Knoten und Kanten (auch außerhalb des Ausschnitts) und die Größe der Fläche. */
const store = useVueFlowStore()
/** Hebt die Auswahl auf, Knoten wie Kanten. */
function clearSelection(): void {
  removeSelectedNodes()
  removeSelectedEdges()
}

const usable = computed(() => canvas.mode.value === 'edit' || canvas.mode.value === 'readOnly')
/** Nur im Stand `edit` und solange das Speichern nicht ruht ändert sich etwas; sonst heißt es nur ansehen. */
const editable = canvas.canEdit
const root = ref<HTMLElement>()
const surface = ref<HTMLElement>()
const bars = ref<HTMLElement>()

/** Das erste Einpassen hält oben frei, was die schwebenden Leisten belegen. */
function onNodesInitialized(): void {
  if (!firstFit.nodesInitialized()) return
  const area = surface.value?.getBoundingClientRect()
  const strip = bars.value?.getBoundingClientRect()
  void fitView({ padding: fitPadding(area && strip ? strip.bottom - area.top : 0) })
}

// --- Vue Flow ---
const nodeTypes = Object.fromEntries(
  (['text', 'file', 'link', 'group'] as const).map((type) => [type, markRaw(CanvasNode)])
)
const edgeTypes = { canvas: markRaw(CanvasEdge) }

const collapsed = computed(() => collapsedGroups(canvas.doc.value))
const flow = computed(() => toFlow(canvas.doc.value ?? { nodes: [], edges: [] }, { collapsed: collapsed.value }))
/**
 * Was Vue Flow bekommt. Während Ziehen und Größe ändern bleibt es stehen: Vue Flow setzte sonst bei einer
 * Änderung von außen den gezogenen Knoten an seine alte Stelle zurück. Danach gilt wieder `flow`.
 */
const nodes = shallowRef<FlowNode<CanvasNodeData>[]>(flow.value.nodes)
const edges = shallowRef<FlowEdge<CanvasEdgeData>[]>(flow.value.edges)
let interacting = false
function show(): void {
  nodes.value = keepSelected(flow.value.nodes, nodes.value)
  edges.value = keepSelected(flow.value.edges, edges.value)
}
watch(flow, () => {
  if (!interacting) show()
})
function endInteraction(): void {
  interacting = false
  show()
}
const markerColors = computed(() => colorsOfEdges(canvas.doc.value, theme))

// --- Dateiknoten ---
const files = shallowRef<Record<string, CanvasFilePreview>>({})
const images = shallowRef<Record<string, string>>({})
const imageUrls = createImageUrls(
  (blob) => URL.createObjectURL(blob),
  (url) => URL.revokeObjectURL(url)
)

watch(files, (current) => {
  const urls = imageUrls.sync(current)
  if (urls) images.value = urls
})

/** So lange wartet die Meldung der sichtbaren Dateien nach einer Änderung von Ausschnitt oder Dokument. */
const WATCH_THROTTLE_MS = 200

/** Die Pfade der Dateiknoten und Gruppenhintergründe im Ausschnitt samt Rand, wie sie im Knoten stehen. */
function watchedPaths(): string[] {
  return visiblePaths(flow.value.nodes, viewRect(viewport.value, store.dimensions), MAX_CANVAS_FILES)
}
const watchReporter = createWatchReporter((files) =>
  api.canvas.watchFiles({ slot: props.pane, canvasPath: props.path, files })
)
function sendWatched(force = false): void {
  watchReporter.report(watchedPaths(), force)
}
let watchTimer: ReturnType<typeof setTimeout> | undefined
// Nach jedem `show` neu (der Hauptprozess beendet damit die alte Beobachtung), sonst nur bei anderer Menge, gedrosselt.
watch([flow, viewport, () => store.dimensions.width, () => store.dimensions.height], () => {
  if (watchTimer !== undefined) return
  watchTimer = setTimeout(() => {
    watchTimer = undefined
    sendWatched()
  }, WATCH_THROTTLE_MS)
})

// --- Markdown ---
const htmls = shallowRef<Record<string, string | undefined>>({})
const jobKeys = new WeakMap<RenderJob, string[]>()
const renderer = createRenderer((job, result) => {
  const keys = jobKeys.get(job)
  if (!keys) return
  // Ohne Ergebnis zeigt der Knoten den reinen Text.
  htmls.value = Object.fromEntries(keys.map((key, index) => [key, result.htmls?.[index]]))
})
/** Textknoten (`n:<id>`) und Markdown-Dateien (`f:<pfad>`) mit ihrem Quelltext; Verstecktes bleibt außen vor. */
const sources = computed<[string, string][]>(() =>
  markdownSources(canvas.doc.value, new Set(flow.value.nodes.filter((n) => n.hidden).map((n) => n.id)), files.value)
)
watch(
  () => `${currentLanguage()}|${JSON.stringify(sources.value)}`,
  () => {
    const keys = sources.value.map(([key]) => key)
    if (keys.length === 0) {
      htmls.value = {}
      return
    }
    const job: RenderJob = {
      kind: 'markdowns',
      texts: sources.value.map(([, text]) => text),
      uiLanguage: currentLanguage()
    }
    jobKeys.set(job, keys)
    renderer.render(job)
  },
  { immediate: true }
)

// --- Bearbeiten ---
const edit = createTextEdit({
  textOf: (id) => {
    const found = canvas.doc.value?.nodes.find((n) => n.id === id)
    return found && found.type === 'text' ? (found.text ?? '') : undefined
  },
  commit: (id, text, undoGroup) => canvas.apply((d) => setNodeFields(d, [id], { text }), { undoGroup }),
  hold: (id) => canvas.hold(id),
  canEdit: () => canvas.canEdit.value,
  setTimer: (fn, ms) => {
    const id = setTimeout(fn, ms)
    return () => clearTimeout(id)
  }
})

// Ruhte die Datei, kommt vorgemerkter Text jetzt ins Dokument.
watch(canvas.canEdit, (can) => can && edit.resume())

const externalOpen = useExternalOpen()
/** Hinweis über der Fläche, solange eine Datei im Standardprogramm aufgeht oder wenn es nicht ging. */
const openBanner = computed(() => {
  if (externalOpen.opening.value) return { role: 'status', busy: true, text: t.value.files.preview.opening }
  const reason = externalOpen.failure.value
  return reason ? { role: 'alert', busy: undefined, text: t.value.files.preview.openFailed(reason) } : undefined
})

provide(canvasContextKey, {
  theme,
  uid,
  html: (key) => htmls.value[key],
  file: (path) => files.value[path]?.preview,
  resolved: (path) => files.value[path]?.path,
  image: (path) => images.value[path],
  openFile: (path) => void externalOpen.open(path),
  editable: () => editable.value,
  edit,
  resizeStart: (id) => {
    interacting = true
    canvas.hold(id)
  },
  resizeEnd: (id, box) => {
    canvas.apply((d) => resizeNode(d, id, box))
    canvas.hold(undefined)
    endInteraction()
  }
} satisfies CanvasContext)

const selectedNodeIds = computed(() => getSelectedNodes.value.map((n) => n.id))
const selectedEdgeIds = computed(() => getSelectedEdges.value.map((e) => e.id))
const selectedNodes = computed<CanvasNodeRecord[]>(() => {
  const ids = new Set(selectedNodeIds.value)
  return (canvas.doc.value?.nodes ?? []).filter((n) => ids.has(n.id))
})
const selectedEdges = computed<CanvasEdgeRecord[]>(() => {
  const ids = new Set(selectedEdgeIds.value)
  return (canvas.doc.value?.edges ?? []).filter((e) => ids.has(e.id))
})
const selection = computed(() => ({
  nodes: selectedNodes.value.map((n) => n.id),
  edges: selectedEdges.value.map((e) => e.id)
}))
const hasSelection = computed(() => selection.value.nodes.length + selection.value.edges.length > 0)

function remove(): void {
  const chosen = selection.value
  canvas.apply((d) => deleteSelection(d, chosen))
}

/**
 * Legt einen Knoten an und wählt ihn; die Mitte der Fläche oder die Mausposition bestimmt, wo. Mit `undoGroup`
 * gehört ein späterer Schritt derselben Gruppe (etwa der berichtigte Pfad eines Dateiknotens) zum Anlegen.
 */
async function insert(node: Omit<CanvasNodeRecord, 'id'>, opts?: { undoGroup?: string }): Promise<string | undefined> {
  let created: string | undefined
  canvas.apply((d) => {
    const added = addNode(d, node)
    created = added.id
    return added.doc
  }, opts)
  if (created === undefined) return undefined
  await nextTick()
  const added = getNode(created)
  if (added) {
    clearSelection()
    addSelectedNodes([added])
  }
  return created
}

function centerOfSurface(): { x: number; y: number } {
  const rect = surface.value?.getBoundingClientRect()
  return screenToFlowPosition({
    x: (rect?.left ?? 0) + (rect?.width ?? 0) / 2,
    y: (rect?.top ?? 0) + (rect?.height ?? 0) / 2
  })
}

async function addText(at?: { x: number; y: number }): Promise<void> {
  const box = at
    ? { x: Math.round(at.x), y: Math.round(at.y), ...TEXT_NODE_SIZE }
    : centeredBox(TEXT_NODE_SIZE, centerOfSurface())
  const id = await insert({ type: 'text', text: '', ...box })
  if (id !== undefined) edit.begin(id)
}

function addGroup(): void {
  void insert({ type: 'group', ...centeredBox(GROUP_NODE_SIZE, centerOfSurface()) })
}

function addLink(url: string): void {
  void insert({ type: 'link', url, ...centeredBox(LINK_NODE_SIZE, centerOfSurface()) })
}

// Dateiknoten: Die Auswahl kommt aus der vorhandenen Dateisuche.
const searching = ref(false)
/**
 * Pfade im Knoten gelten ab dem Vault. Den kennt die Oberfläche nur aus einem vorhandenen Dateiknoten; gibt es
 * keinen, gilt der Pfad zunächst ab der Umgebung, und sobald der Hauptprozess das Ziel meldet, wird er berichtigt.
 */
function knownVault(): string | undefined {
  for (const n of canvas.doc.value?.nodes ?? []) {
    const resolved = n.type === 'file' && n.file ? files.value[n.file]?.path : undefined
    const vault = n.file && resolved !== undefined ? vaultFrom(n.file, resolved) : undefined
    if (vault !== undefined) return vault
  }
  return undefined
}
let fileCounter = 0
const fileFixes = createPendingFileFixes()
async function addFile(picked: string): Promise<void> {
  searching.value = false
  const vault = knownVault()
  const file = fileValueFor(picked, vault)
  const undoGroup = `file:${++fileCounter}`
  // Anlegen und Berichtigen des Pfads sind ein Schritt: Rückgängig ließe sonst den Pfad ab der Umgebung stehen.
  const id = await insert({ type: 'file', file, ...centeredBox(FILE_NODE_SIZE, centerOfSurface()) }, { undoGroup })
  if (id !== undefined && vault === undefined) fileFixes.add(id, picked, undoGroup)
}
watch(files, () => {
  for (const { id, file, undoGroup } of fileFixes.settle(canvas.doc.value, (path) => files.value[path]?.path)) {
    canvas.apply((d) => setNodeFields(d, [id], { file }), { undoGroup })
  }
})

function onNodeFields(fields: Patch<CanvasNodeRecord>): void {
  const ids = selection.value.nodes
  canvas.apply((d) => setNodeFields(d, ids, fields))
}
function onNodeStyle(key: string, value: string | undefined): void {
  const ids = selection.value.nodes
  canvas.apply((d) => setNodeStyle(d, ids, key, value))
}
function onEdgeFields(fields: Patch<CanvasEdgeRecord>): void {
  const ids = selection.value.edges
  canvas.apply((d) => setEdgeFields(d, ids, fields))
}
function onEdgeStyle(key: string, value: string | undefined): void {
  const ids = selection.value.edges
  canvas.apply((d) => setEdgeStyle(d, ids, key, value))
}
function onFlip(): void {
  const id = selection.value.edges[0]
  if (id !== undefined) canvas.apply((d) => flipEdge(d, id))
}

const connector = createConnector(() => editable.value)
function perform(action: ConnectAction | undefined): void {
  if (!action) return
  if (action.kind === 'connect') {
    const { fromNode, fromSide, toNode, toSide } = action
    canvas.apply((d) => addEdge(d, { fromNode, fromSide, toNode, toSide }).doc)
  } else {
    // Ein eigener Schritt: id und alle Felder der Kante bleiben.
    canvas.apply((d) => reconnectEdge(d, action.edge, action.end, action.node, action.side))
  }
}

/**
 * Wo der Zeiger beim Ziehen einer Kante zuletzt war. Vue Flow rastet an einem nahen Anschluss ein, auch wenn der
 * Zeiger auf einem anderen Knoten liegt; der Knoten unter dem Zeiger soll gewinnen.
 */
let pointer: { clientX: number; clientY: number } | undefined
let tracking = false
useDomEvent(
  'window',
  'pointermove',
  (event) => {
    if (tracking) pointer = { clientX: event.clientX, clientY: event.clientY }
  },
  { capture: true }
)
function startTracking(): void {
  pointer = undefined
  tracking = true
}
function stopTracking(): void {
  tracking = false
  pointer = undefined
}
function underPointer(): { node: string; side: Side } | undefined {
  return pointer ? dropTarget(pointer) : undefined
}

function onConnectStart({ nodeId, handleId }: { nodeId?: string; handleId?: string | null }): void {
  startTracking()
  connector.connectStart(nodeId, handleId)
}
function onConnect(connection: Connection): void {
  perform(connector.connect(connection, underPointer))
}
function onReconnectStart({ edge, handleType }: EdgeReconnectStartEvent): void {
  startTracking()
  connector.reconnectStart(edge.id, handleType)
}
/** Vue Flow hat das gezogene Ende an einem Anschluss losgelassen. */
function onReconnect({ edge, connection }: EdgeReconnectEvent): void {
  perform(connector.reconnect(edge.id, connection, underPointer))
}
function onReconnectEnd(): void {
  stopTracking()
  connector.reconnectEnd()
}
/** Der Knoten unter dem Punkt und die Seite, deren Rand ihm am nächsten liegt. */
function dropTarget(event: { clientX: number; clientY: number }): { node: string; side: Side } | undefined {
  const element = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('.vue-flow__node')
  const id = element && surface.value?.contains(element) ? element.dataset['id'] : undefined
  const target = id === undefined ? undefined : getInternalNode(id)
  if (!target || target.hidden) return undefined
  const box = {
    ...target.internals.positionAbsolute,
    width: target.measured.width ?? 0,
    height: target.measured.height ?? 0
  }
  return { node: target.id, side: sideAt(box, screenToFlowPosition({ x: event.clientX, y: event.clientY })) }
}
/**
 * Wie in Obsidian reicht es, die Kante irgendwo auf dem Zielknoten loszulassen; Vue Flow verbindet nur in der
 * Nähe eines Anschlusses. Die Seite ist die, deren Rand dem Zeiger am nächsten liegt. Das gilt beim Anlegen
 * wie beim Umhängen.
 */
function onConnectEnd({ event }: ConnectEndEvent): void {
  stopTracking()
  perform(connector.connectEnd(() => (event instanceof MouseEvent ? dropTarget(event) : undefined)))
}

/** Doppelklick auf die leere Fläche legt einen Textknoten an der Mausposition an. */
function onDoubleClick(event: MouseEvent): void {
  if (!doubleClickAddsText(editable.value, event.target)) return
  void addText(screenToFlowPosition({ x: event.clientX, y: event.clientY }))
}

function onNodeDoubleClick({ node }: { node: FlowNode }): void {
  if (editable.value && node.type === 'text') edit.begin(node.id)
}

const dragSession = createDragSession()
function dragStart(event: DragEvent): void {
  const started = dragSession.start(canvas.doc.value, event, editable.value)
  if (!started) return
  interacting = true
  canvas.hold(started.primary)
}
function dragMove(event: DragEvent): void {
  for (const { id, position } of dragSession.move(event)) updateNode(id, { position })
}
function dragStop(event: DragEvent): void {
  const stopped = dragSession.stop(event)
  if (!stopped) return
  const { ids, delta } = stopped
  if (delta) canvas.apply((d) => moveNodes(d, ids, delta.dx, delta.dy))
  canvas.hold(undefined)
  endInteraction()
}

// --- Tasten ---
/**
 * Gehört die Taste dieser Canvas? Ein Overlay darüber (etwa die Dateisuche) hat
 * Vorrang; dann kommt sie gar nicht an (`useWindowKey`). Andere Felder auch.
 */
function ownsKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing || !usable.value) return false
  // Nur, wenn der Fokus in diesem Feld liegt oder nirgends (Baum, Teiler, Leisten anderer Felder gehören sich selbst).
  const element = root.value
  if (!element || element.getClientRects().length === 0) return false
  const scope = element.parentElement ?? element
  return keyBelongsHere(event.target, document.body, scope)
}

/** Was jede Tasten-Aktion an der Canvas tut. */
const KEY_ACTIONS: { [K in KeyAction['kind']]: (action: Extract<KeyAction, { kind: K }>) => void } = {
  delete: () => remove(),
  undo: () => canvas.undo(),
  redo: () => canvas.redo(),
  selectAll: () => {
    clearSelection()
    // Alles, nicht nur das Gezeichnete: `getNodes` kennt mit `onlyRenderVisibleElements` nur den Ausschnitt.
    addSelectedNodes(store.nodes.filter((n) => !n.hidden))
    addSelectedEdges(store.edges.filter((e) => !e.hidden))
  },
  clearSelection: () => clearSelection(),
  move: (action) => {
    const chosen = selection.value
    // Aufeinanderfolgende Pfeiltasten auf derselben Auswahl sind ein Schritt.
    canvas.apply((d) => moveSelection(d, chosen, action.dx, action.dy), {
      undoGroup: `arrows:${[...chosen.nodes].sort().join(',')}`
    })
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (!ownsKey(event)) return
  const action = keyAction(event, {
    active: props.active,
    typing: isTypingTarget(event.target as HTMLElement | null),
    editable: editable.value,
    hasSelection: hasSelection.value
  })
  if (!action) return
  event.preventDefault()
  ;(KEY_ACTIONS[action.kind] as (action: KeyAction) => void)(action)
}

// --- Hinweise und Schließen ---
const notice = computed(() => noticeView(canvas.notice.value, t.value.files.canvas.edit))

/** Was jeder Knopf im Hinweis tut; welche es gibt, bestimmt `noticeActions`. */
const noticeButtons = computed(() => {
  const texts = t.value.files.canvas.edit
  const buttons: Record<NoticeAction, { label: string; run: () => void }> = {
    undoOverwritten: { label: texts.undoOverwritten, run: () => canvas.restoreOverwritten() },
    dismiss: {
      label: texts.dismiss,
      run: () => {
        canvas.notice.value = undefined
      }
    },
    restore: { label: texts.restore, run: () => void canvas.restore() },
    close: { label: texts.close, run: () => emit('close') },
    retry: { label: texts.retry, run: () => void canvas.flush() }
  }
  return noticeActions(notice.value?.kind).map((action) => buttons[action])
})

/** Schreibt alles, auch das offene Textfeld; ein gescheitertes Schreiben darf es noch zweimal versuchen. */
async function writeAll(): Promise<boolean> {
  edit.end()
  return flushWithRetries(
    () => canvas.flush(),
    (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  )
}

/** Die Rückfrage der App (ADR 0011): Änderungen verwerfen oder bleiben. */
async function askDiscard(): Promise<boolean> {
  const text = t.value.files.editing
  return (
    (await editing.ask({
      message: t.value.files.canvas.edit.discard,
      choices: [
        { id: 'discard', label: text.discard },
        { id: 'cancel', label: text.cancel }
      ],
      defaultId: 'cancel',
      cancelId: 'cancel'
    })) === 'discard'
  )
}

/** Vor dem Schließen der Hälfte: `false`, wenn der Nutzer die ungeschriebenen Änderungen nicht verwerfen will. */
async function confirmLeave(): Promise<boolean> {
  if (!usable.value) return true
  // Ein Text, der wegen ruhender Datei nicht ins Dokument konnte, zählt als ungespeichert.
  const written = await writeAll()
  return canLeave(written, edit.hasUnsaved(), askDiscard)
}
defineExpose({ confirmLeave })

/** Ungeschriebene Änderungen, ohne zu schreiben oder zu fragen; etwa für die Rückfrage beim Löschen. */
const hasUnsaved = (): boolean => usable.value && (canvas.dirty.value || edit.hasUnsaved())

/**
 * Das Fenster schließt oder lädt neu: so gut es geht noch schreiben. Es wird bewusst nichts verhindert
 * (ein Wert aus `beforeunload` ließe das Fenster in Electron ohne Frage ungeschlossen); der Schreibaufruf
 * geht noch vor dem Entladen hinaus.
 */
function onUnload(): void {
  edit.end()
  void canvas.flush()
}

// --- Wächter ---
const unsubscribe: (() => void)[] = []
// Im Erfassen, vor FilePreview: Esc mit Auswahl hebt nur sie auf und schließt nicht das Feld.
useWindowKey(onKeydown, { capture: true })
useDomEvent('window', 'beforeunload', onUnload)
onMounted(() => {
  guards.registerLeaveGuard(props.pane, confirmLeave, hasUnsaved)
  unsubscribe.push(
    api.canvas.onUpdate((update) => {
      // Kann noch zur vorigen Canvas gehören oder zu einem anderen Feld.
      if (update.slot !== props.pane || update.path !== props.path) return
      canvas.receive(update.state)
    }),
    api.canvas.onFiles((update) => {
      if (update.slot !== props.pane) return
      files.value = { ...files.value, ...update.files }
    })
  )
  canvasSlots.claim(props.pane, confirmLeave)
  api.canvas.show({ slot: props.pane, path: props.path })
  sendWatched(true)
})
onBeforeUnmount(() => {
  guards.unregisterLeaveGuard(props.pane, confirmLeave)
  for (const off of unsubscribe) off()
  // Nur wer den Slot noch hält, beendet die Beobachtung, nicht die einer neuen Ansicht desselben Feldes (`pane-slots.ts`).
  if (canvasSlots.release(props.pane, confirmLeave)) api.canvas.show({ slot: props.pane })
  if (watchTimer !== undefined) clearTimeout(watchTimer)
  renderer.close()
  void writeAll().finally(() => canvas.dispose())
  imageUrls.clear()
})
</script>

<template>
  <div ref="root" class="canvas-view" role="group" :aria-label="t.files.canvas.label" :data-active="active">
    <LoadingNotice v-if="canvas.mode.value === 'loading'" class="notice" :label="t.files.canvas.loading" />
    <template v-else-if="usable && canvas.doc.value">
      <p v-if="notice" class="canvas-banner notice-banner" :class="`is-${notice.kind}`" role="status">
        <span>{{ notice.text }}</span>
        <button v-for="action in noticeButtons" :key="action.label" type="button" class="button" @click="action.run()">
          {{ action.label }}
        </button>
      </p>
      <p v-if="openBanner" class="canvas-banner notice-banner" :role="openBanner.role" :aria-busy="openBanner.busy">
        {{ openBanner.text }}
      </p>
      <div ref="surface" class="surface" @dblclick="onDoubleClick">
        <CanvasMarkers :uid="uid" :colors="markerColors" />
        <VueFlow
          :id="uid"
          v-model:nodes="nodes"
          v-model:edges="edges"
          :node-types="nodeTypes as never"
          :edge-types="edgeTypes as never"
          :nodes-draggable="editable"
          :nodes-connectable="editable"
          :edges-reconnectable="editable"
          :elements-selectable="true"
          :delete-key-code="null"
          :disable-keyboard-a11y="true"
          :zoom-on-double-click="false"
          :elevate-nodes-on-select="false"
          :only-render-visible-elements="true"
          :min-zoom="0.05"
          :max-zoom="4"
          @init="firstFit.paneReady(nodes.length)"
          @nodes-initialized="onNodesInitialized"
          @connect-start="onConnectStart"
          @connect="onConnect"
          @connect-end="onConnectEnd"
          @reconnect-start="onReconnectStart"
          @reconnect="onReconnect"
          @reconnect-end="onReconnectEnd"
          @node-double-click="onNodeDoubleClick"
          @node-drag-start="dragStart"
          @node-drag="dragMove"
          @node-drag-stop="dragStop"
          @selection-drag-start="dragStart"
          @selection-drag="dragMove"
          @selection-drag-stop="dragStop"
        >
          <Background :gap="24" />
        </VueFlow>
        <div ref="bars" class="canvas-bars">
          <CanvasToolbar
            :disabled="!editable"
            @text="addText()"
            @file="searching = true"
            @link="addLink"
            @group="addGroup"
          />
          <CanvasStyleBar
            v-if="editable && hasSelection"
            :nodes="selectedNodes"
            :edges="selectedEdges"
            @node-fields="onNodeFields"
            @node-style="onNodeStyle"
            @edge-fields="onEdgeFields"
            @edge-style="onEdgeStyle"
            @flip="onFlip"
            @remove="remove"
          />
        </div>
      </div>
      <FileSearch v-if="searching" @close="searching = false" @open="addFile" />
    </template>
  </div>
</template>

<style scoped>
.canvas-view {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: var(--base);
}

.surface {
  position: relative;
  flex: 1;
  min-height: 0;
}

/* Der Hinweis selbst wie in der Vorschau: `.notice-banner` in styles/components.css. */
.canvas-banner .button {
  white-space: normal;
}

/* Die Leisten liegen über der Fläche; nur ihre Bedienelemente fangen die Maus. */
.canvas-bars {
  position: absolute;
  top: 10px;
  right: 10px;
  left: 10px;
  z-index: 10;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 8px;
  pointer-events: none;
}

.canvas-bars > * {
  pointer-events: auto;
}

.notice {
  margin: 0;
  padding: 16px;
  color: var(--muted);
}

/* Ein Attribut nimmt keine Variable, eine Regel schon. */
.canvas-view :deep(.vue-flow__background circle) {
  fill: var(--line);
}

.canvas-view :deep(.vue-flow) {
  width: 100%;
  height: 100%;
  /* Die Fläche zeigt den Grund der Ansicht, nicht den von Vue Flow. */
  --xy-background-color: transparent;
}

/* Rahmen und Farbe der Knoten zeichnet `CanvasNode`; die Vorgaben von Vue Flow für Knotenarten (auch `group`) entfallen. */
.canvas-view :deep(.vue-flow__node) {
  color: inherit;
  border: 0;
}
</style>
