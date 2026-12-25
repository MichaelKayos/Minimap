<script setup lang="ts">
/**
 * Ein Knoten der Canvas, je nach Art: Text, Datei, Link oder Gruppe, mit Bezug ein Ticket oder eine
 * Session. Text kommt nur als HTML aus dem Arbeits-Thread (`MarkdownView`) oder als reiner Text.
 */
import { Handle, NodeResizer, Position } from '@xyflow/vue'
import { computed } from 'vue'
import type { Side } from '../../../../shared/canvas/model'
import { isSticky } from '../../../../shared/canvas/minimap-extension'
import { sourceRefOf } from '../../../../shared/canvas/source-ref'
import { presetColor } from '../../canvas/colors'
import { useCanvasContext } from '../../composables/use-canvas-context'
import type { CanvasNodeData } from '../../canvas/flow'
import { nodeColors } from '../../canvas/node-view'
import { nodeStyle } from '../../canvas/style'
import CanvasFileBody from './CanvasFileBody.vue'
import CanvasGroupBody from './CanvasGroupBody.vue'
import CanvasLinkBody from './CanvasLinkBody.vue'
import CanvasSessionBody from './CanvasSessionBody.vue'
import CanvasShape from './CanvasShape.vue'
import CanvasTextBody from './CanvasTextBody.vue'
import CanvasTicketBody from './CanvasTicketBody.vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ data: CanvasNodeData; selected?: boolean; width?: number; height?: number }>()

const context = useCanvasContext()

const node = computed(() => props.data.node)
const look = computed(() => nodeStyle(node.value))
const tone = computed(() => presetColor(node.value.color, context.theme))
const isGroup = computed(() => node.value.type === 'group')
/** Ein Bezug auf ein Ticket oder eine Session zeigt die Quelle statt Datei oder Text (whiteboard-canvas/04). */
const source = computed(() => sourceRefOf(node.value))
const dynamic = computed(() => !!node.value.dynamicHeight && !isGroup.value)

/** Eine Haftnotiz ist ein Textknoten mit `minimap.kind` (whiteboard-canvas/03). */
const sticky = computed(() => isSticky(node.value))
const rootStyle = computed(() => nodeColors(tone.value, isGroup.value, sticky.value))

const SIDES: Record<Side, Position> = {
  top: Position.Top,
  right: Position.Right,
  bottom: Position.Bottom,
  left: Position.Left
}
const sides = Object.keys(SIDES) as Side[]

const canEdit = computed(() => context.editable())
const rootClass = computed(() => [
  `type-${node.value.type}`,
  `shape-${look.value.shape}`,
  `border-${look.value.border}`,
  `align-${look.value.align}`,
  { dynamic: dynamic.value, selected: props.selected, editable: canEdit.value, sticky: sticky.value }
])
/** Mit `ratio` behält der Knoten beim Ändern der Größe sein Seitenverhältnis. */
const keepRatio = computed(() => !!node.value.ratio)

/** Vue Flow zeigt einen Knoten erst, wenn er vermessen ist; vorher nimmt er keinen Fokus. */
const measured = computed(() => !!props.width && !!props.height)
</script>

<template>
  <div class="canvas-node" :class="rootClass" :style="rootStyle">
    <NodeResizer
      v-if="canEdit"
      :is-visible="selected"
      :min-width="60"
      :min-height="40"
      :keep-aspect-ratio="keepRatio"
      @resize-start="context.resizeStart(node.id)"
      @resize-end="context.resizeEnd(node.id, $event.params)"
    />
    <CanvasGroupBody v-if="isGroup" :node="node" />
    <template v-else>
      <CanvasShape :shape="look.shape" :width="node.width" :height="node.height" />
      <CanvasTicketBody v-if="source?.kind === 'ticket'" :node="node" />
      <CanvasSessionBody v-else-if="source?.kind === 'session'" :id="source.id" />
      <CanvasTextBody v-else-if="node.type === 'text'" :node="node" :measured="measured" />
      <CanvasFileBody v-else-if="node.type === 'file'" :node="node" />
      <CanvasLinkBody v-else :node="node" />
    </template>
    <!-- Anschlüsse für die Kanten: 1 px, damit die Enden auf dem Rand liegen. Der Punkt zum Greifen ist nur beim Darüberfahren oder Wählen zu sehen. -->
    <template v-for="side in sides" :key="side">
      <Handle
        :id="side"
        type="source"
        :position="SIDES[side]"
        :is-connectable="canEdit"
        :is-connectable-start="canEdit"
        :is-connectable-end="false"
        class="anchor source"
      />
      <Handle
        :id="side"
        type="target"
        :position="SIDES[side]"
        :is-connectable="canEdit"
        :is-connectable-start="false"
        :is-connectable-end="canEdit"
        class="anchor target"
      />
    </template>
  </div>
</template>

<style scoped>
.canvas-node {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  color: var(--text);
  font-size: var(--text-base);
  text-align: left;
}

.canvas-node.dynamic {
  height: auto;
}

.align-center {
  text-align: center;
}

.align-right {
  text-align: right;
}

.body {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 10px 14px;
  overflow: hidden;
}

.dynamic .body {
  height: auto;
}

/* Der Inhalt bleibt innerhalb der Form. */
.shape-diamond .body {
  padding: 22% 24%;
}

.shape-circle .body {
  padding: 13% 15%;
}

.shape-pill .body {
  padding-inline: 8%;
}

.shape-parallelogram .body {
  padding-inline: 12%;
}

.shape-predefined-process .body {
  padding-inline: 14%;
}

.shape-database .body {
  padding-top: 20px;
}

.body :deep(> :first-child) {
  margin-top: 0;
}

.body :deep(> :last-child) {
  margin-bottom: 0;
}

.file {
  display: flex;
  flex-direction: column;
  padding: 0;
}

/* Die Karte einer Datei ohne Inhalt sieht aus wie ein Link. */
.link-card,
.file :deep(.card) {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  width: 100%;
  min-height: 0;
  padding: 10px 14px;
  overflow: hidden;
  color: inherit;
  font: inherit;
  text-align: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}

/* Haftnotiz (whiteboard-canvas/03): liegt sichtbar auf der Fläche. */
.sticky {
  filter: drop-shadow(0 2px 4px var(--sticky-shadow));
}

/* Gruppe: Rahmen mit Beschriftung, der Inhalt liegt als eigene Knoten darüber. */
.type-group {
  background: var(--node-fill);
  border: 2px solid var(--node-line);
  border-radius: var(--radius-l);
}

.type-group.border-dashed {
  border-style: dashed;
}

.type-group.border-dotted {
  border-style: dotted;
}

.type-group.border-invisible {
  border-color: transparent;
}

/* Die Anschlüsse sind 1 px groß und messen die Enden der Kanten; der Punkt zum Greifen hängt daran. */
.anchor {
  width: 1px;
  min-width: 0;
  height: 1px;
  min-height: 0;
  background: transparent;
  border: 0;
  pointer-events: none;
}

.canvas-node .anchor.target {
  pointer-events: none;
}

.canvas-node.editable .anchor.source {
  pointer-events: all;
  cursor: crosshair;
}

.anchor::before {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  margin: -6px 0 0 -6px;
  background: var(--accent);
  border: 2px solid var(--base);
  border-radius: 50%;
  opacity: 0;
  content: '';
}

.canvas-node.editable:hover .anchor.source::before,
.canvas-node.editable.selected .anchor.source::before {
  opacity: 1;
}

.canvas-node.selected:not(.type-group) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  border-radius: var(--radius-m);
}

.canvas-node.selected.type-group {
  border-color: var(--accent);
}
</style>
