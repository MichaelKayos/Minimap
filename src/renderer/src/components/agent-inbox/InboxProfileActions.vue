<script setup lang="ts">
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import AppIcon from '../ui/AppIcon.vue'
import FullConfirmation from '../sessions/FullConfirmation.vue'

/**
 * Die Fußleiste beim Anlegen und Bearbeiten eines Agentenprofils: „Datei öffnen“, „Abbrechen“ und der Knopf zum
 * Speichern. Wartet ein Speichern mit `full` auf seine Bestätigung, steht sie an Stelle der Knöpfe und bekommt den
 * Fokus (cli-aufrufe/41).
 */
defineProps<{
  busy: boolean
  canOpenFile: boolean
  canSubmit: boolean
  submitLabel: string
  fullPending: boolean
}>()
const emit = defineEmits<{ openFile: []; cancel: []; confirmFull: [] }>()
const t = useInboxProfileMessages()
</script>

<template>
  <footer v-if="fullPending" class="actions">
    <FullConfirmation
      autofocus
      class="full"
      :label="t.inboxProfile.capabilities.full"
      @confirm="emit('confirmFull')"
      @cancel="emit('cancel')"
    />
  </footer>
  <footer v-else class="actions">
    <button v-if="canOpenFile" class="button quiet left" type="button" :disabled="busy" @click="emit('openFile')">
      <AppIcon name="file" />{{ t.inboxProfile.openFile }}
    </button>
    <button class="button" type="button" :disabled="busy" @click="emit('cancel')">{{ t.inboxProfile.cancel }}</button>
    <button class="button primary" type="submit" :disabled="busy || !canSubmit">
      {{ submitLabel }}
    </button>
  </footer>
</template>

<style scoped>
.left {
  margin-inline-end: auto;
}
.full {
  flex: 1;
}
</style>
