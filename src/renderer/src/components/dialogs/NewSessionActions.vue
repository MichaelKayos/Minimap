<script setup lang="ts">
/**
 * Die Knopfleiste am Fuß des Dialogs „Neue Session“: optional „Zurücksetzen“,
 * „Abbrechen“ und „Starten“ mit Tastaturkürzel.
 */
import { useMessages } from '../../composables/use-i18n'

defineProps<{
  showReset: boolean
  preparing: boolean
  startBlocked: boolean
  startHint: string | undefined
  startLabel: string
  enterShortcut: string
}>()
defineEmits<{ reset: []; cancel: []; submit: [] }>()

const t = useMessages()
</script>

<template>
  <div class="actions">
    <template v-if="showReset">
      <button
        type="button"
        class="button quiet reset"
        :title="t.sessionDialogs.newSession.resetHint"
        aria-describedby="new-session-reset-hint"
        @click="$emit('reset')"
      >
        {{ t.sessionDialogs.newSession.reset }}
      </button>
      <span id="new-session-reset-hint" class="visually-hidden">{{ t.sessionDialogs.newSession.resetHint }}</span>
    </template>
    <button type="button" class="button quiet" :disabled="preparing" @click="$emit('cancel')">
      {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
    </button>
    <button
      type="button"
      class="button primary start"
      :disabled="startBlocked"
      :title="startHint"
      @click="$emit('submit')"
    >
      {{ startLabel }}
      <kbd>{{ enterShortcut }}</kbd>
    </button>
  </div>
</template>

<style scoped>
.reset {
  margin-right: auto;
}

.actions {
  flex-wrap: wrap;
}
</style>
