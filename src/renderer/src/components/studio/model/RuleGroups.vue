<script setup lang="ts">
import { computed, ref } from 'vue'
import { readGroup, selection, type RuleGroup } from '../../../../../shared/studio/ecs-graph'
import { useModelRules } from '../../../composables/use-model-rules'
const props = defineProps<{ graph: RuleGroup; groups: readonly string[]; names: Record<string, string> }>()
const emit = defineEmits<{ save: [raw: string]; open: [group: RuleGroup]; insert: [group: RuleGroup] }>()
const t = useModelRules()
const name = ref('')
const ids = ref<string[]>([])
const saved = computed(() => props.groups.map(readGroup))
const chosen = computed(() => selection(props.graph, ids.value, name.value.trim()))
function save() {
  emit('save', JSON.stringify(chosen.value))
  name.value = ''
  ids.value = []
}
</script>
<template>
  <details>
    <summary>{{ t.groups }} · {{ groups.length }}</summary>
    <div class="line">
      <label v-for="node in graph.nodes" :key="node.id">
        <input v-model="ids" type="checkbox" :value="node.id" /> {{ names[node.id] }}
      </label>
    </div>
    <div class="line">
      <label>{{ t.groupName }} <input v-model="name" maxlength="80" /></label>
      <button type="button" :disabled="!chosen.nodes.length || !chosen.name || groups.length >= 32" @click="save">
        {{ t.group }}
      </button>
    </div>
    <div v-for="(group, i) in saved" :key="i" class="line">
      <template v-if="group">
        <strong>{{ group.name }}</strong>
        <button type="button" @click="emit('open', group)">{{ t.open }}</button>
        <button
          type="button"
          :disabled="graph.nodes.length + group.nodes.length > 24 || graph.edges.length + group.edges.length > 48"
          @click="emit('insert', group)"
        >
          {{ t.insert }}
        </button>
      </template>
      <span v-else>{{ t.groupError }}</span>
    </div>
  </details>
</template>
<style scoped>
summary {
  cursor: pointer;
  font-weight: 600;
}
details .line {
  margin-block: 10px;
}
</style>
