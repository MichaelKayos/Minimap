<script setup lang="ts">
import { m } from '../../composables/use-i18n'

/** Über dem letzten Bild: Die Verbindung ist weg oder `claude attach` endete mit Fehler; die Session läuft weiter. */
defineProps<{
  message: string
  /** Nur im Vollbild gibt es „Neu verbinden“. */
  fullscreen: boolean
}>()
const emit = defineEmits<{ reconnect: [] }>()
</script>

<template>
  <div class="lost" role="alert">
    <p>{{ message }}</p>
    <button v-if="fullscreen" type="button" class="button" @click="emit('reconnect')">
      {{ m().environment.terminal.reconnect }}
    </button>
  </div>
</template>

<style scoped>
.lost {
  position: absolute;
  right: 12px;
  bottom: 12px;
  left: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.lost p {
  margin: 0;
  font-size: var(--text-m);
}

/* In der Kachel (`.preview` am Terminal) kleiner. */
.preview .lost {
  padding: 6px 8px;
}

.preview .lost p {
  font-size: var(--text-s);
}
</style>
