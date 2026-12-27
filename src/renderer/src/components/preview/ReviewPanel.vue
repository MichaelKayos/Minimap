<script setup lang="ts">
import { computed, defineAsyncComponent, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { useDocumentReviews } from '../../composables/use-document-reviews'
import { useReviewFilter } from '../../composables/use-review-filter'
import ReviewCard from './ReviewCard.vue'

const ReviewPromptDialog = defineAsyncComponent(() => import('./ReviewPromptDialog.vue'))
const preparing = ref(false)
const props = defineProps<{ reviews: ReturnType<typeof useDocumentReviews> }>()
const emit = defineEmits<{ jump: [id: string] }>()
const { notes, invalid, failed, focused } = props.reviews
const t = useMessages()
const labels = computed(() => t.value.reviewNotes.panel)
const {
  kind,
  status,
  visible,
  eligible,
  selected,
  complete,
  checked,
  toggle,
  toggleAll,
  blocked: busy
} = useReviewFilter(props.reviews)
const list = useTemplateRef('list')
watch(
  focused,
  (id) => {
    if (id)
      list.value?.querySelector<HTMLElement>('[data-review-id="' + id + '"]')?.scrollIntoView({ block: 'nearest' })
  },
  { flush: 'post' }
)
</script>

<template>
  <div class="review-list" ref="list">
    <div class="filters">
      <label
        >{{ t.reviewNotes.kind }}
        <select class="kind-filter" v-model="kind">
          <option value="all">{{ labels.allKinds }}</option>
          <option v-for="(label, key) in t.reviewNotes.kinds" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <label
        >{{ labels.status }}
        <select class="status-filter" v-model="status">
          <option value="all">{{ labels.allStatuses }}</option>
          <option v-for="(label, key) in t.reviewNotes.statuses" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <button type="button" class="button select-open" :disabled="busy || !eligible.length" @click="toggleAll">
        {{ complete ? labels.clear : labels.select }}
      </button>
      <button
        type="button"
        class="button prepare-review"
        aria-haspopup="dialog"
        :disabled="busy || !selected.length || reviews.source.value === undefined"
        @click="preparing = true"
      >
        {{ t.reviewRequest.prepare }}
      </button>
      <span role="status" class="selected-count">{{
        labels.count(visible.length, notes.length, selected.length)
      }}</span>
      <button type="button" class="button quiet" :disabled="busy" @click="reviews.refresh">{{ labels.refresh }}</button>
    </div>
    <ReviewPromptDialog v-if="preparing" :reviews="reviews" :selected="selected" @close="preparing = false" />
    <p v-if="failed" role="alert">{{ labels.failed }}</p>
    <p v-else-if="!visible.length" class="review-empty">{{ notes.length ? labels.noMatch : labels.empty }}</p>
    <p v-if="invalid">{{ labels.invalid(invalid) }}</p>
    <article v-for="item in visible" :key="item.note.id" :class="{ focused: focused === item.note.id }">
      <label v-if="item.note.status === 'open'" class="pick">
        <input
          type="checkbox"
          class="pick-note"
          :checked="checked(item)"
          :disabled="busy"
          :aria-label="labels.pick(item.note.body.slice(0, 100))"
          @change="toggle(item)"
        />
        {{ labels.pickLabel }}
      </label>
      <ReviewCard :reviews="reviews" :item="item" @jump="emit('jump', $event)" />
    </article>
  </div>
</template>

<style scoped>
.review-list {
  overflow: auto;
  min-height: 0;
  font: var(--text-s)/1.5 var(--sans);
  white-space: normal;
}
.filters {
  display: grid;
  gap: 8px;
  padding: 8px 10px;
}
.filters label {
  display: grid;
  gap: 3px;
  min-width: 0;
}
select {
  max-width: 100%;
  min-width: 0;
  width: 100%;
}
button {
  white-space: normal;
  font-size: inherit;
}
.selected-count,
p {
  color: var(--muted);
}
p {
  padding: 8px 10px;
}
article {
  border-top: 1px solid var(--line);
}
article.focused {
  box-shadow: inset 3px 0 var(--accent);
}
.pick {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 10px 10px 0;
  cursor: pointer;
}
</style>
