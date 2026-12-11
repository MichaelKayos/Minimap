<script setup lang="ts">
import { ref } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { droppedTarget, isEdgeDrag } from '../../explorer/file-drag'
import { useMessages } from '../../composables/use-i18n'
import { useDragStore } from '../../stores/drag'
import DropPreview from './DropPreview.vue'

const props = defineProps<{ pane: PaneId; fixed: boolean }>()
const drag = useDragStore()
const t = useMessages()
const hovered = ref(false)

function over(event: DragEvent): void {
  if (!event.dataTransfer || !isEdgeDrag(event.dataTransfer)) return
  event.preventDefault()
  event.dataTransfer.dropEffect = drag.fromSidebar || drag.dragging === 'session' ? 'move' : 'copy'
  drag.hoverEdge(undefined)
  hovered.value = true
}

function drop(event: DragEvent): void {
  if (!isEdgeDrag(event.dataTransfer)) return
  event.preventDefault()
  hovered.value = false
  const item = droppedTarget(event.dataTransfer)
  if (item) drag.dropInto(props.pane, item)
  else drag.fileDragEnded()
}
</script>

<template>
  <div
    class="empty-drop"
    :class="{ fixed }"
    data-zone="center"
    @dragover="over"
    @dragleave="hovered = false"
    @drop="drop"
  >
    <DropPreview v-if="hovered" class="fill-preview" data-target="center" :label="t.environment.pane.fill" />
  </div>
</template>

<style scoped>
.empty-drop {
  position: absolute;
  z-index: 20;
  inset: 25%;
}

.empty-drop.fixed {
  inset: 0;
}

.fill-preview {
  inset: 0;
}
</style>
