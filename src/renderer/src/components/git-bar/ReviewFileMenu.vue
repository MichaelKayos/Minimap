<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { ReviewFile } from '../../git-bar/review-files'
import type { FileAcceptance } from '../../composables/use-file-acceptance'

import type { ReviewPosition } from '../../../../shared/git/file-review'
const props = defineProps<{ found: ReviewFile[]; at: number; review: FileAcceptance | undefined }>()
const emit = defineEmits<{ choose: [at: number] }>()
const query = defineModel<string>('query', { required: true })
const filter = defineModel<ReviewPosition['filter']>('filter', { required: true })
const group = defineModel<ReviewPosition['group']>('group', { required: true })
const t = useMessages()
const words = computed(() => t.value.gitBar.review)

const labels = computed(() => t.value.environment.worktree.details)
function heading(file: ReviewFile, i: number) {
  if (!props.review || group.value !== 'criterion') return ''
  const previous = props.found[i - 1]
  if (previous && props.review.group(previous) === props.review.group(file)) return ''
  return props.review.heading(file) ?? words.value.other
}
</script>
<template>
  <div v-if="review" class="filters">
    <strong role="status">{{ words.accepted(review.progress.accepted, review.progress.total) }}</strong>
    <input
      v-model="query"
      type="search"
      maxlength="500"
      :aria-label="words.filter"
      :placeholder="words.filter"
      @keydown.esc.stop.prevent="query = ''"
    />
    <select v-model="filter" class="status-filter" :aria-label="words.filter">
      <option value="all">{{ words.all }}</option>
      <option value="open">{{ words.pending }}</option>
      <option value="changed">{{ words.changed }}</option>
    </select>
    <select v-model="group" class="group-by" :aria-label="words.group">
      <option value="file">{{ words.byFile }}</option>
      <option value="criterion">{{ words.byCriterion }}</option>
    </select>
    <span role="status">{{ found.length ? words.hits(found.length) : words.empty }}</span>
  </div>
  <template v-for="(file, i) in found" :key="file.source + file.path">
    <strong v-if="heading(file, i)" class="requirement">{{ heading(file, i) }}</strong>
    <button type="button" :aria-current="i === at" @click="emit('choose', i)">
      <bdi>{{ file.path }}</bdi>
      <small>{{ file.source === 'open' ? labels.uncommitted : labels.files }}</small>
      <small v-if="review && review.status(file) !== 'open'">{{
        review.status(file) === 'accepted' ? words.undo : words.changed
      }}</small>
    </button>
  </template>
</template>
<style scoped>
.filters {
  display: grid;
  gap: 6px;
  padding: 6px;
  font-size: var(--text-s);
}
.filters input,
.filters select {
  box-sizing: border-box;
  min-width: 0;
  width: 100%;
  font: inherit;
  color: var(--text);
  background: var(--base);
  padding: 5px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}
.filters span {
  color: var(--muted);
}
.requirement {
  display: block;
  font-size: var(--text-s);
  padding: 8px;
  overflow-wrap: anywhere;
}

.files button {
  display: grid;
  text-align: left;
  gap: 3px;
  width: 100%;
  font: var(--text-s)/1.4 var(--mono);
  overflow-wrap: anywhere;
}
.files small {
  font: var(--text-s)/1.3 var(--sans);
  color: var(--hidden);
}
</style>
