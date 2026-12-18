<script setup lang="ts">
import { computed } from 'vue'
import { useReviewChatStore } from '../../stores/review-chat'
import { useMessages } from '../../composables/use-i18n'
import type { TicketNotes } from '../../composables/use-ticket-notes'
import type { ReviewNote } from '../../../../shared/workflow/review-notes'
import { anchorName } from '../../workflow/ticket-notes'
import ReviewNoteStatus from './ReviewNoteStatus.vue'
defineProps<{ model: TicketNotes; note: ReviewNote; path?: string | undefined }>()
const chat = useReviewChatStore()
const t = useMessages()
const words = computed(() => t.value.workflow.ticketNotes)
</script>
<template>
  <article :data-note-id="note.id" tabindex="-1">
    <div class="meta">
      <bdi>{{ anchorName(note.anchor) }}</bdi>
      <span v-if="note.kind === 'objection'">{{ words.objection }}</span>
      <ReviewNoteStatus :note="note" :stale="model.stale(note)" />
    </div>
    <p class="note-text">{{ note.text }}</p>
    <div class="actions">
      <button
        v-if="path && note.kind !== 'draft'"
        type="button"
        class="note-chat"
        @click="chat.open(path, note.id + ':' + note.version)"
      >
        {{ t.workflow.reviewChat.chat }}
      </button>
      <button type="button" class="edit-note" @click="model.edit(note)">{{ words.edit }}</button>
      <button type="button" class="remove-note" @click="model.remove(note)">
        {{ note.kind === 'draft' ? words.discard : words.remove }}
      </button>
    </div>
  </article>
</template>
<style scoped>
.meta,
.actions {
  display: flex;
  gap: 8px;
  align-items: baseline;
  flex-wrap: wrap;
}
.meta,
.actions {
  color: var(--muted);
  font-size: var(--text-s);
}
.meta bdi {
  margin-right: auto;
  min-width: 0;
}
article {
  border-bottom: 1px solid var(--line);
  padding: 12px 0;
}
.note-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.55;
  margin: 6px 0;
}
article button {
  font: inherit;
  background: none;
  border: 0;
  color: var(--muted);
  padding: 4px 0;
  cursor: pointer;
}
article button:hover {
  color: var(--text);
  text-decoration: underline;
}
</style>
