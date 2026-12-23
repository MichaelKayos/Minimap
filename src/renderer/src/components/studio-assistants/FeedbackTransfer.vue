<script setup lang="ts">
import { computed, ref, shallowRef, onUnmounted } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioIdeasStore } from '../../stores/studio-assistants/studio-ideas'
import { useResearchPoolStore } from '../../stores/studio-assistants/research-pool'

const props = defineProps<{ text: string; quote?: boolean }>()
const emit = defineEmits<{ preview: [open: boolean] }>()
const ideas = useStudioIdeasStore()
const pool = useResearchPoolStore()
const t = useMessages()
const w = computed(() => t.value.studioAssistants.insight)
const preview = shallowRef<typeof ideas.feedbackTarget>()
const busy = ref(false)
const failed = ref(false)
onUnmounted(() => {
  preview.value = undefined
})
async function accept() {
  const target = preview.value
  if (!target || busy.value) return
  const value = props.text
  busy.value = true
  const current = () => preview.value === target && props.text === value
  const allowed = !props.quote || (await pool.verifyQuote(value))
  const ok = allowed && current() && (await ideas.appendFeedback(target, value, current))
  busy.value = false
  if (ok) pool.close()
  else failed.value = true
}
</script>
<template>
  <section v-if="preview" data-transfer-preview>
    <strong>{{ preview.idea }} · {{ t.studioAssistants.ideas.version(preview.number) }}</strong>
    <p>{{ text }}</p>
    <small v-if="quote">{{ w.disclosure }}</small>
    <p role="alert" v-if="failed">{{ quote ? w.quoteError : w.error }}</p>
    <button type="button" class="button primary" data-transfer-confirm :disabled="busy" @click="accept">
      {{ w.confirm }}
    </button>
    <button
      type="button"
      class="button"
      data-transfer-cancel
      @click="
        preview = undefined;
        emit('preview', false)
      "
    >
      {{ w.cancel }}
    </button>
  </section>
  <button
    v-else-if="ideas.feedbackTarget"
    type="button"
    class="button"
    data-transfer-open
    @mousedown="quote && $event.preventDefault()"
    @click="
      preview = ideas.feedbackTarget;
      emit('preview', true);
      failed = false
    "
  >
    {{ quote ? w.quote : w.preview }}
  </button>
  <small v-else>{{ w.missing }}</small>
</template>
<style scoped>
section {
  display: grid;
  gap: 6px;
  border-block: 1px solid var(--line);
  padding-block: 10px;
}
p {
  white-space: pre-wrap;
  user-select: text;
  margin: 0;
}
</style>
