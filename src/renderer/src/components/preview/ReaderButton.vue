<script setup lang="ts">
/** Der Knopf „Aa“ mit dem Dialog „Lesedarstellung“; die Felder teilt er mit der Seite Einstellungen (`ReaderFields.vue`). */
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import { readerDefaults } from '../../../../shared/settings'
import { useMessages } from '../../composables/use-i18n'
import { useSettingsStore } from '../../stores/settings'
import ModalDialog from '../ui/ModalDialog.vue'
import AppIcon from '../ui/AppIcon.vue'
import ReaderFields from './ReaderFields.vue'

const open = ref(false)
const trigger = useTemplateRef('trigger')
// WebKit fokussiert Schalter beim Anklicken nicht immer. Erst nach dem Dialogabbau zurückkehren.
watch(
  open,
  (visible) => {
    if (!visible) trigger.value?.focus({ preventScroll: true })
  },
  { flush: 'post' }
)
const title = useId()
const messages = useMessages()
const labels = computed(() => messages.value.files.reader)
const settings = useSettingsStore()
</script>

<template>
  <button
    type="button"
    ref="trigger"
    class="button quiet reader-button"
    :title="labels.title"
    :aria-label="labels.title"
    aria-haspopup="dialog"
    @click="open = true"
  >
    {{ labels.button }}
  </button>
  <ModalDialog
    v-if="open"
    class="modal-dialog reader-dialog"
    :aria-labelledby="title"
    return-focus
    @close="open = false"
  >
    <header class="dialog-heading">
      <h1 :id="title">{{ labels.title }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="messages.sessionDialogs.closeDialog"
        @click="open = false"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <ReaderFields class="reader-fields" autofocus />
    <footer class="actions">
      <button type="button" class="button quiet reset" @click="settings.set('markdownReader', readerDefaults())">
        {{ labels.reset }}
      </button>
      <button type="button" class="button primary" @click="open = false">{{ labels.done }}</button>
    </footer>
  </ModalDialog>
</template>

<style scoped>
.reader-button {
  flex: none;
  padding-inline: 8px;
  min-height: 29px;
  font-weight: 600;
}

.reader-dialog {
  width: min(390px, calc(100vw - 32px));
  white-space: normal;
  font: var(--text-base)/1.5 var(--sans);
}

.reader-fields {
  padding: 16px;
}

.reset {
  margin-right: auto;
}
</style>
