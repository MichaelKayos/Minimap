<script setup lang="ts">
import { computed } from 'vue'
import type { LocalVersion } from '../../../../shared/markdown-history'
import type { DocumentChange } from '../../preview/document-diff'
import { useDocumentReviews } from '../../composables/use-document-reviews'
import { useMessages } from '../../composables/use-i18n'
import ReviewCard from './ReviewCard.vue'

const props = defineProps<{
  path: string
  base: string
  change: DocumentChange | undefined
  references: NonNullable<LocalVersion['notes']>
}>()
const emit = defineEmits<{ locate: [start: number, end: number] }>()
const messages = useMessages()
const labels = computed(() => messages.value.handoffFeedback)
// Der übergebene Text hält auch dann noch den ursprünglichen Absatz,
// wenn die Überarbeitung ihn ersetzt oder entfernt hat.
const reviews = useDocumentReviews({
  get path() {
    return props.path
  },
  get source() {
    return props.base
  }
})
const { notes, locations, failed, loading } = reviews

function targetOf(id: string) {
  const location = locations.value.get(id)
  return location && 'target' in location ? location.target : undefined
}
function jump(id: string) {
  const target = targetOf(id)
  if (target) emit('locate', target.startLine, target.endLine)
}
function overlaps(id: string) {
  const target = targetOf(id)
  const span = props.change?.left
  return !!(target && span && target.startLine <= span.end && target.endLine > span.start)
}
const items = computed(() => {
  const byId = new Map(notes.value.map((item) => [item.note.id, item]))
  return props.references.map(({ id, version }) => {
    const item = byId.get(id)
    return { id, item, changed: !!item && item.version !== version, here: !!item && overlaps(id) }
  })
})
</script>
<template>
  <details open class="handoff-feedback">
    <summary>{{ labels.title }} ({{ items.length }})</summary>
    <p v-if="failed" role="alert">{{ labels.failed }}</p>
    <p v-else-if="loading" role="status">{{ messages.files.history.loading }}</p>
    <ul v-else>
      <li v-for="row in items" :key="row.id" :class="{ relevant: row.here }">
        <strong v-if="row.here">{{ labels.here }}</strong>
        <span v-if="row.changed" class="note-updated">{{ labels.updated }}</span>
        <ReviewCard v-if="row.item" :reviews="reviews" :item="row.item" @jump="jump" />
        <p v-else class="note-missing">{{ labels.missing }} · {{ row.id.slice(0, 8) }}</p>
      </li>
    </ul>
  </details>
</template>
<style scoped>
.handoff-feedback {
  margin-block: 10px;
  border-block: 1px solid var(--line);
  padding-block: 8px;
  overflow-wrap: anywhere;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
ul {
  list-style: none;
  padding: 0;
  max-height: 30vh;
  overflow: auto;
  margin: 8px 0 0;
}
li {
  border-inline-start: 3px solid transparent;
  padding: 6px 6px 0;
}
.relevant {
  border-color: var(--accent);
  background: var(--selected);
}
.note-updated,
.note-missing {
  font-size: var(--text-s);
  color: var(--muted);
}
strong {
  font-size: var(--text-s);
  margin-inline-end: 8px;
}
</style>
