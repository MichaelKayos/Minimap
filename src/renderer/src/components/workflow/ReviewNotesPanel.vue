<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { TicketNotes } from '../../composables/use-ticket-notes'
import { noteGroups } from '../../workflow/ticket-notes'
import ReviewTabHeader from './ReviewTabHeader.vue'
import './review-tab.css'
import ReviewNoteEditor from './ReviewNoteEditor.vue'
import ReviewNoteItem from './ReviewNoteItem.vue'
const props = defineProps<{ model: TicketNotes; path?: string }>()
const t = useMessages()
const words = computed(() => t.value.workflow.ticketNotes)
const groups = computed(() => noteGroups(props.model.notes))
</script>
<template>
  <section class="review-tab review-notes">
    <ReviewTabHeader
      :title="t.workflow.review.notes"
      :add="words.add"
      action="add-note"
      :disabled="!!model.editor"
      @create="model.open({ kind: 'ticket' })"
      ><slot
    /></ReviewTabHeader>
    <ReviewNoteEditor :model="model" />
    <p v-if="model.error && !model.editor" role="alert">
      {{ model.error === 'changed' ? words.conflict : words.error }}
      <button type="button" @click="model.reload()">{{ words.retry }}</button>
    </p>
    <p v-else-if="!groups.length && !model.editor">{{ words.empty }}</p>
    <section v-for="[file, items] in groups" :key="file">
      <h3 v-if="file"><bdi>{{ file }}</bdi></h3>
      <ReviewNoteItem v-for="note in items" :key="note.id" :model="model" :note="note" :path="path" />
    </section>
  </section>
</template>
<style scoped>
h3 {
  font: 600 var(--text-s)/1.5 var(--mono);
  margin: 18px 0 4px;
}
</style>
