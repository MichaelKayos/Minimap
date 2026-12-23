<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'

/**
 * Bestätigung des Profils `full` an Ort und Stelle, ohne Dialog des Systems (cli-aufrufe/40, Q11):
 * der Zustand als Wort, „Bestätigen“ und „Abbrechen“. Wann sie fragt, entscheidet, wer sie zeigt: der native Chat
 * einmal je Session, der Dialog „Neue Session“ und das Inbox-Profil bei jedem Start oder Speichern (Ticket 41).
 * `item`: im Menü sind die Knöpfe Menüeinträge und laufen mit den Pfeiltasten. `autofocus`: „Bestätigen“ bekommt beim
 * Erscheinen den Fokus (an Stelle der Knöpfe in Dialog und Inbox-Profil). Nur im Menü sind die Knöpfe klein; in einer
 * Fußleiste haben sie die Größe der Knöpfe, die sie ersetzen, damit die Leiste nicht springt.
 */
const props = defineProps<{ label: string; item?: boolean; autofocus?: boolean }>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions.fullConfirmation)
const role = computed(() => (props.item ? 'menuitem' : undefined))
const tabindex = computed(() => (props.item ? -1 : undefined))
const confirm = useTemplateRef('confirm')
const focus = () => confirm.value?.focus({ preventScroll: true })
onMounted(() => {
  if (props.autofocus) focus()
})
defineExpose({ focus })
</script>
<template>
  <div class="full-confirmation control-row" :class="{ 'in-menu': item }" role="group" :aria-label="label">
    <span class="state">{{ t.pending }}</span>
    <button
      ref="confirm"
      type="button"
      class="button danger confirm"
      :class="{ small: item }"
      :role="role"
      :tabindex="tabindex"
      @click="emit('confirm')"
    >
      {{ t.confirm }}
    </button>
    <button
      type="button"
      class="button quiet cancel"
      :class="{ small: item }"
      :role="role"
      :tabindex="tabindex"
      @click="emit('cancel')"
    >
      {{ t.cancel }}
    </button>
  </div>
</template>
<style scoped>
.full-confirmation {
  gap: 6px;
}
.full-confirmation.in-menu {
  padding: 2px 8px 6px;
}
.state {
  margin-right: auto;
  color: var(--red);
  font-size: var(--text-s);
}
</style>
