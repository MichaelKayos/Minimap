<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useMessages } from '../i18n'
import AppIcon from './AppIcon.vue'

/**
 * Die Rückfrage vor einem Link aus dem Terminal, dessen Text ein anderes Ziel
 * nennt (A2). Zeigt die volle Adresse. Esc, ✕, „Abbrechen“ und das
 * Verschwinden des Dialogs zählen als Nein.
 */
const props = defineProps<{ uri: string; text: string }>()
const emit = defineEmits<{ answer: [open: boolean] }>()
const t = useMessages()

const dialog = useTemplateRef('dialog')
let answered = false

function answer(open: boolean): void {
  if (answered) return
  answered = true
  emit('answer', open)
}

onMounted(() => dialog.value!.showModal())
onBeforeUnmount(() => answer(false))
</script>

<template>
  <dialog
    ref="dialog"
    class="modal-dialog simple-dialog link-question"
    role="alertdialog"
    aria-labelledby="link-question-title"
    aria-describedby="link-question-detail"
    @cancel.prevent="answer(false)"
    @close="answer(false)"
  >
    <header class="dialog-heading">
      <h1 id="link-question-title">{{ t.dialogs.link.title }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="answer(false)">
        <AppIcon name="close" />
      </button>
    </header>
    <div id="link-question-detail" class="detail">
      <p>{{ t.dialogs.link.detail }}</p>
      <code class="address">{{ props.uri }}</code>
      <p class="shown">{{ t.dialogs.link.shown }} <bdi>{{ props.text }}</bdi></p>
    </div>
    <!-- Der Fokus liegt auf „Abbrechen“: Enter öffnet nichts. -->
    <div class="actions">
      <button type="button" class="button quiet cancel" autofocus @click="answer(false)">
        {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
      <button type="button" class="button primary confirm" @click="answer(true)">{{ t.dialogs.link.open }}</button>
    </div>
  </dialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` und `simple-dialog` in dialog.css. */
.link-question {
  width: min(480px, calc(100vw - 24px));
  white-space: normal;
  overflow: auto;
}

.close {
  flex-shrink: 0;
}

.detail {
  padding: 14px 16px;
  color: var(--muted);
}

.detail p {
  margin: 0;
}

.address {
  display: block;
  margin: 8px 0 12px;
  padding: 8px 10px;
  color: var(--text);
  font: var(--text-m) var(--mono);
  overflow-wrap: anywhere;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.shown bdi {
  color: var(--text);
  overflow-wrap: anywhere;
}
</style>
