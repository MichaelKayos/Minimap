<script setup lang="ts">
/** Der Laserpointer: ein Punkt an der Maus und eine Spur, die nach gut einer halben Sekunde fort ist. */
import { computed, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{ point: { x: number; y: number } | undefined }>()

const TRAIL_MS = 600
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const trail = ref<{ x: number; y: number; at: number }[]>([])
const now = ref(0)
let frame = 0

function tick(): void {
  now.value = performance.now()
  trail.value = trail.value.filter(({ at }) => now.value - at < TRAIL_MS)
  frame = trail.value.length > 0 ? requestAnimationFrame(tick) : 0
}

watch(
  () => props.point,
  (point) => {
    if (!point) trail.value = []
    else if (!still) {
      trail.value.push({ ...point, at: performance.now() })
      if (!frame) frame = requestAnimationFrame(tick)
    }
  }
)
onBeforeUnmount(() => cancelAnimationFrame(frame))

const segments = computed(() =>
  trail.value.slice(1).map((to, index) => {
    const from = trail.value[index] ?? to
    const life = Math.min(1, Math.max(0, 1 - (now.value - to.at) / TRAIL_MS))
    return { from, to, life }
  })
)
</script>

<template>
  <svg class="laser" aria-hidden="true">
    <line
      v-for="({ from, to, life }, index) in segments"
      :key="index"
      :x1="from.x"
      :y1="from.y"
      :x2="to.x"
      :y2="to.y"
      :stroke-width="2 + life * 6"
      :opacity="life"
    />
    <circle v-if="point" :cx="point.x" :cy="point.y" r="7" />
  </svg>
</template>

<style scoped>
.laser {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

line {
  stroke: var(--laser);
  stroke-linecap: round;
}

circle {
  fill: var(--laser);
  stroke: var(--laser-edge);
  stroke-width: 2;
}
</style>
