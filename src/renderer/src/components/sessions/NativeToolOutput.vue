<script setup lang="ts">
import { useTemplateRef, watch, nextTick } from 'vue'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ text: string; copied: boolean }>()
defineEmits<{ copy: [text: string] }>()
const messages = useMessages()
const output = useTemplateRef('output')
watch(
  () => props.text,
  () => {
    const el = output.value
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 8)
      void nextTick(() => {
        el.scrollTop = el.scrollHeight
      })
  }
)
</script>
<template>
  <div class="output">
    <pre ref="output" data-find-text tabindex="0">{{ text }}</pre>
    <button class="button quiet small" type="button" @click="$emit('copy', text)">
      {{ copied ? messages.nativeChat.copied : messages.nativeExecution.copy }}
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
