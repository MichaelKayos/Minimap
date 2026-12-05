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
import { edgeStyle, nodeStyle } from '../../canvas/style'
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
const PRESETS = ['1', '2', '3', '4', '5', '6'] as const

/** Der gemeinsame Wert der Auswahl, `undefined` bei verschiedenen. */
function common<T, V>(items: T[], read: (item: T) => V): V | undefined {
  const first = items[0]
  if (first === undefined) return undefined
  const value = read(first)
  return items.every((item) => read(item) === value) ? value : undefined
}

const nodeColor = computed(() => common(props.nodes, (n) => n.color ?? ''))
const edgeColor = computed(() => common(props.edges, (e) => e.color ?? ''))
const shape = computed(() => common(props.nodes, (n) => nodeStyle(n).shape))
const border = computed(() => common(props.nodes, (n) => nodeStyle(n).border))
const align = computed(() => common(props.nodes, (n) => nodeStyle(n).align))
const path = computed(() => common(props.edges, (e) => edgeStyle(e).path))
const arrow = computed(() => common(props.edges, (e) => edgeStyle(e).arrow))
const fromEnd = computed(() => common(props.edges, (e) => edgeStyle(e).fromEnd))
const toEnd = computed(() => common(props.edges, (e) => edgeStyle(e).toEnd))
const pathfinding = computed(() => common(props.edges, (e) => edgeStyle(e).pathfinding))
/** Gruppen haben keine Form. */
const hasShape = computed(() => props.nodes.every((n) => n.type !== 'group'))
const group = computed(() => (props.nodes.length === 1 && props.nodes[0]?.type === 'group' ? props.nodes[0] : undefined))
const edgeLabel = computed(() => common(props.edges, (e) => e.label ?? ''))

function pick(event: Event): string {
  return (event.target as HTMLSelectElement).value
}

/** Übernimmt eine Beschriftung beim Verlassen oder mit Enter, nicht bei jedem Zeichen. */
function text(event: Event): string | undefined {
  return (event.target as HTMLInputElement).value || undefined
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
        <select :value="fromEnd ?? ''" @change="emit('edgeFields', { fromEnd: pick($event) === 'arrow' ? 'arrow' : undefined })">
          <option v-if="fromEnd === undefined" value="" disabled hidden></option>
          <option value="none">{{ texts.ends.none }}</option>
          <option value="arrow">{{ texts.ends.arrow }}</option>
        </select>
      </label>
      <label class="field">
        <span>{{ texts.toEnd }}</span>
        <select :value="toEnd ?? ''" @change="emit('edgeFields', { toEnd: pick($event) === 'none' ? 'none' : undefined })">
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
