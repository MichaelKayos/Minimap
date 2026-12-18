<script setup lang="ts">
/**
 * Die Elementliste (design-studio/13, Clickdummy C03): der Tastaturweg zum
 * Markieren. Benannte Elemente der Seite, die das Bild zeigt, mit Rolle; ein
 * Häkchen wählt oder löst ein Ziel. Namen mit eingebettetem Feld fehlen hier,
 * damit kein Eingabewert in der Liste steht.
 */
import { onMounted } from 'vue'
import { roleWord } from '../../browser/marking'
import { useMessages } from '../../composables/use-i18n'
import { useBrowserMarkingStore } from '../../stores/browser-marking'
import ModalDialog from '../ui/ModalDialog.vue'
import BrowserDialogHeading from './BrowserDialogHeading.vue'
import '../studio/studio-dialog.css'

defineProps<{ action?: string | undefined }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const marking = useBrowserMarkingStore()

onMounted(() => void marking.loadCandidates())

function comment(): void {
  void marking.requestComment()
  emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog studio-dialog element-list"
    aria-labelledby="element-list-title"
    @close="emit('close')"
  >
    <BrowserDialogHeading title-id="element-list-title" :title="t.browser.marking.list.title" @close="emit('close')">
      <span v-if="marking.candidates" class="unit">{{ t.browser.marking.list.count(marking.candidates.length) }}</span>
    </BrowserDialogHeading>
    <div class="fields">
      <p v-if="!marking.candidates" class="state">{{ t.browser.marking.list.loading }}</p>
      <p v-else-if="marking.candidates.length === 0" class="state">{{ t.browser.marking.list.empty }}</p>
      <ul v-else class="candidates">
        <li v-for="candidate in marking.candidates" :key="candidate.backendNodeId">
          <label>
            <input
              type="checkbox"
              :checked="marking.chosen(candidate.backendNodeId)"
              @change="marking.toggleCandidate(candidate.backendNodeId)"
            />
            <span class="name">{{ candidate.name }}</span>
            <span class="role">{{ roleWord(t.browser.marking.roles, candidate.role) }}</span>
          </label>
        </li>
      </ul>
      <p v-if="marking.problem === 'limit'" class="failure" role="alert">{{ t.browser.marking.limit }}</p>
    </div>
    <div class="actions">
      <span class="chosen">{{ t.browser.marking.chosen(marking.targets.length) }}</span>
      <button type="button" class="button" @click="emit('close')">{{ t.browser.marking.list.done }}</button>
      <button type="button" class="button primary" :disabled="marking.targets.length === 0" @click="comment">
        {{ action ?? t.browser.marking.addComment }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.candidates {
  max-height: 320px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.candidates label {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  padding: 0 6px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.candidates label:hover {
  background: var(--hover);
}

.name {
  overflow: hidden;
  flex: 1;
  min-width: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.role,
.chosen,
.state {
  color: var(--muted);
  font-size: var(--text-s);
}

.chosen {
  margin-right: auto;
}
</style>
