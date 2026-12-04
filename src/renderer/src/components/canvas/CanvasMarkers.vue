<script setup lang="ts">
/**
 * Die neun Pfeilspitzen als `<marker>`, je benutzter Farbe einmal. Die Kanten
 * verweisen darauf mit `url(#…)`.
 */
import { ARROWS } from '../../../../shared/canvas/model'
import { colorKey, markerId } from '../../canvas/context'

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
          :refX="arrow === 'blunt' ? 5 : 10"
          refY="5"
          orient="auto-start-reverse"
          :style="{ '--marker-color': color ?? 'var(--hidden)' }"
        >
          <path v-if="arrow === 'triangle'" d="M 0 0 L 10 5 L 0 10 Z" class="solid" />
          <path v-else-if="arrow === 'triangle-outline'" d="M 0.8 0.8 L 9.2 5 L 0.8 9.2 Z" class="outline" />
          <path v-else-if="arrow === 'thin-triangle'" d="M 0 2 L 10 5 L 0 8 Z" class="solid" />
          <path v-else-if="arrow === 'halved-triangle'" d="M 0 0 L 10 5 L 0 5 Z" class="solid" />
          <path v-else-if="arrow === 'diamond'" d="M 0 5 L 5 0 L 10 5 L 5 10 Z" class="solid" />
          <path v-else-if="arrow === 'diamond-outline'" d="M 0.8 5 L 5 0.8 L 9.2 5 L 5 9.2 Z" class="outline" />
          <circle v-else-if="arrow === 'circle'" cx="5" cy="5" r="4.2" class="solid" />
          <circle v-else-if="arrow === 'circle-outline'" cx="5" cy="5" r="3.8" class="outline" />
          <path v-else d="M 5 0 L 5 10" class="stroke" />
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
