<script setup lang="ts">
/** Die Knöpfe unter „In neuem Chat fortsetzen“: starten, abbrechen, ohne Vorbereitung starten, Vollzugriff bestätigen. */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import FullConfirmation from './FullConfirmation.vue'

defineProps<{
  busy: boolean
  /** Der Worktree entsteht gerade; dann bricht der linke Knopf das ab. */
  preparing: boolean
  stopped: boolean
  /** Der angelegte Worktree wartet auf seine Vorbereitung. */
  unprepared: boolean
  ready: boolean
  /** „Ohne Rückfragen“ wartet auf die Bestätigung. */
  confirming: boolean
  label: string
}>()
defineEmits<{ cancel: []; stop: []; skipSetup: []; confirmFull: []; cancelFull: [] }>()
const t = useMessages()
const setup = computed(() => t.value.sessionDialogs.newSession.chatWorktree)
</script>

<template>
  <footer>
    <FullConfirmation
      v-if="confirming"
      autofocus
      :label="t.nativeOptions.profiles.full"
      @confirm="$emit('confirmFull')"
      @cancel="$emit('cancelFull')"
    />
    <template v-else>
      <button v-if="preparing" type="button" class="button quiet" :disabled="stopped" @click="$emit('stop')">
        {{ setup.stop }}
      </button>
      <button v-else type="button" class="button quiet" :disabled="busy" @click="$emit('cancel')">
        {{ t.nativeContinuation.cancel }}
      </button>
      <button v-if="unprepared && !busy" type="button" class="button" :disabled="!ready" @click="$emit('skipSetup')">
        {{ setup.use }}
      </button>
      <button class="button primary" :disabled="!ready">{{ label }}</button>
    </template>
  </footer>
</template>

<style scoped>
footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
