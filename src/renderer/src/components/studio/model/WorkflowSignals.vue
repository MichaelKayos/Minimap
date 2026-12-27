<script setup lang="ts">
import { computed } from 'vue'
import type { WorkflowDefinition } from '../../../../../shared/workflows/model'
import { workflowSignals, type workflowObjects } from '../../../../../shared/studio/ecs-workflow'
import { useMessages } from '../../../composables/use-i18n'
import { useModelWorkflowMessages } from '../../../composables/use-model-workflow-messages'
import { texts } from '../../../workflows/autopilots/texts'
const props = defineProps<{
  definition: WorkflowDefinition
  environment?: string | undefined
  items: ReturnType<typeof workflowObjects>
}>()
const emit = defineEmits<{ locate: [id: string] }>()
const t = useModelWorkflowMessages()
const messages = useMessages()
const triggers = computed(() => messages.value.workflows.monitor.triggers)
const links = computed(() => {
  const index = new Map(props.items.map((item) => [item.id, item]))
  return workflowSignals(props.definition, props.environment ?? '').map((link) => ({
    ...link,
    kind: link.source.kind === 'unwatchedPath' ? texts().paused['unwatched-path'] : triggers.value[link.source.kind],
    item: index.get(link.id)
  }))
})
</script>
<template>
  <details v-if="links.length" data-workflow-signals>
    <summary>{{ t.events }} · {{ links.length }}</summary>
    <p>{{ t.eventPreview }}</p>
    <ul>
      <li v-for="{ id, item, role, kind, source } in links" :key="item?.key ?? id">
        <button type="button" class="button" :title="t.locate" @click="emit('locate', id)">
          {{ item?.name || id }}
        </button>
        <div>{{ triggers[role] }} · {{ kind }}</div>
        <small v-if="source.events?.length">{{ source.events.join(' · ') }}</small>
        <small v-if="source.minutes">{{ source.minutes }} {{ triggers.minutes }}</small>
        <small v-if="source.missed">{{ triggers.missed }} · {{ triggers[source.missed] }}</small>
      </li>
    </ul>
  </details>
</template>
<style scoped src="./workflow-details.css"></style>
