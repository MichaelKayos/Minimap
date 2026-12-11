<script setup lang="ts">
/**
 * Der äußere Rand des Hauptbereichs beim Ziehen (app-rahmen/38): an allen vier
 * Seiten ein Streifen von 28 px, der den Randzonen der Felder vorgeht; in einer
 * Ecke gilt der nähere Rand (`edgeAt`). Loslassen links oder rechts öffnet den
 * Inhalt als Spalte über die ganze Höhe, oben oder unten als Zeile über die
 * ganze Breite. Gibt es schon Spalten bzw. Zeilen, bekommt der Neue einen
 * gleichen Anteil (`insertRoot`), sonst die Hälfte; so zeigt es die Vorschau.
 */
import { computed, useTemplateRef } from 'vue'
import { droppedTarget, isEdgeDrag } from '../../explorer/file-drag'
import { useMessages } from '../../composables/use-i18n'
import { rootShare, type Edge } from '../../frame/layout'
import { boxStyle, EDGE_BAND, edgeAt, partAt } from '../../sessions/split-view'
import { useDragStore } from '../../stores/drag'
import { useViewStore } from '../../stores/view'
import DropPreview from './DropPreview.vue'

const drag = useDragStore()
const mainView = useViewStore()
const t = useMessages()
const layer = useTemplateRef('layer')
const edges: Edge[] = ['left', 'right', 'top', 'bottom']

const hovered = computed(() => (mainView.hovering?.pane === 'root' ? mainView.hovering.edge : undefined))

/** Wo die Vorschau liegt: der Anteil, den das neue Feld am äußeren Rand bekäme. */
const preview = computed(() => {
  const edge = hovered.value
  const box = layer.value
  if (!edge || !box || !mainView.layout) return undefined
  const whole = { x: 0, y: 0, width: box.clientWidth, height: box.clientHeight }
  return { edge, style: boxStyle(partAt(whole, edge, rootShare(mainView.layout, edge))) }
})

/** Der Rand unter dem Zeiger; in einer Ecke der nähere. */
function edgeOf(event: DragEvent): Edge | undefined {
  const box = layer.value?.getBoundingClientRect()
  return (
    box &&
    edgeAt({ x: box.left, y: box.top, width: box.width, height: box.height }, { x: event.clientX, y: event.clientY })
  )
}

function over(event: DragEvent): void {
  if (!isEdgeDrag(event.dataTransfer)) return
  const edge = edgeOf(event)
  if (!edge) return
  event.preventDefault()
  event.dataTransfer!.dropEffect =
    drag.fromSidebar || drag.dragging === 'session' || drag.dragging === 'pane' ? 'move' : 'copy'
  if (hovered.value !== edge) drag.hoverEdge({ pane: 'root', edge })
}

const inOuterStrip = (target: EventTarget | null): boolean => target instanceof Element && !!target.closest('.outer')

function leave(event: DragEvent): void {
  if (!isEdgeDrag(event.dataTransfer) || !hovered.value) return
  // Geht es nur in den Nachbarstreifen der Ecke, kommt dort gleich `dragover`.
  if (!inOuterStrip(event.relatedTarget)) drag.hoverEdge(undefined)
}

function dropped(event: DragEvent): void {
  if (!isEdgeDrag(event.dataTransfer)) return
  event.preventDefault()
  const target = droppedTarget(event.dataTransfer)
  const edge = edgeOf(event) ?? hovered.value
  if (target === undefined || !edge) return drag.fileDragEnded()
  drag.dropAtEdge({ pane: 'root', edge }, target)
}
</script>

<template>
  <div ref="layer" class="outer-edges" :style="{ '--edge-band': `${EDGE_BAND}px` }">
    <div
      v-for="edge in edges"
      :key="edge"
      class="outer"
      :class="edge"
      :data-outer="edge"
      @dragenter="over"
      @dragover="over"
      @dragleave="leave"
      @drop="dropped"
    ></div>
    <DropPreview
      v-if="preview"
      class="edge-target"
      :data-target="`outer-${preview.edge}`"
      :style="preview.style"
      :label="t.environment.split.outer[preview.edge]"
    />
  </div>
</template>

<style scoped>
.outer-edges {
  position: absolute;
  inset: 0;
  z-index: 25;
  pointer-events: none;
}

.outer {
  position: absolute;
  pointer-events: auto;
}

.outer.left {
  inset: 0 auto 0 0;
  width: var(--edge-band);
}
.outer.right {
  inset: 0 0 0 auto;
  width: var(--edge-band);
}
.outer.top {
  inset: 0 0 auto;
  height: var(--edge-band);
}
.outer.bottom {
  inset: auto 0 0;
  height: var(--edge-band);
}
</style>
