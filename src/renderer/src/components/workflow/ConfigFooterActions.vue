<script setup lang="ts">
/**
 * Der Fuß eines Reiters in „Workflow konfigurieren“: links, was das Speichern
 * aufhält (rot und vorgelesen, wenn es ein Fehler ist), rechts Schließen und
 * Speichern mit ihren Tasten. Während `busy` sind beide gesperrt.
 */
defineProps<{
  keys: { cancel: string; submit: string }
  note: { text: string; error: boolean } | undefined
  cancelLabel: string
  saveLabel: string
  /** Lässt sich speichern, sobald nichts mehr läuft? */
  ready: boolean
  busy: boolean
}>()
const emit = defineEmits<{ cancel: [] }>()
</script>

<template>
  <p v-if="note" class="footer-note" :class="{ error: note.error }" :role="note.error ? 'alert' : undefined">
    {{ note.text }}
  </p>
  <button type="button" class="button quiet" :disabled="busy" @click="emit('cancel')">
    {{ cancelLabel }} <kbd>{{ keys.cancel }}</kbd>
  </button>
  <button type="submit" class="button primary" :disabled="!ready || busy">
    {{ saveLabel }} <kbd v-if="!busy">{{ keys.submit }}</kbd>
  </button>
</template>

<style scoped>
/* Fuß: Hinweis links, Knöpfe rechts. */
.workflow-config .footer-note {
  flex: 1 1 200px;
  min-width: 0;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.workflow-config .footer-note.error {
  color: var(--red);
}
</style>
