<script setup lang="ts">
/** Der Rahmen der Dialoge des Workflows: modal, Esc schließt, Fokus auf das erste Feld. */
import { onMounted, useTemplateRef } from 'vue'
import { useMessages } from '../../i18n'
import AppIcon from '../AppIcon.vue'

defineProps<{ title: string; wide?: boolean }>()
const emit = defineEmits<{ close: []; submit: [] }>()

const dialog = useTemplateRef('dialog')
const t = useMessages()

onMounted(() => {
  dialog.value?.showModal()
  dialog.value?.querySelector<HTMLElement>('[autofocus], input, select, textarea')?.focus()
})
</script>

<template>
  <dialog
    ref="dialog"
    class="workflow-dialog"
    :class="{ wide }"
    aria-labelledby="workflow-dialog-title"
    @cancel.prevent="emit('close')"
    @close="emit('close')"
  >
    <form @submit.prevent="emit('submit')">
      <header class="dialog-heading">
        <h1 id="workflow-dialog-title">{{ title }}</h1>
        <button type="button" class="icon-button" :aria-label="t.sessionDialogs.closeDialog" @click="emit('close')">
          <AppIcon name="close" />
        </button>
      </header>
      <div class="fields"><slot /></div>
      <div class="dialog-actions"><slot name="actions" /></div>
    </form>
  </dialog>
</template>

<style>
.workflow-dialog {
  width: min(480px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  box-sizing: border-box;
  padding: 0;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  overflow: auto;
}

.workflow-dialog.wide {
  width: min(620px, calc(100vw - 24px));
}

.workflow-dialog::backdrop {
  background: var(--backdrop);
}

.workflow-dialog .dialog-heading,
.workflow-dialog .dialog-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 16px;
}

.workflow-dialog .dialog-heading {
  border-bottom: 1px solid var(--line);
}

.workflow-dialog .dialog-actions {
  justify-content: flex-end;
  border-top: 1px solid var(--line);
}

.workflow-dialog h1 {
  margin: 0;
  font-size: var(--text-l);
}

.workflow-dialog h2 {
  margin: 6px 0 0;
  font-size: var(--text-m);
}

.workflow-dialog .fields {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 14px 16px;
}

.workflow-dialog .field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.workflow-dialog .caption {
  color: var(--muted);
  font-size: var(--text-s);
}

.workflow-dialog .hint,
.workflow-dialog small {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.workflow-dialog .path {
  margin: 0;
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.workflow-dialog .error {
  margin: 0;
  color: var(--red);
  overflow-wrap: anywhere;
}
</style>
