<script setup lang="ts">
import type { ReviewNote } from '../../../../shared/workflow/review-notes'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ note: Pick<ReviewNote, 'kind' | 'status'>; stale: boolean }>()
const t = useMessages()
</script>

<template>
  <span>
    {{ t.workflow.board.reviewNoteStatus[note.kind === 'draft' ? 'draft' : note.status] }}
    <span v-if="stale"> · {{ t.workflow.board.reviewNoteStatus.stale }}</span>
  </span>
</template>
