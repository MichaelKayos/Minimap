<script setup lang="ts">
/**
 * Die neun Pfeilspitzen als `<marker>`, je benutzter Farbe einmal. Die Kanten
 * verweisen darauf mit `url(#…)`.
 */
import { ARROWS } from '../../../../shared/canvas/model'
import { colorKey, markerId } from '../../canvas/context'
import { markerRefX, markerShape, type Arrow } from '../../canvas/marker-shapes'

function circleRadius(arrow: Arrow): number {
  const shape = markerShape(arrow)
  return shape.element === 'circle' ? shape.r : 0
}
function pathData(arrow: Arrow): string {
  const shape = markerShape(arrow)
  return shape.element === 'path' ? shape.d : ''
}

defineProps<{
  uid: string
  /** Die Farben der Kanten; `undefined` ist die Standardfarbe. */
  colors: (string | undefined)[]
}>()
</script>

<template>
  <svg class="markers" width="0" height="0" aria-hidden="true">
    <defs>
      <template v-for="color in colors" :key="colorKey(color)">
        <marker
          v-for="arrow in ARROWS"
          :id="markerId(uid, arrow, color)"
          :key="arrow"
          class="marker"
          :class="`marker-${arrow}`"
          markerUnits="userSpaceOnUse"
          markerWidth="14"
          markerHeight="14"
          viewBox="0 0 10 10"
          :refX="markerRefX(arrow)"
          refY="5"
          orient="auto-start-reverse"
          :style="{ '--marker-color': color ?? 'var(--hidden)' }"
        >
          <circle v-if="markerShape(arrow).element === 'circle'" cx="5" cy="5" :r="circleRadius(arrow)" :class="markerShape(arrow).fill" />
          <path v-else :d="pathData(arrow)" :class="markerShape(arrow).fill" />
        </marker>
      </template>
    </defs>
  </svg>
</template>

<style scoped>
.markers {
  position: absolute;
  pointer-events: none;
}

.solid {
  fill: var(--marker-color);
}

.outline,
.stroke {
  fill: none;
  stroke: var(--marker-color);
  stroke-width: 1.4;
  stroke-linejoin: round;
}
</style>
