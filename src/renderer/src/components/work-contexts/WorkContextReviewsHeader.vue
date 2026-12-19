<script setup lang="ts">
/**
 * Kopf des Reiters „Reviews“ (M15, Ticket 76, 77): Zahl der offenen Reviews und die Prüfserie. Eine
 * laufende Serie wird fortgesetzt, nie ersetzt; eine neue beginnt nur mit offenen Reviews.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useReviewSeriesStore } from '../../stores/review-series'

defineProps<{ open: number }>()
const emit = defineEmits<{ start: []; resume: [] }>()

const t = useMessages()
const words = computed(() => t.value.workContextReviews)
const series = useReviewSeriesStore()
</script>

<template>
  <header>
    <h3>{{ words.heading }} <span class="count">{{ open }}</span></h3>
    <button v-if="series.current" type="button" class="button small series-resume" @click="emit('resume')">
      {{ t.workflow.reviewSeries.resume }}
    </button>
    <button v-else-if="open" type="button" class="button small series-start" @click="emit('start')">
      {{ t.workflow.reviewSeries.start }}
    </button>
  </header>
</template>

<style scoped>
header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

h3 {
  margin: 0;
  font-size: var(--text-base);
}

.count {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}
</style>
