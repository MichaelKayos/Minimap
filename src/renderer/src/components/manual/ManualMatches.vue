<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { manualHits, revealHit } from '../../manual/search'
import { highlightMatches } from '../../preview/search-highlights'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ article: HTMLElement; paper: HTMLElement; term: string; jumpOnOpen: boolean }>()
const emit = defineEmits<{ reveal: [] }>()
const t = useMessages()
const hits = computed(() => manualHits(props.article, props.term))
const index = ref(0)
const current = computed(() => hits.value[index.value])
const count = computed(() => t.value.documentFind.count(current.value ? index.value + 1 : 0, hits.value.length, false))

function show() {
  if (!current.value) return
  revealHit(current.value, props.paper)
  emit('reveal')
}
function first() {
  index.value = 0
  show()
}
function step(delta: number) {
  const total = hits.value.length
  if (!total) return false
  index.value = (index.value + delta + total) % total
  show()
  return true
}
watch(hits, first, { immediate: props.jumpOnOpen, flush: 'post' })
watch(
  current,
  (hit, _, cleanup) => {
    if (hit) cleanup(highlightMatches(hits.value, hit, 'manual'))
  },
  { immediate: true, flush: 'post' }
)
defineExpose({ step, first })
</script>
<template>
  <div class="manual-matches">
    <span role="status">{{ count }}</span>
    <button
      type="button"
      :title="t.documentFind.previous"
      :aria-label="t.documentFind.previous"
      :disabled="!current"
      @click="step(-1)"
    >
      <AppIcon class="up" name="down" />
    </button>
    <button
      type="button"
      :title="t.documentFind.next"
      :aria-label="t.documentFind.next"
      :disabled="!current"
      @click="step(1)"
    >
      <AppIcon name="down" />
    </button>
  </div>
</template>
<style scoped>
.manual-matches {
  display: flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
.up {
  transform: rotate(180deg);
}
</style>
<style>
::highlight(manual-matches) {
  background-color: var(--find-match);
  color: var(--find-match-text);
}
::highlight(manual-current) {
  background-color: var(--find-current);
  color: var(--find-current-text);
}
</style>
