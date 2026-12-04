<script setup lang="ts">
/** Eine Kante: Pfad nach `pathfindingMethod`, Strichart, Spitzen an den Enden, Beschriftung in der Mitte. */
import { EdgeLabelRenderer } from '@vue-flow/core'
import { computed, nextTick, ref, watch } from 'vue'
import { edgePath } from '../../../../shared/canvas/geometry'
import type { Side } from '../../../../shared/canvas/model'
import { presetColor } from '../../canvas/colors'
import { markerId, useCanvasContext } from '../../canvas/context'
import type { CanvasEdgeData } from '../../canvas/flow'
import { edgeStyle } from '../../canvas/style'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  sourceX: number
  sourceY: number
  targetX: number
  targetY: number
  sourcePosition: string
  targetPosition: string
  data: CanvasEdgeData
  selected?: boolean
}>()

const context = useCanvasContext()
const edge = computed(() => props.data.edge)
const look = computed(() => edgeStyle(edge.value))
const color = computed(() => presetColor(edge.value.color, context.theme))

const d = computed(() =>
  edgePath(
    look.value.pathfinding,
    { x: props.sourceX, y: props.sourceY, side: props.sourcePosition as Side },
    { x: props.targetX, y: props.targetY, side: props.targetPosition as Side }
  )
)

const DASHES = { solid: undefined, 'long-dashed': '16 9', 'short-dashed': '6 6', dotted: '1 7' } as const
const dash = computed(() => DASHES[look.value.path])

const marker = (end: 'none' | 'arrow'): string | undefined =>
  end === 'arrow' ? `url(#${markerId(context.uid, look.value.arrow, color.value)})` : undefined

const line = ref<SVGPathElement>()
/** Mitte des Pfads für die Beschriftung; bis zum Messen die Mitte zwischen den Enden. */
const middle = ref({ x: 0, y: 0 })
watch(
  d,
  async () => {
    middle.value = { x: (props.sourceX + props.targetX) / 2, y: (props.sourceY + props.targetY) / 2 }
    await nextTick()
    const path = line.value
    if (!path || !edge.value.label) return
    const point = path.getPointAtLength(path.getTotalLength() / 2)
    middle.value = { x: point.x, y: point.y }
  },
  { immediate: true, flush: 'post' }
)
</script>

<template>
  <!-- Breiter und unsichtbar, damit sich eine dünne Kante anklicken lässt. -->
  <path class="hit" :d="d" />
  <path
    ref="line"
    class="line"
    :class="{ selected }"
    :d="d"
    :stroke="color ?? 'var(--hidden)'"
    :stroke-dasharray="dash"
    :stroke-linecap="look.path === 'dotted' ? 'round' : undefined"
    :marker-start="marker(look.fromEnd)"
    :marker-end="marker(look.toEnd)"
  />
  <EdgeLabelRenderer v-if="edge.label">
    <div class="edge-label" :style="{ transform: `translate(-50%, -50%) translate(${middle.x}px, ${middle.y}px)` }">
      {{ edge.label }}
    </div>
  </EdgeLabelRenderer>
</template>

<style scoped>
.line {
  fill: none;
  stroke-width: 2;
}

.line.selected {
  stroke-width: 3;
  filter: drop-shadow(0 0 3px var(--accent));
}

.hit {
  fill: none;
  stroke: transparent;
  stroke-width: 16;
  pointer-events: stroke;
}

.edge-label {
  position: absolute;
  max-width: 220px;
  padding: 2px 7px;
  color: var(--text);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
  background: var(--base);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  pointer-events: none;
}
</style>
