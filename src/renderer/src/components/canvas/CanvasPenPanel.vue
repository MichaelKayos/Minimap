<script setup lang="ts">
/**
 * Die Stiftpalette unter der Leiste im Zeichenmodus (whiteboard-canvas/03, Spec Entscheidung 41): Werkzeug wählen
 * und, wo es einen Stil hat, Farbe, Dicke, Deckkraft und Spitze mit einer Vorschau des Strichs. Sie ändert den
 * Stift im Store; auf und zu schaltet die Leiste (`CanvasPenPalette.vue`).
 */
import { computed, useTemplateRef } from 'vue'
import { STROKE_OPACITY, STROKE_TIPS, STROKE_WIDTH } from '../../../../shared/whiteboard/stroke'
import { INK_COLORS } from '../../canvas/colors'
import { SAMPLE_POINTS, TIP_POINTS, type PenStyle } from '../../canvas/ink'
import { useMessages } from '../../composables/use-i18n'
import { useCanvasPensStore, type InkTool } from '../../stores/canvas-pens'
import AppIcon from '../ui/AppIcon.vue'
import WhiteboardStroke from '../whiteboard/WhiteboardStroke.vue'

const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const ink = computed(() => t.value.whiteboardInk)
const pens = useCanvasPensStore()

const TOOLS: { id: InkTool; icon: 'rename' | 'brush' | 'highlighter' | 'eraser' | 'move' }[] = [
  { id: 'pen', icon: 'rename' },
  { id: 'brush', icon: 'brush' },
  { id: 'marker', icon: 'highlighter' },
  { id: 'eraser', icon: 'eraser' },
  { id: 'move', icon: 'move' }
]

function setNumber(key: 'width' | 'opacity', event: Event): void {
  pens.change({ [key]: Number((event.target as HTMLInputElement).value) } as Partial<PenStyle>)
}

function setColor(event: Event): void {
  pens.change({ color: (event.target as HTMLInputElement).value })
}

const panel = useTemplateRef<HTMLElement>('panel')

/** Der Fokus auf das gewählte Werkzeug, wenn die Leiste die Palette aufklappt. */
function focusTool(): void {
  panel.value?.querySelector<HTMLElement>('[data-tool][aria-pressed="true"]')?.focus({ preventScroll: true })
}

defineExpose({ focusTool })
</script>

<template>
  <div ref="panel" class="ink-panel" role="dialog" :aria-label="ink.palette" @keydown.esc.stop.prevent="emit('close')">
    <div class="ink-tools">
      <button
        v-for="tool in TOOLS"
        :key="tool.id"
        type="button"
        :data-tool="tool.id"
        :aria-pressed="pens.tool === tool.id"
        @click="pens.choose(tool.id)"
      >
        <AppIcon :name="tool.icon" />
        {{ ink.tools[tool.id] }}
      </button>
    </div>
    <template v-if="pens.style">
      <svg class="ink-sample" viewBox="0 0 268 50" aria-hidden="true">
        <WhiteboardStroke :stroke="{ ...pens.style, points: SAMPLE_POINTS }" />
      </svg>
      <div class="ink-heading">
        {{ ink.color }}
        <label :title="ink.customColor">
          <input type="color" :aria-label="ink.customColor" :value="pens.style.color" @input="setColor" />
          <span>{{ pens.style.color.toUpperCase() }}</span>
        </label>
      </div>
      <div class="ink-colors">
        <button
          v-for="(color, index) in INK_COLORS"
          :key="color"
          type="button"
          :style="{ '--shade': color }"
          :title="ink.colors[index]"
          :aria-label="ink.colors[index]"
          :aria-pressed="pens.style.color === color"
          @click="pens.change({ color })"
        ></button>
      </div>
      <label class="ink-range">
        {{ ink.width }}
        <input
          type="range"
          :min="STROKE_WIDTH.min"
          :max="STROKE_WIDTH.max"
          :value="pens.style.width"
          @input="setNumber('width', $event)"
        />
        <output>{{ ink.widthValue(pens.style.width) }}</output>
      </label>
      <label class="ink-range">
        {{ ink.opacity }}
        <input
          type="range"
          :min="STROKE_OPACITY.min"
          :max="STROKE_OPACITY.max"
          :value="pens.style.opacity"
          @input="setNumber('opacity', $event)"
        />
        <output>{{ pens.style.opacity }} %</output>
      </label>
      <div class="ink-heading">{{ ink.tip }}</div>
      <div class="ink-tips">
        <button
          v-for="tip in STROKE_TIPS"
          :key="tip"
          type="button"
          :aria-pressed="pens.style.tip === tip"
          @click="pens.change({ tip })"
        >
          <svg viewBox="0 0 40 14" aria-hidden="true">
            <WhiteboardStroke :stroke="{ points: TIP_POINTS, width: 8, tip, color: 'currentColor', opacity: 100 }" />
          </svg>
          {{ ink.tips[tip] }}
        </button>
      </div>
    </template>
    <div class="ink-bottom">
      <button v-if="pens.style" type="button" @click="pens.reset()">{{ ink.reset }}</button>
      <button type="button" class="finish" @click="emit('close')">
        {{ pens.style ? ink.draw : ink.tools[pens.tool] }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Klappt unter der Leiste auf und bleibt in schmalen Ansichten im Feld. */
.ink-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 50%;
  box-sizing: border-box;
  width: 302px;
  max-width: calc(100cqw - 20px);
  padding: 10px 12px 8px;
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  transform: translateX(-50%);
}

.ink-panel button {
  padding: 6px 3px;
  color: var(--text);
  font: inherit;
  font-size: var(--text-s);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.ink-panel button:hover {
  background: var(--hover);
}

.ink-panel button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}

.ink-tools,
.ink-tips {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 3px;
}

/* Fünf Werkzeuge: das Verschieben steht in der zweiten Reihe. */
.ink-tools {
  grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
}

.ink-tools button,
.ink-tips button {
  display: grid;
  place-items: center;
  gap: 4px;
}

.ink-tools .ui-icon {
  width: 19px;
  height: 19px;
}

.ink-tips svg {
  width: 36px;
  height: 14px;
}

.ink-sample {
  display: block;
  width: 100%;
  margin: 10px 0;
  background: var(--base);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.ink-heading,
.ink-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 10px 0 6px;
  color: var(--muted);
  font-size: var(--text-s);
}

.ink-heading label {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: var(--mono);
  cursor: pointer;
}

.ink-heading input[type='color'] {
  width: 22px;
  height: 22px;
  padding: 0;
  background: none;
  border: 0;
  cursor: pointer;
}

.ink-colors {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  margin-bottom: 12px;
}

.ink-colors button {
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  padding: 2px;
  border: 1px solid transparent;
  border-radius: 50%;
}

.ink-colors button::before {
  width: 17px;
  height: 17px;
  background: var(--shade);
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--line-strong);
  content: '';
}

.ink-colors button[aria-pressed='true'] {
  background: none;
  border-color: var(--accent);
}

.ink-range {
  display: grid;
  grid-template-columns: 70px 1fr 46px;
  align-items: center;
  gap: 6px;
  margin: 8px 0;
  font-size: var(--text-s);
}

.ink-range input {
  width: 100%;
  accent-color: var(--accent);
}

.ink-bottom {
  margin: 10px 0 0;
  padding-top: 6px;
  border-top: 1px solid var(--line);
}

.ink-bottom .finish {
  margin-left: auto;
  color: var(--accent);
}
</style>
