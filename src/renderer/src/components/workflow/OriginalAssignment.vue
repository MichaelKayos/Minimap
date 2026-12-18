<script setup lang="ts">
import type { Assignment } from '../../../../shared/workflow/assignment'
import { useMessages } from '../../composables/use-i18n'
const t = useMessages()
defineProps<{ original: Assignment }>()
</script>
<template>
  <h3>{{ original.title }}</h3>
  <p>{{ original.description }}</p>
  <ul>
    <li v-for="(label, i) in original.criteria" :key="i">{{ label }}</li>
  </ul>
  <div v-for="(section, i) in original.sections" :key="i">
    <strong>{{ section.heading }}</strong>
    <p>{{ section.body }}</p>
  </div>
  <details v-for="source in original.sources" :key="source.path">
    <summary>{{ source.path }} · {{ source.hash?.slice(0, 8) ?? t.workflow.ticket.missingFile }}</summary>
    <pre v-if="source.text !== null">{{ source.text }}</pre>
    <code v-else>{{ source.hash }}</code>
  </details>
</template>
<style scoped>
p,
pre {
  white-space: pre-wrap;
  margin: 4px 0 10px;
}
</style>
