<script setup lang="ts">
/**
 * Die Linien hinter der Liste im Verlauf der Git-Leiste (git/06, G5): gezeichnet
 * nach den gemessenen Mitten der Zeilen. Die Linie des aktuellen Branches grau,
 * jede Seitenlinie in ihrem Stufenton; `HEAD` als Ring, Merges hohl. Keine
 * Statusfarbe. Nur Schmuck: Was er zeigt, sagt die Liste auch in Worten.
 */
import { computed } from 'vue'
import type { RowCenters } from '../../composables/use-row-centers'
import { edgePath, LANE_WIDTH, laneX, type GraphLayout } from '../../git-bar/history-graph'
import type { HistoryRow } from '../../git-bar/history-rows'

const props = defineProps<{
  rows: readonly HistoryRow[]
  layout: GraphLayout
  centers: RowCenters
  head?: string | null
}>()

const toneStyle = (tone: string | null) => (tone ? { '--tone': `var(${tone})` } : undefined)

const width = computed(() => Math.max(1, ...props.layout.widths) * LANE_WIDTH + 12)
const edges = computed(() =>
  props.layout.edges.map((edge, at) => {
    const onLine = props.rows[edge.from]?.onLine ?? false
    const tone = props.layout.tone(edge.from, edge.lane)
    return {
      key: at,
      d: edgePath(edge, props.layout.nodes, props.centers.ys, props.centers.bottom, onLine),
      main: edge.lane === 0 && onLine,
      open: edge.to === null && !onLine,
      tone
    }
  })
)
const nodes = computed(() =>
  props.layout.nodes.map((node) => ({
    key: node.row,
    x: laneX(node.lane),
    y: props.centers.ys[node.row] ?? 0,
    merge: node.merge,
    main: node.lane === 0 && (props.rows[node.row]?.onLine ?? false),
    head: props.head === undefined ? node.row === 0 : props.rows[node.row]?.commit.hash === props.head,
    tone: props.layout.tone(node.row, node.lane)
  }))
)
</script>

<template>
  <svg class="graph" :width="width" :height="centers.bottom" aria-hidden="true">
    <path
      v-for="edge in edges"
      :key="edge.key"
      class="lane"
      :class="{ main: edge.main, open: edge.open, tinted: !!edge.tone }"
      :style="toneStyle(edge.tone)"
      :d="edge.d"
    />
    <template v-for="node in nodes" :key="node.key">
      <circle
        class="node"
        :class="{ merge: node.merge, main: node.main, head: node.head, tinted: !!node.tone }"
        :style="toneStyle(node.tone)"
        :cx="node.x"
        :cy="node.y"
        :r="node.head ? 4 : node.merge ? 3.5 : 3"
      />
      <circle v-if="node.head" class="head-ring" :cx="node.x" :cy="node.y" r="6.5" />
    </template>
  </svg>
</template>

<style scoped>
.graph {
  position: absolute;
  top: 0;
  left: 8px;
  z-index: 1;
  overflow: visible;
  pointer-events: none;
}

.lane {
  fill: none;
  stroke: var(--hidden);
  stroke-width: 1.5;
}

.lane.main {
  stroke: var(--muted);
  stroke-width: 2;
}

.lane.open {
  stroke-dasharray: 2 3;
}

.lane.tinted {
  stroke: var(--tone);
  stroke-width: 1.75;
}

.node {
  fill: var(--hidden);
  stroke: var(--sidebar);
  stroke-width: 2;
}

.node.main {
  fill: var(--muted);
}

.node.tinted {
  fill: var(--tone);
}

/* Merges hohl, in der Farbe ihrer Linie. */
.node.merge {
  fill: var(--sidebar);
  stroke: var(--muted);
  stroke-width: 1.75;
}

.node.merge.tinted {
  stroke: var(--tone);
}

.node.head {
  fill: var(--text);
}

.head-ring {
  fill: none;
  stroke: var(--text);
  stroke-width: 1.25;
}

@media (forced-colors: active) {
  .lane,
  .node,
  .head-ring {
    stroke: CanvasText;
  }
}
</style>
