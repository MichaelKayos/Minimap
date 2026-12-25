<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { complete, type CalledKeys } from '../../../workflows/called-grants'
import type { CalledWorkflow } from '../../../../../shared/contract/workflow-runs'
import RunPermissions from './RunPermissions.vue'

defineProps<{ calls: CalledWorkflow[] }>()
const chosen = defineModel<CalledKeys>({ required: true })
const t = useMessages()
const l = computed(() => t.value.workflows.monitor)
function choose(file: string, keys: string[]) {
  chosen.value = { ...chosen.value, [file]: keys }
}
function toggle({ plan }: CalledWorkflow, event: Event) {
  const all = event.target instanceof HTMLInputElement && event.target.checked
  choose(plan.file, all ? plan.permissions.map((p) => p.key) : [])
}
</script>
<template>
  <section v-for="item in calls" :key="item.plan.file" class="called" :data-workflow="item.plan.id">
    <component :is="item.granted ? 'div' : 'label'" class="check-toggle">
      <input v-if="!item.granted" type="checkbox" :checked="complete(item, chosen)" @change="toggle(item, $event)" />
      <strong>{{ item.definition.name || item.plan.id }} · {{ item.plan.version }}</strong>
      <span class="hint">{{ complete(item, chosen) ? l.granted : l.notGranted }}</span>
    </component>
    <RunPermissions
      v-if="!item.granted"
      :model-value="chosen[item.plan.file] ?? []"
      :definition="item.definition"
      :plan="item.plan"
      @update:model-value="choose(item.plan.file, $event)"
    />
  </section>
</template>
<style scoped>
.called {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 6px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}
</style>
