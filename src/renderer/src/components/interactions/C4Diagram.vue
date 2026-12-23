<script setup lang="ts">
/**
 * Die Zeichnung einer C4-Sicht (agent-driven-interactions/50) nach dem festen Layout aus `shared/interactions/c4/layout.ts`: Grenzen als
 * gestrichelte Kästen mit Kopf, Elemente als Knöpfe mit Art, Name, Technik und Aufgabe, gerichtete Verbindungen mit
 * Aktion und Protokoll, im Ablauf mit Schritt. Lange Texte kürzt die Zeichnung; ganz stehen sie in Auswahl und Text.
 * Zoom skaliert die Zeichnung, Verschieben ist Rollen in der Fläche.
 */
import { computed, useId } from 'vue'
import type { C4Model } from '../../../../shared/interactions/c4/model'
import type { C4ResolvedView } from '../../../../shared/interactions/c4/resolve'
import { useMessages } from '../../composables/use-i18n'
import type { C4Layout, C4Rect } from '../../../../shared/interactions/c4/layout'

const props = defineProps<{
  model: C4Model
  shown: C4ResolvedView
  layout: C4Layout
  zoom: number
  selectedId?: string | undefined
}>()
const emit = defineEmits<{ select: [elementId: string] }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.architecture)

const items = computed(() => new Map(props.shown.elements.map((item) => [item.element.id, item])))
const elements = computed(() => new Map(props.model.elements.map((element) => [element.id, element])))
const boxes = computed(() =>
  props.layout.boxes.flatMap((box) => {
    const item = items.value.get(box.id)
    return item ? [{ box, item }] : []
  })
)
const groups = computed(() =>
  props.layout.groups.flatMap((group) => {
    const element = elements.value.get(group.id)
    return element ? [{ group, element }] : []
  })
)
const place = (rect: C4Rect) => ({
  left: `${rect.x}px`,
  top: `${rect.y}px`,
  width: `${rect.width}px`,
  height: `${rect.height}px`
})
const pointsOf = (points: [number, number][]) => points.map(([x, y]) => `${x},${y}`).join(' ')
const relation = (index: number) => props.shown.links[index]?.relation
/** Die Aktion einer Verbindung, im Ablauf mit ihrem Schritt davor. */
function labelOf(index: number): string {
  const link = props.shown.links[index]
  if (!link) return ''
  return link.step === undefined ? link.relation.label : t.value.stepped(link.step, link.relation.label)
}
/** Eigene ID der Pfeilspitze, damit zwei Zeichnungen auf einer Seite sich nicht stören. */
const arrow = useId()
</script>

<template>
  <div class="c4-diagram" role="group" :aria-label="t.diagramOf(shown.view.title)" data-test="c4-diagram">
    <div class="sizer" :style="{ width: `${layout.width * zoom}px`, height: `${layout.height * zoom}px` }">
      <div
        class="canvas"
        :style="{ width: `${layout.width}px`, height: `${layout.height}px`, transform: `scale(${zoom})` }"
      >
        <div
          v-for="{ group, element } in groups"
          :key="group.id"
          class="group"
          :style="place(group)"
          data-test="c4-group"
          :data-id="group.id"
        >
          <span class="group-head">
            <strong>{{ element.label }}</strong>
            <span class="muted">
              {{ t.elementKind[element.kind]
              }}<template v-if="element.technology"> · {{ element.technology }}</template>
            </span>
          </span>
        </div>
        <svg class="lines" :width="layout.width" :height="layout.height" aria-hidden="true">
          <defs>
            <marker :id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" class="arrow" />
            </marker>
          </defs>
          <polyline
            v-for="edge in layout.edges"
            :key="edge.index"
            :points="pointsOf(edge.points)"
            class="line"
            :class="{ active: selectedId === edge.from || selectedId === edge.to }"
            :marker-end="`url(#${arrow})`"
          />
        </svg>
        <div
          v-for="edge in layout.edges"
          :key="`label-${edge.index}`"
          class="edge-label"
          :class="{ active: selectedId === edge.from || selectedId === edge.to }"
          :style="place(edge.label)"
          data-test="c4-link"
        >
          <span class="clamp">{{ labelOf(edge.index) }}</span>
          <span class="muted clamp-one">[{{ relation(edge.index)?.protocol }}]</span>
        </div>
        <button
          v-for="{ box, item } in boxes"
          :key="box.id"
          type="button"
          class="element"
          :class="`c4-kind-${item.element.kind}`"
          :style="place(box)"
          :aria-pressed="selectedId === box.id"
          :data-c4-element="box.id"
          data-test="c4-element"
          @click="emit('select', box.id)"
        >
          <span class="muted clamp-one">
            {{ t.elementKind[item.element.kind] }}
            <template v-if="item.instanceOf"> · {{ t.runs(item.instanceOf.label) }}</template>
            <template v-if="!item.element.source"> · <span class="assumption">{{ t.assumption }}</span> </template>
          </span>
          <strong class="clamp">{{ item.element.label }}</strong>
          <span v-if="item.element.technology" class="muted clamp-one">[{{ item.element.technology }}]</span>
          <span class="clamp">{{ item.element.description }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.c4-diagram {
  overflow: auto;
  max-height: 70vh;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
.sizer {
  position: relative;
}
.canvas {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
}
.group {
  position: absolute;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-m);
}
.group-head {
  display: flex;
  gap: 6px;
  align-items: baseline;
  padding: 6px 10px;
  overflow: hidden;
  font-size: var(--text-s);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.lines {
  position: absolute;
  top: 0;
  left: 0;
  overflow: visible;
  pointer-events: none;
}
.line {
  fill: none;
  stroke: var(--line-strong);
  stroke-width: 1.5;
}
.line.active {
  stroke: var(--accent);
  stroke-width: 2;
}
.arrow {
  fill: var(--muted);
}
.edge-label {
  position: absolute;
  display: grid;
  align-content: center;
  padding: 2px 6px;
  font-size: var(--text-s);
  line-height: 1.25;
  text-align: center;
  background: var(--surface);
  border-radius: var(--radius-s);
}
.edge-label.active {
  box-shadow: inset 0 0 0 1px var(--line-accent);
}
.element {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-start;
  padding: 8px 10px;
  overflow: hidden;
  color: var(--text);
  font: inherit;
  font-size: var(--text-s);
  line-height: 1.25;
  text-align: start;
  background: var(--surface);
  border: 1px solid var(--line);
  border-inline-start: 4px solid var(--kind, var(--line-strong));
  border-radius: var(--radius-m);
  cursor: pointer;
}
.element:hover {
  border-color: var(--line-hover);
  border-inline-start-color: var(--kind, var(--line-strong));
}
.element[aria-pressed='true'] {
  background: var(--selected);
  border-color: var(--line-accent);
  border-inline-start-color: var(--kind, var(--line-strong));
}
.element strong {
  font-size: var(--text-base);
  line-height: 1.3;
}
.clamp,
.clamp-one {
  display: -webkit-box;
  max-width: 100%;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}
.clamp-one {
  -webkit-line-clamp: 1;
}
.muted {
  color: var(--muted);
}
.assumption {
  color: var(--amber);
}
</style>
