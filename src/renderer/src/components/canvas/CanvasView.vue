<script setup lang="ts">
/**
 * Die Canvas-Datei einer Hälfte. Der Zustand liegt in `composables/use-canvas-document.ts`; hier kommen Wächter,
 * Dateiknoten und Markdown dazu (`use-canvas-content.ts`), Vue Flow zeichnet, und das Bearbeiten (Ziehen, Größe,
 * Kanten, Textfeld, Leisten, Tasten) ruft nur die Schritte aus `shared/canvas/edit.ts` auf, über
 * `use-canvas-editing.ts`, `use-canvas-connect.ts` und `use-canvas-keys.ts`. Der Ausschnitt passt sich nur beim
 * ersten Stand an.
 */
import { Background, VueFlow, useVueFlowStore, type Node as FlowNode, type Edge as FlowEdge } from '@xyflow/vue'
import '@xyflow/vue/dist/base.css'
import { computed, markRaw, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import { moveNodes, resizeNode, setNodeFields } from '../../../../shared/canvas/edit'
import type { PaneId } from '../../../../shared/pane'
import { api } from '../../app/api'
import { canvasSlots } from '../../frame/pane-slots'
import { useDomEvent } from '../../composables/use-dom-event'
import { useExternalOpen } from '../../composables/use-external-open'
import { useWindowKey } from '../../composables/use-window-key'
import type { CanvasTheme } from '../../canvas/colors'
import { canvasContextKey, type CanvasContext } from '../../composables/use-canvas-context'
import { useCanvasConnect } from '../../composables/use-canvas-connect'
import { useCanvasContent } from '../../composables/use-canvas-content'
import { useCanvasEditing } from '../../composables/use-canvas-editing'
import { useCanvasFlow } from '../../composables/use-canvas-flow'
import { useCanvasKeys } from '../../composables/use-canvas-keys'
import { useCanvasNotice } from '../../composables/use-canvas-notice'
import { createCanvasDocument } from '../../composables/use-canvas-document'
import type { CanvasMode } from '../../canvas/notice'
import { createDragSession, type DragEvent } from '../../canvas/drag'
import {
  collapsedGroups,
  createFirstFit,
  fitPadding,
  keepSelected,
  toFlow,
  type CanvasEdgeData,
  type CanvasNodeData
} from '../../canvas/flow'
import { doubleClickAddsText } from '../../canvas/interaction'
import { useCanvasLeave } from '../../composables/use-canvas-leave'
import { markerColors as colorsOfEdges } from '../../canvas/sources'
import { createTextEdit } from '../../composables/use-text-edit'
import { useMessages } from '../../composables/use-i18n'
import { useEditingStore } from '../../stores/editing'
import { useLeaveGuardsStore } from '../../stores/leave-guards'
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

// --- Dateiknoten und Markdown ---
const { files, images, htmls, sendWatched } = useCanvasContent({
  pane: props.pane,
  path: props.path,
  doc: canvas.doc,
  nodes: computed(() => flow.value.nodes),
  view: () => [viewport.value, store.dimensions]
})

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

const {
  selectedNodes,
  selectedEdges,
  selection,
  hasSelection,
  remove,
  addText,
  addGroup,
  addLink,
  searching,
  addFile,
  onNodeFields,
  onNodeStyle,
  onEdgeFields,
  onEdgeStyle,
  onFlip
} = useCanvasEditing({
  canvas,
  flow: { getSelectedNodes, getSelectedEdges, getNode, addSelectedNodes, screenToFlowPosition },
  clearSelection,
  surface: () => surface.value,
  files,
  edit
})

const { onConnectStart, onConnect, onConnectEnd, onReconnectStart, onReconnect, onReconnectEnd } = useCanvasConnect({
  editable: () => editable.value,
  apply: (change) => canvas.apply(change),
  surface: () => surface.value,
  flow: { getInternalNode, screenToFlowPosition }
})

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
// Im Erfassen, vor FilePreview: Esc mit Auswahl hebt nur sie auf und schließt nicht das Feld.
const onKeydown = useCanvasKeys({
  canvas,
  root: () => root.value,
  usable: () => usable.value,
  active: () => props.active,
  editable: () => editable.value,
  selection,
  hasSelection: () => hasSelection.value,
  remove,
  clearSelection,
  selectAll: () => {
    clearSelection()
    // Alles, nicht nur das Gezeichnete: `getNodes` kennt mit `onlyRenderVisibleElements` nur den Ausschnitt.
    addSelectedNodes(store.nodes.filter((n) => !n.hidden))
    addSelectedEdges(store.edges.filter((e) => !e.hidden))
  }
})
useWindowKey(onKeydown, { capture: true })

// --- Hinweise und Schließen ---
const { notice, noticeButtons } = useCanvasNotice(canvas, () => emit('close'))

const { hasUnsaved, confirmLeave, prepareLeave, onUnload, close } = useCanvasLeave({
  path: props.path,
  usable: () => usable.value,
  canvas,
  edit
})
defineExpose({ confirmLeave })

// --- Wächter ---
const unsubscribe: (() => void)[] = []
useDomEvent('window', 'beforeunload', onUnload)
onMounted(() => {
  guards.registerLeaveGuard(props.pane, confirmLeave, hasUnsaved, prepareLeave)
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
  close()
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
