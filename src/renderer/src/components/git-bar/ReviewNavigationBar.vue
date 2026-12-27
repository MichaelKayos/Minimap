<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { ReviewFile } from '../../git-bar/review-files'
import type { FileAcceptance } from '../../composables/use-file-acceptance'

const props = defineProps<{
  current: ReviewFile
  total: number
  at: number
  visible: boolean | undefined
  showFile: boolean
  stamp: string | undefined
  next: ReviewFile | undefined
  review: FileAcceptance | undefined
}>()
const emit = defineEmits<{ choose: [target: number | ReviewFile]; toggle: [] }>()
const fileMode = defineModel<boolean>('fileMode', { required: true })
const t = useMessages()
const words = computed(() => t.value.gitBar.review)

const accepted = computed(() => props.review?.status(props.current) === 'accepted')
</script>
<template>
  <button type="button" class="toggle" :aria-expanded="visible" @click="emit('toggle')">{{ words.files }}</button>
  <button
    type="button"
    :aria-label="words.prev"
    :title="words.prev"
    :disabled="at <= 0"
    @click="emit('choose', at - 1)"
  >
    ↑
  </button>
  <span aria-live="polite">{{ at < 0 ? words.hits(total) : words.position(at + 1, total) }}</span>
  <button
    type="button"
    class="next"
    :aria-label="words.next"
    :title="words.next"
    :disabled="at >= total - 1"
    @click="emit('choose', at + 1)"
  >
    ↓
  </button>
  <div class="modes">
    <button type="button" :aria-pressed="!showFile" @click="fileMode = false">{{ words.diff }}</button>
    <button
      type="button"
      class="file-mode"
      :disabled="current.change === 'deleted'"
      :aria-pressed="showFile"
      @click="fileMode = true"
    >
      {{ words.file }}
    </button>
  </div>
  <button
    v-if="review"
    type="button"
    class="accept"
    :aria-pressed="accepted"
    :disabled="!stamp || review.unavailable"
    @click="review.toggle(current)"
  >
    <span v-if="accepted" aria-hidden="true">↶ </span>{{ accepted ? words.undo : words.accept }}
  </button>
  <button v-if="next" type="button" class="next-open" @click="emit('choose', next)">{{ words.nextOpen }}</button>
  <span v-if="review?.unavailable" role="alert">{{ words.unavailable }}</span>
  <span v-else-if="review?.failed" role="alert">{{ words.failed }}</span>
</template>
<style scoped>
.modes {
  display: flex;
  align-items: center;
}
.navigation .accept,
.modes {
  box-sizing: border-box;
  height: 32px;
}
.navigation .accept[aria-pressed='false'] {
  background: var(--accent);
  color: var(--base);
  font-weight: 600;
}
.navigation .next-open {
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.modes {
  margin-left: auto;
  background: var(--sidebar);
  padding: 2px;
  border-radius: var(--radius-s);
}
</style>
