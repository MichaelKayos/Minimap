<script setup lang="ts">
import { computed, ref, useTemplateRef, watch, nextTick } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { outlineOf, sectionAt, type OutlineEntry } from '../../preview/document-outline'
import { observeDocumentSize } from '../../preview/document-size'

const props = defineProps<{ article: HTMLElement; paper: HTMLElement }>()
const t = useMessages()
const nav = useTemplateRef('nav')
const open = ref(false)
const compact = ref(false)
const active = ref(-1)
// Die flache Liste im Handbuch hat keine Faltknöpfe. Der Titel gehört nur zum Artikel.
const entries = computed(() =>
  outlineOf(props.article).filter((entry) => !entry.element.hasAttribute('data-document-title'))
)

function update() {
  const { paper } = props
  const end = paper.scrollHeight - paper.clientHeight
  const top = paper.getBoundingClientRect().top + 24
  const first = entries.value[0]
  if (end > 0 && paper.scrollTop >= end - 1) active.value = entries.value.length - 1
  else active.value = first && first.element.getBoundingClientRect().top <= top ? sectionAt(entries.value, top) : -1
}

function measure() {
  const width = props.paper.parentElement?.clientWidth ?? props.paper.clientWidth
  compact.value = entries.value.length > 0 && width < 786
  if (!compact.value) open.value = false
  update()
}

watch(
  () => props.article,
  (article, _, cleanup) => {
    const { paper } = props
    open.value = false
    measure()
    const stop = observeDocumentSize(measure, article, paper, paper.parentElement ?? paper)
    paper.addEventListener('scroll', update, { passive: true })
    cleanup(() => {
      stop()
      paper.removeEventListener('scroll', update)
    })
  },
  { immediate: true }
)

function jump(entry: OutlineEntry) {
  const { paper } = props
  const offset = entry.element.getBoundingClientRect().top - paper.getBoundingClientRect().top
  paper.scrollTop = Math.max(0, Math.min(paper.scrollTop + offset, paper.scrollHeight - paper.clientHeight))
  open.value = false
  paper.focus({ preventScroll: true })
  update()
}

function toggle() {
  measure()
  open.value = !open.value
  if (open.value) nextTick(() => nav.value?.querySelector<HTMLButtonElement>('button')?.focus())
}
function close() {
  open.value = false
  props.paper.focus({ preventScroll: true })
}
defineExpose({ open, compact, toggle, measure, update })
</script>
<template>
  <nav
    v-if="entries.length"
    ref="nav"
    v-show="!compact || open"
    class="outline"
    :class="{ revealed: compact }"
    :aria-label="t.manual.toc"
    @keydown.esc.stop="close"
  >
    <strong>{{ t.manual.toc }}</strong>
    <button
      v-for="(entry, i) in entries"
      :key="entry.id"
      type="button"
      :lang="article.lang"
      :style="{ paddingInlineStart: 8 + Math.max(0, entry.level - 2) * 14 + 'px' }"
      :aria-current="active === i ? 'location' : undefined"
      @click="jump(entry)"
    >
      {{ entry.title }}
    </button>
  </nav>
</template>
<style scoped>
.outline {
  width: 190px;
  overflow: auto;
  min-height: 0;
  padding: 32px 16px 48px 6px;
  color: var(--muted);
}
.outline strong {
  display: block;
  color: var(--text);
  margin: 0 8px 10px;
}
.outline button {
  display: block;
  width: 100%;
  text-align: start;
  font: inherit;
  line-height: 1.45;
  overflow-wrap: anywhere;
  cursor: pointer;
  background: none;
  color: inherit;
  border: 0;
  border-radius: var(--radius-m);
  padding: 6px 8px;
}
.outline button:hover {
  color: var(--text);
  background: var(--hover);
}
.outline button[aria-current] {
  background: var(--selected);
  color: var(--text);
}
.outline.revealed {
  position: absolute;
  right: 0;
  top: 46px;
  bottom: 0;
  background: var(--sidebar);
  border-left: 1px solid var(--line);
  z-index: 2;
  max-width: 90%;
}
</style>
