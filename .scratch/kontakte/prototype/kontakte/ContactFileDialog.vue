<script setup lang="ts">
/**
 * Die Vorschau vor „Als Kontakt im Projekt anlegen“ und „Kontakt aktualisieren“ (V8, E4, Ticket 05): Pfad und Inhalt
 * der Datei, wie Minimap sie schreiben würde, und dass sie mit Git geteilt wird. Geschrieben wird erst nach dem Klick.
 */
import { computed } from 'vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import { contactFile, contactPath, type Contact } from './kontakte'
import { useContactWords } from './texte'

const props = defineProps<{ contact: Contact; mode: 'create' | 'update' }>()
const emit = defineEmits<{ close: []; confirm: [] }>()
const t = useMessages()
const words = useContactWords()
const text = computed(() => contactFile(props.contact))
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    once
    class="modal-dialog question-dialog contact-file"
    aria-labelledby="contact-file-title"
    return-focus
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <div>
        <h1 id="contact-file-title">{{ mode === 'create' ? words.preview.titleCreate : words.preview.titleUpdate }}</h1>
        <p class="subtitle path">{{ contactPath(contact.id) }}</p>
      </div>
      <button class="button quiet close" type="button" :aria-label="t.inboxProfile.close" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <pre class="file">{{ text }}</pre>
    <p class="detail">{{ words.preview.shared }}</p>
    <div class="actions">
      <button class="button quiet" type="button" @click="close">{{ t.sessionDialogs.cancel }}</button>
      <button class="button primary" type="button" autofocus @click="answer(() => emit('confirm'))">
        {{ mode === 'create' ? words.preview.create : words.preview.update }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.contact-file {
  width: min(528px, calc(100vw - 24px));
}

.path {
  font-family: var(--mono);
}

.file {
  margin: 0;
  padding: 14px 16px;
  overflow: auto;
  background: var(--inset);
  border-bottom: 1px solid var(--line);
  font-family: var(--mono);
  font-size: var(--text-s);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
}
</style>
