<script setup lang="ts">
/** Ein Strich als SVG, im schnellen Zeichnen und im Editor: Punkt, Linie oder Fläche aus `strokeShape`. */
import { computed } from 'vue'
import type { Stroke } from '../../../../shared/whiteboard/stroke'
import { strokeShape } from '../../../../shared/whiteboard/stroke-shape'

const { stroke } = defineProps<{ stroke: Omit<Stroke, 'id'> }>()

const shape = computed(() => strokeShape(stroke))
/** Ohne lesbare Farbe die gedämpfte Schriftfarbe. */
const color = computed(() => stroke.color ?? 'var(--muted)')
</script>

<template>
  <circle
    v-if="shape.kind === 'dot'"
    :cx="shape.cx"
    :cy="shape.cy"
    :r="shape.r"
    :fill="color"
    :opacity="stroke.opacity / 100"
  />
  <path
    v-else-if="shape.kind === 'area'"
    :d="shape.d"
    :fill="color"
    :stroke="color"
    stroke-width="0.8"
    stroke-linejoin="round"
    :opacity="stroke.opacity / 100"
  />
  <path
    v-else
    :d="shape.d"
    fill="none"
    :stroke="color"
    :stroke-width="shape.width"
    :stroke-linecap="shape.cap"
    stroke-linejoin="round"
    :opacity="stroke.opacity / 100"
  />
</template>
