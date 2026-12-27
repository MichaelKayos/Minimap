<script setup lang="ts">
import { computed, ref, onMounted, useTemplateRef } from 'vue'
import type { ChangeFile } from '../../../../shared/sessions/native-changes'
import { useMessages } from '../../composables/use-i18n'
import { excerpt, type LinePick, type ReviewComment } from '../../sessions/native-changes'
const props = defineProps<{ file: ChangeFile; point: LinePick; disabled: boolean }>()
const emit = defineEmits<{ add: [comment: ReviewComment]; cancel: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChanges)
const field = useTemplateRef('field')
const to = ref(props.point.line)
const text = ref('')
const count = computed(() => {
  const source = props.file[props.point.side]
  return source?.split('\n').length ?? 0
})
const quote = computed(() => (to.value <= count.value ? excerpt(props.file, props.point, to.value) : undefined))
const allowed = computed(() => !props.disabled && !!text.value.trim() && quote.value !== undefined)
function add() {
  if (!allowed.value || quote.value === undefined) return
  const { entry, version } = props.file
  emit('add', { entry, version, ...props.point, to: to.value, quote: quote.value, text: text.value.trim() })
}
onMounted(() => field.value?.focus())
</script>
<template>
  <form class="editor" @submit.prevent="add">
    <div class="range">
      <strong><bdi>{{ file.entry }}</bdi> · {{ t[point.side] }} · {{ point.line }}</strong>
      <label>{{ t.through }} <input type="number" v-model.number="to" :min="point.line" :max="count" required /></label>
    </div>
    <p v-if="quote === undefined" role="alert">{{ t.tooLong }}</p>
    <pre v-else>{{ quote }}</pre>
    <textarea ref="field" rows="2" maxlength="4096" :placeholder="t.remark" :aria-label="t.remark" v-model="text" />
    <div class="row">
      <button type="button" class="button quiet" @click="emit('cancel')">{{ t.cancel }}</button>
      <button type="submit" class="button primary" :disabled="!allowed">{{ t.add }}</button>
    </div>
  </form>
</template>
<style scoped>
.editor {
  padding: 10px 16px;
  max-height: 40vh;
  overflow: auto;
  border-top: 1px solid var(--line);
}
.range,
.row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  font-size: var(--text-m);
}
strong {
  overflow-wrap: anywhere;
}
.row {
  justify-content: flex-end;
  margin-top: 8px;
}
input {
  width: 7ch;
}
textarea {
  width: 100%;
  display: block;
  box-sizing: border-box;
  resize: vertical;
}
pre {
  white-space: pre-wrap;
  margin: 6px 0;
  overflow-wrap: anywhere;
  max-height: 4em;
  overflow: auto;
  color: var(--muted);
  font: var(--text-s)/1.4 var(--mono);
}
</style>
