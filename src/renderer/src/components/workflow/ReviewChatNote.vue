<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { ReviewNote } from '../../../../shared/workflow/review-notes'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useReviewChatStore } from '../../stores/review-chat'
import ReviewNoteStatus from './ReviewNoteStatus.vue'
import { anchorName } from '../../workflow/ticket-notes'
const props = defineProps<{ path: string; note: ReviewNote }>()
const store = useReviewChatStore()
const navigation = useWorkflowNavigationStore()
const board = useWorkflowStateStore()
const t = useMessages()
const words = computed(() => t.value.workflow.reviewChat)
function jump(note: ReviewNote, line = false) {
  store.origin = { path: props.path, note, line }
  navigation.openReview(props.path)
  store.close()
}
</script>
<template>
  <strong>{{ anchorName(note.anchor) }}</strong>
  <ReviewNoteStatus :note="note" :stale="false" />
  <p>{{ note.text }}</p>
  <code>{{ words.stand }} · {{ note.revision }}</code>
  <div v-if="!store.paused && board.tickets.some((item) => item.path === path)" class="links">
    <button type="button" @click="jump(note)">{{ words.origin }}</button>
    <button type="button" v-if="note.anchor.kind === 'lines'" @click="jump(note, true)">
      {{ words.line }}
    </button>
  </div>
</template>
