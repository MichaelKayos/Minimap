<script setup lang="ts">
import { computed } from 'vue'
import { independentAdopted, type IndependentState } from '../../../../shared/workflow/independent-review'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useIndependentReviewStore } from '../../stores/independent-review'
import IndependentReport from './IndependentReport.vue'
const props = defineProps<{ state: IndependentState; ticket: Ticket }>()
const store = useIndependentReviewStore()
const t = useMessages()
const words = computed(() => t.value.workflow.review.independent)
const complete = computed(() => props.state.state === 'complete')
const adoptable = computed(
  () => complete.value && !!props.state.report && !independentAdopted(props.ticket, props.state.report.verdict)
)
</script>
<template>
  <template v-if="state.state !== 'idle'">
    <h2>{{ words.title }} · {{ words[state.state] }}</h2>
    <code v-if="state.head" :title="state.report?.revision">{{ state.head.slice(0, 8) }}</code>
    <IndependentReport v-if="state.report" :report="state.report" :complete="complete" />
    <button v-if="adoptable" type="button" class="button quiet" :disabled="store.busy" @click="store.adopt(ticket)">
      {{ words.adopt }}
    </button>
    <p v-if="store.adoptionFailed" role="alert">{{ words.adoptionFailed }}</p>
  </template>
</template>
<style scoped>
h2 {
  padding-top: 10px;
}
</style>
