<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import type { NativeReview } from '../../../../shared/sessions/native-review'
import type { NativeDraft } from '../../../../shared/contract/native'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useDomEvent } from '../../composables/use-dom-event'
import { lineCount } from '../../preview/line-count'
import { CODE_LINE_HEIGHT, CODE_PADDING_TOP, lineTop } from '../../preview/line-target'
import { useNativeReviews } from '../../stores/native-reviews'
import FilePreviewCode from '../preview/FilePreviewCode.vue'

const props = defineProps<{ sessionId: SessionId; sequence: number }>()
const emit = defineEmits<{
  close: []
  reference: [input: Extract<NativeDraft['references'][number], { kind: 'review-line' }>]
}>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat.review)
const review = shallowRef<NativeReview>()
const side = ref<'source' | 'diff' | 'patch'>('source')
const line = ref(1)
const loading = ref(false)
const failed = ref(false)
const store = useNativeReviews()
const text = computed(() => review.value?.[side.value])
const key = computed(() => JSON.stringify([props.sessionId, review.value?.entry, side.value]))
const revision = computed(() =>
  JSON.stringify([review.value?.version, side.value === 'diff' ? review.value?.base : null])
)
const check = computed(() => store.checked.get(key.value))
const stale = computed(() => !!check.value && check.value !== revision.value)
const marked = computed(() => check.value === revision.value)
const markLabel = computed(() => (marked.value ? t.value.checked : t.value.mark))
const emptyLabel = computed(() => (side.value === 'diff' ? t.value.unchanged : t.value.empty))
const initialLoad = computed(() => loading.value && !review.value)
const canReview = computed(
  () => !failed.value && text.value != null && side.value !== 'patch' && !!review.value?.version
)
const count = computed(() => lineCount(text.value ?? ''))
const validLine = computed(() => Number.isInteger(line.value) && line.value >= 1 && line.value <= count.value)
const highlight = computed(() =>
  canReview.value && validLine.value ? { '--selected-top': lineTop(line.value) + 'px' } : undefined
)
const basis = computed(() => {
  const data = review.value
  if (!data) return ''
  const labels = t.value
  if (side.value === 'patch') return data.partial ? labels.partial : labels.patchBasis
  if (side.value === 'diff') return [labels.base, data.base, '·', labels.scope].join(' ')
  return [labels[data.state], data.version ?? '', data.base ? '' : labels.noBase].join(' ').trim()
})
const modes = computed(() =>
  (['source', 'diff', 'patch'] as const).map((mode) => ({
    mode,
    disabled: mode !== 'source' && review.value?.[mode] === null
  }))
)
const scroll = useTemplateRef('scroll')
const back = useTemplateRef('back')
const selected = computed(() => {
  if (!text.value || !validLine.value) return undefined
  const value = text.value.split('\n')[line.value - 1]
  if (value !== undefined && value.length <= 4096) return value
  return undefined
})
async function refresh() {
  if (loading.value) return
  loading.value = true
  try {
    const result = await api.native.review({ sessionId: props.sessionId, sequence: props.sequence })
    failed.value = 'reason' in result
    if ('value' in result) {
      review.value = result.value
      if (result.value[side.value] === null) side.value = 'source'
    }
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
const reviewHints = computed(() => {
  const hints: string[] = []
  if (stale.value) hints.push(t.value.stale)
  if (validLine.value && selected.value === undefined) hints.push(t.value.longLine)
  return hints
})
const canReference = computed(() => !loading.value && selected.value !== undefined)
function select() {
  if (!scroll.value || !validLine.value) return
  scroll.value.scrollTop = Math.max(0, lineTop(line.value) - scroll.value.clientHeight / 4)
}
function pickLine(event: MouseEvent) {
  const pane = scroll.value
  if (!pane || !canReview.value || window.getSelection()?.isCollapsed === false) return
  const y = event.clientY - pane.getBoundingClientRect().top - pane.clientTop + pane.scrollTop
  const number = Math.floor((y - CODE_PADDING_TOP) / CODE_LINE_HEIGHT) + 1
  if (number >= 1 && number <= count.value) line.value = number
}
function toggleCheck() {
  if (marked.value) store.checked.delete(key.value)
  else store.checked.set(key.value, revision.value)
}
function reference() {
  const data = review.value
  if (!data?.version || side.value === 'patch' || selected.value === undefined) return
  emit('reference', {
    kind: 'review-line',
    entry: data.entry,
    version: data.version,
    line: line.value,
    side: side.value,
    text: selected.value,
    sequence: props.sequence
  })
}
watch(side, async () => {
  line.value = 1
  await nextTick()
  scroll.value?.scrollTo(0, 0)
})
onMounted(() => {
  back.value?.focus()
  void refresh()
})
// Auch in WebKit muss Escape nach einem Klick noch die Prüfung erreichen.
function focusReviewButton(event: MouseEvent) {
  if (event.target instanceof HTMLButtonElement) event.target.focus()
}
useDomEvent('window', 'focus', () => void refresh())
</script>

<template>
  <aside class="review" :aria-label="t.title" @click.capture="focusReviewButton" @keydown.esc.stop="emit('close')">
    <div class="bar">
      <button ref="back" class="button" type="button" @click="emit('close')">{{ t.back }}</button>
      <strong>{{ review?.entry }}</strong>
      <button class="button refresh" type="button" :disabled="loading" @click="refresh">{{ t.refresh }}</button>
    </div>
    <p v-if="initialLoad" role="status">{{ t.loading }}</p>
    <p v-else-if="failed" role="alert">{{ t.unavailable }}</p>
    <template v-else-if="review">
      <p>{{ review.cwd }}</p>
      <div class="bar">
        <button
          v-for="{ mode, disabled } in modes"
          :key="mode"
          type="button"
          :class="['button', mode]"
          :aria-pressed="side === mode"
          :disabled="disabled"
          @click="side = mode"
        >
          {{ t[mode] }}
        </button>
      </div>
      <p>{{ basis }}</p>
      <p v-if="text === ''" role="status">{{ emptyLabel }}</p>
      <div v-else-if="text" ref="scroll" class="scroll" tabindex="0" @click="pickLine">
        <FilePreviewCode
          :class="{ highlighted: !!highlight }"
          :style="highlight"
          :text="text"
          :html="undefined"
          :editable="false"
        />
      </div>
    </template>
    <div v-if="canReview" class="bar">
      <template v-if="count">
        <label
          >{{ t.line }}
          <input
            v-model.number="line"
            type="number"
            min="1"
            :max="count"
            :aria-invalid="!validLine"
            @change="select"
            @keydown.enter.prevent="select"
        /></label>
        <button class="button reference" type="button" :disabled="!canReference" @click="reference">
          {{ t.reference }}
        </button>
      </template>
      <button class="button mark" type="button" :aria-pressed="marked" :disabled="loading" @click="toggleCheck">
        {{ markLabel }}
      </button>
      <span v-for="hint in reviewHints" :key="hint" role="status">{{ hint }}</span>
    </div>
  </aside>
</template>

<style scoped>
.review {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  gap: 10px;
  padding: 12px;
  background: var(--surface);
  border-left: 1px solid var(--line);
  overflow: auto;
  font-size: var(--text-m);
}
.bar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
strong {
  flex: 1;
  overflow-wrap: anywhere;
  min-width: 8ch;
}
p {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
  user-select: text;
}
.button[aria-pressed='true'] {
  background: var(--selected);
  color: var(--accent);
  border-color: var(--line-accent);
}
.scroll {
  flex: 1;
  min-height: 6rem;
  overflow: auto;
  background: var(--base);
  user-select: text;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
.scroll :deep(.numbered) {
  position: relative;
  display: flex;
  width: max-content;
  min-width: 100%;
  min-height: 100%;
}
.scroll :deep(.highlighted::after) {
  content: '';
  position: absolute;
  inset: var(--selected-top) 0 auto;
  height: var(--code-line);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  pointer-events: none;
}
input {
  width: 7ch;
}
</style>
