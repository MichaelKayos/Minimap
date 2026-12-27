<script setup lang="ts">
/**
 * Die Kandidaten eines mehrdeutigen Ziels (design-studio/19, Clickdummy C05): Ein
 * Klick weist den Kandidaten zu und speichert eine neue Revision.
 */
import type { TargetCandidate } from '../../../../shared/studio/reanchor'
import { useMessages } from '../../composables/use-i18n'
import { useStudioAnchoringStore } from '../../stores/studio-anchoring'

defineProps<{
  noteId: string
  index: number
  label: string
  candidates: readonly { candidate: TargetCandidate; label: string }[]
}>()
const anchoring = useStudioAnchoringStore()
const t = useMessages()
</script>

<template>
  <ul class="candidates" :aria-label="t.studio.notes.anchor.candidates(label)">
    <li v-for="choice in candidates" :key="choice.candidate.backendNodeId">
      <button
        type="button"
        class="candidate"
        :aria-label="t.studio.notes.anchor.assign(choice.label)"
        :disabled="anchoring.assigning"
        data-candidate
        @click="anchoring.assign(noteId, index, choice.candidate)"
      >
        {{ choice.label }}
      </button>
    </li>
  </ul>
</template>

<style scoped>
.candidates {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  padding-inline-start: 12px;
  list-style: none;
}

.candidate {
  padding: 2px 6px;
  color: var(--text);
  background: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.candidate:hover {
  background: var(--hover);
}
</style>
