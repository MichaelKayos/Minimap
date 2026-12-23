<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import type { PullRequest, PrInspection } from '../../../../shared/pull-requests'
const props = defineProps<{ pr: PullRequest; review: PrInspection }>()
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const confirmed = ref(false)
watch(
  () => props.review,
  () => {
    confirmed.value = false
  }
)
</script>
<template>
  <details v-if="review.head !== review.base" :open="review.integrated">
    <summary>{{ m.externalMerge }}</summary>
    <p v-if="review.integrated">{{ m.included }}</p>
    <p><code>{{ review.head }} → {{ review.base }}</code></p>
    <label><input type="checkbox" v-model="confirmed" /> {{ m.confirmIntegrated }}</label>
    <button
      class="button"
      :disabled="!confirmed || review.dirty || store.saving"
      @click="store.change({ kind: 'integrated', id: pr.id, head: review.head, base: review.base })"
    >
      {{ m.externalMerge }}
    </button>
  </details>
</template>
