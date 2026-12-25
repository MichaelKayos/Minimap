<script setup lang="ts">
import { Background, VueFlow, type EdgeMouseEvent, type Node, type NodeMouseEvent } from '@xyflow/vue'
import '@xyflow/vue/dist/base.css'
import { computed, ref, type Component } from 'vue'
import type { useCanvasSurface } from '../../composables/use-canvas-surface'
import type { Box } from '../../../../shared/canvas/geometry'
import { createFirstFit, fitPadding } from '../../canvas/flow'

const props = defineProps<{
  controller: ReturnType<typeof useCanvasSurface>
  nodeTypes: Record<string, Component>
  edgeTypes: Record<string, Component>
  /** Was außer den Knoten zum ersten Einpassen zählt, samt ihnen: auf einer Canvas die Striche. */
  extent?: () => Box | undefined
  /** Nimmt die Fläche selbst den Fokus der Tastatur, heißt sie so; ohne bleibt sie außen vor. */
  focusLabel?: string | undefined
}>()
const emit = defineEmits<{
  nodeDoubleClick: [event: { node: Node }]
  nodeContextMenu: [event: NodeMouseEvent]
  edgeContextMenu: [event: EdgeMouseEvent]
}>()
const { uid, flow, surface, nodes, edges, connections, dragStart, dragMove, dragStop } = props.controller
const { onConnectStart, onConnect, onConnectEnd, onReconnectStart, onReconnect, onReconnectEnd } = connections
const editable = computed(props.controller.editable)
const firstFit = createFirstFit()
const bars = ref<HTMLElement>()
/** Das Einpassen hält oben und links frei, was die schwebenden Leisten belegen. */
function fit(box: Box | undefined): void {
  const area = surface.value?.getBoundingClientRect()
  const strip = bars.value?.getBoundingClientRect()
  const tools = surface.value?.querySelector('[role=toolbar][aria-orientation=vertical]')?.getBoundingClientRect()
  const padding = fitPadding(area && strip ? strip.bottom - area.top : 0, area && tools ? tools.right - area.left : 0)
  void (box ? flow.fitBounds(box, { padding }) : flow.fitView({ padding }))
}

function onNodesInitialized(): void {
  if (firstFit.nodesInitialized()) fit(props.extent?.())
}

/** Ohne Knoten meldet Vue Flow keine Vermessung: Dann passen sich die Striche gleich ein. */
function onInit(): void {
  firstFit.paneReady(nodes.value.length)
  const box = nodes.value.length === 0 ? props.extent?.() : undefined
  if (box) fit(box)
}

/** Passt alles ein, wie beim ersten Mal; eine leere Fläche bleibt, wo sie ist. */
function fitAll(): void {
  const box = props.extent?.()
  if (box || nodes.value.length > 0) fit(box)
}

defineExpose({ fitAll })
</script>
<template>
  <div ref="surface" class="surface">
    <slot name="markers" />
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
      :tabindex="focusLabel ? 0 : undefined"
      :role="focusLabel ? 'group' : undefined"
      :aria-label="focusLabel"
      @init="onInit"
      @nodes-initialized="onNodesInitialized"
      @connect-start="onConnectStart"
      @connect="onConnect"
      @connect-end="onConnectEnd"
      @reconnect-start="onReconnectStart"
      @reconnect="onReconnect"
      @reconnect-end="onReconnectEnd"
      @node-double-click="emit('nodeDoubleClick', $event)"
      @node-context-menu="emit('nodeContextMenu', $event)"
      @edge-context-menu="emit('edgeContextMenu', $event)"
      @node-drag-start="dragStart"
      @node-drag="dragMove"
      @node-drag-stop="dragStop"
      @selection-drag-start="dragStart"
      @selection-drag="dragMove"
      @selection-drag-stop="dragStop"
    >
      <Background :gap="24" />
    </VueFlow>

    <div v-if="$slots['default']" ref="bars" class="canvas-bars"><slot /></div>
    <!-- Frei über der Fläche gesetzt, etwa Werkzeuge und Schnellaktionen eines Whiteboards (whiteboard-canvas/07). -->
    <slot name="overlay" />
  </div>
</template>
<style scoped>
.surface {
  position: relative;
  flex: 1;
  min-height: 0;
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

.canvas-bars > :slotted(*) {
  pointer-events: auto;
}

/* Ein Attribut nimmt keine Variable, eine Regel schon. */
.surface :deep(.vue-flow__background circle) {
  fill: var(--line);
}

.surface :deep(.vue-flow) {
  width: 100%;
  height: 100%;
  /* Die Fläche zeigt den Grund der Ansicht, nicht den von Vue Flow. */
  --xy-background-color: transparent;
}
</style>
