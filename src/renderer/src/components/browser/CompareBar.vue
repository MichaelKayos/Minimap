<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useVisualReviewStore } from '../../stores/visual-review'
import { useBrowserTabsStore } from '../../stores/browser-tabs'
const review = useVisualReviewStore()
const tabs = useBrowserTabsStore()
const t = useMessages()
const words = computed(() => t.value.workflow.review.visual)
</script>
<template>
  <div class="compare-bar" v-if="review.target">
    <span>{{ review.target.view }}</span>
    <span v-if="review.issue" role="alert">{{ words[review.issue] }}</span>
    <button v-if="review.pair" type="button" class="button" @click="review.interact()">{{ words.interact }}</button>
    <button
      v-else-if="review.here"
      type="button"
      class="button"
      :disabled="review.busy || tabs.active?.guest?.loading"
      @click="review.take()"
    >
      {{ tabs.mode === 'browse' ? words.freeze : review.before ? words.useResult : words.useDesign }}
    </button>
    <button type="button" class="button quiet" @click="review.back()">{{ words.back }}</button>
  </div>
</template>
<style scoped>
.compare-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);
}
span:first-child {
  flex: 1;
  min-width: 12em;
  overflow-wrap: anywhere;
}
[role='alert'] {
  color: var(--amber);
}
</style>
