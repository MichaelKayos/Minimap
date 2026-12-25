<script setup lang="ts">
/** Rückfrage mit Angaben im Slot, im Rahmen von `question-dialog`. `second` ist eine zweite Antwort neben Ja. */
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { useTexte } from './texte'

defineProps<{ title: string; action: string; second?: string; danger?: boolean }>()
const emit = defineEmits<{ close: []; confirm: []; second: [] }>()
const t = useTexte()
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    once
    return-focus
    class="modal-dialog question-dialog azure-question"
    role="alertdialog"
    aria-labelledby="azure-question"
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="azure-question">{{ title }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.close" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <slot />
    <div class="actions">
      <button type="button" class="button quiet" autofocus @click="close">{{ t.cancel }} <kbd>Esc</kbd></button>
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
</template>

<style scoped>
.azure-question {
  width: min(528px, calc(100vw - 24px));
}
</style>
