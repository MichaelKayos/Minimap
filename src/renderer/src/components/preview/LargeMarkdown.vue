<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useRenderedPreview } from '../../composables/use-rendered-preview'
import type { MarkdownContext } from '../../preview/markdown-profile'
import type { LineTarget } from '../../preview/line-target'
import { pagedTarget } from '../../preview/paged-target'
import MarkdownView from './MarkdownView.vue'

const props = defineProps<{ context: MarkdownContext; text: string; mode: 'deferred' | 'large'; truncated: boolean }>()
const t = useMessages()
const labels = computed(() => t.value.files.preview)
const page = ref(0)
const query = ref('')
const hit = ref<number>()
const destination = ref<{ start: number; end: number }>()
const missing = ref('')
const mark = useTemplateRef('mark')
const body = useTemplateRef('body')

// Auch eine einzige sehr lange Zeile darf den DOM nicht mit der ganzen Datei füllen.
const span = 64 * 1024
const count = computed(() => Math.ceil(props.text.length / span))
function boundary(index: number): number {
  const offset = index * span
  // UTF-16-Paare und CRLF zusammenlassen.
  const unit = props.text.charCodeAt(offset)
  const split = (unit >= 0xdc00 && unit <= 0xdfff) || (unit === 10 && props.text[offset - 1] === '\r')
  return split ? offset - 1 : offset
}

const start = computed(() => boundary(page.value))
const end = computed(() => boundary(page.value + 1))
const section = computed(() => props.text.slice(start.value, end.value))
const requested = ref<string>()
const { html, pending } = useRenderedPreview(
  requested,
  ref(true),
  '',
  props.context.profile === 'file' ? 'file' : 'ticket'
)
const matchText = computed(() => {
  const offset = destination.value?.start ?? hit.value
  if (offset === undefined || offset < 0) return undefined
  return {
    before: props.text.slice(start.value, offset),
    marked: destination.value ? props.text.slice(offset, Math.min(destination.value.end, end.value)) : query.value,
    after: props.text.slice(destination.value?.end ?? offset + query.value.length, end.value)
  }
})

watch(query, () => {
  hit.value = undefined
})

function move(index: number): void {
  missing.value = ''
  destination.value = undefined
  requested.value = undefined
  hit.value = undefined
  page.value = index
  if (body.value) body.value.scrollTop = 0
}

function showOffset(offset: number) {
  const index = Math.floor(offset / span)
  move(Math.min(count.value - 1, offset >= boundary(index + 1) ? index + 1 : index))
}
function jump(target: LineTarget) {
  const range = pagedTarget(props.text, target)
  if (!range) {
    const labels = t.value.files.markdown
    missing.value = props.truncated ? labels.limitedTarget : target.heading ? labels.missingHeading : labels.missingLine
    return
  }
  showOffset(range.start)
  destination.value = range
  void nextTick(() => mark.value?.scrollIntoView({ block: 'center' }))
}
defineExpose({ jump })

async function find(): Promise<void> {
  if (!query.value) return
  const from = hit.value === undefined ? 0 : hit.value + 1
  const next = props.text.indexOf(query.value, from)
  const match = next < 0 && from > 0 ? props.text.indexOf(query.value) : next
  destination.value = undefined
  missing.value = ''
  if (match >= 0) showOffset(match)
  hit.value = match
  await nextTick()
  mark.value?.scrollIntoView({ block: 'center' })
}
</script>

<template>
  <section class="large-markdown">
    <form class="tools" @submit.prevent="find">
      <strong>{{ truncated ? labels.limitedMarkdown : labels.readOnlyMarkdown }}</strong>
      <button type="button" class="button" :disabled="page === 0" @click="move(page - 1)">
        {{ labels.previousPart }}
      </button>
      <span role="status">{{ labels.partNumber(page + 1, count) }}</span>
      <button type="button" class="button" :disabled="page + 1 >= count" @click="move(page + 1)">
        {{ labels.nextPart }}
      </button>
      <button
        v-if="mode === 'deferred'"
        type="button"
        class="button render"
        @click="requested ? move(page) : (requested = section)"
      >
        {{ requested ? labels.source : labels.renderPart }}
      </button>
      <input
        v-model="query"
        type="search"
        maxlength="1024"
        :aria-label="labels.searchMarkdown"
        :placeholder="labels.searchMarkdown"
      />
      <button type="submit" class="button" :disabled="!query">{{ labels.nextMatch }}</button>
      <span v-if="hit === -1" role="status">{{ labels.noMatch }}</span>
      <span v-if="missing" role="alert">{{ missing }}</span>
      <span v-if="pending" role="status">{{ labels.rendering }}</span>
    </form>
    <div ref="body" class="part" tabindex="0">
      <MarkdownView v-if="requested && html !== undefined" :html="html" :context="context" />
      <pre
        v-else-if="
          matchText
        ">{{ matchText.before }}<mark ref="mark">{{ matchText.marked }}</mark>{{ matchText.after }}</pre>
      <pre v-else>{{ section }}</pre>
    </div>
  </section>
</template>

<style scoped>
.large-markdown {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  overflow: auto;
  max-height: 40%;
  color: var(--muted);
}
.tools input {
  min-width: 0;
  max-width: 100%;
}
.part {
  flex: 1;
  overflow: auto;
  padding: 12px 20px;
}
mark:empty {
  display: inline-block;
  vertical-align: text-bottom;
  width: 2px;
  height: 1em;
}
pre {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-family: var(--mono);
}
</style>
