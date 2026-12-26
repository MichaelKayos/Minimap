<script setup lang="ts">
/** Die Tasten, die ein Handy nicht hat oder nicht einzeln sendet. */
import { computed } from 'vue'
import type { TerminalKey } from '../../composables/use-session'
import { useRemoteText } from '../../composables/use-remote-text'

defineProps<{ locked: boolean }>()
defineEmits<{ tap: [key: TerminalKey, label: string] }>()
const t = useRemoteText()
const keys = computed<[TerminalKey, string][]>(() => [
  ['left', '←'],
  ['up', '↑'],
  ['down', '↓'],
  ['right', '→'],
  ['enter', t.value.enter],
  ['escape', t.value.escape],
  ['tab', t.value.tab],
  ['backspace', t.value.backspace],
  ['interrupt', t.value.interrupt]
])
</script>

<template>
  <div class="keys" role="group" :aria-label="t.keys">
    <button
      v-for="[key, label] in keys"
      :key="key"
      type="button"
      class="button"
      :disabled="locked"
      @click="$emit('tap', key, label)"
    >
      {{ label }}
    </button>
  </div>
</template>

<style scoped>
.keys {
  display: flex;
  flex: 1 1 100%;
  flex-wrap: wrap;
  gap: 6px;
}

.keys .button {
  flex: 1 0 auto;
  min-width: 44px;
}
</style>
