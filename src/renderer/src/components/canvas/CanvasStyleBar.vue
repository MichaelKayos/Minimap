<script setup lang="ts">
/**
 * Die Leiste für die Auswahl: bei Knoten Farbe, Form, Rahmen, Ausrichtung, bei Kanten Farbe, Linie, Spitze,
 * Enden, Wegfindung, Beschriftung und Richtung; dazu Löschen. Sie ändert nichts selbst, sie meldet nur.
 */
import { computed } from 'vue'
import type { Patch } from '../../../../shared/canvas/edit'
import type { CanvasEdge, CanvasNode } from '../../../../shared/canvas/model'
import { common, edgeChoices, nodeChoices, type StyleChange } from '../../canvas/style-choices'
import { useMessages } from '../../i18n'
import CanvasStyleSection from './CanvasStyleSection.vue'

const props = defineProps<{ nodes: CanvasNode[]; edges: CanvasEdge[] }>()
const emit = defineEmits<{
  nodeFields: [fields: Patch<CanvasNode>]
  nodeStyle: [key: string, value: string | undefined]
  edgeFields: [fields: Patch<CanvasEdge>]
  edgeStyle: [key: string, value: string | undefined]
  flip: []
  remove: []
}>()

const t = useMessages()
const texts = computed(() => t.value.files.canvas.edit)

const nodeColor = computed(() => common(props.nodes, (n) => n.color ?? ''))
const edgeColor = computed(() => common(props.edges, (e) => e.color ?? ''))
const nodeFields = computed(() => nodeChoices(props.nodes, texts.value))
const edgeFields = computed(() => edgeChoices(props.edges, texts.value))
/** Den Namen gibt es nur für eine einzelne Gruppe. */
const groupName = computed(() => {
  const only = props.nodes.length === 1 ? props.nodes[0] : undefined
  return only?.type === 'group' ? { label: texts.value.groupLabel, value: only.label ?? '' } : undefined
})
const edgeLabel = computed(() => ({ label: texts.value.edgeLabel, value: common(props.edges, (e) => e.label ?? '') ?? '' }))

/** Gibt die Wahl in einem Auswahlfeld als Ereignis weiter. */
function report(change: StyleChange): void {
  if (change.kind === 'edgeFields') emit('edgeFields', change.fields)
  else if (change.kind === 'nodeStyle') emit('nodeStyle', change.key, change.value)
  else emit('edgeStyle', change.key, change.value)
}
</script>

<template>
  <div class="bar" role="toolbar" :aria-label="texts.styleBar">
    <CanvasStyleSection
      v-if="nodes.length"
      :color="nodeColor"
      :fields="nodeFields"
      :text="groupName"
      @color="emit('nodeFields', { color: $event })"
      @change="report"
      @text="emit('nodeFields', { label: $event })"
    />
    <span v-if="nodes.length && edges.length" class="divider" aria-hidden="true"></span>
    <CanvasStyleSection
      v-if="edges.length"
      :color="edgeColor"
      :fields="edgeFields"
      :text="edgeLabel"
      @color="emit('edgeFields', { color: $event })"
      @change="report"
      @text="emit('edgeFields', { label: $event })"
    />
    <button v-if="edges.length === 1" type="button" class="button" @click="emit('flip')">{{ texts.flip }}</button>
    <button type="button" class="button remove" @click="emit('remove')">{{ texts.remove }}</button>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  padding: 5px 8px;
  font-size: var(--text-s);
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.divider {
  align-self: stretch;
  width: 1px;
  background: var(--line);
}

.bar .button {
  min-height: 26px;
  padding: 2px 8px;
  font-size: var(--text-s);
}

.remove {
  margin-left: auto;
}
</style>
