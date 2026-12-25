<script setup lang="ts">
/** Ein Knoten in der Vorschau eines Boards (`WhiteboardPreview.vue`): Rechteck mit kurzem Text. */
import type { BoardDrawing } from '../../whiteboards/board-preview'

defineProps<{ box: BoardDrawing['boxes'][number] }>()
</script>

<template>
  <g :class="['box', box.kind]">
    <rect
      :x="box.x"
      :y="box.y"
      :width="box.width"
      :height="box.height"
      :rx="Math.min(4, box.width / 10)"
      :style="box.color ? { stroke: box.color } : undefined"
    />
    <text v-if="box.label" :x="box.x + 4" :y="box.kind === 'group' ? box.y - 3 : box.y + box.height / 2 + 4">
      {{ box.label }}
    </text>
  </g>
</template>

<style scoped>
.box rect {
  fill: var(--surface);
  stroke: var(--muted);
  stroke-width: 1;
}

.box.group rect {
  fill: none;
  stroke-dasharray: 4 3;
}

.box text {
  fill: var(--text);
  font-size: 12px;
}
</style>
