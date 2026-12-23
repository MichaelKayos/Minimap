<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { problem, type RuleEdge, type RuleGroup } from '../../../../../shared/studio/ecs-graph'
import { useModelRules } from '../../../composables/use-model-rules'
const props = defineProps<{ graph: RuleGroup; selected: string; names: Record<string, string> }>()
const emit = defineEmits<{ connect: [edge: RuleEdge]; disconnect: [edge: RuleEdge] }>()
const t = useModelRules()
const target = ref('')
const edges = computed(() => props.graph.edges.map((edge) => ({ edge, reason: problem(props.graph, edge) })))
watch(
  () => props.selected,
  () => {
    target.value = ''
  }
)
</script>
<template>
  <div>
    <div class="line">
      <label
        >{{ t.target }}
        <select v-model="target">
          <option value="">{{ t.unset }}</option>
          <option v-for="node in graph.nodes" :key="node.id" :value="node.id">{{ names[node.id] }}</option>
        </select></label
      >
      <button type="button" :disabled="!target" @click="emit('connect', { source: selected, target })">
        {{ t.connect }}
      </button>
    </div>
    <ul :aria-label="t.link">
      <li v-for="{ edge, reason } in edges" :key="edge.source + '-' + edge.target" :class="{ issue: !!reason }">
        <span>{{ names[edge.source] }} → {{ names[edge.target] }}</span>
        <strong v-if="reason">{{ t[reason] }}</strong>
        <button
          type="button"
          :aria-label="t.disconnect + ' ' + names[edge.source] + ' → ' + names[edge.target]"
          @click="emit('disconnect', edge)"
        >
          {{ t.disconnect }}
        </button>
      </li>
    </ul>
  </div>
</template>
<style scoped>
ul {
  padding: 0;
  margin: 6px 0 0;
}
li {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
  font-size: var(--text-s);
}
li button {
  margin-inline-start: auto;
}
.issue strong {
  color: var(--red);
}
</style>
