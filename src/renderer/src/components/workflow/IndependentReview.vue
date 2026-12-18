<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import IndependentRecommendation from './IndependentRecommendation.vue'
import { useIndependentReviewStore } from '../../stores/independent-review'
import type { Ticket } from '../../../../shared/workflow/model'
defineProps<{ ticket: Ticket }>()
const store = useIndependentReviewStore()
const t = useMessages()
const words = computed(() => t.value.workflow.review)
</script>
<template>
  <div v-if="store.state" class="independent-review">
    <details>
      <summary>{{ words.reviewSettings }}</summary>
      <label>
        <input type="checkbox" :checked="store.state.enabled" :disabled="store.busy" @change="store.toggle()" />
        {{ words.independent.option }}
      </label>
    </details>
    <p v-if="store.failed" role="alert">{{ words.independent.failed }}</p>
    <IndependentRecommendation :state="store.state" :ticket="ticket" />
  </div>
</template>
<style scoped>
.independent-review {
  margin-top: 12px;
  overflow-wrap: anywhere;
  line-height: 1.5;
}
summary {
  cursor: pointer;
  font-size: var(--text-m);
  color: var(--accent);
}
label {
  margin-top: 8px;
  display: flex;
  align-items: baseline;
  gap: 6px;
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
