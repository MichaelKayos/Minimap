<script setup lang="ts">
/**
 * Der untere Rand eines neuen Chats: das Eingabefeld wie in jedem Chat, darüber der Ort, darunter Berechtigungen und
 * Modell (Slots). Ohne das Recht zu starten steht dort der Weg zu den Rechten.
 */
import type { ImageInput } from '../../composables/use-images'
import { useRemoteText } from '../../composables/use-remote-text'
import PhoneComposer from '../composer/PhoneComposer.vue'
import ScreenDock from '../frame/ScreenDock.vue'

defineProps<{
  allowed: boolean
  ready: boolean
  starting: boolean
  focused?: boolean
  /** Was hier hineingehört, wenn es kein Auftrag ist, und was der Knopf dann tut. */
  label?: string
  action?: string | undefined
  /** Was im leeren Feld steht, wenn es nicht `label` ist. */
  hint?: string
  /** Leer und ohne Fokus nur eine Zeile. */
  rests?: boolean
  images?: ImageInput | undefined
}>()
defineEmits<{ device: []; send: [] }>()
const prompt = defineModel<string>({ required: true })
const t = useRemoteText()
</script>

<template>
  <ScreenDock v-if="!allowed">
    <p>{{ t.noRight }}</p>
    <button type="button" class="button" @click="$emit('device')">{{ t.toDevice }}</button>
  </ScreenDock>
  <ScreenDock v-else is="fieldset" :disabled="starting">
    <PhoneComposer
      v-model="prompt"
      :label="label ?? t.prompt"
      :placeholder="hint ?? label ?? t.placeholder"
      :rests="rests"
      :action="action"
      :labelled="!!action"
      :ready="ready"
      :focused="focused"
      :images="images"
      :locked="starting"
      @send="$emit('send')"
    >
      <template #place><slot name="place" /></template>
      <template #options><slot name="options" /></template>
    </PhoneComposer>
  </ScreenDock>
</template>
