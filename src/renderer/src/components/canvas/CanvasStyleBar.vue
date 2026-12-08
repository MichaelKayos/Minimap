<script setup lang="ts">
/**
 * Die Leiste für die Auswahl: bei Knoten Farbe, Form, Rahmen, Ausrichtung, bei Kanten Farbe, Linie, Spitze,
 * Enden, Wegfindung, Beschriftung und Richtung; dazu Löschen. Sie ändert nichts selbst, sie meldet nur.
 */
import { computed } from 'vue'
import type { Patch } from '../../../../shared/canvas/edit'
import {
  ARROWS,
  BORDERS,
  PATHFINDING,
  PATHS,
  SHAPES,
  TEXT_ALIGNS,
  type CanvasEdge,
  type CanvasNode
} from '../../../../shared/canvas/model'
import { presetColor } from '../../canvas/colors'
import { COLOR_PRESETS, edgeBarState, fromEndField, labelValue, nodeBarState, toEndField } from '../../canvas/style-bar'
import { useMessages } from '../../i18n'

const props = defineProps<{ nodes: CanvasNode[]; edges: CanvasEdge[] }>()
const emit = defineEmits<{
  nodeFields: [fields: Patch<CanvasNode>]
  nodeStyle: [key: string, value: string | undefined]
  edgeFields: [fields: Patch<CanvasEdge>]
  edgeStyle: [key: string, value: string | undefined]
  flip: []
  remove: []
}>()

const t = useMessages()
const texts = computed(() => t.value.files.canvas.edit)
const PRESETS = COLOR_PRESETS

const nodeState = computed(() => nodeBarState(props.nodes))
const edgeState = computed(() => edgeBarState(props.edges))
const nodeColor = computed(() => nodeState.value.color)
const shape = computed(() => nodeState.value.shape)
const border = computed(() => nodeState.value.border)
const align = computed(() => nodeState.value.align)
/** Gruppen haben keine Form. */
const hasShape = computed(() => nodeState.value.hasShape)
const group = computed(() => nodeState.value.group)
const edgeColor = computed(() => edgeState.value.color)
const path = computed(() => edgeState.value.path)
const arrow = computed(() => edgeState.value.arrow)
const fromEnd = computed(() => edgeState.value.fromEnd)
const toEnd = computed(() => edgeState.value.toEnd)
const pathfinding = computed(() => edgeState.value.pathfinding)
const edgeLabel = computed(() => edgeState.value.label)

function pick(event: Event): string {
  return (event.target as HTMLSelectElement).value
}

/** Übernimmt eine Beschriftung beim Verlassen oder mit Enter, nicht bei jedem Zeichen. */
function text(event: Event): string | undefined {
  return labelValue((event.target as HTMLInputElement).value)
}

function leave(event: KeyboardEvent): void {
  ;(event.target as HTMLElement).blur()
}
</script>

<template>
  <div class="bar" role="toolbar" :aria-label="texts.styleBar">
    <template v-if="nodes.length">
      <div class="colors" role="group" :aria-label="texts.color">
        <button
          type="button"
          class="swatch none"
          :aria-pressed="nodeColor === ''"
          :title="texts.noColor"
          :aria-label="texts.noColor"
          @click="emit('nodeFields', { color: undefined })"
        ></button>
        <button
          v-for="(preset, index) in PRESETS"
          :key="preset"
          type="button"
          class="swatch"
          :style="{ background: presetColor(preset, 'dark') }"
          :aria-pressed="nodeColor === preset"
          :title="texts.colors[index]"
          :aria-label="texts.colors[index]"
          @click="emit('nodeFields', { color: preset })"
        ></button>
      </div>
      <label v-if="hasShape" class="field">
        <span>{{ texts.shape }}</span>
        <select :value="shape ?? ''" @change="emit('nodeStyle', 'shape', pick($event))">
          <option v-if="shape === undefined" value="" disabled hidden></option>
          <option v-for="value in SHAPES" :key="value" :value="value">{{ texts.shapes[value] }}</option>
        </select>
      </label>
      <label class="field">
        <span>{{ texts.border }}</span>
        <select :value="border ?? ''" @change="emit('nodeStyle', 'border', pick($event))">
          <option v-if="border === undefined" value="" disabled hidden></option>
          <option v-for="value in BORDERS" :key="value" :value="value">{{ texts.borders[value] }}</option>
        </select>
      </label>
      <label v-if="hasShape" class="field">
        <span>{{ texts.align }}</span>
        <select :value="align ?? ''" @change="emit('nodeStyle', 'textAlign', pick($event))">
          <option v-if="align === undefined" value="" disabled hidden></option>
          <option v-for="value in TEXT_ALIGNS" :key="value" :value="value">{{ texts.aligns[value] }}</option>
        </select>
      </label>
      <label v-if="group" class="field">
        <span>{{ texts.groupLabel }}</span>
        <input
          type="text"
          :value="group.label ?? ''"
          @change="emit('nodeFields', { label: text($event) })"
          @keydown.enter.prevent="leave"
          @keydown.esc.prevent="leave"
        />
      </label>
    </template>
    <span v-if="nodes.length && edges.length" class="divider" aria-hidden="true"></span>
    <template v-if="edges.length">
      <div class="colors" role="group" :aria-label="texts.color">
        <button
          type="button"
          class="swatch none"
          :aria-pressed="edgeColor === ''"
          :title="texts.noColor"
          :aria-label="texts.noColor"
          @click="emit('edgeFields', { color: undefined })"
        ></button>
        <button
          v-for="(preset, index) in PRESETS"
          :key="preset"
          type="button"
          class="swatch"
          :style="{ background: presetColor(preset, 'dark') }"
          :aria-pressed="edgeColor === preset"
          :title="texts.colors[index]"
          :aria-label="texts.colors[index]"
          @click="emit('edgeFields', { color: preset })"
        ></button>
      </div>
      <label class="field">
        <span>{{ texts.path }}</span>
        <select :value="path ?? ''" @change="emit('edgeStyle', 'path', pick($event))">
          <option v-if="path === undefined" value="" disabled hidden></option>
          <option v-for="value in PATHS" :key="value" :value="value">{{ texts.paths[value] }}</option>
        </select>
      </label>
      <label class="field">
        <span>{{ texts.arrow }}</span>
        <select :value="arrow ?? ''" @change="emit('edgeStyle', 'arrow', pick($event))">
          <option v-if="arrow === undefined" value="" disabled hidden></option>
          <option v-for="value in ARROWS" :key="value" :value="value">{{ texts.arrows[value] }}</option>
        </select>
      </label>
      <label class="field">
        <span>{{ texts.fromEnd }}</span>
        <select :value="fromEnd ?? ''" @change="emit('edgeFields', fromEndField(pick($event)))">
          <option v-if="fromEnd === undefined" value="" disabled hidden></option>
          <option value="none">{{ texts.ends.none }}</option>
          <option value="arrow">{{ texts.ends.arrow }}</option>
        </select>
      </label>
      <label class="field">
        <span>{{ texts.toEnd }}</span>
        <select :value="toEnd ?? ''" @change="emit('edgeFields', toEndField(pick($event)))">
          <option v-if="toEnd === undefined" value="" disabled hidden></option>
          <option value="none">{{ texts.ends.none }}</option>
          <option value="arrow">{{ texts.ends.arrow }}</option>
        </select>
      </label>
      <label class="field">
        <span>{{ texts.pathfinding }}</span>
        <select :value="pathfinding ?? ''" @change="emit('edgeStyle', 'pathfindingMethod', pick($event))">
          <option v-if="pathfinding === undefined" value="" disabled hidden></option>
          <option v-for="value in PATHFINDING" :key="value" :value="value">{{ texts.pathfindings[value] }}</option>
        </select>
      </label>
      <label class="field">
        <span>{{ texts.edgeLabel }}</span>
        <input
          type="text"
          :value="edgeLabel ?? ''"
          @change="emit('edgeFields', { label: text($event) })"
          @keydown.enter.prevent="leave"
          @keydown.esc.prevent="leave"
        />
      </label>
      <button v-if="edges.length === 1" type="button" class="button" @click="emit('flip')">{{ texts.flip }}</button>
    </template>
    <button type="button" class="button remove" @click="emit('remove')">{{ texts.remove }}</button>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  padding: 5px 8px;
  font-size: var(--text-s);
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.colors {
  display: flex;
  gap: 4px;
}

.swatch {
  width: 18px;
  height: 18px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 50%;
  cursor: pointer;
}

.swatch.none {
  background: linear-gradient(135deg, var(--surface) 45%, var(--muted) 45% 55%, var(--surface) 55%);
  border-color: var(--line-strong);
}

.swatch[aria-pressed='true'] {
  border-color: var(--text);
}

.field {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--muted);
}

.field select,
.field input {
  min-height: 26px;
  box-sizing: border-box;
  padding: 2px 6px;
  color: var(--text);
  font: inherit;
  background: var(--base);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.field input {
  width: 150px;
}

.divider {
  align-self: stretch;
  width: 1px;
  background: var(--line);
}

.bar .button {
  min-height: 26px;
  padding: 2px 8px;
  font-size: var(--text-s);
}

.remove {
  margin-left: auto;
}
</style>
