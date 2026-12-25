<script setup lang="ts">
/** Der Rahmen beider Dialoge des Whiteboards: Titel, Schließen und der Inhalt; `name` ist die Klasse und die Kennung. */
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

defineProps<{ name: string; title: string }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const close = (): void => emit('close')
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog"
    :class="name"
    :aria-labelledby="`${name}-title`"
    return-focus
    @close="close"
  >
    <header class="dialog-heading">
      <h1 :id="`${name}-title`">{{ title }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <slot />
  </ModalDialog>
</template>
