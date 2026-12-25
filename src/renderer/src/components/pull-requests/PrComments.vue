<script setup lang="ts">
/** Die Kommentare eines PRs auf seiner Plattform, als Text. */
import { computed } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePrPlatform } from '../../composables/use-pr-platform'
import { usePullRequestsStore } from '../../stores/pull-requests'

const props = defineProps<{ pr: PullRequest }>()
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const platform = usePrPlatform(() => props.pr)
const comments = computed(() => store.inspection?.comments ?? [])
</script>
<template>
  <h2 v-if="platform">{{ m.remote(platform) }}</h2>
  <p v-for="(text, i) in comments" :key="i" class="body">{{ text }}</p>
  <p v-if="!comments.length && !store.inspecting">{{ m.noNotes }}</p>
</template>
<style scoped>
.body {
  white-space: pre-wrap;
}
</style>
