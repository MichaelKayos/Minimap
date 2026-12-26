<script setup lang="ts">
/**
 * Bedienung eines verbundenen Terminals: Tasten und Text einfügen mit dem Recht dazu, ein ganzer Auftrag nur, wenn die
 * Eingabe von Claude frei und leer ist (`writable`). Enter und Strg+C wirken sofort und fragen vorher nach. Die Rückfrage zu
 * Enter gilt nur für den Bildschirm, auf dem getippt wurde; Strg+C meint das Laufende und gilt für den aktuellen Stand.
 */
import { computed, ref, watch } from 'vue'
import type { RemoteView } from '../../../../../shared/remote'
import type { TerminalKey } from '../../composables/use-session'
import { useRemoteText } from '../../composables/use-remote-text'
import { canType } from '../../sessions/session-dock'
import ConfirmDock from './ConfirmDock.vue'
import PhoneComposer from '../composer/PhoneComposer.vue'
import TerminalKeys from './TerminalKeys.vue'
import ScreenDock from '../frame/ScreenDock.vue'

const props = defineProps<{ view: RemoteView; locked: boolean }>()
const emit = defineEmits<{ press: [key: TerminalKey, sequence: number]; type: []; send: [] }>()
const draft = defineModel<string>({ required: true })
const t = useRemoteText()
const steers = computed(() => !!props.view.control && !!props.view.terminal?.interactive)
const pending = ref<{ key: TerminalKey; label: string; sequence: number }>()
watch(
  () => props.view.sequence,
  () => {
    if (pending.value?.key !== 'interrupt') pending.value = undefined
  }
)

function tap(key: TerminalKey, label: string): void {
  const { sequence } = props.view
  if (key === 'enter' || key === 'interrupt') pending.value = { key, label, sequence }
  else emit('press', key, sequence)
}
function confirm(): void {
  if (pending.value) {
    const { key, sequence } = pending.value
    emit('press', key, key === 'interrupt' ? props.view.sequence : sequence)
  }
  pending.value = undefined
}
</script>

<template>
  <ConfirmDock
    v-if="pending"
    :question="t.keyWarning"
    :action="pending.label"
    :locked="locked"
    @confirm="confirm"
    @cancel="pending = undefined"
  />
  <ScreenDock v-else>
    <TerminalKeys v-if="steers" :locked="locked" @tap="tap" />
    <PhoneComposer
      v-model="draft"
      :label="view.writable ? t.placeholder : t.type"
      :placeholder="view.writable ? t.placeholder : t.type"
      :ready="!!draft.trim()"
      :locked="locked"
      :silent="!view.writable"
      @send="$emit('send')"
    >
      <template v-if="steers" #options>
        <button type="button" class="button quiet type" :disabled="locked || !canType(draft)" @click="$emit('type')">
          {{ t.type }}
        </button>
      </template>
    </PhoneComposer>
  </ScreenDock>
</template>

<style scoped>
.type {
  margin-right: auto;
}
</style>
