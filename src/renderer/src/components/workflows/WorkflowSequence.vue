<script setup lang="ts">
import { computed } from 'vue'
import type { LinkData } from '../../workflows/graph'
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  id: string
  data: LinkData
  sourceX: number
  sourceY: number
  targetX: number
  targetY: number
  selected?: boolean
}>()
const path = computed(() => {
  const { sourceX: x, sourceY: y, targetX: u, targetY: v } = props
  const bends = props.data.flow.waypoints?.slice(1, -1) ?? []
  return ['M' + x + ' ' + y, ...bends.map((p) => 'L' + p.x + ' ' + p.y), 'L' + u + ' ' + v].join(' ')
})
</script>
<template>
  <g
    :class="{ selected }"
    role="button"
    tabindex="0"
    :aria-label="data.label"
    :data-workflow-element="id"
    @keydown.enter.stop.prevent="data.select(id)"
    @keydown.space.stop.prevent="data.select(id)"
  >
    <path class="line vue-flow__edge-path" :d="path" :marker-end="'url(#' + data.marker + ')'" />
    <path :d="path" fill="none" stroke="transparent" stroke-width="16" />
    <text :x="(sourceX + targetX) / 2" :y="(sourceY + targetY) / 2 - 8" text-anchor="middle">{{
      data.flow.name || data.flow.condition
    }}</text>
  </g>
</template>
<style scoped>
.line {
  fill: none;
  stroke: var(--muted);
  stroke-width: 2;
}
.selected .line,
g:focus .line {
  stroke: var(--accent);
  stroke-width: 3;
}
text {
  fill: var(--text);
  font-size: var(--text-s);
  stroke: var(--base);
  stroke-width: 4px;
  paint-order: stroke;
}
</style>
