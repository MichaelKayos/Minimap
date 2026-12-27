<script setup lang="ts">
/** Titel eines neuen Tickets und die Datei, die daraus entsteht; dazwischen stehen weitere Felder, wenn der Dialog sie hat. */
import { useMessages } from '../../composables/use-i18n'

defineProps<{
  /** Der Pfad der Datei, relativ zur Umgebung. */
  result: string
}>()
defineSlots<{ default?(): unknown }>()
const title = defineModel<string>({ required: true })
const t = useMessages()
</script>

<template>
  <label class="field">
    <span class="caption">{{ t.workflow.newTicket.name }}</span>
    <input v-model="title" type="text" maxlength="200" required autofocus aria-describedby="new-ticket-result" />
  </label>
  <slot />
  <div class="field">
    <span class="caption">{{ t.workflow.newTicket.result }}</span>
    <p id="new-ticket-result" class="path">{{ result }}</p>
  </div>
</template>
