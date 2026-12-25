<script setup lang="ts">
/** Der Inhalt der Vorschau eines Boards (`WhiteboardPreview.vue`): Kanten, darauf die Knoten, zuoberst die Striche. */
import type { BoardDrawing } from '../../whiteboards/board-preview'
import WhiteboardStroke from '../whiteboard/WhiteboardStroke.vue'
import WhiteboardPreviewBox from './WhiteboardPreviewBox.vue'

defineProps<{ drawing: BoardDrawing }>()
</script>

<template>
  <g class="lines">
    <line v-for="line in drawing.lines" :key="line.key" :x1="line.x1" :y1="line.y1" :x2="line.x2" :y2="line.y2" />
  </g>
  <WhiteboardPreviewBox v-for="box in drawing.boxes" :key="box.key" :box="box" />
  <g v-if="drawing.ink" :transform="`translate(${drawing.ink.x} ${drawing.ink.y}) scale(${drawing.ink.scale})`">
    <WhiteboardStroke v-for="(stroke, index) in drawing.ink.strokes" :key="index" :stroke="stroke" />
  </g>
</template>

<style scoped>
.lines line {
  stroke: var(--muted);
  stroke-width: 1;
}
</style>
