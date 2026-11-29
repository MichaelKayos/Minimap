<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'

/**
 * Der Hinweis zum „Übernehmen“. Den Befehl tippt der Nutzer selbst im anderen
 * Terminal; die App hängt sich danach von selbst an.
 */
defineEmits<{ cancel: [] }>()

const dialog = useTemplateRef('dialog')
const copyLabel = ref('Kopieren')

onMounted(() => dialog.value!.showModal())

async function copy(): Promise<void> {
  copyLabel.value = await navigator.clipboard.writeText('/bg').then(
    () => 'Kopiert',
    () => 'Ging nicht'
  )
}
</script>

<template>
  <dialog
    ref="dialog"
    class="take-over-hint"
    aria-labelledby="take-over-title"
    @cancel.prevent="$emit('cancel')"
    @close="$emit('cancel')"
  >
    <h1 id="take-over-title">Session übernehmen</h1>
    <p>
      Tippe im anderen Terminal <code>/bg</code> ein oder drücke dort <kbd>←</kbd> bei leerer
      Eingabe.
    </p>
    <div class="command">
      <code>/bg</code>
      <button type="button" class="button" autofocus @click="copy">{{ copyLabel }}</button>
    </div>
    <p class="after">Danach erscheint die Session hier von selbst.</p>
    <div class="actions">
      <button type="button" class="button" @click="$emit('cancel')">Abbrechen</button>
    </div>
  </dialog>
</template>

<style scoped>
.take-over-hint {
  width: min(420px, calc(100vw - 32px));
  box-sizing: border-box;
  padding: 16px 20px;
  color: #cccccc;
  white-space: normal;
  background: #252526;
  border: 1px solid #5a5a5a;
  border-radius: 8px;
  box-shadow: 0 12px 40px #000c;
}

.take-over-hint[open] {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.take-over-hint::backdrop {
  background: #0008;
}

h1 {
  margin: 0;
  font-size: 15px;
}

p {
  margin: 0;
}

.command {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  background: #1e1e1e;
  border: 1px solid #3c3c3c;
  border-radius: 4px;
}

.after {
  color: #9d9d9d;
  font-size: 12px;
}

.actions {
  display: flex;
  justify-content: flex-end;
}
</style>
