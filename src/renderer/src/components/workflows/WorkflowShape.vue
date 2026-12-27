<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@xyflow/vue'
import type { ShapeData } from '../../workflows/graph'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import WorkflowMark from './WorkflowMark.vue'
defineOptions({ inheritAttrs: false })
const props = defineProps<{ id: string; data: ShapeData; selected?: boolean }>()
const gateway = computed(() => ['exclusive', 'parallel'].includes(props.data.kind))
const external = computed(() => gateway.value || ['start', 'end'].includes(props.data.kind))
const t = useMessages()
const sides = { top: Position.Top, right: Position.Right, bottom: Position.Bottom, left: Position.Left }
</script>
<template>
  <div class="shape" :class="[data.kind, { selected, gateway, external, locked: !data.editable }]">
    <button
      type="button"
      class="body"
      :class="{ diamond: gateway }"
      :data-workflow-element="id"
      :aria-label="data.label"
      :aria-pressed="selected"
      @click="data.actions.select(id, true)"
      @keydown.enter.stop.prevent="data.actions.select(id)"
      @keydown.space.stop.prevent="data.actions.select(id)"
    >
      <WorkflowMark class="symbol" v-if="data.kind !== 'start' && data.kind !== 'end'" :kind="data.kind" />
      <span class="caption">{{ data.title }}</span>
      <span v-if="data.status" class="status">{{ data.status }}</span>
    </button>
    <template v-if="data.kind !== 'lane'">
      <template v-for="(position, side) in sides" :key="side">
        <Handle
          :id="side"
          :position="position"
          type="source"
          :is-connectable="data.editable"
          :is-connectable-end="false"
          class="anchor"
          :class="{ grabbable: data.editable }"
        />
        <Handle
          :id="side"
          :position="position"
          type="target"
          :is-connectable="data.editable"
          :is-connectable-start="false"
          class="anchor target"
        />
      </template>
      <button
        v-if="selected && data.editable && data.kind !== 'end'"
        class="button append nodrag"
        type="button"
        :aria-label="t.workflows.canvas.append"
        @click.stop="data.actions.append(id)"
      >
        <AppIcon name="plus" />
      </button>
    </template>
  </div>
</template>
<style scoped>
.shape,
.body {
  width: 100%;
  height: 100%;
  position: relative;
}
.body {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 3px;
  padding: 5px;
  background: var(--sidebar);
  color: var(--text);
  border: 2px solid var(--line-accent);
  border-radius: var(--radius-l);
  cursor: grab;
}
.caption,
.status {
  font-size: var(--text-s);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
.symbol {
  font-size: var(--text-l);
}
.status {
  font-size: clamp(var(--text-s), calc(12px / var(--workflow-zoom, 1)), 28px);
}
.status,
.symbol {
  color: var(--accent);
  font-weight: 600;
}
.lane .body {
  justify-content: flex-start;
  align-items: flex-start;
  padding: 12px;
  background: transparent;
  border: 1px dashed var(--line-strong);
}
.start .body,
.end .body {
  border-radius: 50%;
  border-color: var(--green);
}
.end .body {
  border-width: 5px;
  border-color: var(--accent);
}
.diamond {
  border: 0;
  background: transparent;
}
.diamond::before {
  content: '';
  position: absolute;
  inset: 15%;
  background: var(--sidebar);
  border: 2px solid var(--line-accent);
  transform: rotate(45deg);
}
.gateway .symbol {
  position: relative;
  font-size: var(--text-display);
}
.external .caption,
.external .status {
  position: absolute;
  top: calc(100% + 6px);
  max-width: 160px;
}
.external .status {
  top: calc(100% + 24px);
}
.selected .body {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}
.anchor {
  width: 10px;
  height: 10px;
  opacity: 0;
  background: var(--accent);
  border: 1px solid var(--base);
}
.locked .body {
  cursor: pointer;
}
.locked .anchor,
.anchor.target {
  pointer-events: none;
}
.shape:hover .grabbable,
.selected .grabbable {
  opacity: 1;
}
.append {
  position: absolute;
  left: calc(100% + 14px);
  top: 50%;
  transform: translateY(-50%);
  border-radius: 50%;
  padding: 5px;
}
</style>
