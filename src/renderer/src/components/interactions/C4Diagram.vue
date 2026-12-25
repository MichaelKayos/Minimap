<script setup lang="ts">
/**
 * Die Zeichnung einer C4-Sicht (agent-driven-interactions/50, 73): dieselbe Szene wie die Bilder ohne App
 * (`src/shared/diagrams/types/c4/scene.ts`), hier als HTML, damit jedes Element ein Knopf ist. Anordnung und Umbruch
 * stehen in der Szene; diese Datei gibt ihr nur Farben und Schrift der App. Lange Texte sind gekürzt; ganz stehen sie
 * in Auswahl und Text. Zoom skaliert die Zeichnung, Verschieben ist Rollen in der Fläche.
 */
import { computed, useId } from 'vue'
import { labelType, LINE, TEXT, type Scene, type SceneBox } from '../../../../shared/diagrams/scene'
import type { C4ResolvedView } from '../../../../shared/interactions/c4/resolve'
import type { C4Point, C4Rect } from '../../../../shared/interactions/c4/route'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  shown: C4ResolvedView
  scene: Scene
  zoom: number
  selectedId?: string | undefined
}>()
const emit = defineEmits<{ select: [elementId: string] }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.architecture)

const kinds = computed(() => new Map(props.shown.elements.map(({ element }) => [element.id, element.kind])))
const place = (rect: C4Rect) => ({
  left: `${rect.x}px`,
  top: `${rect.y}px`,
  width: `${rect.width}px`,
  height: `${rect.height}px`
})
const type = (size: number, line: number) => ({ fontSize: `${size}px`, lineHeight: `${line}px` })
const nameType = (box: SceneBox) => {
  const { size, line } = labelType(box.tone)
  return type(size, line)
}
/** Der linke Rand trägt die Farbe der Art und ist breiter; der Text beginnt trotzdem dort, wo die Szene ihn misst. */
const padding = { padding: `${TEXT.padY - 1}px ${TEXT.padX - 1}px ${TEXT.padY - 1}px ${TEXT.padX - 4}px` }
const pointsOf = (points: readonly C4Point[]) => points.map(([x, y]) => `${x},${y}`).join(' ')
const isActive = ({ from, to }: { from: string; to: string }) =>
  props.selectedId !== undefined && (props.selectedId === from || props.selectedId === to)
/** Eigene ID der Pfeilspitze, damit zwei Zeichnungen auf einer Seite sich nicht stören. */
const arrow = useId()
</script>

<template>
  <div class="c4-diagram" role="group" :aria-label="t.diagramOf(shown.view.title)" data-test="c4-diagram">
    <div class="sizer" :style="{ width: `${scene.width * zoom}px`, height: `${scene.height * zoom}px` }">
      <div
        class="canvas"
        :style="{ width: `${scene.width}px`, height: `${scene.height}px`, transform: `scale(${zoom})` }"
      >
        <div
          v-for="group in scene.groups"
          :key="group.id"
          class="group"
          :style="place(group)"
          data-test="c4-group"
          :data-id="group.id"
        />
        <svg class="lines" :width="scene.width" :height="scene.height" aria-hidden="true">
          <defs>
            <marker :id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" class="arrow" />
            </marker>
          </defs>
          <line
            v-for="guide in scene.guides"
            :key="guide.id"
            class="guide"
            :x1="guide.x"
            :x2="guide.x"
            :y1="guide.top"
            :y2="guide.bottom"
          />
          <polyline
            v-for="(line, index) in scene.lines"
            :key="index"
            :points="pointsOf(line.points)"
            class="line"
            :class="{ active: isActive(line), assumed: line.assumed }"
            :marker-end="`url(#${arrow})`"
          />
        </svg>
        <span
          v-for="group in scene.groups"
          :key="`head-${group.id}`"
          class="group-head"
          :style="{ left: `${group.headX}px`, top: `${group.y + 4}px`, ...type(TEXT.body, LINE.label) }"
        >
          <strong>{{ group.label }}</strong><span class="muted"> · {{ group.kind }}</span>
        </span>
        <div
          v-for="({ label, ...line }, index) in scene.lines"
          :key="`label-${index}`"
          class="edge-label"
          :class="[label.place, { active: isActive(line), backdrop: label.backdrop }]"
          :style="{ ...place(label.area), ...type(TEXT.body, LINE.edge) }"
          data-test="c4-link"
        >
          <span data-test="c4-link-action">{{ label.action.join('\n') }}</span>
          <span class="muted" data-test="c4-link-protocol">{{ label.protocol.join('\n') }}</span>
        </div>
        <button
          v-for="box in scene.boxes"
          :key="box.id"
          type="button"
          class="element"
          :class="[`c4-kind-${kinds.get(box.id)}`, { assumed: box.assumed, centered: box.centered }]"
          :style="{ ...place(box), ...padding }"
          :aria-pressed="selectedId === box.id"
          :data-c4-element="box.id"
          data-test="c4-element"
          @click="emit('select', box.id)"
        >
          <span class="muted" :style="type(TEXT.kind, LINE.kind)"
            >{{ box.kind }}<span v-if="box.assumed" class="assumption"> · {{ t.assumption }}</span></span
          >
          <strong :style="nameType(box)">{{ box.label.join('\n') }}</strong>
          <span v-if="box.note" class="muted note" :style="type(TEXT.note, LINE.note)">{{ box.note }}</span>
          <span :style="{ ...type(TEXT.body, LINE.body), marginTop: `${LINE.gap}px` }">{{ box.body.join('\n') }}</span>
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
  margin: 16px;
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
  position: absolute;
  color: var(--text);
  white-space: pre;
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
.guide {
  stroke: var(--line-strong);
  stroke-dasharray: 3 5;
}
.line.assumed {
  stroke-dasharray: 6 4;
}
.edge-label {
  position: absolute;
  display: flex;
  flex-direction: column;
  justify-content: center;
  color: var(--text);
  white-space: pre;
  pointer-events: none;
}
.edge-label.beside {
  align-items: flex-start;
}
.edge-label.before {
  align-items: flex-end;
  text-align: right;
}
.edge-label.center,
.edge-label.around {
  align-items: center;
  text-align: center;
}
/* Über und unter der Linie: beide Hälften gleich hoch, damit sie dazwischen frei bleibt. */
.edge-label.around {
  display: grid;
  grid-template-rows: 1fr 1fr;
  justify-items: center;
  gap: 8px;
}
.edge-label.around > :first-child {
  align-self: end;
}
.backdrop > span {
  background: var(--inset);
}
.edge-label.active {
  color: var(--accent);
}
.element {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  overflow: hidden;
  color: var(--text);
  font: inherit;
  text-align: start;
  white-space: pre;
  background: var(--surface);
  border: 1px solid var(--line);
  border-inline-start: 4px solid var(--kind, var(--line-strong));
  border-radius: var(--radius-m);
  cursor: pointer;
}
.element.assumed {
  border-block-style: dashed;
  border-inline-end-style: dashed;
}
.element.centered {
  align-items: center;
  justify-content: center;
  text-align: center;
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
.note {
  font-family: var(--mono);
}
.muted {
  color: var(--muted);
}
.assumption {
  color: var(--amber);
}
</style>
