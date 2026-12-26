<script setup lang="ts">
/**
 * Der Composer der Handyseite mit einem zweiten Weg neben „Senden“: „Abzweigen“ beginnt mit der Nachricht einen eigenen
 * Chat. Das geht auch, während der Agent hier arbeitet. `nur`: Diese Stelle kennt bloß das Abzweigen.
 */
import { ref } from 'vue'
import { ShieldCheck, Split } from '@lucide/vue'
import ComposerChoice from '@src/renderer/src/phone/components/composer/ComposerChoice.vue'
import PhoneComposer from '@src/renderer/src/phone/components/composer/PhoneComposer.vue'

const slots = defineSlots<{ ab?(): unknown }>()
const props = defineProps<{ hinweis: string; laeuft?: boolean; nur?: boolean; ohne?: boolean }>()
const emit = defineEmits<{ senden: [text: string]; abzweigen: [text: string] }>()
const text = ref('')
const zugriff = ref('ask')
function ab(art: 'senden' | 'abzweigen'): void {
  const inhalt = text.value.trim()
  if (!inhalt) return
  text.value = ''
  if (art === 'senden' && !props.nur) emit('senden', inhalt)
  else emit('abzweigen', inhalt)
}
</script>

<template>
  <div class="dock">
    <PhoneComposer
      v-model="text"
      :label="hinweis"
      :placeholder="hinweis"
      :ready="!!text.trim() && !laeuft"
      :interruptible="!!laeuft"
      :action="nur ? 'Abzweigen' : undefined"
      :labelled="!!nur"
      rests
      @send="ab('senden')"
    >
      <template v-if="slots.ab" #place><slot name="ab" /></template>
      <template #options>
        <ComposerChoice
          label="Berechtigungen"
          :value="zugriff"
          :shown="zugriff === 'all' ? 'Alles erlauben' : 'Erst fragen'"
          class="zugriff"
          @pick="zugriff = $event"
        >
          <template #icon><ShieldCheck aria-hidden="true" /></template>
          <option value="ask">Erst fragen</option>
          <option value="all">Alles erlauben</option>
        </ComposerChoice>
        <button
          v-if="!nur && !ohne"
          type="button"
          class="icon-button gabel"
          aria-label="Abzweigen"
          :disabled="!text.trim()"
          @mousedown.prevent
          @click="ab('abzweigen')"
        >
          <Split aria-hidden="true" />
        </button>
      </template>
    </PhoneComposer>
  </div>
</template>

<style scoped>
.zugriff {
  margin-right: auto;
}

/* Neben „Senden“, auch wenn davor „Unterbrechen“ steht. */
.gabel {
  flex: none;
  order: 1;
  color: var(--accent);
  background: var(--selected);
  border: 0;
  border-radius: var(--radius-round);
}

.gabel:disabled {
  color: var(--composer-label);
  background: transparent;
  opacity: 0.6;
}

.dock :deep(.send) {
  order: 2;
}
</style>
