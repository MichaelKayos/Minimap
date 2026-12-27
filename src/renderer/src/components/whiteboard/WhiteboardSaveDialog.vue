<script setup lang="ts">
/** Der Name beim ersten Speichern eines leeren Whiteboards (app-whiteboards/05). Danach schreibt „Speichern“ in dieselbe Datei. */
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { isWhiteboardName, MAX_WHITEBOARD_NAME } from '../../../../shared/whiteboard/file-name'
import type { WhiteboardReason } from '../../../../shared/whiteboard/saved'
import { useMessages } from '../../composables/use-i18n'
import { suggestedName, whiteboardReasonText } from '../../whiteboard/file-texts'
import WhiteboardDialog from './WhiteboardDialog.vue'

/** `busy`: Das Schreiben läuft; ein zweites Enter ändert nichts. */
const { problem, busy } = defineProps<{ problem?: WhiteboardReason | undefined; busy: boolean }>()
const emit = defineEmits<{ save: [name: string]; close: [] }>()

const t = useMessages()
const name = ref(suggestedName(new Date()))
const field = useTemplateRef('field')
const possible = computed(() => isWhiteboardName(name.value.trim()))

onMounted(() => field.value?.select())

function submit(): void {
  if (possible.value && !busy) emit('save', name.value.trim())
}
</script>

<template>
  <WhiteboardDialog name="whiteboard-save" :title="t.whiteboard.saveTitle" @close="emit('close')">
    <form @submit.prevent="submit">
      <div class="fields">
        <label class="field">
          <span class="caption">{{ t.whiteboard.name }}</span>
          <input
            ref="field"
            v-model="name"
            type="text"
            :maxlength="MAX_WHITEBOARD_NAME"
            autocomplete="off"
            spellcheck="false"
            autofocus
          />
        </label>
        <p v-if="problem" class="error" role="alert">{{ whiteboardReasonText(problem, t) }}</p>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" @click="emit('close')">
          {{ t.files.editing.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary" :disabled="!possible || busy">
          {{ t.files.editing.save }} <kbd>Enter</kbd>
        </button>
      </div>
    </form>
  </WhiteboardDialog>
</template>

<style scoped>
.whiteboard-save {
  width: min(430px, calc(100vw - 24px));
}

.fields {
  display: grid;
  gap: 10px;
  padding: 14px 16px;
}

input {
  width: 100%;
}
</style>
