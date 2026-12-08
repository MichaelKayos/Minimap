<script setup lang="ts">
/**
 * Die Canvas-Datei einer Hälfte. Der Zustand liegt in `canvas/document.ts`; hier kommen Wächter,
 * Dateiknoten und Markdown dazu, Vue Flow zeichnet, und das Bearbeiten (Ziehen, Größe, Kanten,
 * Textfeld, Leisten, Tasten) ruft nur die Schritte aus `shared/canvas/edit.ts` auf. Der Ausschnitt
 * passt sich nur beim ersten Stand an.
 */
import {
  Background,
  VueFlow,
  setupVueFlow,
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
import type { CanvasEdge as CanvasEdgeRecord, CanvasNode as CanvasNodeRecord, Side } from '../../../../shared/canvas/model'
import type { PreviewSlot } from '../../../../shared/explorer'
import { MAX_CANVAS_FILES, type CanvasFilePreview } from '../../../../shared/contract/canvas'
import { api } from '../../app/api'
import { presetColor, type CanvasTheme } from '../../canvas/colors'
import { canvasContextKey, type CanvasContext } from '../../canvas/context'
import { createCanvasDocument, type CanvasMode, type CanvasNotice } from '../../canvas/document'
import { createFirstFit, fitPadding, toFlow, visiblePaths, type CanvasEdgeData, type CanvasNodeData } from '../../canvas/flow'
import {
  FILE_NODE_SIZE,
  GROUP_NODE_SIZE,
  LINK_NODE_SIZE,
  TEXT_NODE_SIZE,
  centeredBox,
  conflictLabel,
  deleteSelection,
  dragDelta,
  dragSet,
  fileValueFor,
  keyAction,
  moveSelection,
  reconnectEdge,
  sideAt,
  vaultFrom,
  type EdgeEnd,
  type KeyAction
} from '../../canvas/interaction'
import { createTextEdit } from '../../canvas/text-edit'
import { currentLanguage, useMessages } from '../../i18n'
import { useTerminalsStore } from '../../stores/terminals'
import type { RenderJob } from '../../preview/render-job'
import { createRenderer } from '../../preview/renderer'
import FileSearch from '../FileSearch.vue'
import LoadingNotice from '../LoadingNotice.vue'
import CanvasEdge from './CanvasEdge.vue'
import CanvasMarkers from './CanvasMarkers.vue'
import CanvasNode from './CanvasNode.vue'
import CanvasStyleBar from './CanvasStyleBar.vue'
import CanvasToolbar from './CanvasToolbar.vue'

const props = defineProps<{
  path: string
  half: PreviewSlot
  /** Nur die aktive Hälfte reagiert auf die Tastatur. */
  active: boolean
}>()
const emit = defineEmits<{ mode: [mode: CanvasMode]; close: [] }>()

const t = useMessages()
const terminals = useTerminalsStore()
/** Die App ist immer dunkel (`nativeTheme.themeSource`). */
const theme: CanvasTheme = 'dark'

/** Macht Kennungen je Ansicht eindeutig, auch wenn beide Hälften eine Canvas zeigen. */
const uid = `canvas-${Math.random().toString(36).slice(2, 10)}`

const canvas = createCanvasDocument({
  save: (text, baseHash, create) => api.canvas.save({ path: props.path, baseHash, text, create }),
  setTimer: (fn, ms) => {
    const id = setTimeout(fn, ms)
    return () => clearTimeout(id)
  }
})
watch(canvas.mode, (mode) => emit('mode', mode), { immediate: true })

const firstFit = createFirstFit()
// Die Ansicht legt den Speicher selbst an (`setupVueFlow`), `<VueFlow>` darunter übernimmt ihn.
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
} = setupVueFlow({ id: uid })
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

const collapsed = computed(
  () => new Set((canvas.doc.value?.nodes ?? []).filter((n) => n.type === 'group' && n.collapsed).map((n) => n.id))
)
const flow = computed(() => toFlow(canvas.doc.value ?? { nodes: [], edges: [] }, { collapsed: collapsed.value }))
/**
 * Was Vue Flow bekommt. Während Ziehen und Größe ändern bleibt es stehen: Vue Flow setzte sonst bei einer
 * Änderung von außen den gezogenen Knoten an seine alte Stelle zurück. Danach gilt wieder `flow`.
 */
const nodes = shallowRef<FlowNode<CanvasNodeData>[]>(flow.value.nodes)
const edges = shallowRef<FlowEdge<CanvasEdgeData>[]>(flow.value.edges)
let interacting = false
/** Vue Flow hält die Auswahl in den Knoten und Kanten selbst; was neu aus dem Dokument kommt, übernimmt sie. */
function keepSelected<T extends { id: string; selected?: boolean }>(next: T[], current: T[]): T[] {
  const selected = new Set(current.filter((item) => item.selected).map((item) => item.id))
  return selected.size === 0 ? next : next.map((item) => (selected.has(item.id) ? { ...item, selected: true } : item))
}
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
const markerColors = computed(() => {
  const colors = new Set<string | undefined>()
  for (const edge of canvas.doc.value?.edges ?? []) colors.add(presetColor(edge.color, theme))
  return [...colors]
})

// --- Dateiknoten ---
const files = shallowRef<Record<string, CanvasFilePreview>>({})
const images = shallowRef<Record<string, string>>({})
const imageSources = new Map<string, { data: Uint8Array; url: string }>()

/** Blob-Adressen für Bilder; sie ändern sich mit den Daten und werden freigegeben, sobald sie nicht mehr gelten. */
watch(files, (current) => {
  let changed = false
  for (const [path, entry] of imageSources) {
    const now = current[path]?.preview
    if (now?.kind === 'image' && now.data === entry.data) continue
    URL.revokeObjectURL(entry.url)
    imageSources.delete(path)
    changed = true
  }
  for (const [path, { preview }] of Object.entries(current)) {
    if (preview.kind !== 'image' || imageSources.has(path)) continue
    const blob = new Blob([preview.data as Uint8Array<ArrayBuffer>], { type: preview.mimeType })
    imageSources.set(path, { data: preview.data, url: URL.createObjectURL(blob) })
    changed = true
  }
  if (changed) images.value = Object.fromEntries([...imageSources].map(([path, entry]) => [path, entry.url]))
})

/** So lange wartet die Meldung der sichtbaren Dateien nach einer Änderung von Ausschnitt oder Dokument. */
const WATCH_THROTTLE_MS = 200

/** Die Pfade der Dateiknoten und Gruppenhintergründe im Ausschnitt samt Rand, wie sie im Knoten stehen. */
function watchedPaths(): string[] {
  const { x, y, zoom } = viewport.value
  const { width, height } = store.dimensions
  const view = width > 0 && height > 0 && zoom > 0 ? { x: -x / zoom, y: -y / zoom, width: width / zoom, height: height / zoom } : undefined
  return visiblePaths(flow.value.nodes, view, MAX_CANVAS_FILES)
}
let lastSent: string | undefined
function sendWatched(force = false): void {
  const files = watchedPaths()
  const key = files.join('\n')
  if (!force && key === lastSent) return
  lastSent = key
  api.canvas.watchFiles({ slot: props.half, canvasPath: props.path, files })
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
/** Textknoten (`n:<id>`) und Markdown-Dateien (`f:<pfad>`) mit ihrem Quelltext. */
const sources = computed<[string, string][]>(() => {
  const entries = new Map<string, string>()
  // Was in eingeklappten Gruppen steckt, ist nicht zu sehen und wird nicht gesetzt.
  const hidden = new Set(flow.value.nodes.filter((n) => n.hidden).map((n) => n.id))
  for (const n of canvas.doc.value?.nodes ?? []) {
    if (hidden.has(n.id)) continue
    if (n.type === 'text') entries.set(`n:${n.id}`, n.text ?? '')
    else if (n.type === 'file' && n.file && /\.(md|markdown)$/i.test(n.file)) {
      const preview = files.value[n.file]?.preview
      if (preview?.kind === 'text') entries.set(`f:${n.file}`, preview.text)
    }
  }
  return [...entries]
})
watch(
  () => `${currentLanguage()}|${JSON.stringify(sources.value)}`,
  () => {
    const keys = sources.value.map(([key]) => key)
    if (keys.length === 0) {
      htmls.value = {}
      return
    }
    const job: RenderJob = { kind: 'markdowns', texts: sources.value.map(([, text]) => text), uiLanguage: currentLanguage() }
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

provide(canvasContextKey, {
  theme,
  uid,
  html: (key) => htmls.value[key],
  file: (path) => files.value[path]?.preview,
  resolved: (path) => files.value[path]?.path,
  image: (path) => images.value[path],
  openFile: (path) => void api.preview.openFile(path).catch(() => undefined),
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
const selection = computed(() => ({ nodes: selectedNodes.value.map((n) => n.id), edges: selectedEdges.value.map((e) => e.id) }))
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
  return screenToFlowPosition({ x: (rect?.left ?? 0) + (rect?.width ?? 0) / 2, y: (rect?.top ?? 0) + (rect?.height ?? 0) / 2 })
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
const unchecked = new Map<string, { picked: string; undoGroup: string }>()
async function addFile(picked: string): Promise<void> {
  searching.value = false
  const vault = knownVault()
  const file = fileValueFor(picked, vault)
  const undoGroup = `file:${++fileCounter}`
  // Anlegen und Berichtigen des Pfads sind ein Schritt: Rückgängig ließe sonst den Pfad ab der Umgebung stehen.
  const id = await insert({ type: 'file', file, ...centeredBox(FILE_NODE_SIZE, centerOfSurface()) }, { undoGroup })
  if (id !== undefined && vault === undefined) unchecked.set(id, { picked, undoGroup })
}
watch(files, () => {
  for (const [id, { picked, undoGroup }] of unchecked) {
    const found = canvas.doc.value?.nodes.find((n) => n.id === id)
    if (!found || found.type !== 'file' || found.file === undefined) {
      unchecked.delete(id)
      continue
    }
    const resolved = files.value[found.file]?.path
    if (resolved === undefined) continue
    unchecked.delete(id)
    const corrected = fileValueFor(picked, vaultFrom(found.file, resolved))
    if (corrected !== found.file) canvas.apply((d) => setNodeFields(d, [id], { file: corrected }), { undoGroup })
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

const SIDES: readonly string[] = ['top', 'right', 'bottom', 'left']
function connect(fromNode: string, fromSide: Side, toNode: string, toSide: Side): void {
  if (!editable.value || fromNode === toNode) return
  canvas.apply((d) => addEdge(d, { fromNode, fromSide, toNode, toSide }).doc)
}

/** Hängt ein Ende einer vorhandenen Kante um; ein eigener Schritt, id und alle Felder bleiben. */
function reconnect(edge: string, end: EdgeEnd, node: string, side: Side): void {
  if (!editable.value) return
  canvas.apply((d) => reconnectEdge(d, edge, end, node, side))
}

/** Die angefangene Kante, bis Vue Flow sie verbunden hat oder sie losgelassen ist. */
let connecting: { node: string; side: Side } | undefined
/** Die Kante, deren Ende gerade gezogen wird; `end` ist das gezogene Ende. */
let reconnecting: { edge: string; end?: EdgeEnd } | undefined
/** Vue Flow meldet beim Umhängen zuerst `connectStart` (vom festen Ende aus), danach `reconnectStart`, das `connecting` wieder verwirft. */
function onConnectStart({ nodeId, handleId }: { nodeId?: string; handleId?: string | null }): void {
  connecting = undefined
  if (nodeId !== undefined && SIDES.includes(handleId ?? '')) connecting = { node: nodeId, side: handleId as Side }
}
function onConnect(connection: Connection): void {
  connecting = undefined
  const { source, target, sourceHandle, targetHandle } = connection
  if (!SIDES.includes(sourceHandle ?? '') || !SIDES.includes(targetHandle ?? '')) return
  connect(source, sourceHandle as Side, target, targetHandle as Side)
}
function onReconnectStart({ edge, handleType }: EdgeReconnectStartEvent): void {
  connecting = undefined
  // Vue Flow verbindet vom festen Ende aus: Ist das das Ziel, wird der Anfang gezogen.
  reconnecting = editable.value ? { edge: edge.id, end: handleType === 'target' ? 'from' : 'to' } : undefined
}
/** Vue Flow hat das gezogene Ende an einem Anschluss losgelassen. */
function onReconnect({ edge, connection }: EdgeReconnectEvent): void {
  const end = reconnecting?.edge === edge.id ? reconnecting.end : undefined
  reconnecting = undefined
  if (end === undefined) return
  const node = end === 'from' ? connection.source : connection.target
  const side = end === 'from' ? connection.sourceHandle : connection.targetHandle
  if (SIDES.includes(side ?? '')) reconnect(edge.id, end, node, side as Side)
}
function onReconnectEnd(): void {
  reconnecting = undefined
}
/** Der Knoten unter dem Zeiger und die Seite, deren Rand ihm am nächsten liegt. */
function dropTarget(event: MouseEvent): { node: string; side: Side } | undefined {
  const element = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('.vue-flow__node')
  const id = element && surface.value?.contains(element) ? element.dataset.id : undefined
  const target = id === undefined ? undefined : getInternalNode(id)
  if (!target || target.hidden) return undefined
  const box = { ...target.internals.positionAbsolute, width: target.measured.width ?? 0, height: target.measured.height ?? 0 }
  return { node: target.id, side: sideAt(box, screenToFlowPosition({ x: event.clientX, y: event.clientY })) }
}
/**
 * Wie in Obsidian reicht es, die Kante irgendwo auf dem Zielknoten loszulassen; Vue Flow verbindet nur in der
 * Nähe eines Anschlusses. Die Seite ist die, deren Rand dem Zeiger am nächsten liegt. Das gilt beim Anlegen
 * wie beim Umhängen.
 */
function onConnectEnd({ event }: ConnectEndEvent): void {
  const from = connecting
  const moved = reconnecting
  connecting = undefined
  reconnecting = undefined
  if (!(event instanceof MouseEvent)) return
  const drop = from || moved?.end ? dropTarget(event) : undefined
  if (!drop) return
  if (from) connect(from.node, from.side, drop.node, drop.side)
  else if (moved?.end) reconnect(moved.edge, moved.end, drop.node, drop.side)
}

/** Doppelklick auf die leere Fläche legt einen Textknoten an der Mausposition an. */
function onDoubleClick(event: MouseEvent): void {
  if (!editable.value || !(event.target instanceof Element)) return
  if (!event.target.closest('.vue-flow')) return
  if (event.target.closest('.vue-flow__node, .vue-flow__edge, .vue-flow__nodesselection, .vue-flow__selection, .canvas-bars')) return
  void addText(screenToFlowPosition({ x: event.clientX, y: event.clientY }))
}

function onNodeDoubleClick({ node }: { node: FlowNode }): void {
  if (editable.value && node.type === 'text') edit.begin(node.id)
}

// Ziehen: Vue Flow bewegt nur die gezogenen Knoten. Was beim Start in einer gezogenen Gruppe lag, wandert mit.
interface Drag {
  primary: string
  ids: string[]
  dragged: Set<string>
  origin: Map<string, { x: number; y: number }>
}
let drag: Drag | undefined
interface DragEvent {
  nodes: FlowNode[]
  node?: FlowNode
}
function dragStart(event: DragEvent): void {
  const doc = canvas.doc.value
  const primary = (event.node ?? event.nodes[0])?.id
  if (!doc || !editable.value || primary === undefined) return
  const dragged = event.nodes.map((n) => n.id)
  const ids = dragSet(doc, dragged)
  const origin = new Map(doc.nodes.filter((n) => ids.includes(n.id)).map((n) => [n.id, { x: n.x, y: n.y }]))
  drag = { primary, ids, dragged: new Set(dragged), origin }
  interacting = true
  canvas.hold(primary)
}
function dragMove(event: DragEvent): void {
  const current = event.node ?? event.nodes[0]
  const start = drag?.origin.get(drag.primary)
  if (!drag || !current || !start) return
  const { dx, dy } = dragDelta(start, current.position)
  for (const id of drag.ids) {
    const origin = drag.origin.get(id)
    if (!drag.dragged.has(id) && origin) updateNode(id, { position: { x: origin.x + dx, y: origin.y + dy } })
  }
}
function dragStop(event: DragEvent): void {
  const current = event.node ?? event.nodes[0]
  const finished = drag
  drag = undefined
  const start = finished?.origin.get(finished.primary)
  if (!finished || !start) return
  if (current) {
    const { dx, dy } = dragDelta(start, current.position)
    if (dx !== 0 || dy !== 0) canvas.apply((d) => moveNodes(d, finished.ids, dx, dy))
  }
  canvas.hold(undefined)
  endInteraction()
}

// --- Tasten ---
function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
}
/** Gehört die Taste dieser Canvas? Ein Dialog darüber und andere Hälften haben Vorrang. */
function ownsKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing || !usable.value) return false
  // Liegt ein Dialog darüber (etwa die Dateisuche), gehören ihm die Tasten.
  if (document.querySelector('dialog:modal') || terminals.pickerOpen || terminals.dialogOpen || terminals.searchOpen) return false
  // Nur, wenn der Fokus in dieser Hälfte liegt oder nirgends (Baum, Teiler, Leisten anderer Hälften gehören sich selbst).
  const element = root.value
  if (!element || element.getClientRects().length === 0) return false
  const scope = element.parentElement ?? element
  const target = event.target
  return target instanceof Node && (target === document.body || scope.contains(target))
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
    canvas.apply((d) => moveSelection(d, chosen, action.dx, action.dy), { undoGroup: `arrows:${[...chosen.nodes].sort().join(',')}` })
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (!ownsKey(event)) return
  const action = keyAction(event, {
    active: props.active,
    typing: isTyping(event.target),
    editable: editable.value,
    hasSelection: hasSelection.value
  })
  if (!action) return
  event.preventDefault()
  ;(KEY_ACTIONS[action.kind] as (action: KeyAction) => void)(action)
}

// --- Hinweise und Schließen ---
const notice = computed(() => {
  const current = canvas.notice.value
  if (!current) return undefined
  const texts = t.value.files.canvas.edit
  if (current.kind === 'overwritten') {
    const first = current.conflicts[0]
    const what = first ? conflictLabel(current.mine, first) : ''
    return { kind: current.kind, text: texts.overwritten(what, current.conflicts.length - 1) }
  }
  if (current.kind === 'saveFailed') return { kind: current.kind, text: texts.saveFailed(current.message) }
  return { kind: current.kind, text: current.kind === 'invalid' ? texts.invalid : texts.deleted }
})

/** Die Knöpfe im Hinweis, je Art. */
const noticeActions = computed((): { label: string; run: () => void }[] => {
  const texts = t.value.files.canvas.edit
  const actions: Record<CanvasNotice['kind'], { label: string; run: () => void }[]> = {
    overwritten: [
      { label: texts.undoOverwritten, run: () => canvas.restoreOverwritten() },
      { label: texts.dismiss, run: () => { canvas.notice.value = undefined } }
    ],
    deleted: [
      { label: texts.restore, run: () => canvas.restore() },
      { label: texts.close, run: () => emit('close') }
    ],
    saveFailed: [{ label: texts.retry, run: () => void canvas.flush() }],
    invalid: []
  }
  return notice.value ? actions[notice.value.kind] : []
})

/** So lange wartet ein erneuter Versuch, damit eine kurze Sperre vorbeigehen kann. */
const RETRY_MS = 300

/** Schreibt alles, auch das offene Textfeld; ein gescheitertes Schreiben darf es noch zweimal versuchen. */
async function writeAll(): Promise<boolean> {
  edit.end()
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, RETRY_MS))
    if (await canvas.flush()) return true
  }
  return false
}

/** Vor dem Schließen der Hälfte: `false`, wenn der Nutzer die ungeschriebenen Änderungen nicht verwerfen will. */
async function confirmLeave(): Promise<boolean> {
  if (!usable.value) return true
  // Ein Text, der wegen ruhender Datei nicht ins Dokument konnte, zählt als ungespeichert.
  return ((await writeAll()) && !edit.hasUnsaved()) || window.confirm(t.value.files.canvas.edit.discard)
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
onMounted(() => {
  // Vor FilePreview: Esc mit Auswahl hebt nur sie auf und schließt nicht die Hälfte.
  window.addEventListener('keydown', onKeydown, true)
  window.addEventListener('beforeunload', onUnload)
  terminals.registerLeaveGuard(props.half, confirmLeave, hasUnsaved)
  unsubscribe.push(
    api.canvas.onUpdate((update) => {
      // Kann noch zur vorigen Canvas gehören oder zur anderen Hälfte.
      if (update.slot !== props.half || update.path !== props.path) return
      canvas.receive(update.state)
    }),
    api.canvas.onFiles((update) => {
      if (update.slot !== props.half) return
      files.value = { ...files.value, ...update.files }
    })
  )
  api.canvas.show({ slot: props.half, path: props.path })
  sendWatched(true)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown, true)
  window.removeEventListener('beforeunload', onUnload)
  terminals.unregisterLeaveGuard(props.half, confirmLeave)
  for (const off of unsubscribe) off()
  // Vor der nächsten Canvas, sonst beendete diese deren Beobachtung.
  api.canvas.show({ slot: props.half })
  if (watchTimer !== undefined) clearTimeout(watchTimer)
  renderer.close()
  void writeAll().finally(() => canvas.dispose())
  for (const { url } of imageSources.values()) URL.revokeObjectURL(url)
  imageSources.clear()
})
</script>

<template>
  <div ref="root" class="canvas-view" role="group" :aria-label="t.files.canvas.label" :data-active="active">
    <LoadingNotice v-if="canvas.mode.value === 'loading'" class="notice" :label="t.files.canvas.loading" />
    <template v-else-if="usable && canvas.doc.value">
      <p v-if="notice" class="canvas-banner" :class="`is-${notice.kind}`" role="status">
        <span>{{ notice.text }}</span>
        <button v-for="action in noticeActions" :key="action.label" type="button" class="button" @click="action.run()">{{ action.label }}</button>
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
          <CanvasToolbar :disabled="!editable" @text="addText()" @file="searching = true" @link="addLink" @group="addGroup" />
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

/* Wie `.banner` in der Vorschau. */
.canvas-banner {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin: 12px 15px 0;
  padding: 8px 12px;
  color: var(--amber);
  background: var(--amber-bg);
  overflow-wrap: anywhere;
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-m);
}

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
