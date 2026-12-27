<script setup lang="ts">
/**
 * Der Kopf der Dialoge im Browser des Studios (design-studio/12, 14): Titel, daneben
 * darunter eine kurze Angabe aus dem Slot (etwa die Einheit) und Schließen.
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
      <p v-if="$slots['default']" class="subtitle"><slot /></p>
    </div>
    <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="emit('close')">
      <AppIcon name="close" />
    </button>
  </header>
</template>
