<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { droppedTarget, type Dropped, type SidebarDragItem } from '../../explorer/file-drag'
import { useDragStore } from '../../stores/drag'
import { useDrawerStore } from '../../stores/drawer'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import DropPreview from './DropPreview.vue'

const drag = useDragStore()
const drawer = useDrawerStore()
const sidebar = useRightSidebarStore()
const t = useMessages()
const hovered = ref(false)

const candidate = computed(() => (drag.draggedPane ? sidebar.itemInPane(drag.draggedPane) : drag.draggedItem))
const enabled = computed(() => !!candidate.value && sidebar.canDock(candidate.value))
watch(enabled, (shown) => {
  if (!shown) hovered.value = false
})

function over(event: DragEvent): void {
  if (!event.dataTransfer || !enabled.value) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
  hovered.value = true
}

function dockedItem(drop: Dropped | undefined): SidebarDragItem | undefined {
  if (!drop) return undefined
  if ('pane' in drop) return sidebar.itemInPane(drop.pane)
  if ('sessionId' in drop || 'shellId' in drop) return drop
  return undefined
}

function drop(event: DragEvent): void {
  event.preventDefault()
  const item = dockedItem(droppedTarget(event.dataTransfer))
  drag.fileDragEnded()
  if (item) sidebar.dock(item)
}
</script>

<template>
  <div
    v-if="enabled"
    class="right-sidebar-drop"
    :class="{ compact: !drawer.rightExpanded }"
    @dragenter="over"
    @dragover="over"
    @dragleave="hovered = false"
    @drop="drop"
  >
    <DropPreview v-if="hovered || !drawer.rightExpanded" class="preview" :label="t.sidebar.dropRightSidebar" />
  </div>
</template>

<style scoped>
.right-sidebar-drop {
  position: absolute;
  inset: 0 0 30px auto;
  z-index: 45;
  width: var(--right-sidebar-width, 252px);
}

/* Bei eingeklappter Leiste bleibt der Rand des Workspaces zum Teilen frei. */
.right-sidebar-drop.compact {
  inset: 8px 8px auto auto;
  width: 168px;
  height: 60px;
}

.preview {
  inset: 0;
  border-radius: var(--radius-m);
  background: var(--selected);
}
</style>
