<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../i18n'
import AppIcon from '../AppIcon.vue'

/**
 * Der Fuß von „Projekt einrichten“: ist alles getan, nur „Schließen“, sonst
 * „Abbrechen“ und „Einrichten“ (das Absenden übernimmt das Formular des Dialogs).
 */
const props = defineProps<{
  closeOnly: boolean
  busy: boolean
  canSubmit: boolean
  /** Ob danach die Einrichtungs-Session startet; der Knopf sagt es. */
  startSession: boolean
  keys: { cancel: string; submit: string }
}>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()

const submitLabel = computed(() => {
  const text = t.value.setup.dialog
  if (props.busy) return text.running
  return props.startSession ? text.submitAndStart : text.submit
})
const showPlay = computed(() => props.startSession && !props.busy)
</script>

<template>
  <template v-if="closeOnly">
    <button type="button" class="button primary" @click="emit('close')">{{ t.setup.dialog.close }}</button>
  </template>
  <template v-else>
    <p class="dialog-note">{{ t.setup.dialog.later }}</p>
    <button type="button" class="button quiet" :disabled="busy" @click="emit('close')">{{ t.setup.dialog.cancel }} <kbd>{{ keys.cancel }}</kbd></button>
    <!-- Wie bei „Neues Feature“: Der Knopf sagt, dass danach eine Session startet. -->
    <button type="submit" class="button primary" :disabled="!canSubmit">
      <AppIcon v-if="showPlay" name="play" />
      {{ submitLabel }}
      <kbd v-if="!busy">{{ keys.submit }}</kbd>
    </button>
  </template>
</template>
