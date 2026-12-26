<script setup lang="ts">
/** Der Knopf an einer fertigen Antwort: Ab hier geht die nächste Nachricht einen eigenen Weg. */
import { Split } from '@lucide/vue'
import { gistOfText } from '../../../../../shared/remote/gist'
import type { Spot } from '../../composables/use-branches'
import { useRemoteText } from '../../composables/use-remote-text'

const props = defineProps<{
  /** Der Auftrag, zu dem die Antwort gehört; ohne ihn lässt sich hier nichts abzweigen. */
  turn: string | undefined
  text: string
  /** Die gewählte Stelle. */
  chosen: string | undefined
}>()
const emit = defineEmits<{ pick: [spot: Spot] }>()
const t = useRemoteText()
function pick(): void {
  if (props.turn !== undefined) emit('pick', { turn: props.turn, text: gistOfText(props.text) ?? '' })
}
</script>

<template>
  <button
    v-if="turn !== undefined"
    type="button"
    class="button quiet"
    :aria-label="t.branchHere"
    :aria-pressed="chosen === turn"
    @click="pick"
  >
    <Split :size="16" aria-hidden="true" />{{ t.branchOff }}
  </button>
</template>

<style scoped>
button {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 0 8px;
  font-size: var(--text-s);
}

button[aria-pressed='true'] {
  color: var(--accent);
}
</style>
