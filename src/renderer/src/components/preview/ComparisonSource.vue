<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { DocumentDiff, DocumentChange, DiffSpan } from '../../preview/document-diff'

const props = defineProps<{ diff: DocumentDiff; change: DocumentChange | undefined; line?: number | undefined }>()
const t = useMessages()
const labels = computed(() => t.value.files.comparison)
const size = 60
const left = ref(0)
const right = ref(0)
watch(
  [() => props.change, () => props.line],
  ([change, line]) => {
    left.value = Math.max(0, (line === undefined ? (change?.left.start ?? 0) : line - 1) - 3)
    right.value = Math.max(0, (change?.right.start ?? 0) - 3)
  },
  { immediate: true }
)
function page(step: number) {
  left.value = Math.max(0, Math.min(left.value + step, props.diff.left.length))
  right.value = Math.max(0, Math.min(right.value + step, props.diff.right.length))
}
function rows(lines: string[], offset: number, span: DiffSpan | undefined, tag: 'del' | 'ins') {
  return lines.slice(offset, offset + size).map((text, index) => {
    const at = index + offset
    const changed = span && at >= span.start && at < span.end
    return { line: at + 1, text, tag: changed ? tag : 'span' }
  })
}
const sides = computed(() => [
  {
    label: labels.value.base,
    css: 'comparison-base',
    lines: rows(props.diff.left, left.value, props.change?.left, 'del')
  },
  {
    label: t.value.files.history.current,
    css: 'comparison-current',
    lines: rows(props.diff.right, right.value, props.change?.right, 'ins')
  }
])
</script>
<template>
  <div class="line-controls">
    <button class="button" type="button" :disabled="!left && !right" @click="page(-size)">{{ labels.previous }}</button>
    <button
      class="button"
      type="button"
      :disabled="left + size >= diff.left.length && right + size >= diff.right.length"
      @click="page(size)"
    >
      {{ labels.next }}
    </button>
  </div>
  <div class="comparison-columns">
    <section v-for="side in sides" :key="side.css">
      <strong>{{ side.label }}</strong>
      <pre
        :class="side.css"
        tabindex="0"
      ><component v-for="row in side.lines" :key="row.line" :is="row.tag"><b>{{row.line}}</b>  {{row.text}}</component></pre>
    </section>
  </div>
</template>
<style scoped>
.line-controls {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-block: 12px;
}
.comparison-columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
  gap: 12px;
}
section {
  min-width: 0;
}
pre {
  height: 36vh;
  overflow: auto;
  background: var(--base);
  padding: 10px;
  font: var(--text-s)/1.6 var(--mono);
}
pre > * {
  display: block;
  width: max-content;
  min-width: 100%;
}
pre b {
  display: inline-block;
  min-width: 4ch;
  text-align: end;
  color: var(--muted);
  font-weight: 400;
  user-select: none;
}
del {
  background: color-mix(in srgb, var(--red) 18%, transparent);
}
ins {
  background: color-mix(in srgb, var(--green) 18%, transparent);
}
</style>
