<script setup lang="ts">
/**
 * Die Striche als Ziele der Tastatur, solange das Werkzeug „Verschieben“ gilt (whiteboard-canvas/03, Kriterium 1): jeder
 * mit Tab erreichbar; gewählt, bewegt und gelöscht wird er mit Tasten über `use-stroke-choice.ts`. Ein Rahmen
 * zeigt Fokus und Wahl. Der Zeiger geht hindurch, er greift Striche wie zuvor.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import type { Stroke } from '../../../../shared/whiteboard/stroke'
import { strokeBox } from '../../../../shared/whiteboard/stroke-shape'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ strokes: Stroke[]; chosen: string | undefined; transform: string }>()
const emit = defineEmits<{ toggle: [id: string] }>()

const t = useMessages()
const layer = useTemplateRef<SVGSVGElement>('layer')

const choices = computed(() =>
  props.strokes.map((stroke, index) => ({
    id: stroke.id,
    box: strokeBox(stroke),
    label: t.value.whiteboardInk.stroke(index + 1, props.strokes.length, toolName(stroke))
  }))
)

/** Ein Strich aus einem Werkzeug, das diese App nicht kennt, hat keinen Namen dafür. */
function toolName({ tool }: Stroke): string | undefined {
  if (!tool) return undefined
  return tool === 'arrow' ? t.value.whiteboard.tools.arrow : t.value.whiteboardInk.tools[tool]
}

/** Verschwindet der Strich mit dem Fokus, etwa durch Entf, geht der Fokus auf den, der an seine Stelle rückt. */
watch(
  () => props.strokes,
  async (now, before) => {
    const focused = document.activeElement?.getAttribute('data-stroke')
    const at = before.findIndex(({ id }) => id === focused)
    if (at < 0 || !layer.value?.contains(document.activeElement) || now.some(({ id }) => id === focused)) return
    await nextTick()
    const targets = layer.value?.querySelectorAll<SVGGElement>('.stroke-choice') ?? []
    targets[Math.min(at, targets.length - 1)]?.focus()
  }
)
</script>

<template>
  <svg ref="layer" class="stroke-choices">
    <g :transform="transform">
      <g
        v-for="{ id, box, label } in choices"
        :key="id"
        class="stroke-choice"
        :class="{ chosen: id === chosen }"
        role="button"
        tabindex="0"
        :data-stroke="id"
        :aria-label="label"
        :aria-pressed="id === chosen"
        @click="emit('toggle', id)"
      >
        <rect v-bind="box" rx="4" />
      </g>
    </g>
  </svg>
</template>

<style scoped>
/* Über den Strichen (z-index 6), unter den Leisten; nimmt nie den Zeiger. */
.stroke-choices {
  position: absolute;
  inset: 0;
  z-index: 7;
  width: 100%;
  height: 100%;
  overflow: hidden;
  pointer-events: none;
}

.stroke-choice {
  outline: none;
}

.stroke-choice rect {
  fill: none;
  stroke: none;
  stroke-width: 2px;
  vector-effect: non-scaling-stroke;
}

/* Gestrichelt: Der Fokus liegt hier. Durchgezogen: gewählt. */
.stroke-choice:focus-visible rect {
  stroke: var(--accent);
  stroke-dasharray: 5 4;
}

.stroke-choice.chosen rect {
  stroke: var(--accent);
  stroke-dasharray: none;
}
</style>
