<script setup lang="ts">
/**
 * Die Rückfrage beim Abschalten eines Anbieters, direkt unter seiner Zeile (app-rahmen/86, Entscheidung 4): Beim
 * Erscheinen hat „Abbrechen“ den Fokus, damit nichts abschaltet, ohne dass jemand bestätigt; Esc bricht ab. Geht sie
 * zu, während der Fokus in ihr steht, bekommt ihn der Haken der Zeile darüber zurück.
 */
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ question: string; saving: boolean }>()
const emit = defineEmits<{ cancel: []; confirm: [] }>()
const t = useMessages()
const words = computed(() => t.value.providerSettings)
const box = useTemplateRef<HTMLElement>('box')
const cancelButton = useTemplateRef<HTMLButtonElement>('cancel-button')

onMounted(() => {
  box.value?.scrollIntoView?.({ block: 'nearest' })
  cancelButton.value?.focus()
})
onBeforeUnmount(() => {
  const root = box.value
  const active = document.activeElement
  if (!root || (active && active !== document.body && !root.contains(active))) return
  root.previousElementSibling?.querySelector<HTMLInputElement>('input')?.focus()
})
</script>

<template>
  <div ref="box" class="settings-confirm" @keydown.escape.stop="emit('cancel')">
    <span role="alert">{{ question }}</span>
    <button ref="cancel-button" class="button quiet cancel" type="button" @click="emit('cancel')">
      {{ t.sessionDialogs.cancel }}
    </button>
    <button class="button danger confirm" type="button" :disabled="saving" @click="emit('confirm')">
      {{ words.confirm }}
    </button>
  </div>
</template>
