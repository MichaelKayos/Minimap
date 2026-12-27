<script setup lang="ts">
/**
 * Freihand über der Fläche (whiteboard-canvas/03): die Ebene der Striche und, im Zeichenmodus eines
 * Boards, Leiste und Stiftpalette, dazu beim Verschieben die Striche als Ziele der Tastatur. Den Zustand hält `use-canvas-ink.ts` in der Ansicht.
 */
import type { CanvasInk } from '../../composables/use-canvas-ink'
import CanvasInkLayer from './CanvasInkLayer.vue'
import CanvasPenPalette from './CanvasPenPalette.vue'
import CanvasStrokeChoices from './CanvasStrokeChoices.vue'

defineProps<{ ink: CanvasInk }>()
</script>

<template>
  <CanvasInkLayer
    :strokes="ink.strokes"
    :live="ink.live"
    :erased="ink.erased"
    :moving="ink.moving"
    :transform="ink.transform"
  />
  <CanvasStrokeChoices
    v-if="ink.choosing"
    :strokes="ink.strokes"
    :chosen="ink.chosen"
    :transform="ink.transform"
    @toggle="ink.toggleChoice"
  />
  <CanvasPenPalette
    v-if="ink.drawing"
    :open="ink.paletteOpen"
    @toggle="ink.togglePalette()"
    @close="ink.closePalette()"
    @done="ink.finish()"
  />
</template>
