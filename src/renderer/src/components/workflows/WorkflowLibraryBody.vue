<script setup lang="ts">
import { computed } from 'vue'
import type { useWorkflowLibrary } from '../../composables/use-workflow-library'
import { useMessages } from '../../composables/use-i18n'
import { libraryError } from '../../workflows/library'
import WorkflowLibrary from './WorkflowLibrary.vue'
import RunHistory from './monitor/RunHistory.vue'
import RunMetrics from './monitor/RunMetrics.vue'
const props = defineProps<{ library: ReturnType<typeof useWorkflowLibrary>; environmentPath: string }>()
const { store, target, loading, error, go, menu, show, refresh } = props.library
const t = useMessages()
const l = computed(() => t.value.workflows.library)
</script>
<template>
  <RunHistory />
  <RunMetrics />
  <div class="body">
    <p v-if="loading" role="status" class="notice">{{ l.loading }}</p>
    <p v-else-if="target?.definition" role="status" class="notice">{{ t.workflows.missing }} {{ error }}</p>
    <p v-for="problem of store.listing.problems" :key="problem.entry" class="notice">
      {{ problem.entry }} · {{ libraryError(problem, l) }}
    </p>
    <WorkflowLibrary
      :key="environmentPath"
      :items="store.listing.items"
      @open="go"
      @menu="menu"
      @create="show('create', $event)"
      @refresh="refresh"
    />
  </div>
</template>
