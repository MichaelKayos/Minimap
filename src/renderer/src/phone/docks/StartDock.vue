<script setup lang="ts">
/**
 * Der untere Rand eines neuen Chats: die Auswahl (Slot) und das Eingabefeld wie in jedem Chat. Ohne das Recht zu
 * starten steht dort der Weg zu den Rechten.
 */
import { onMounted, useTemplateRef } from 'vue'
import { useRemoteText } from '../composables/use-remote-text'

const props = defineProps<{ allowed: boolean; ready: boolean; starting: boolean; focused: boolean }>()
defineEmits<{ device: [] }>()
const prompt = defineModel<string>({ required: true })
const t = useRemoteText()
const field = useTemplateRef('field')
onMounted(() => {
  if (props.focused) field.value?.focus()
})
</script>

<template>
  <div v-if="!allowed" class="dock">
    <p>{{ t.noRight }}</p>
    <button type="button" class="button" @click="$emit('device')">{{ t.toDevice }}</button>
  </div>
  <fieldset v-else class="dock" :disabled="starting">
    <slot />
    <textarea
      ref="field"
      v-model="prompt"
      rows="1"
      maxlength="4000"
      :placeholder="t.placeholder"
      :aria-label="t.prompt"
    />
    <button class="button primary" :disabled="!ready">{{ t.send }}</button>
  </fieldset>
</template>

<style scoped>
fieldset {
  min-width: 0;
  margin: 0;
  border-width: 1px 0 0;
}
</style>
