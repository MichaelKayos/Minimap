<script setup lang="ts">
/**
 * Die Vorschau einer Übergabe der Designregeln (agent-driven-interactions/48): ob die Datei neu entsteht, der Diff
 * und die beiden Schritte „Abbrechen“ (schreibt nichts) und „Übergeben“.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { RulesPreview } from '../../composables/use-style-rules'
import DiffBody from '../ui/DiffBody.vue'

defineProps<{ shown: RulesPreview; busy: boolean }>()
const emit = defineEmits<{ cancel: []; confirm: [] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.styleChecks)
</script>

<template>
  <div class="review" data-test="style-rules-preview">
    <p v-if="shown.fileVersion === null" class="muted">
      {{ shown.target === 'studio' ? words.newPrototype : words.newFile }}
    </p>
    <DiffBody
      :label="words.diff(shown.path)"
      :view="shown.diff"
      :truncated="false"
      :failure="undefined"
      :words="{ binary: '', empty: words.unchangedFile, truncated: '' }"
      wrap
    />
    <div class="actions">
      <button
        type="button"
        class="button quiet"
        :disabled="busy"
        data-test="style-rules-cancel"
        @click="emit('cancel')"
      >
        {{ words.cancel }}
      </button>
      <button
        type="button"
        class="button primary"
        :disabled="busy"
        data-test="style-rules-confirm"
        @click="emit('confirm')"
      >
        {{ words.confirm }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.review {
  display: grid;
  gap: 8px;
  min-width: 0;
}
.muted {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
