<script setup lang="ts">
import { accept, discuss } from '../../studio-assistants/interview'
import { computed } from 'vue'
import type { Interview, InterviewKey, InterviewNote } from '../../../../shared/contract/interviews'
import AppIcon from '../ui/AppIcon.vue'
import { useMessages } from '../../composables/use-i18n'
import { useInterviewsStore } from '../../stores/studio-assistants/interviews'
const store = useInterviewsStore()
const messages = useMessages()
const w = computed(() => messages.value.studioAssistants.interview)
const props = defineProps<{ talk: Interview; field: InterviewKey; showNotes: boolean }>()
const emit = defineEmits<{ hide: [note: InterviewNote]; edit: [] }>()
const notes = computed(() =>
  props.talk.notes.filter((n) => !n.hidden && (props.talk.values[n.key] ? n.key : 'idea') === props.field)
)
function blocked(note: InterviewNote) {
  const { deep, suggestion, queued } = props.talk
  return !!deep || !!suggestion || (!!queued && queued.question !== note.question)
}
function action(note: InterviewNote) {
  const { queued, unsent, pending } = props.talk
  if (queued?.question === note.question) return w.value.unqueue
  return unsent.trim() || pending ? w.value.queue : w.value.deepen
}
function preview(text: string) {
  const words = text.trim().split(/\s+/)
  return words.slice(0, 5).join(' ') + (words.length > 5 ? '…' : '')
}
function follow(note: InterviewNote) {
  discuss(props.talk, note)
  void store.persist()
}
function finish(yes: boolean) {
  const talk = props.talk
  if (yes) accept(talk)
  else talk.suggestion = null
  void store.persist()
}
</script>
<template>
  <template v-if="showNotes">
    <details v-for="note in notes" :key="note.text">
      <summary>
        <span>{{ w.kind[note.kind] }}</span><span>{{ preview(note.text) }}</span><AppIcon name="down" />
      </summary>
      <p>{{ note.text }}</p>
      <button type="button" class="button quiet" :disabled="blocked(note)" @click="follow(note)">
        {{ action(note) }}
      </button>
      <button type="button" class="button quiet" @click="emit('hide', note)">{{ w.hide }}</button>
    </details>
  </template>
  <details v-if="talk.suggestion?.key === field">
    <summary>
      <span>{{ w.proposal }} · {{ w.field[field] }}</span><span>{{ preview(talk.suggestion.text) }}</span
      ><AppIcon name="down" />
    </summary>
    <p>{{ talk.suggestion.text }}</p>
    <button type="button" class="button quiet" @click="emit('edit')">{{ w.edit }}</button>
    <button type="button" class="button" @click="finish(true)">{{ w.accept }}</button>
    <button type="button" class="button quiet" @click="finish(false)">{{ w.reject }}</button>
  </details>
</template>
<style scoped>
details {
  margin: 12px 0;
}
summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  cursor: pointer;
}
summary span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
summary span:first-child {
  color: var(--accent);
  font-size: var(--text-s);
}
summary svg {
  grid-column: 2;
  grid-row: 1/3;
}
details summary svg {
  transform: rotate(-90deg);
}
details[open] svg {
  transform: rotate(0);
}
p {
  white-space: pre-wrap;
  margin: 6px 0;
}
</style>
