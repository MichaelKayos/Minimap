<script setup lang="ts">
import { computed } from 'vue'
import type { Entry } from '../../../../shared/workflows/autopilots/library'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ preview: Entry['preview'] }>()
const t = useMessages()
const shapes = computed(() =>
  props.preview.nodes.map((node) => ({ ...node, cx: node.x + node.width / 2, cy: node.y + node.height / 2 }))
)
const lines = computed(() =>
  props.preview.flows.flatMap(({ from, to }) => {
    const a = shapes.value[from]
    const b = shapes.value[to]
    return a && b ? [{ a, b }] : []
  })
)
const viewBox = computed(() => {
  const nodes = shapes.value
  const left = Math.min(...nodes.map((n) => n.x))
  const top = Math.min(...nodes.map((n) => n.y))
  const width = Math.max(...nodes.map((n) => n.x + n.width)) - left
  const height = Math.max(...nodes.map((n) => n.y + n.height)) - top
  const pad = Math.max(16, width * 0.05, height * 0.1)
  return [left - pad, top - pad, width + pad * 2, height + pad * 2].join(' ')
})
</script>
<template>
  <span class="preview" aria-hidden="true">
    <svg v-if="shapes.length" :viewBox="viewBox" width="100%" height="100%">
      <line v-for="({ a, b }, i) in lines" :key="i" :x1="a.cx" :y1="a.cy" :x2="b.cx" :y2="b.cy" />
      <g v-for="(n, i) in shapes" :key="i" :class="n.kind">
        <ellipse
          v-if="n.kind === 'start' || n.kind === 'end'"
          :cx="n.cx"
          :cy="n.cy"
          :rx="n.width / 2"
          :ry="n.height / 2"
        />
        <polygon
          v-else-if="n.kind === 'exclusive' || n.kind === 'parallel'"
          :points="[n.cx, n.y, n.x + n.width, n.cy, n.cx, n.y + n.height, n.x, n.cy].join(' ')"
        />
        <template v-else>
          <rect :x="n.x" :y="n.y" :width="n.width" :height="n.height" :rx="n.height * 0.16" />
          <line :x1="n.x + n.width * 0.24" :x2="n.x + n.width * 0.76" :y1="n.cy" :y2="n.cy" />
        </template>
      </g>
    </svg>
    <span v-else>{{ t.workflows.library.emptyCanvas }}</span>
  </span>
</template>
<style scoped>
.preview {
  display: grid;
  place-items: center;
  min-width: 0;
  height: 122px;
  background-color: var(--inset);
  background-image: radial-gradient(var(--line) 1px, transparent 1px);
  background-size: 14px 14px;
  color: var(--muted);
  font-size: var(--text-s);
}
svg {
  display: block;
  max-height: 122px;
  stroke: var(--muted);
  fill: var(--surface);
}
svg :is(line, ellipse, polygon, rect) {
  vector-effect: non-scaling-stroke;
  stroke-width: 1.4;
}
svg g line {
  stroke: var(--line-strong);
}
.start,
.end {
  stroke: var(--text);
}
.end ellipse {
  stroke-width: 2.6;
}
.prompt,
.agent {
  fill: var(--accent-bg);
  stroke: var(--line-accent);
}
</style>
