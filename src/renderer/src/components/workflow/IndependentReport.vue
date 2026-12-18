<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { IndependentState } from '../../../../shared/workflow/independent-review'
defineProps<{ report: NonNullable<IndependentState['report']>; complete: boolean }>()
const t = useMessages()
const words = computed(() => t.value.workflow.review)
</script>
<template>
  <p v-if="complete">
    <time :datetime="report.verdict.date">{{ report.verdict.date }}</time> · {{ words[report.verdict.verdict] }} ·
    {{ report.verdict.reason }}
  </p>
  <ul>
    <li v-for="(line, index) in report.observations" :key="index">{{ line }}</li>
  </ul>
  <template v-if="report.unchecked.length">
    <strong>{{ words.independent.unchecked }}</strong>
    <ul>
      <li v-for="(line, index) in report.unchecked" :key="index">{{ line }}</li>
    </ul>
  </template>
</template>
<style scoped>
ul {
  margin-block: 4px;
  padding-left: 18px;
}
</style>
