<script setup lang="ts">
/**
 * Die Darstellung der Auswahl im Inspektor (whiteboard-canvas/07): Farbe, Auswahlfelder und Name, erst für die
 * Knoten, darunter für die Verbindungen. Sie ändert nichts selbst, sie meldet nur.
 */
import { computed } from 'vue'
import type { Patch } from '../../../../shared/canvas/edit'
import type { CanvasEdge, CanvasNode } from '../../../../shared/canvas/model'
import { edgeBarState, nodeBarState } from '../../canvas/style-bar'
import { edgeChoices, edgeLabelField, groupNameField, nodeChoices, type StyleChange } from '../../canvas/style-choices'
import { useMessages } from '../../composables/use-i18n'
import CanvasStyleSection from './CanvasStyleSection.vue'

defineProps<{ nodes: CanvasNode[]; edges: CanvasEdge[] }>()
const emit = defineEmits<{
  nodeFields: [fields: Patch<CanvasNode>]
  nodeStyle: [key: string, value: string | undefined]
  edgeFields: [fields: Patch<CanvasEdge>]
  edgeStyle: [key: string, value: string | undefined]
}>()

const t = useMessages()
const edit = computed(() => t.value.canvas.edit)

/** Gibt die Wahl in einem Auswahlfeld als Ereignis weiter. */
function report(change: StyleChange): void {
  if (change.kind === 'edgeFields') emit('edgeFields', change.fields)
  else if (change.kind === 'nodeStyle') emit('nodeStyle', change.key, change.value)
  else emit('edgeStyle', change.key, change.value)
}
</script>

<template>
  <div v-if="nodes.length" class="fields">
    <CanvasStyleSection
      :color="nodeBarState(nodes).color"
      :fields="nodeChoices(nodes, edit)"
      :text="groupNameField(nodes, edit)"
      @color="emit('nodeFields', { color: $event })"
      @change="report"
      @text="emit('nodeFields', { label: $event })"
    />
  </div>
  <div v-if="edges.length" class="fields">
    <CanvasStyleSection
      :color="edgeBarState(edges).color"
      :fields="edgeChoices(edges, edit)"
      :text="edgeLabelField(edges, edit)"
      @color="emit('edgeFields', { color: $event })"
      @change="report"
      @text="emit('edgeFields', { label: $event })"
    />
  </div>
</template>

<style scoped>
.fields {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
}

.fields + .fields {
  margin-top: 12px;
}
</style>
