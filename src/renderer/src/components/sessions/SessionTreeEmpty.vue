<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSessionFilters } from '../../stores/session-filters'
import { useSessionsStore } from '../../stores/sessions'
import AppIcon from '../ui/AppIcon.vue'
import SessionFilterNoMatch from './SessionFilterNoMatch.vue'

/**
 * Der leere Session-Baum: ein Fehler beim Laden, kein Treffer für die Filter (app-rahmen/72)
 * oder noch gar keine Session.
 */
/** „Filter löschen“ gibt den Fokus an den Knopf „Filtern“, der Baum ist danach wieder voll. */
const emit = defineEmits<{ 'new-session': [] }>()
const store = useSessionsStore()
const filters = useSessionFilters()
const t = useMessages()

/** Der Knopf eines leeren Baums („Neue Session“). */
const emptyAction = useTemplateRef<HTMLButtonElement>('emptyAction')
const noMatch = useTemplateRef('noMatch')

/** Setzt den Fokus auf den Knopf, wenn es einen bedienbaren gibt. */
function focusAction(): boolean {
  if (noMatch.value) {
    noMatch.value.focus()
    return true
  }
  const button = emptyAction.value
  if (!button || button.disabled) return false
  button.focus()
  return true
}

defineExpose({ focusAction })
</script>

<template>
  <div v-if="store.failure" class="empty" role="alert">
    <p>{{ store.failure.text }}</p>
  </div>
  <SessionFilterNoMatch v-else-if="filters.active" ref="noMatch" class="empty" @cleared="filters.focusButton()" />
  <div v-else-if="store.sessions" class="empty">
    <p>{{ t.sidebar.empty }}</p>
    <button ref="emptyAction" type="button" class="button quiet" @click="emit('new-session')">
      <AppIcon name="plus" /> {{ t.sidebar.newSession }}
    </button>
  </div>
</template>

<style scoped>
.empty {
  display: grid;
  justify-items: start;
  gap: 10px;
  padding: 6px 16px;
  color: var(--muted);
}

.empty p {
  margin: 0;
}
</style>
