<script setup lang="ts">
/**
 * Die Schnellaktionen eines Whiteboards direkt über der Auswahl (whiteboard-canvas/07, Spec
 * Entscheidungen 7 und 18): die Stil-Leiste der Auswahl, die mit dem Elementtyp wechselt, und „…“
 * für das Kontextmenü. Sie folgt Verschieben und Zoom; liegt die Auswahl außerhalb, fehlt sie.
 */
import { computed, useTemplateRef } from 'vue'
import type { Patch } from '../../../../shared/canvas/edit'
import type { CanvasEdge, CanvasNode } from '../../../../shared/canvas/model'
import { quickBarPlace, type ScreenRect } from '../../canvas/board-overlay'
import { useElementSize } from '../../composables/use-element-size'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import CanvasStyleBar from './CanvasStyleBar.vue'

/** Links die Werkzeugleiste, oben der Kopf: Dort stehen die Schnellaktionen nie. */
const RESERVE = { left: 62, top: 54 }

const props = defineProps<{
  target: ScreenRect | undefined
  area: { width: number; height: number }
  nodes: CanvasNode[]
  edges: CanvasEdge[]
}>()
const emit = defineEmits<{
  nodeFields: [fields: Patch<CanvasNode>]
  nodeStyle: [key: string, value: string | undefined]
  edgeFields: [fields: Patch<CanvasEdge>]
  edgeStyle: [key: string, value: string | undefined]
  flip: []
  remove: []
  more: [x: number, y: number]
}>()

const t = useMessages()
const bar = useTemplateRef<HTMLElement>('bar')
const size = useElementSize(() => bar.value ?? undefined)

const place = computed(() => (props.target ? quickBarPlace(props.target, size.value, props.area, RESERVE) : undefined))
/** Bis die Leiste gemessen ist, steht sie unsichtbar oben links. */
const style = computed(() => {
  const at = place.value
  const measured = size.value.width > 0 && props.area.width > 0
  return {
    left: `${at?.x ?? 0}px`,
    top: `${at?.y ?? 0}px`,
    visibility: at && measured ? undefined : ('hidden' as const)
  }
})

function more(event: MouseEvent): void {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  emit('more', box.left, box.bottom + 4)
}
</script>

<template>
  <div ref="bar" class="quick-bar" role="group" :aria-label="t.whiteboardEditor.quickBar" :style="style">
    <CanvasStyleBar
      :nodes="nodes"
      :edges="edges"
      @node-fields="emit('nodeFields', $event)"
      @node-style="(key, value) => emit('nodeStyle', key, value)"
      @edge-fields="emit('edgeFields', $event)"
      @edge-style="(key, value) => emit('edgeStyle', key, value)"
      @flip="emit('flip')"
      @remove="emit('remove')"
    />
    <button
      type="button"
      class="button quiet more"
      aria-haspopup="menu"
      :aria-label="t.whiteboardEditor.objectMore"
      :title="t.whiteboardEditor.objectMore"
      @click="more"
    >
      <AppIcon name="more" />
    </button>
  </div>
</template>

<style scoped>
.quick-bar {
  position: absolute;
  z-index: 11;
  display: flex;
  align-items: center;
  /* Die Breite hängt nur vom Inhalt ab, nie von `left`: Sonst schöbe jede Messung die Leiste weiter und sie sich selbst. */
  width: max-content;
  max-width: calc(100% - 70px);
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

/* Eine Leiste: Rand und Grund trägt die Hülle. */
.quick-bar :deep(.bar) {
  min-width: 0;
  border: 0;
}

.more {
  align-self: stretch;
  padding: 4px 6px;
  border-left: 1px solid var(--line);
  border-radius: 0 var(--radius-m) var(--radius-m) 0;
}

.more .ui-icon {
  width: 16px;
  height: 16px;
}
</style>
