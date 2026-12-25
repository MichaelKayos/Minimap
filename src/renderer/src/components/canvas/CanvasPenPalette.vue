<script setup lang="ts">
/**
 * Die Leiste im Zeichenmodus (whiteboard-canvas/03, Spec Entscheidung 41): das gewählte Werkzeug mit seiner Dicke,
 * Radierer und Verschieben als Schalter. Ihr Status klappt die Stiftpalette (`CanvasPenPanel.vue`) auf und zu;
 * „Fertig“ kehrt zur Auswahl zurück.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useCanvasPensStore } from '../../stores/canvas-pens'
import AppIcon from '../ui/AppIcon.vue'
import CanvasPenPanel from './CanvasPenPanel.vue'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ toggle: []; close: []; done: [] }>()

const t = useMessages()
const ink = computed(() => t.value.whiteboardInk)
const pens = useCanvasPensStore()

/** Das Statuswort der Leiste: Werkzeug und Dicke, beim Radierer und Verschieben nur der Name. */
const status = computed(() =>
  pens.style ? ink.value.status(ink.value.tools[pens.tool], pens.style.width) : ink.value.tools[pens.tool]
)

const panel = useTemplateRef('panel')
watch(
  () => props.open,
  async (open) => {
    if (!open) return
    await nextTick()
    panel.value?.focusTool()
  }
)
</script>

<template>
  <div class="pen-bar" role="toolbar" :aria-label="ink.bar">
    <button
      type="button"
      class="button quiet status"
      aria-haspopup="dialog"
      :aria-expanded="open"
      :title="ink.palette"
      @click="emit('toggle')"
    >
      <i v-if="pens.style" class="swatch" :style="{ background: pens.style.color }"></i>
      <AppIcon v-else :name="pens.tool === 'move' ? 'move' : 'eraser'" />
      <span>{{ status }}</span>
      <AppIcon name="down" />
    </button>
    <button
      type="button"
      class="button quiet icon"
      :aria-pressed="pens.tool === 'eraser'"
      :aria-label="ink.tools.eraser"
      :title="ink.eraserTitle"
      @click="pens.toggle('eraser')"
    >
      <AppIcon name="eraser" />
    </button>
    <button
      type="button"
      class="button quiet icon"
      :aria-pressed="pens.tool === 'move'"
      :aria-label="ink.tools.move"
      :title="ink.moveTitle"
      @click="pens.toggle('move')"
    >
      <AppIcon name="move" />
    </button>
    <button type="button" class="button" @click="emit('done')">{{ ink.done }}</button>

    <CanvasPenPanel v-if="open" ref="panel" @close="emit('close')" />
  </div>
</template>

<style scoped>
/* Oben mittig über der Fläche; die Palette klappt darunter auf und bleibt in schmalen Ansichten im Feld. */
.pen-bar {
  position: absolute;
  top: 10px;
  left: 50%;
  z-index: 12;
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: calc(100% - 20px);
  padding: 4px;
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  transform: translateX(-50%);
}

.pen-bar > .button {
  min-height: 28px;
  padding: 3px 9px;
  font-size: var(--text-s);
  white-space: nowrap;
}

.pen-bar .status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.pen-bar .status span {
  overflow: hidden;
  text-overflow: ellipsis;
}

.pen-bar .icon {
  display: grid;
  place-items: center;
  width: 30px;
  padding: 0;
}

.pen-bar [aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}

.pen-bar .ui-icon {
  width: 16px;
  height: 16px;
}

.swatch {
  flex: none;
  width: 13px;
  height: 13px;
  border: 1px solid var(--line-strong);
  border-radius: 50%;
}
</style>
