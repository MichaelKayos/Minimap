<script setup lang="ts">
/**
 * Bezug und Kommentar der Stilauswahl (agent-driven-interactions/47): worauf sich der Kommentar bezieht und der
 * Kommentar selbst, reiner Text. Der Text geht mit jeder Eingabe in den Entwurf (auch Strg+Enter ohne Verlassen des
 * Felds sendet ihn); die Vorschau im Fuß zeigt ihn mit seinem Bezug vor dem Senden.
 */
import { computed, ref, useId, watch } from 'vue'
import { STYLE_COMMENT_MAX, STYLE_TARGETS, type StyleTarget } from '../../../../shared/interactions/quick/style'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ target: StyleTarget; comment: string; disabled?: boolean }>()
const emit = defineEmits<{ target: [target: string]; comment: [text: string] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.style)
const id = useId()
const text = ref(props.comment)
watch(
  () => props.comment,
  (comment) => {
    if (comment.trim() !== text.value.trim()) text.value = comment
  }
)

function targetChanged(event: Event): void {
  if (event.target instanceof HTMLSelectElement) emit('target', event.target.value)
}
function commentDone(): void {
  if (text.value !== props.comment) emit('comment', text.value)
}
</script>

<template>
  <div class="style-note" data-test="style-note">
    <label :for="`${id}-target`">{{ words.target }}</label>
    <select :id="`${id}-target`" :value="target" :disabled="disabled" data-test="style-target" @change="targetChanged">
      <option v-for="each in STYLE_TARGETS" :key="each" :value="each">{{ words.targets[each] }}</option>
    </select>
    <label :for="`${id}-comment`">{{ words.comment }}</label>
    <textarea
      :id="`${id}-comment`"
      v-model="text"
      rows="2"
      dir="auto"
      :maxlength="STYLE_COMMENT_MAX"
      :disabled="disabled"
      data-test="style-comment"
      @input="commentDone"
    ></textarea>
  </div>
</template>

<style scoped>
.style-note {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 8px 12px;
  min-width: 0;
}
textarea {
  min-width: 0;
  resize: vertical;
}
@container (max-width: 420px) {
  .style-note {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
