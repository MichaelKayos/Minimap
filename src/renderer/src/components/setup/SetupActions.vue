<script setup lang="ts">
import { computed } from 'vue'
import type { AgentProviderId } from '../../../../shared/agent-provider'
import { useMessages } from '../../composables/use-i18n'
import { setupSessionStarts, submitLabel as submitKey } from '../../setup/setup-state'
import { useStartupStore } from '../../stores/startup'
import AppIcon from '../ui/AppIcon.vue'
import ProviderSegment from '../sessions/ProviderSegment.vue'
import StartSessionToggle from '../workflow/StartSessionToggle.vue'

/**
 * Der Fuß von „Projekt einrichten“: ist alles getan, nur „Schließen“, sonst
 * oben die Wahl der Session samt Anbieter und darunter rechts „Abbrechen“ und
 * „Einrichten“ (das Absenden übernimmt das Formular des Dialogs).
 */
const props = defineProps<{
  closeOnly: boolean
  busy: boolean
  canSubmit: boolean
  /** Ohne Plan gibt es nichts, wonach eine Session starten könnte. */
  showChoice: boolean
  keys: { cancel: string; submit: string }
}>()
/** Ob danach die Einrichtungs-Session startet; der Knopf sagt es. */
const startSession = defineModel<boolean>('startSession', { required: true })
const providerId = defineModel<AgentProviderId>('providerId', { required: true })
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
/** Ohne bereiten gewählten Anbieter startet danach keine Session; der Knopf sagt es. */
const startup = useStartupStore()
const startNow = computed(() =>
  setupSessionStarts(
    startSession.value,
    providerId.value,
    startup.providerState(providerId.value),
    startup.sessionBlock
  )
)

const submitLabel = computed(() => t.value.setup.dialog[submitKey(props.busy, startNow.value)])
const showPlay = computed(() => startNow.value && !props.busy)
</script>

<template>
  <template v-if="closeOnly">
    <button type="button" class="button primary" @click="emit('close')">{{ t.setup.dialog.close }}</button>
  </template>
  <template v-else>
    <!-- Neben dem Knopf, dessen Wortlaut er ändert; der Fuß scrollt nicht mit. -->
    <StartSessionToggle
      v-if="showChoice"
      v-model="startSession"
      class="in-footer"
      :label="t.setup.dialog.startSession"
      :hint="t.setup.dialog.startSessionHint"
      hint-id="setup-session-hint"
      :disabled="busy"
    />
    <ProviderSegment
      v-if="showChoice && startSession"
      v-model="providerId"
      compact
      :disabled="busy"
      class="setup-provider"
    />
    <div class="buttons">
      <button type="button" class="button quiet" :disabled="busy" @click="emit('close')">
        {{ t.setup.dialog.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
      <!-- Wie bei „Neues Feature“: Der Knopf sagt, dass danach eine Session startet. -->
      <button type="submit" class="button primary" :disabled="!canSubmit">
        <AppIcon v-if="showPlay" name="play" />
        {{ submitLabel }}
        <kbd v-if="!busy">{{ keys.submit }}</kbd>
      </button>
    </div>
  </template>
</template>

<style scoped>
/* Der Fuß: oben die Session über die ganze Breite, darunter die Knöpfe, rechts. */
.session-choice.in-footer,
.setup-provider {
  flex: 1 1 100%;
}

.session-choice.in-footer {
  gap: 2px;
}

.in-footer :deep(small.toggle-hint) {
  line-height: 1.45;
  max-width: 62ch;
}

.buttons {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
</style>
