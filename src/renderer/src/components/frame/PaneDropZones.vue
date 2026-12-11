<script setup lang="ts">
/**
 * Die vier Randzonen eines Feldes (app-rahmen/38): oben, unten, links und
 * rechts, solange man eine Datei aus dem Explorer oder eine Session aus dem
 * Raster-Popup zieht, auch wenn schon geteilt ist; beim Ziehen eines Feldes an
 * seiner Kopfzeile (app-rahmen/40) zeigen alle anderen Felder sie, nicht das gezogene. Über einer Zone zeigt das
 * Feld als Vorschau, wo das neue Feld entstünde; die Anordnung selbst ändert
 * sich erst beim Loslassen. Die Mitte bleibt frei: Dort fügt ein Terminal weiter
 * `@pfad` ein (TerminalPane.vue), eine Shell den absoluten Pfad (ShellTerminal.vue,
 * terminal/61). Ordner zeigen keine Zonen (`isEdgeDrag`).
 */
import { computed } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { droppedTarget, isEdgeDrag } from '../../explorer/file-drag'
import { useMessages } from '../../composables/use-i18n'
import type { Edge } from '../../frame/layout'
import { useDragStore } from '../../stores/drag'
import { useViewStore } from '../../stores/view'
import DropPreview from './DropPreview.vue'

const props = defineProps<{ pane: PaneId }>()
const drag = useDragStore()
const mainView = useViewStore()
const t = useMessages()
const edges: Edge[] = ['left', 'right', 'top', 'bottom']

/** Die Zone, über der gerade etwas schwebt, falls sie zu diesem Feld gehört. */
const hovered = computed(() => (mainView.hovering?.pane === props.pane ? mainView.hovering.edge : undefined))

/** Erst das Abfangen erlaubt das Loslassen. */
function over(event: DragEvent, edge: Edge): void {
  if (!isEdgeDrag(event.dataTransfer)) return
  event.preventDefault()
  event.dataTransfer!.dropEffect =
    drag.fromSidebar || drag.dragging === 'session' || drag.dragging === 'pane' ? 'move' : 'copy'
  if (hovered.value !== edge) drag.hoverEdge({ pane: props.pane, edge })
}

function leave(event: DragEvent, edge: Edge): void {
  if (isEdgeDrag(event.dataTransfer) && hovered.value === edge) drag.hoverEdge(undefined)
}

function dropped(event: DragEvent, edge: Edge): void {
  if (!isEdgeDrag(event.dataTransfer)) return
  event.preventDefault()
  const target = droppedTarget(event.dataTransfer)
  if (target === undefined) return drag.fileDragEnded()
  drag.dropAtEdge({ pane: props.pane, edge }, target)
}
</script>

<template>
  <div class="drop-zones">
    <div
      v-for="edge in edges"
      :key="edge"
      class="zone"
      :class="edge"
      :data-zone="edge"
      @dragenter="over($event, edge)"
      @dragover="over($event, edge)"
      @dragleave="leave($event, edge)"
      @drop="dropped($event, edge)"
    ></div>
    <DropPreview
      v-if="hovered"
      class="zone-target"
      :class="hovered"
      :data-target="hovered"
      :label="t.environment.split.zone[hovered]"
    />
  </div>
</template>

<style scoped>
.drop-zones {
  position: absolute;
  inset: 0;
  z-index: 20;
  pointer-events: none;
}

/* Links und rechts je ein Viertel über die ganze Höhe, oben und unten dazwischen: Die Mitte bleibt frei. */
.zone {
  position: absolute;
  pointer-events: auto;
}

.zone.left {
  inset: 0 75% 0 0;
}
.zone.right {
  inset: 0 0 0 75%;
}
.zone.top {
  inset: 0 25% 75%;
}
.zone.bottom {
  inset: 75% 25% 0;
}

/* Die Vorschau: Hier entstünde das neue Feld, die Hälfte des geteilten. */
.zone-target.left {
  inset: 0 50% 0 0;
}
.zone-target.right {
  inset: 0 0 0 50%;
}
.zone-target.top {
  inset: 0 0 50%;
}
.zone-target.bottom {
  inset: 50% 0 0;
}
</style>
