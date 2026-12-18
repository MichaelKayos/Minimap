<script setup lang="ts">
/**
 * Die Canvas-Datei einer Hälfte. Der Zustand liegt in `composables/use-canvas-document.ts`; hier kommen Wächter,
 * Dateiknoten und Markdown dazu (`use-canvas-content.ts`), Vue Flow zeichnet, und das Bearbeiten (Ziehen, Größe,
 * Kanten, Textfeld, Leisten, Tasten) ruft nur die Schritte aus `shared/canvas/edit.ts` auf, über
 * `use-canvas-editing.ts`, `use-canvas-connect.ts` und `use-canvas-keys.ts`. Der Ausschnitt passt sich nur beim
 * ersten Stand an.
 */
import { computed, markRaw, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { moveNodes, resizeNode } from '../../../../shared/canvas/edit'
import type { PaneId } from '../../../../shared/pane'
import type { CanvasTheme } from '../../canvas/colors'
import { provideCanvasContext } from '../../composables/use-canvas-context'
import { useCanvasContent } from '../../composables/use-canvas-content'
import { useCanvasEditing } from '../../composables/use-canvas-editing'
import { useCanvasSurface } from '../../composables/use-canvas-surface'
import { useCanvasKeys } from '../../composables/use-canvas-keys'
import { useCanvasNotice } from '../../composables/use-canvas-notice'
import { createCanvasDocument } from '../../composables/use-canvas-document'
import { applyConnect } from '../../canvas/connect'
import type { CanvasMode } from '../../canvas/notice'
import { collapsedGroups, toFlow } from '../../canvas/flow'
import { dragSet } from '../../canvas/interaction'
import { useCanvasLeave } from '../../composables/use-canvas-leave'
import { useCanvasSync } from '../../composables/use-canvas-sync'
import { markerColors as colorsOfEdges } from '../../canvas/sources'
import { useCanvasText } from '../../composables/use-canvas-text'
import { cancelableTimer } from '../../util/timer'
import { useMessages } from '../../composables/use-i18n'
import { useEditingStore } from '../../stores/editing'
import FileSearch from '../search/FileSearch.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import CanvasEdge from './CanvasEdge.vue'
import CanvasMarkers from './CanvasMarkers.vue'
import CanvasNode from './CanvasNode.vue'
import CanvasStyleBar from './CanvasStyleBar.vue'
import CanvasSurface from './CanvasSurface.vue'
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
const editing = useEditingStore()
/** Die App ist immer dunkel (`nativeTheme.themeSource`). */
const theme: CanvasTheme = 'dark'

const canvas = createCanvasDocument({
  save: (text, baseHash, create) => editing.saveCanvas({ path: props.path, baseHash, text, create }),
  setTimer: cancelableTimer
})
watch(canvas.mode, (mode) => emit('mode', mode), { immediate: true })

const usable = computed(() => canvas.mode.value === 'edit' || canvas.mode.value === 'readOnly')
/** Nur im Stand `edit` und solange das Speichern nicht ruht ändert sich etwas; sonst heißt es nur ansehen. */
const editable = canvas.canEdit
const root = ref<HTMLElement>()

// --- Vue Flow ---
const nodeTypes = Object.fromEntries(
  (['text', 'file', 'link', 'group'] as const).map((type) => [type, markRaw(CanvasNode)])
)
const edgeTypes = { canvas: markRaw(CanvasEdge) }

const collapsed = computed(() => collapsedGroups(canvas.doc.value))
const graph = computed(() => toFlow(canvas.doc.value ?? { nodes: [], edges: [] }, { collapsed: collapsed.value }))
const controller = useCanvasSurface({
  graph,
  editable: () => editable.value,
  hold: canvas.hold,
  expand: (ids) => (canvas.doc.value ? dragSet(canvas.doc.value, ids) : ids),
  move: (ids, dx, dy) => canvas.apply((d) => moveNodes(d, ids, dx, dy)),
  connect: (action) => canvas.apply((d) => applyConnect(d, action))
})
const { uid, store, surface, clearSelection } = controller
const markerColors = computed(() => colorsOfEdges(canvas.doc.value, theme))

// --- Dateiknoten und Markdown ---
const { files, lookup, sendWatched } = useCanvasContent({
  pane: props.pane,
  path: props.path,
  doc: canvas.doc,
  nodes: computed(() => graph.value.nodes),
  view: () => [controller.flow.viewport.value, store.dimensions]
})

// --- Bearbeiten ---
const edit = useCanvasText(canvas, cancelableTimer)
const { openBanner } = provideCanvasContext({
  theme,
  uid,
  ...lookup,
  editable: () => editable.value,
  edit,
  resizeStart: controller.beginInteraction,
  resizeEnd: (id, box) => {
    canvas.apply((d) => resizeNode(d, id, box))
    controller.endInteraction()
  }
})

/** Auswahl, Leisten und neue Knoten; `reactive`, damit die Vorlage Werte statt Refs sieht. */
const bars = reactive(
  useCanvasEditing({
    canvas,
    flow: controller.flow,
    selected: controller.selection,
    clearSelection,
    surface: () => surface.value,
    files,
    edit
  })
)

useCanvasKeys({
  undo: canvas.undo,
  redo: canvas.redo,
  move: bars.moveBy,
  root: () => root.value,
  usable: () => usable.value,
  active: () => props.active,
  editable: () => editable.value,
  hasSelection: () => bars.hasSelection,
  remove: bars.remove,
  clearSelection,
  selectAll: controller.selectAll
})

// --- Hinweise und Schließen ---
const { notice, noticeButtons } = useCanvasNotice(canvas, () => emit('close'))

const leave = useCanvasLeave({ path: props.path, usable: () => usable.value, canvas, edit })
defineExpose({ confirmLeave: leave.confirmLeave })

// --- Wächter, Stand vom Hauptprozess und Slot des Feldes ---
const sync = useCanvasSync({ pane: props.pane, path: props.path, canvas, files, sendWatched, leave })
onMounted(sync.start)
onBeforeUnmount(sync.stop)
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
      <CanvasSurface
        :controller="controller"
        :node-types="nodeTypes"
        :edge-types="edgeTypes"
        @dblclick="bars.onDoubleClick"
        @node-double-click="bars.onNodeDoubleClick"
      >
        <template #markers><CanvasMarkers :uid="uid" :colors="markerColors" /></template>
        <CanvasToolbar
          :disabled="!editable"
          @text="bars.addText()"
          @file="bars.searching = true"
          @link="bars.addLink"
          @group="bars.addGroup"
        />
        <CanvasStyleBar
          v-if="editable && bars.hasSelection"
          :nodes="bars.selectedNodes"
          :edges="bars.selectedEdges"
          @node-fields="bars.onNodeFields"
          @node-style="bars.onNodeStyle"
          @edge-fields="bars.onEdgeFields"
          @edge-style="bars.onEdgeStyle"
          @flip="bars.onFlip"
          @remove="bars.remove"
        />
      </CanvasSurface>
      <FileSearch v-if="bars.searching" @close="bars.searching = false" @open="bars.addFile" />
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

/* Der Hinweis selbst wie in der Vorschau: `.notice-banner` in styles/components.css. */
.canvas-banner .button {
  white-space: normal;
}

.notice {
  margin: 0;
  padding: 16px;
  color: var(--muted);
}

/* Rahmen und Farbe der Knoten zeichnet `CanvasNode`; die Vorgaben von Vue Flow für Knotenarten (auch `group`) entfallen. */
.canvas-view :deep(.vue-flow__node) {
  color: inherit;
  border: 0;
}
</style>
