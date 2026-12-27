<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { Entry } from '../../../../shared/workflows/autopilots/library'
import type { WorkflowDefinition } from '../../../../shared/workflows/model'
import WorkflowComparison from './WorkflowComparison.vue'

defineProps<{
  versions: Entry[]
  compared: WorkflowDefinition
  other?: WorkflowDefinition | undefined
  external: boolean
  notice: string
}>()
const target = defineModel<string>({ required: true })
const t = useMessages()
const l = computed(() => t.value.workflows.library)
</script>
<template>
  <label v-if="!external" class="field"
    ><span class="caption">{{ l.target }}</span>
    <select v-model="target">
      <option v-for="item in versions" :key="item.file" :value="item.file">
        {{ item.name }} · {{ item.version || l.draft }}
      </option>
    </select>
  </label>
  <WorkflowComparison v-if="other" :source="compared" :target="other" :external="external" />
  <p v-else role="status">{{ notice }}</p>
</template>
