<script setup lang="ts">
import { computed, ref, defineAsyncComponent } from 'vue'
import type { MarkingDraftData } from '../../../../../shared/studio/marking-draft'
import type { RuleGroup } from '../../../../../shared/studio/ecs-graph'
import { useModelRules } from '../../../composables/use-model-rules'
const RuleSurface = defineAsyncComponent(() => import('./RuleSurface.vue'))
const props = defineProps<{ draft: MarkingDraftData; selected: string }>()
const emit = defineEmits<{ select: [id: string] }>()
const t = useModelRules()
const positions = ref<Record<string, { x: number; y: number }>>({})
// Die Reihenfolge ist die einzige Quelle der Kanten. Freies Verbinden
// und Löschen würde die Semantik der ersten zutreffenden Zeile aufheben.
const path = computed(() => {
  const { rows, fallback } = props.draft.table
  return [
    { id: 'input', label: t.value.labels.scores, kind: 'scores' as const },
    ...rows.map((row, i) => ({
      id: 'row:' + row.id,
      label: i + 1 + ' · ' + t.value[row.result],
      kind: i === 0 ? ('compare' as const) : ('confirm' as const)
    })),
    { id: 'fallback', label: t.value.explanation.otherwise + ' · ' + t.value[fallback.result], kind: 'result' as const }
  ]
})
const names = computed(() => Object.fromEntries(path.value.map((node) => [node.id, node.label])))
const graph = computed<RuleGroup>(() => ({
  name: '',
  version: 1,
  nodes: path.value.map(({ id, kind }) => ({ id, kind, name: '', value: '' })),
  edges: path.value.slice(1).map(({ id }, i) => ({ source: path.value[i]!.id, target: id }))
}))
function select(id: string) {
  if (id.startsWith('row:')) emit('select', id.slice(4))
}
</script>
<template>
  <div class="order">
    <RuleSurface
      :graph="graph"
      :names="names"
      :selected="'row:' + selected"
      :positions="positions"
      @select="select"
      @move="(id, point) => (positions[id] = point)"
    />
  </div>
</template>
<style scoped>
.order :deep(.vue-flow__handle) {
  visibility: hidden;
  pointer-events: none;
}
</style>
