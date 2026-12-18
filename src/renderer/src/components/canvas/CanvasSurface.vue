<script setup lang="ts">
import { Background, VueFlow, type Node } from '@xyflow/vue'
import '@xyflow/vue/dist/base.css'
import { computed, ref, type Component } from 'vue'
import type { useCanvasSurface } from '../../composables/use-canvas-surface'
import { createFirstFit, fitPadding } from '../../canvas/flow'

const props = defineProps<{
  controller: ReturnType<typeof useCanvasSurface>
  nodeTypes: Record<string, Component>
  edgeTypes: Record<string, Component>
}>()
const emit = defineEmits<{ nodeDoubleClick: [event: { node: Node }] }>()
const { uid, flow, surface, nodes, edges, connections, dragStart, dragMove, dragStop } = props.controller
const { onConnectStart, onConnect, onConnectEnd, onReconnectStart, onReconnect, onReconnectEnd } = connections
const editable = computed(props.controller.editable)
const firstFit = createFirstFit()
const bars = ref<HTMLElement>()
/** Das erste Einpassen hält oben frei, was die schwebenden Leisten belegen. */
function onNodesInitialized(): void {
  if (!firstFit.nodesInitialized()) return
  const area = surface.value?.getBoundingClientRect()
  const strip = bars.value?.getBoundingClientRect()
  void flow.fitView({ padding: fitPadding(area && strip ? strip.bottom - area.top : 0) })
}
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
      @init="firstFit.paneReady(nodes.length)"
      @nodes-initialized="onNodesInitialized"
      @connect-start="onConnectStart"
      @connect="onConnect"
      @connect-end="onConnectEnd"
      @reconnect-start="onReconnectStart"
      @reconnect="onReconnect"
      @reconnect-end="onReconnectEnd"
      @node-double-click="emit('nodeDoubleClick', $event)"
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
