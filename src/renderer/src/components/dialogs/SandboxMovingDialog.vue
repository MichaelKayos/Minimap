<script setup lang="ts">
import { ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSandboxStore } from '../../stores/sandbox'
import ModalDialog from '../ui/ModalDialog.vue'

/**
 * Behaltene Sandbox-Projekte ziehen um, bevor Minimap endet (sandbox-projekt/09). „Abbrechen“ hält den Umzug an der
 * nächsten sicheren Stelle an; der Dialog geht von selbst, wenn keiner mehr läuft.
 */
defineProps<{ names: readonly string[] }>()
const t = useMessages()
/** Bis zur nächsten sicheren Stelle ist nichts mehr zu wählen. */
const stopping = ref(false)

function stop(): void {
  stopping.value = true
  void useSandboxStore()
    .stopMoving()
    .catch(() => (stopping.value = false))
}
</script>

<template>
  <ModalDialog
    busy
    return-focus
    class="modal-dialog question-dialog sandbox-moving"
    aria-labelledby="sandbox-moving-title"
  >
    <header class="dialog-heading">
      <h1 id="sandbox-moving-title" tabindex="-1" autofocus>{{ t.sandbox.quit.closing }}</h1>
    </header>
    <div role="status">
      <ul class="moving">
        <li v-for="name in names" :key="name">
          <span class="name truncate" :title="name">{{ name }}</span>
          <span class="status-label status-running">
            <span class="spinner" aria-hidden="true"></span>
            <span class="status-word">{{ t.sandbox.quit.moving }}</span>
          </span>
        </li>
      </ul>
    </div>
    <div class="actions">
      <button type="button" class="button" :disabled="stopping" @click="stop">{{ t.sandbox.orphan.cancel }}</button>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen und Kopf: `modal-dialog` und `question-dialog` in styles/dialogs.css. */
.moving {
  display: grid;
  gap: 8px;
  max-height: 320px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.moving > li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.name {
  min-width: 0;
  font-weight: 650;
}
</style>
