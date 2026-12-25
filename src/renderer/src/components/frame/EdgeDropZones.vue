<script setup lang="ts">
/**
 * Der äußere Rand des Hauptbereichs beim Ziehen (app-rahmen/38): an allen vier
 * Seiten ein Streifen von 28 px, der den Randzonen der Felder vorgeht; in einer
 * Ecke gilt der nähere Rand (`edgeAt`). Loslassen links oder rechts öffnet den
 * Inhalt als Spalte über die ganze Höhe, oben oder unten als Zeile über die
 * ganze Breite. Auf dieser Fläche liegt auch die Vorschau für die Randzonen
 * einzelner Felder, weil deren neuer Platz über das bisherige Feld hinausgehen kann.
 */
import { computed, useTemplateRef } from 'vue'
import { droppedTarget, isEdgeDrag } from '../../explorer/file-drag'
import { useMessages } from '../../composables/use-i18n'
import type { Edge } from '../../frame/layout'
import { boxStyle, EDGE_BAND, edgeAt } from '../../sessions/split-view'
import { useDragStore } from '../../stores/drag'
import { useViewPanesStore } from '../../stores/view-panes'
import DropPreview from './DropPreview.vue'

const props = defineProps<{ scroll?: { x: number; y: number } | undefined }>()
const drag = useDragStore()
const mainViewPanes = useViewPanesStore()
const t = useMessages()
const layer = useTemplateRef('layer')
const edges: Edge[] = ['left', 'right', 'top', 'bottom']

const hovered = computed(() => (mainViewPanes.hovering?.pane === 'root' ? mainViewPanes.hovering.edge : undefined))

/** Zeichnet den geplanten Platz in der sichtbaren Anordnung. */
const preview = computed(() => {
  const target = mainViewPanes.hovering
  const box = target && drag.edgePreview(target)
  if (!target || !box) return undefined
  const outer = target.pane === 'root'
  return {
    pane: target.pane,
    className: outer ? 'edge-target' : 'zone-target',
    key: outer ? 'outer-' + target.edge : target.edge,
    label: (outer ? t.value.environment.split.outer : t.value.environment.split.zone)[target.edge],
    style: boxStyle({ ...box, x: box.x - (props.scroll?.x ?? 0), y: box.y - (props.scroll?.y ?? 0) })
  }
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
  event.dataTransfer!.dropEffect = drag.movesResource || drag.dragging === 'pane' ? 'move' : 'copy'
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
      :class="preview.className"
      :data-target="preview.key"
      :data-preview-pane="preview.pane"
      :style="preview.style"
      :label="preview.label"
    />
  </div>
</template>

<style scoped>
.outer-edges {
  position: absolute;
  inset: 0;
  z-index: 25;
  overflow: hidden;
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
