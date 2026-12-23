<script setup lang="ts">
import { computed, useId } from 'vue'
import { Background, VueFlow, Position, MarkerType, type Node, type Edge } from '@xyflow/vue'
import '@xyflow/vue/dist/base.css'
import { useCanvasFlow } from '../../../composables/use-canvas-flow'
import { useModelRules } from '../../../composables/use-model-rules'
import { problem, type RuleGroup, type RuleEdge } from '../../../../../shared/studio/ecs-graph'

const props = defineProps<{
  graph: RuleGroup
  selected: string
  names: Record<string, string>
  positions: Record<string, { x: number; y: number }>
}>()
const emit = defineEmits<{
  select: [id: string]
  connect: [edge: RuleEdge]
  move: [id: string, position: { x: number; y: number }]
}>()
const uid = useId()
const flow = useCanvasFlow(uid)
const t = useModelRules()
const nodes = computed<Node[]>(() =>
  props.graph.nodes.map(({ id, kind }, i) => ({
    id,
    type: kind === 'result' ? 'output' : kind === 'title' || kind === 'scores' ? 'input' : 'default',
    position: props.positions[id] ?? { x: (i % 3) * 208, y: Math.floor(i / 3) * 130 },
    sourcePosition: Position.Right,
    targetPosition: Position.Left,
    data: { label: props.names[id] },
    class: id === props.selected ? 'current' : ''
  }))
)
const edges = computed<Edge[]>(() =>
  props.graph.edges.map((edge) => {
    const issue = problem(props.graph, edge)
    return {
      ...edge,
      id: edge.source + '-' + edge.target,
      markerEnd: { type: MarkerType.ArrowClosed },
      ...(issue && { label: t.value[issue], style: { stroke: 'var(--red)' } })
    }
  })
)
function fit() {
  void flow.fitView({ padding: 0.14, maxZoom: 1.1 })
}
</script>

<template>
  <div class="surface">
    <VueFlow
      :id="uid"
      :nodes="nodes"
      :edges="edges"
      :delete-key-code="null"
      :min-zoom="0.1"
      :disable-keyboard-a11y="true"
      @node-click="emit('select', $event.node.id)"
      @connect="emit('connect', { source: $event.source, target: $event.target })"
      @node-drag-stop="emit('move', $event.node.id, $event.node.position)"
      @nodes-initialized="fit"
    >
      <Background :gap="24" />
    </VueFlow>
  </div>
</template>
<style scoped>
.surface {
  height: 250px;
  min-width: 0;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow: hidden;
}
.surface :deep(.vue-flow__node) {
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  white-space: pre-line;
  overflow-wrap: anywhere;
  line-height: 1.6;
  padding: 10px;
  width: 160px;
}
.surface :deep(.vue-flow__node.current) {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent);
}
.surface :deep(.vue-flow__handle) {
  background: var(--accent);
  width: 10px;
  height: 10px;
}
@media (prefers-reduced-motion: no-preference) {
  .surface :deep(.vue-flow__node) {
    transition: box-shadow 180ms ease;
  }
}
</style>
