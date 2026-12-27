<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { SelectionDocument } from '../../composables/use-document-selection'
import type { useDocumentReviews } from '../../composables/use-document-reviews'
import { sourceSpans, type DocumentSelection } from '../../preview/document-selection'
import { reviewMarks, groupMarks, highlightReviews, marksAt, type ReviewMark } from '../../preview/review-marks'
import { revealCodeMatch } from '../../preview/code-block'
import SelectionActions from './SelectionActions.vue'
import ReviewForm from './ReviewForm.vue'
import ReviewCard from './ReviewCard.vue'

const props = defineProps<{ doc: SelectionDocument; reviews: ReturnType<typeof useDocumentReviews> }>()
const emit = defineEmits<{
  ask: [selection: DocumentSelection]
  source: [selection: DocumentSelection]
  reveal: [target: Element]
}>()
const { locations, focused, focus, notes } = props.reviews
const messages = useMessages()
const labels = computed(() => messages.value.reviewNotes)
const selection = shallowRef<DocumentSelection>()
const marks = shallowRef<ReviewMark[]>([])
const groups = computed(() => groupMarks(marks.value))
const panel = useTemplateRef<HTMLElement>('panel')
const shown = ref(false)
const item = computed(() => notes.value.find((entry) => entry.note.id === focused.value))
const ids = computed(() => groups.value.find((group) => group.ids.includes(focused.value ?? ''))?.ids ?? [])

function begin(value: DocumentSelection, close: () => void) {
  close()
  shown.value = false
  selection.value = value
}
function show(id: string) {
  selection.value = undefined
  focus(id)
  shown.value = true
}
watch(
  [shown, item],
  () => {
    if (shown.value) panel.value?.focus({ preventScroll: true })
  },
  { flush: 'post' }
)
function next() {
  const at = ids.value.indexOf(focused.value ?? '')
  const id = ids.value[(at + 1) % ids.value.length]
  if (id) show(id)
}

async function jump(id: string) {
  const mark = marks.value.find((entry) => entry.id === id)
  if (!mark) return
  shown.value = false
  focus(id)
  emit('reveal', mark.element)
  revealCodeMatch(mark.element)
  await nextTick()
  mark.element.scrollIntoView({ block: 'center' })
  mark.element.querySelector<HTMLButtonElement>(':scope > .review-pin')?.focus({ preventScroll: true })
}
defineExpose({ jump })

function visit(event: MouseEvent) {
  if (!(event.target instanceof Element) || event.target.closest('button,a,input,select,summary')) return
  if (!window.getSelection()?.isCollapsed) return
  const matches = marksAt(marks.value, event)
  const at = matches.findIndex((entry) => entry.id === focused.value)
  const mark = matches[(at + 1) % matches.length]
  if (mark) show(mark.id)
}

watch(
  [locations, () => props.doc.body, () => props.doc.blocks, () => props.doc.source],
  ([items, body, blocks, source], _, cleanup) => {
    const article = body?.querySelector<HTMLElement>('article[data-profile="file"]')
    marks.value = []
    if (!article || !items.size || !blocks || source === undefined) return
    const refresh = () => {
      marks.value = reviewMarks(sourceSpans(article, source, blocks), items)
    }
    refresh()
    article.addEventListener('table-reordered', refresh)
    article.addEventListener('click', visit)
    cleanup(() => {
      article.removeEventListener('click', visit)
      article.removeEventListener('table-reordered', refresh)
    })
  },
  { immediate: true, flush: 'post' }
)
watch([marks, focused], ([current, id], _, cleanup) => cleanup(highlightReviews(current, id)), { flush: 'post' })
</script>
<template>
  <SelectionActions :doc="doc" @source="emit('source', $event)">
    <template #review="{ selection: chosen, close }">
      <button class="button add-review" type="button" @click="begin(chosen, close)">{{ labels.add }}</button>
      <button
        class="button ask-claude"
        type="button"
        @click="
          emit('ask', chosen);
          close()
        "
      >
        {{ messages.reviewHandoff.ask }}
      </button>
    </template>
  </SelectionActions>
  <ReviewForm
    v-if="selection"
    :selection="selection"
    :source="doc.source"
    :path="doc.path"
    @cancel="selection = undefined"
    @saved="show"
  />
  <Teleport v-for="group in groups" :key="group.ids.join(',')" :to="group.element">
    <button
      class="review-pin"
      type="button"
      :data-count="group.ids.length"
      :aria-label="labels.pin(group.ids.length)"
      :title="labels.pin(group.ids.length)"
      @click.stop="show(group.ids[0]!)"
    ></button>
  </Teleport>
  <aside
    v-if="shown && item"
    ref="panel"
    class="selected-review"
    tabindex="-1"
    :aria-label="labels.body"
    @keydown.esc.stop.prevent="shown = false"
  >
    <div class="review-toolbar">
      <button v-if="ids.length > 1" type="button" class="button next-review" @click="next">{{ labels.next }}</button>
      <button type="button" class="button" @click="shown = false">{{ labels.close }}</button>
    </div>
    <ReviewCard :key="item.note.id" :reviews="reviews" :item="item" @jump="jump" />
  </aside>
</template>
<style scoped>
.selected-review {
  position: absolute;
  inset: auto 10px 10px auto;
  max-height: 55%;
  width: min(360px, calc(100% - 20px));
  overflow: auto;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  z-index: 4;
}
.review-toolbar {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  padding: 8px;
  flex-wrap: wrap;
}
.review-toolbar button,
.add-review {
  font-size: var(--text-s);
  padding: 4px 7px;
  min-height: 28px;
}
.review-pin {
  position: absolute;
  inset-inline-end: -1.3em;
  top: 0;
  width: 1.55em;
  height: 1.55em;
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  background: var(--reader-wash, var(--inset));
  color: var(--reader-link, var(--accent));
  border: 1px solid currentColor;
  border-radius: var(--radius-s);
  font: 600 var(--text-s)/1 var(--sans);
  padding: 0;
}
.review-pin::before {
  content: attr(data-count);
}
</style>
<style>
.markdown-view [data-source-block]:has(> .review-pin) {
  position: relative;
}
.markdown-view .markdown-code:has(> .review-pin) .review-pin {
  inset-inline-end: 2px;
  top: 32px;
}
.markdown-view :is(th, td) > .review-pin {
  inset-inline-end: 0;
}
::highlight(review-quote) {
  background-color: var(--review-quote);
  text-decoration: underline;
}
::highlight(review-active) {
  background-color: var(--review-active);
  text-decoration: underline;
}
</style>
