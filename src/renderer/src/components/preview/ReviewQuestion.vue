<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { usePromptTextsStore } from '../../stores/prompt-texts'
import type { DocumentSelection } from '../../preview/document-selection'
import { createPromptSnapshot, questionContext, type ReviewPromptSnapshot } from '../../preview/review-prompt'
import ModalDialog from '../ui/ModalDialog.vue'
import ReviewHandoff from './ReviewHandoff.vue'

const props = defineProps<{ path: string; source: string; selection: DocumentSelection; stale?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const promptTexts = usePromptTextsStore()
const messages = useMessages()
const labels = computed(() => messages.value.reviewHandoff)
const request = ref('')
const snapshot = shallowRef<ReviewPromptSnapshot>()
const failed = ref(false)
// Der Kontext braucht die Prompttexte aus dem Vertrag (cli-aufrufe/22); bis dahin gibt es nichts zu übergeben.
const context = ref('')
const prompt = computed(() => [request.value, context.value].join('\n\n'))
void Promise.all([createPromptSnapshot(props.path, props.source, []), promptTexts.textsReady(currentLanguage())]).then(
  ([value, texts]) => {
    context.value = questionContext(props.path, props.selection, texts)
    snapshot.value = value
  },
  () => {
    failed.value = true
  }
)
</script>
<template>
  <ModalDialog class="modal-dialog review-question" :aria-label="labels.ask" return-focus @close="emit('close')">
    <header>
      <strong>{{ labels.ask }}</strong>
      <button type="button" class="button quiet" @click="emit('close')">{{ labels.close }}</button>
    </header>
    <label>{{ labels.question }}<textarea v-model="request" rows="3" autofocus></textarea></label>
    <p v-if="stale" role="alert">{{ messages.reviewRequest.stale }}</p>
    <pre class="prompt-preview" tabindex="0">{{ prompt }}</pre>
    <ReviewHandoff
      v-if="snapshot"
      :snapshot="snapshot"
      :prompt="prompt"
      :stale="stale || !request.trim()"
      @close="emit('close')"
    />
    <p v-else-if="failed" role="alert">{{ messages.reviewRequest.failed }}</p>
  </ModalDialog>
</template>
<style scoped>
.review-question {
  width: min(540px, 94vw);
  max-height: 90vh;
  overflow: auto;
  padding: 16px;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
textarea,
pre {
  box-sizing: border-box;
  display: block;
  width: 100%;
  margin: 6px 0;
  padding: 8px;
  color: inherit;
  background: transparent;
  font: inherit;
  border: 1px solid var(--line);
  border-radius: 6px;
  user-select: text;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-height: 26vh;
  overflow: auto;
}
</style>
