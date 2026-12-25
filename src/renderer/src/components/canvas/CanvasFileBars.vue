<script setup lang="ts">
/**
 * Die Leisten über einer Canvas-Datei im Feld: Knoten anlegen und, mit einer Auswahl, ihr Stil. Ein Whiteboard hat
 * stattdessen Kopf und Werkzeuge (`CanvasBoardHead.vue`, `CanvasBoardTools.vue`).
 */
import type { UnwrapNestedRefs } from 'vue'
import type { useCanvasEditing } from '../../composables/use-canvas-editing'
import CanvasStyleBar from './CanvasStyleBar.vue'
import CanvasToolbar from './CanvasToolbar.vue'

defineProps<{ bars: UnwrapNestedRefs<ReturnType<typeof useCanvasEditing>>; editable: boolean }>()
const emit = defineEmits<{ file: [] }>()
</script>

<template>
  <CanvasToolbar
    :disabled="!editable"
    @text="bars.addText()"
    @file="emit('file')"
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
</template>

<style scoped>
/* Zwei Wurzeln: `:slotted` der Fläche erreicht sie nicht, darum fangen sie die Maus selbst. */
.toolbar,
.bar {
  pointer-events: auto;
}
</style>
