<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useFollowEnd } from '../../composables/use-follow-end'
import { useMessages } from '../../composables/use-i18n'
import { selectionInside } from '../../sessions/native-reading'
const props = defineProps<{ text: string; copied: boolean; label?: string }>()
defineEmits<{ copy: [text: string] }>()
const messages = useMessages()
const output = useTemplateRef('output')
// Dieselbe Logik wie im Verlauf: unten lesen folgt, hochrollen und eine Textauswahl halten an.
const { scroll } = useFollowEnd(
  output,
  () => typeof document !== 'undefined' && !!output.value && selectionInside(document.getSelection(), output.value),
  [() => props.text]
)
</script>
<template>
  <div class="output">
    <pre ref="output" data-find-text tabindex="0" @scroll="scroll">{{ text }}</pre>
    <button class="button quiet small" type="button" @click="$emit('copy', text)">
      {{ copied ? messages.nativeChat.copied : (label ?? messages.nativeExecution.copy) }}
    </button>
  </div>
</template>
<style scoped>
.output {
  background: var(--inset);
  border-radius: var(--radius-m);
  margin: 6px 0;
}
pre {
  margin: 0;
  user-select: text;
  overflow: auto;
  max-height: 14rem;
  padding: 10px 12px;
  font-family: var(--mono);
  color: var(--text);
  outline-offset: -2px;
}
.button {
  margin: 0 0 4px 4px;
}
</style>
