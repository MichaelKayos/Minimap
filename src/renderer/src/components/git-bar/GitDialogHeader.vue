<script setup lang="ts">
/**
 * Gemeinsamer Dialog-Kopf der Git-Dialoge mit Überschrift und Schließen-Knopf.
 */
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ titleId: string; title: string }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
</script>

<template>
  <header class="dialog-heading">
    <h1 :id="titleId">{{ title }}</h1>
    <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="emit('close')">
      <AppIcon name="close" />
    </button>
  </header>
</template>
