<script setup lang="ts">
import { workflowAreas } from '../../../../../shared/studio/ecs-workflow'
import { useModelWorkflowMessages } from '../../../composables/use-model-workflow-messages'
const t = useModelWorkflowMessages()
</script>
<template>
  <details>
    <summary>{{ t.scope }}</summary>
    <ul>
      <li v-for="area in workflowAreas" :key="area.id">
        <strong>{{ t[area.id] }}</strong>
        <span v-if="area.id === 'events'"> · {{ t.preview }}</span>
        <span v-else-if="!['library', 'editor', 'publication'].includes(area.id)"> · {{ t.planned }}</span>
        <small>{{ t.source }} · {{ 'src/' + area.source }}</small>
      </li>
    </ul>
  </details>
</template>
<style scoped src="./workflow-details.css"></style>
