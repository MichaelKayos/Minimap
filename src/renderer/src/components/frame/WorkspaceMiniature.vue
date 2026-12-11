<script setup lang="ts">
import { computed } from 'vue'
import { panes, type Layout } from '../../frame/layout'
import { MINIATURE, miniature } from '../../frame/layout-memory'

const props = defineProps<{ layout: Layout; contents?: boolean; size?: 'row' | 'shape' | 'preview' }>()
const rects = computed(() => miniature(props.layout))
const slots = computed(() => panes(props.layout))
</script>

<template>
  <svg
    class="workspace-miniature"
    :class="{ row: size === 'row', shape: size === 'shape', preview: size === 'preview' }"
    :viewBox="`0 0 ${MINIATURE.width} ${MINIATURE.height}`"
    aria-hidden="true"
  >
    <rect
      v-for="(rect, index) in rects"
      :key="index"
      :class="{ on: contents && slots[index]?.content, active: contents && rect.active }"
      :x="rect.x"
      :y="rect.y"
      :width="rect.width"
      :height="rect.height"
      rx="1"
    />
  </svg>
</template>

<style scoped>
.workspace-miniature {
  flex: none;
  width: 34px;
  height: 24px;
  stroke: var(--line-accent);
  stroke-width: 0.6;
  fill: var(--control);
}

.row {
  width: 40px;
  height: 29px;
}

.shape {
  width: 53px;
  height: 34px;
}

.preview {
  width: 60px;
  height: 42px;
}

.on {
  fill: var(--accent-bg);
}

.active {
  stroke: var(--accent);
}
</style>
