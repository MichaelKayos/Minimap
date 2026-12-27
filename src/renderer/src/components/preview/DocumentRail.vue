<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { useDocumentReviews } from '../../composables/use-document-reviews'
import type { OutlineEntry } from '../../preview/document-outline'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import OutlineList from './OutlineList.vue'
import ReviewPanel from './ReviewPanel.vue'

const props = defineProps<{
  wide: boolean
  entries: OutlineEntry[]
  current: number
  reviews: ReturnType<typeof useDocumentReviews>
}>()
const review = defineModel<boolean>('review', { required: true })
const emit = defineEmits<{ close: []; jump: [entry: OutlineEntry]; jumpReview: [id: string] }>()
const t = useMessages()
const labels = computed(() => t.value.reviewNotes.panel)
const title = computed(() => (review.value ? labels.value.title : t.value.files.outline.title))
</script>
<template>
  <component
    :is="props.wide ? 'aside' : ModalDialog"
    :class="props.wide ? 'document-rail' : ['modal-dialog', 'outline-dialog', { 'review-dialog': review }]"
    :aria-label="title"
    :return-focus="!props.wide || undefined"
    @close="emit('close')"
  >
    <header>
      <div role="group" :aria-label="labels.view">
        <button
          type="button"
          class="button quiet show-outline"
          :disabled="!entries.length"
          :aria-pressed="!review"
          @click="review = false"
        >
          {{ t.files.outline.title }}
        </button>
        <button type="button" class="button quiet show-reviews" :aria-pressed="review" @click="review = true">
          {{ labels.title }}
        </button>
      </div>
      <button
        class="button quiet square close-rail"
        type="button"
        :aria-label="review ? labels.close : t.files.outline.close"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <ReviewPanel v-if="review" :reviews="reviews" @jump="emit('jumpReview', $event)" />
    <OutlineList v-else :entries="entries" :current="current" @jump="emit('jump', $event)" />
  </component>
</template>
<style scoped>
.document-rail,
.outline-dialog[open] {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--sidebar);
}
.document-rail {
  flex: none;
  width: clamp(240px, 24%, 320px);
  border-inline-start: 1px solid var(--line);
}
.outline-dialog {
  width: min(360px, calc(100vw - 32px));
  max-height: 80vh;
  padding: 0;
}
header,
header div {
  display: flex;
  align-items: center;
  gap: 3px;
  flex-wrap: wrap;
}
header {
  justify-content: space-between;
  padding: 8px;
  border-bottom: 1px solid var(--line);
}
header div {
  flex: 1;
}
header div .button {
  font-size: var(--text-s);
  padding: 4px 6px;
}
button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}
</style>
