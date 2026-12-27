<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { usePromptTextsStore } from '../../stores/prompt-texts'
import type { PromptTextOf } from '../../../../shared/prompts/text-of'
import type { SavedReview } from '../../../../shared/review-notes'
import type { useDocumentReviews } from '../../composables/use-document-reviews'
import {
  assemblePrompt,
  createPromptSnapshot,
  reviewPromptParts,
  snapshotMatches,
  type ReviewPromptSnapshot
} from '../../preview/review-prompt'
import ReviewHandoff from './ReviewHandoff.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ reviews: ReturnType<typeof useDocumentReviews>; selected: SavedReview[] }>()
const emit = defineEmits<{ close: [] }>()
const promptTexts = usePromptTextsStore()
const t = useMessages()
const labels = computed(() => t.value.reviewRequest)
const language = currentLanguage()
// Die Texte des Katalogs der Prompts, einmal beim Öffnen geholt (cli-aufrufe/22).
const texts = shallowRef<PromptTextOf>()
const snapshot = shallowRef<ReviewPromptSnapshot>()
const request = ref('')
const extra = ref('')
const context = ref('')
const failed = ref(false)
const { path, source } = props.reviews
const prompt = computed(() =>
  texts.value ? assemblePrompt({ request: request.value, context: context.value }, extra.value, texts.value) : ''
)
const stale = computed(
  () =>
    !snapshot.value ||
    !request.value.trim() ||
    !snapshotMatches(snapshot.value, path.value, source.value, props.selected)
)

// Die einmal geöffnete Fassung bleibt bei Änderungen samt eigenen Eingaben sichtbar.
async function prepare() {
  const initial = source.value
  const [result, own] = await Promise.all([
    initial === undefined
      ? undefined
      : createPromptSnapshot(path.value, initial, props.selected).catch(() => undefined),
    promptTexts.textsReady(language)
  ])
  if (!result?.items.length || !own) {
    failed.value = true
    return
  }
  const parts = reviewPromptParts(result, own)
  texts.value = own
  request.value = parts.request
  context.value = parts.context
  snapshot.value = result
}
void prepare()
</script>

<template>
  <ModalDialog class="modal-dialog review-prompt" :aria-label="labels.title" return-focus @close="emit('close')">
    <header>
      <h2>{{ labels.title }}</h2>
      <button type="button" class="button quiet" @click="emit('close')">{{ labels.close }}</button>
    </header>
    <template v-if="snapshot">
      <label>{{ labels.request }}<textarea v-model="request" class="prompt-request" rows="7"></textarea></label>
      <label>{{ labels.extra }}<textarea v-model="extra" class="prompt-extra" rows="2"></textarea></label>
      <p v-if="stale" role="alert" class="prompt-stale">{{ request.trim() ? labels.stale : labels.empty }}</p>
      <h3>{{ labels.preview }}</h3>
      <pre class="prompt-preview" tabindex="0">{{ prompt }}</pre>
      <ReviewHandoff :snapshot="snapshot" :prompt="prompt" :stale="stale" @close="emit('close')" />
    </template>
    <p v-else-if="failed" role="alert">{{ labels.failed }}</p>
    <p v-else role="status">{{ labels.pending }}</p>
  </ModalDialog>
</template>

<style scoped>
.review-prompt {
  width: min(680px, 94vw);
  max-height: 90vh;
  overflow: auto;
  padding: 18px;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
h2,
h3 {
  margin: 0;
  font-size: var(--text-l);
}
label,
h3 {
  display: block;
  margin-top: 12px;
}
textarea,
.prompt-preview {
  display: block;
  box-sizing: border-box;
  width: 100%;
  margin: 6px 0;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
  color: inherit;
  background: transparent;
  font: inherit;
  user-select: text;
}
textarea {
  resize: vertical;
}
.prompt-preview {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-height: 30vh;
  overflow: auto;
}
.prompt-stale {
  color: var(--red);
}
</style>
