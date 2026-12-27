<script setup lang="ts">
/** Rückfrage mit Angaben im Slot, im Rahmen von `question-dialog`. `second` ist eine zweite Antwort neben Ja. */
import { useId } from 'vue'
import { useAzureMessages } from '../../composables/use-azure-messages'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

defineProps<{ title: string; action: string; second?: string; danger?: boolean }>()
const emit = defineEmits<{ close: []; confirm: []; second: [] }>()
const t = useAzureMessages()
const id = useId()
</script>

<template>
  <!-- Außerhalb der Seite: Deren Regeln für `.actions` und Überschrift gelten im Dialog nicht. -->
  <Teleport to="body">
    <ModalDialog
      v-slot="{ close, answer }"
      once
      return-focus
      class="modal-dialog question-dialog azure-question"
      role="alertdialog"
      :aria-labelledby="id"
      @close="emit('close')"
    >
      <header class="dialog-heading">
        <h1 :id="id">{{ title }}</h1>
        <button type="button" class="button quiet close" :aria-label="t.azureDevOps.close" @click="close">
          <AppIcon name="close" />
        </button>
      </header>
      <slot />
      <div class="actions">
        <button type="button" class="button quiet" autofocus @click="close">
          {{ t.azureDevOps.cancel }} <kbd>Esc</kbd>
        </button>
        <button v-if="second" type="button" class="button" @click="answer(() => emit('second'))">{{ second }}</button>
        <button
          type="button"
          class="button"
          :class="danger ? 'danger' : 'primary'"
          @click="answer(() => emit('confirm'))"
        >
          {{ action }}
        </button>
      </div>
    </ModalDialog>
  </Teleport>
</template>

<style scoped>
.azure-question {
  width: min(528px, calc(100vw - 24px));
}
</style>
