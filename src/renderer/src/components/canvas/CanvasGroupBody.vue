<script setup lang="ts">
/** Der Inhalt eines Gruppenknotens: Hintergrundbild und Beschriftung; was darin liegt, sind eigene Knoten. */
import { computed } from 'vue'
import type { CanvasNode } from '../../../../shared/canvas/model'
import { groupBackgroundStyle } from '../../canvas/node-view'
import { useCanvasContext } from '../../composables/use-canvas-context'

const props = defineProps<{ node: CanvasNode }>()

const context = useCanvasContext()
const background = computed(() => (props.node.background ? context.image(props.node.background) : undefined))
const backgroundStyle = computed(() => groupBackgroundStyle(background.value, props.node.backgroundStyle))
</script>

<template>
  <div v-if="background" class="group-background" :style="backgroundStyle"></div>
  <div v-if="node.label" class="group-label truncate" :title="node.label">{{ node.label }}</div>
</template>

<style scoped>
.group-background {
  position: absolute;
  inset: 0;
  border-radius: calc(var(--radius-l) - 2px);
  opacity: 0.55;
}

.group-label {
  position: relative;
  max-width: 100%;
  padding: 8px 14px;
  font-weight: 600;
}
</style>
