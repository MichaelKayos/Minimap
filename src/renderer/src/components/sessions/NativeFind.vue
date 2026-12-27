<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import {
  conversationMatches,
  findIndexAfter,
  findLabel,
  findStep,
  highlightMatch,
  matchRange,
  revealMatch
} from '../../sessions/native-find'
import AppIcon from '../ui/AppIcon.vue'
import { useNativeReadingStore } from '../../stores/native-reading'
import type { NativeRow } from '../../sessions/native-timeline'

const props = defineProps<{
  history: HTMLElement | null
  /** Der Verlauf, dessen Zeilen durchsucht werden: Eine neue oder gewachsene Zeile sucht neu. */
  rows: readonly NativeRow[]
  count: number
  /** Suchtext und Treffer gehören zu dieser Session und kommen beim nächsten Öffnen wieder (native-agent-sessions/53). */
  sessionId?: string
}>()
const emit = defineEmits<{ close: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const input = useTemplateRef('input')
const query = ref('')
const index = ref(0)
const total = ref(0)
const label = computed(() => findLabel(index.value, total.value, t.value.noMatches))
let matches: ReturnType<typeof conversationMatches> = []
const revision = ref(0)
function focus() {
  input.value?.select()
  input.value?.focus()
}
const readings = useNativeReadingStore()
const saved = props.sessionId ? readings.of(props.sessionId).find : undefined
let savedIndex = saved?.index
onMounted(() => {
  if (saved?.query) query.value = saved.query
  void nextTick(focus)
})
defineExpose({ focus })
function step(direction: number) {
  index.value = findStep(index.value, direction, total.value)
}
function enter(event: KeyboardEvent) {
  if (!event.isComposing) step(event.shiftKey ? -1 : 1)
}
watch(
  [query, () => [...props.rows], () => props.count, t],
  ([value], [old]) => {
    matches = props.history ? conversationMatches(props.history, value) : []
    total.value = matches.length
    index.value = findIndexAfter(index.value, total.value, value !== old)
    if (savedIndex !== undefined && savedIndex < total.value) index.value = savedIndex
    savedIndex = undefined
    revision.value++
  },
  { flush: 'post' }
)
watch([query, index], ([value, current]) => {
  if (props.sessionId) readings.keep(props.sessionId, { find: { query: value, index: current } })
})
watch(
  [revision, index],
  ([, current], [, previous], cleanup) => {
    const match = matches[current]
    if (!match || !props.history) return
    const range = matchRange(match)
    if (!range) return
    cleanup(highlightMatch(range, match.block))
    if (current !== previous || input.value === document.activeElement) revealMatch(props.history, range, match.block)
  },
  { flush: 'post' }
)
</script>
<template>
  <div class="find" role="search" :aria-label="t.find" @keydown.esc.stop.prevent="emit('close')">
    <input
      ref="input"
      v-model="query"
      type="search"
      :aria-label="t.find"
      :placeholder="t.find"
      @keydown.enter.prevent.stop="enter"
    />
    <span role="status">{{ query ? label : '' }}</span>
    <button
      class="button quiet square"
      type="button"
      :disabled="!total"
      :aria-label="t.previousMatch"
      :title="t.previousMatch"
      @click="step(-1)"
    >
      <AppIcon name="left" />
    </button>
    <button
      class="button quiet square"
      type="button"
      :disabled="!total"
      :aria-label="t.nextMatch"
      :title="t.nextMatch"
      @click="step(1)"
    >
      <AppIcon name="right" />
    </button>
    <button
      class="button quiet square"
      type="button"
      :aria-label="t.closeFind"
      :title="t.closeFind"
      @click="emit('close')"
    >
      <AppIcon name="close" />
    </button>
  </div>
</template>
<style scoped>
.find {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  justify-content: flex-end;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
  font-size: var(--text-m);
}
input {
  flex: 1;
  min-width: 0;
  max-width: 32ch;
}
span {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
