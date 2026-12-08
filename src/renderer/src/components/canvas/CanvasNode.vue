<script setup lang="ts">
/**
 * Ein Knoten der Canvas, je nach Art: Text, Datei, Link oder Gruppe. Text kommt
 * nur als HTML aus dem Arbeits-Thread (`MarkdownView`) oder als reiner Text.
 */
import { Handle, NodeResizer, Position } from '@xyflow/vue'
import { computed } from 'vue'
import type { Side } from '../../../../shared/canvas/model'
import { presetColor } from '../../canvas/colors'
import { useCanvasContext } from '../../canvas/context'
import type { CanvasNodeData } from '../../canvas/flow'
import { nodeStyle } from '../../canvas/style'
import CanvasFileBody from './CanvasFileBody.vue'
import CanvasLinkBody from './CanvasLinkBody.vue'
import CanvasShape from './CanvasShape.vue'
import CanvasTextBody from './CanvasTextBody.vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ data: CanvasNodeData; selected?: boolean; width?: number; height?: number }>()

const context = useCanvasContext()

const node = computed(() => props.data.node)
const look = computed(() => nodeStyle(node.value))
const tone = computed(() => presetColor(node.value.color, context.theme))
const isGroup = computed(() => node.value.type === 'group')
const dynamic = computed(() => !!node.value.dynamicHeight && !isGroup.value)

const rootStyle = computed(() => {
  const line = tone.value ?? 'var(--line-strong)'
  const fill = isGroup.value
    ? tone.value
      ? `color-mix(in srgb, ${tone.value} 9%, transparent)`
      : 'color-mix(in srgb, var(--text) 3%, transparent)'
    : tone.value
      ? `color-mix(in srgb, ${tone.value} 14%, var(--surface))`
      : 'var(--surface)'
  return { '--node-line': line, '--node-fill': fill }
})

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
  { dynamic: dynamic.value, selected: props.selected, editable: canEdit.value }
])
/** Mit `ratio` behält der Knoten beim Ändern der Größe sein Seitenverhältnis. */
const keepRatio = computed(() => !!node.value.ratio)

/** Vue Flow zeigt einen Knoten erst, wenn er vermessen ist; vorher nimmt er keinen Fokus. */
const measured = computed(() => !!props.width && !!props.height)

// --- Gruppe ---
const background = computed(() => (isGroup.value && node.value.background ? context.image(node.value.background) : undefined))
const backgroundStyle = computed(() => {
  const how = node.value.backgroundStyle
  const base = { backgroundImage: `url("${background.value}")`, backgroundPosition: 'center' }
  if (how === 'repeat') return { ...base, backgroundRepeat: 'repeat' }
  return { ...base, backgroundRepeat: 'no-repeat', backgroundSize: how === 'ratio' ? 'contain' : 'cover' }
})
</script>

<template>
  <div
    class="canvas-node"
    :class="rootClass"
    :style="rootStyle"
  >
    <NodeResizer
      v-if="canEdit"
      :is-visible="selected"
      :min-width="60"
      :min-height="40"
      :keep-aspect-ratio="keepRatio"
      @resize-start="context.resizeStart(node.id)"
      @resize-end="context.resizeEnd(node.id, $event.params)"
    />
    <template v-if="isGroup">
      <div v-if="background" class="group-background" :style="backgroundStyle"></div>
      <div v-if="node.label" class="group-label" :title="node.label">{{ node.label }}</div>
    </template>
    <template v-else>
      <CanvasShape :shape="look.shape" :width="node.width" :height="node.height" />
      <CanvasTextBody v-if="node.type === 'text'" :node="node" :measured="measured" />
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

.group-background {
  position: absolute;
  inset: 0;
  border-radius: calc(var(--radius-l) - 2px);
  opacity: 0.55;
}

.group-label {
  position: relative;
  max-width: 100%;
  padding: 8px 14px;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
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
