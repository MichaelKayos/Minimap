<script setup lang="ts">
import { ref, computed } from 'vue'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useReviewSeriesStore } from '../../stores/review-series'
import { useMessages } from '../../composables/use-i18n'
import SeriesSetup from './SeriesSetup.vue'
const board = useWorkflowStateStore()
const words = useMessages()
const selecting = ref(false)
const series = useReviewSeriesStore()
const labels = computed(() => words.value.workflow.reviewSeries)
</script>
<template>
  <div class="series-entry" v-if="board.reviewTickets.length || series.done">
    <button type="button" v-if="series.done" class="button quiet" @click="series.showResult()">
      {{ labels.results }}
    </button>
    <button type="button" v-if="board.reviewTickets.length" class="button quiet" @click="selecting = true">
      {{ series.current ? labels.choose : labels.start }}
    </button>
    <button type="button" v-if="series.current" class="button quiet" @click="series.resume()">
      {{ labels.resume }}
    </button>
  </div>
  <SeriesSetup v-if="selecting" @close="selecting = false" />
</template>
<style scoped>
.series-entry {
  margin-inline-start: auto;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
