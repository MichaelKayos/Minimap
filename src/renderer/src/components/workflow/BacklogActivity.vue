<script setup lang="ts">
import { useWorkflowStateStore } from '../../stores/workflow-state'
import type { rootNotices } from '../../workflow/feature-list'
import FeatureProblems from './FeatureProblems.vue'
import BugLinks from './BugLinks.vue'
import ReviewList from './ReviewList.vue'

defineProps<{ environmentPath?: string | undefined; searching: boolean; notices: ReturnType<typeof rootNotices> }>()
const board = useWorkflowStateStore()
</script>
<template>
  <FeatureProblems
    v-if="board.snapshot"
    :root="board.snapshot.root"
    :notices="notices"
    :unreadable-count="board.snapshot.unreadable.length"
  />
  <ReviewList v-if="!searching" :environment-path="environmentPath" />
  <BugLinks v-if="!searching" />
</template>
