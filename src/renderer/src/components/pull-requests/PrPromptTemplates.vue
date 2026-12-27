<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { useMessages } from '../../composables/use-i18n'
import { fillPrPrompt } from '../../work-contexts/pr-draft'
const props = defineProps<{ pr: PullRequest }>()
const emit = defineEmits<{ insert: [text: string] }>()
const messages = useMessages()
const words = computed(() => messages.value.workContexts.prDraft)
const selectedNotes = ref<number[]>([])
function template(event: Event) {
  const control = event.currentTarget
  if (!(control instanceof HTMLSelectElement)) return
  const notes = props.pr.notes.filter((_, index) => selectedNotes.value.includes(index))
  emit(
    'insert',
    fillPrPrompt(
      control.value,
      props.pr,
      notes.map((n) => n.text)
    )
  )
  control.value = ''
}
</script>
<template>
  <details v-if="pr.notes.length">
    <summary>{{ words.notes }} · {{ selectedNotes.length }}</summary>
    <label v-for="(note, index) in pr.notes" :key="index"
      ><input type="checkbox" v-model="selectedNotes" :value="index" /> {{ note.text }}</label
    >
  </details>
  <select :aria-label="words.template" @change="template">
    <option value="">{{ words.template }}</option>
    <option v-for="item in words.templates" :key="item.title" :value="item.text">{{ item.title }}</option>
  </select>
</template>
<style scoped>
label {
  display: block;
  overflow-wrap: anywhere;
}
summary {
  cursor: pointer;
  color: var(--muted);
}
select {
  max-width: 100%;
}
</style>
