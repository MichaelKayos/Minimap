<script setup lang="ts">
import { ref, computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
const props = defineProps<{ diff: string }>()
const selected = defineModel<string>({ required: true })
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const candidate = ref('')
function select(event: Event) {
  const field = event.currentTarget
  if (!(field instanceof HTMLTextAreaElement)) return
  const { selectionStart, selectionEnd } = field
  if (selectionStart === selectionEnd) {
    candidate.value = ''
    return
  }
  const line = field.value.slice(0, selectionStart).split('\n').length
  const file =
    field.value
      .slice(0, selectionStart)
      .split('\n')
      .findLast((s) => s.startsWith('+++ ')) ?? ''
  candidate.value = (file + ' · ' + line + '\n' + field.value.slice(selectionStart, selectionEnd)).slice(0, 4000)
}
</script>
<template>
  <details>
    <summary>{{ m.excerpt }}</summary>
    <textarea readonly :value="props.diff" rows="8" :aria-label="m.changes" @select="select" />
    <button type="button" class="button" :disabled="!candidate" @click="selected = candidate">{{ m.quote }}</button>
  </details>
  <div v-if="selected">
    <pre>{{ selected }}</pre>
    <button type="button" class="button quiet" @click="selected = ''">{{ m.cancel }}</button>
  </div>
</template>
<style scoped>
textarea {
  width: 100%;
  font-family: var(--mono);
}
</style>
