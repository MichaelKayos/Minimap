<script setup lang="ts">
import { computed, h, type VNodeChild } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { DocumentChange, DocumentDiff } from '../../preview/document-diff'
import { proseDiff, type Piece, type WordSide } from '../../preview/prose-diff'

const props = defineProps<{ diff: DocumentDiff; change: DocumentChange }>()
const t = useMessages()
const labels = computed(() => t.value.files.comparison)
const comparison = computed(() => proseDiff(props.diff, props.change))

/** Quelltext wird nur als Textknoten eingesetzt. Nur geprüfte Strukturtags
 * aus prose-diff, keine Attribute aus dem Dokument. */
function render(pieces: Piece[], side: WordSide, tag: 'del' | 'ins'): VNodeChild[] {
  const nodes: VNodeChild[] = []
  for (const piece of pieces) {
    if ('tag' in piece) {
      nodes.push(h(piece.tag, render(piece.children, side, tag)))
      continue
    }
    let start = piece.start
    while (start < piece.end) {
      let end = start + 1
      while (end < piece.end && side.marked[end] === side.marked[start]) end++
      const text = side.words.slice(start, end).join('')
      nodes.push(side.marked[start] ? h(tag, text) : text)
      start = end
    }
  }
  return nodes
}
const Words = ({ side, tag }: { side: WordSide; tag: 'del' | 'ins' }) => h('div', render(side.root, side, tag))
</script>
<template>
  <p v-if="comparison.limited" class="excerpt-hint">{{ labels.limited }}</p>
  <p v-if="comparison.markupOnly">{{ labels.markup }}</p>
  <div class="word-panels">
    <section v-if="change.kind !== 'added'">
      <strong>{{ labels.before }}</strong>
      <Words :side="comparison.left" tag="del" />
    </section>
    <section v-if="change.kind !== 'removed'">
      <strong>{{ labels.after }}</strong>
      <Words :side="comparison.right" tag="ins" />
    </section>
  </div>
</template>
<style scoped>
.word-panels {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
  gap: 12px;
  margin-top: 12px;
  line-height: 1.55;
}
section {
  padding: 12px;
  overflow: auto;
  max-height: 46vh;
  min-width: 0;
  overflow-wrap: anywhere;
  background: var(--base);
}
section > strong {
  color: var(--muted);
  font-size: var(--text-s);
}
section :deep(del) {
  background: color-mix(in srgb, var(--red) 20%, transparent);
}
section :deep(ins) {
  background: color-mix(in srgb, var(--green) 20%, transparent);
}
section :deep(table) {
  border-collapse: collapse;
}
section :deep(:is(td, th)) {
  padding: 5px;
  border: 1px solid var(--line);
  text-align: left;
}
</style>
