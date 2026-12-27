<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ReviewNote } from '../../../../shared/review-notes'
import type { useDocumentReviews } from '../../composables/use-document-reviews'
import { useMessages } from '../../composables/use-i18n'
import { useEditingStore } from '../../stores/editing'

const props = defineProps<{
  reviews: ReturnType<typeof useDocumentReviews>
  item: { note: ReviewNote; version: string }
}>()
const emit = defineEmits<{ jump: [id: string] }>()
const messages = useMessages()
const labels = computed(() => messages.value.reviewNotes)
const editing = useEditingStore()
const note = computed(() => props.item.note)
const location = computed(() => props.reviews.locations.value.get(note.value.id))
const target = computed(() => (location.value && 'target' in location.value ? location.value.target : undefined))
const nextStatus = computed(() => ({ open: 'review', review: 'done', done: 'open' } as const)[note.value.status])
const failed = ref(false)
async function update() {
  const { id } = note.value
  const version = props.item.version
  const reviews = props.reviews
  if (reviews.busy.value) return
  const current = () => reviews.notes.value.some((item) => item.note.id === id && item.version === version)
  reviews.busy.value = true
  failed.value = false
  try {
    const result = await editing.saveReviewNote({ action: 'status', id, version, status: nextStatus.value }, current)
    if ('reason' in result && result.reason !== 'cancelled') failed.value = true
  } catch {
    failed.value = true
  } finally {
    reviews.busy.value = false
  }
}
</script>
<template>
  <div class="review-card" :data-review-id="note.id">
    <strong>{{ labels.kinds[note.kind] }}</strong> · <span>{{ labels.statuses[note.status] }}</span>
    <p>{{ note.body }}</p>
    <blockquote v-if="note.anchor">{{ note.anchor.quote }}</blockquote>
    <div class="review-buttons">
      <button v-if="target" class="button jump-review" type="button" @click="emit('jump', note.id)">
        {{ labels.jump(target.startLine, target.endLine) }}
      </button>
      <button class="button update-review" type="button" :disabled="reviews.busy.value" @click="update">
        {{ labels.actions[nextStatus] }}
      </button>
    </div>
    <p v-if="failed" role="alert">{{ labels.failed }}</p>
  </div>
</template>
<style scoped>
.review-card {
  padding: 10px;
  overflow-wrap: anywhere;
  font: var(--text-m)/1.5 var(--sans);
  color: var(--text);
}
.review-card p,
.review-card blockquote {
  margin: 6px 0;
  white-space: pre-wrap;
}
.review-card blockquote {
  padding: 4px 8px;
  max-height: 7em;
  overflow: auto;
  color: var(--muted);
  border-inline-start: 2px solid var(--line-strong);
}
.review-buttons {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.review-buttons .button {
  font-size: var(--text-s);
  padding: 4px 7px;
  white-space: normal;
}
</style>
