<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'
import { useMessages } from '../i18n'
import AppIcon from './AppIcon.vue'

/**
 * Der Hinweis zum „Übernehmen“. Den Befehl tippt der Nutzer selbst im anderen
 * Terminal; die App hängt sich danach von selbst an.
 */
defineEmits<{ cancel: [] }>()

const dialog = useTemplateRef('dialog')
const copyStatus = ref<'copied' | 'failed'>()
const t = useMessages()

onMounted(() => dialog.value!.showModal())

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText('/bg')
    copyStatus.value = 'copied'
  } catch {
    copyStatus.value = 'failed'
  }
}
</script>

<template>
  <dialog
    ref="dialog"
    class="modal-dialog simple-dialog take-over-hint"
    aria-labelledby="take-over-title"
    @cancel.prevent="$emit('cancel')"
    @close="$emit('cancel')"
  >
    <header class="dialog-heading">
      <h1 id="take-over-title">{{ t.environment.takeOver.title }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.environment.takeOver.close" @click="$emit('cancel')">
        <AppIcon name="close" />
      </button>
    </header>
    <div class="instructions">
      <p>
        {{ t.environment.takeOver.typeBefore }} <code>/bg</code> {{ t.environment.takeOver.typeBetween }}
        <kbd>←</kbd> {{ t.environment.takeOver.typeAfter }}
      </p>
      <div class="command">
        <code>/bg</code>
        <button type="button" class="button" autofocus @click="copy">{{ t.environment.takeOver.copy }}</button>
      </div>
      <p v-if="copyStatus" class="copy-status" :class="{ failed: copyStatus === 'failed' }" role="status">
        {{ copyStatus === 'copied' ? t.environment.takeOver.copied : t.environment.takeOver.copyFailed }}
      </p>
      <p class="after">{{ t.environment.takeOver.after }}</p>
    </div>
    <div class="actions">
      <button type="button" class="button quiet" @click="$emit('cancel')">{{ t.environment.takeOver.cancel }}</button>
    </div>
  </dialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` und `simple-dialog` in dialog.css. */
.take-over-hint {
  width: min(470px, calc(100vw - 24px));
  white-space: normal;
  overflow: auto;
}

p {
  margin: 0;
}

.instructions {
  display: grid;
  gap: 11px;
  padding: 14px 16px;
}

.command {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  color: var(--accent);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.after {
  color: var(--muted);
  font-size: var(--text-s);
}

.copy-status {
  color: var(--green);
  font-size: var(--text-s);
}

.copy-status.failed {
  color: var(--red);
}
</style>
