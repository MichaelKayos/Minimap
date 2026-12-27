<script setup lang="ts">
/**
 * Wahl des Ziel-Remotes beim ersten Push ohne Upstream, wenn mehrere Remotes
 * im Repo eingetragen sind (git-integration/08, I14).
 */
import { pickerWords } from '../../git-bar/sync-rules'
import { computed, ref, useId, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useGitSyncStore, type RemotePicker } from '../../stores/git-sync'
import ModalDialog from '../ui/ModalDialog.vue'
import GitDialogHeader from './GitDialogHeader.vue'

const props = defineProps<{ picker: RemotePicker }>()
const t = useMessages()
const sync = useGitSyncStore()
const titleId = useId()
const detailId = useId()
const selectId = useId()
const words = computed(() => pickerWords(props.picker.target))
const selected = ref(props.picker.preferred)

watch(
  () => props.picker.preferred,
  (next) => {
    selected.value = next
  }
)
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    once
    required
    class="modal-dialog question-dialog remote-dialog"
    role="dialog"
    :aria-labelledby="titleId"
    :aria-describedby="detailId"
    @close="sync.cancelRemote()"
  >
    <GitDialogHeader :title-id="titleId" :title="words.title" @close="close" />
    <p :id="detailId" class="detail">{{ words.body(picker.branch) }}</p>
    <div class="field">
      <label :for="selectId">{{ words.label }}</label>
      <select :id="selectId" v-model="selected" class="remote-select git-mono-input">
        <option v-if="!picker.preferred" disabled value="">—</option>
        <option v-for="remote in picker.remotes" :key="remote" :value="remote">{{ remote }}</option>
      </select>
    </div>
    <div class="actions">
      <button type="button" class="button quiet cancel" @click="close">
        {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
      <button
        type="button"
        class="button primary confirm"
        :disabled="!selected"
        autofocus
        @click="answer(() => sync.chooseRemote(selected))"
      >
        {{ words.action }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.remote-dialog {
  width: min(430px, calc(100vw - 24px));
}

.field {
  display: grid;
  gap: 6px;
  padding: 12px 16px 14px;
}

.field label {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}
</style>
