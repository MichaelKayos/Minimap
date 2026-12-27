<script setup lang="ts">
/**
 * Der Kopf der Studio-Dialoge: Überschrift, darunter wahlweise die Unterzeile
 * aus dem Slot (sie bleibt im Stil des Dialogs), rechts der Schließen-Knopf.
 */
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ titleId: string; title: string }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
</script>

<template>
  <header class="dialog-heading">
    <div class="heading-text">
      <h1 :id="titleId">{{ title }}</h1>
      <slot />
    </div>
    <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="emit('close')">
      <AppIcon name="close" />
    </button>
  </header>
</template>
