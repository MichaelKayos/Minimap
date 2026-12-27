<script setup lang="ts">
/**
 * Die Zeichnung der Änderungsfolgen (agent-driven-interactions/58) im festen Layout der C4-Sichten (`c4/layout.ts`,
 * 50): je Element ein Knopf mit Name und Statuswort, je Nutzung ein Pfeil vom Verbraucher zum genutzten Element.
 * Ein Klick wählt das Element als Ausgangspunkt; erreichbare Elemente und ihre Pfeile sind hervorgehoben, die
 * übrigen gedämpft. Das Statuswort steht immer dabei, die Farbe allein sagt nichts.
 */
import { computed, useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { C4Rect } from '../../../../shared/interactions/c4/layout'
import { impactLayoutOf, impactRows, type ImpactLeaf } from '../../interactions/impact-view'

const props = defineProps<{ leaf: ImpactLeaf; rootId?: string | undefined; disabled?: boolean }>()
const emit = defineEmits<{ root: [nodeId: string] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.impact)
const layout = computed(() => impactLayoutOf(props.leaf))
const rows = computed(() => new Map(impactRows(props.leaf, props.rootId, words.value).map((row) => [row.id, row])))
const boxes = computed(() =>
  layout.value.boxes.flatMap((box) => {
    const row = rows.value.get(box.id)
    return row ? [{ box, row }] : []
  })
)
const place = (rect: C4Rect) => ({
  left: `${rect.x}px`,
  top: `${rect.y}px`,
  width: `${rect.width}px`,
  height: `${rect.height}px`
})
const pointsOf = (points: [number, number][]) => points.map(([x, y]) => `${x},${y}`).join(' ')
/** Ein Pfeil gehört zur Folge, wenn der Verbraucher erreichbar ist: Er nutzt dann ein erreichbares Element. */
const reachedEdge = (from: string, to: string) => Boolean(rows.value.get(from)?.reached && rows.value.get(to)?.reached)
/** Eigene ID der Pfeilspitze, damit zwei Zeichnungen auf einer Seite sich nicht stören. */
const arrow = useId()
</script>

<template>
  <div class="impact-diagram" role="group" :aria-label="words.graph" data-test="impact-diagram">
    <div class="canvas" :style="{ width: `${layout.width}px`, height: `${layout.height}px` }">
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
          :class="{ reached: reachedEdge(edge.from, edge.to) }"
          :marker-end="`url(#${arrow})`"
        />
      </svg>
      <button
        v-for="{ box, row } in boxes"
        :key="box.id"
        type="button"
        class="node"
        :class="{ reached: row.reached, root: row.id === rootId }"
        :style="place(box)"
        :aria-pressed="row.id === rootId"
        :disabled="disabled"
        :data-impact-node="row.id"
        data-test="impact-node"
        @click="emit('root', row.id)"
      >
        <strong class="clamp" dir="auto">{{ row.label }}</strong>
        <span class="status">{{ row.status }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.impact-diagram {
  overflow: auto;
  max-height: 60vh;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
.canvas {
  position: relative;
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
  stroke: var(--line);
  stroke-width: 1.5;
}
.line.reached {
  stroke: var(--accent);
  stroke-width: 2;
}
.arrow {
  fill: var(--muted);
}
.node {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
  padding: 8px 10px;
  overflow: hidden;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-s);
  line-height: 1.25;
  text-align: start;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}
.node:disabled {
  cursor: default;
}
.node:hover:not(:disabled) {
  border-color: var(--line-hover);
}
.node.reached {
  color: var(--text);
  border-color: var(--line-accent);
}
.node.root {
  background: var(--selected);
}
.node strong {
  font-size: var(--text-base);
  line-height: 1.3;
}
.status {
  color: var(--muted);
}
.clamp {
  display: -webkit-box;
  max-width: 100%;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow-wrap: anywhere;
}
</style>
