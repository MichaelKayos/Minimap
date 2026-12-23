import { computed, ref, nextTick, type Ref } from 'vue'
import { connections, type RuleGroup } from '../../../shared/studio/ecs-graph'
import { useModelRules } from './use-model-rules'

export function useRulePresentation(graph: Ref<RuleGroup>) {
  const t = useModelRules()
  const list = ref(false)
  const pickerSize = computed(() => (list.value ? Math.min(8, graph.value.nodes.length + 1) : 1))
  const showGraph = computed(() => !list.value && graph.value.nodes.length > 0)
  const picker = ref<HTMLSelectElement>()
  const names = computed(() =>
    Object.fromEntries(
      graph.value.nodes.map((node, i) => {
        const label = node.name || t.value.labels[node.kind]
        const { input, output } = connections[node.kind]
        const ports = [input && t.value.ports[input], output && t.value.ports[output]].filter(Boolean).join(' → ')
        return [node.id, i + 1 + '. ' + label + ' · ' + ports]
      })
    )
  )

  function toggle() {
    list.value = !list.value
    if (list.value) void nextTick(() => picker.value?.focus())
  }

  return { list, pickerSize, showGraph, picker, names, toggle }
}
