<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { documentDiff } from '../../preview/document-diff'
import ComparisonSource from './ComparisonSource.vue'
import ComparisonProse from './ComparisonProse.vue'

const props = defineProps<{ base: string; current: string }>()
const t = useMessages()
const labels = computed(() => t.value.files.comparison)
const words = ref(false)
const index = ref(0)
const line = ref<number>()
const diff = computed(() => documentDiff(props.base, props.current))
const count = computed(() => diff.value.changes.length)
const active = computed(() => diff.value.changes[index.value])
watch(count, (n) => {
  index.value = Math.max(0, Math.min(index.value, n - 1))
})
function locate(start: number, end: number) {
  const found = diff.value.changes.findIndex(({ left }) => start <= left.end && end > left.start)
  if (found >= 0) index.value = found
  else words.value = false
  line.value = start
}
function move(step: number) {
  line.value = undefined
  index.value = (index.value + step + count.value) % count.value
}
</script>
<template>
  <div v-if="active" class="difference-tools">
    <div role="group" :aria-label="labels.mode">
      <button type="button" class="button show-words" :aria-pressed="words" @click="words = true">
        {{ labels.words }}
      </button>
      <button type="button" class="button show-source" :aria-pressed="!words" @click="words = false">
        {{ labels.source }}
      </button>
    </div>
    <div>
      <button type="button" class="button previous-difference" @click="move(-1)">{{ labels.previousChange }}</button>
      <span class="diff-count" role="status"
        >{{ labels.number(index + 1, count) }} · {{ labels.kinds[active.kind] }}</span
      >
      <button type="button" class="button next-difference" @click="move(1)">{{ labels.nextChange }}</button>
    </div>
  </div>
  <p v-else role="status">{{ t.files.history.identical }}</p>
  <slot name="review" :diff="diff" :change="active" :locate="locate" />
  <ComparisonProse v-if="active && words" :change="active" :diff="diff" :key="'words-' + index" />
  <ComparisonSource v-else :line="line" :change="active" :diff="diff" :key="'source-' + index" />
</template>
<style scoped>
.difference-tools,
.difference-tools div {
  display: flex;
  gap: 6px;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
}
.difference-tools [aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}
.diff-count {
  font-variant-numeric: tabular-nums;
}
</style>
