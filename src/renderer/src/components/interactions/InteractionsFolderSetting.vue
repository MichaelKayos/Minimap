<script setup lang="ts">
/**
 * Die Aktivierung der Entscheidungen im Abschnitt „Entscheidungen“ der Seite Einstellungen (agent-driven-interactions/10,
 * Q75, Q92; die Gruppe gibt es nur, solange die Erweiterung läuft, `settings/settings-sections.ts`): Wie für alle
 * Ordner, Ein oder Aus, mit dem Zustand als Wort. Gesperrt, wenn dieser Build keinen Lauf vorbereitet; nimmt die CLI
 * den Server nicht an, bleibt nur „Aus“ wählbar (Store `interaction-access`). Die Wahl gilt ab dem nächsten Lauf und
 * ändert keine Konfiguration von Claude.
 */
import { onBeforeUnmount, onMounted } from 'vue'
import { ACTIVATION_CHOICES, type ActivationChoice } from '../../../../shared/interactions/activation'
import { useMessages } from '../../composables/use-i18n'
import { useInteractionAccessStore } from '../../stores/interaction-access'
import SettingsRow from '../settings/SettingsRow.vue'

const t = useMessages()
const access = useInteractionAccessStore()

const label = (choice: ActivationChoice, globalDefault: boolean): string =>
  choice === 'default'
    ? t.value.interactionAccess.choice.default(globalDefault)
    : t.value.interactionAccess.choice[choice]

let stop: (() => void) | undefined
onMounted(() => (stop = access.follow()))
onBeforeUnmount(() => stop?.())
</script>

<template>
  <SettingsRow v-if="access.state && access.status" :label="t.settingsPage.interactionsFolder" setting="interactions">
    <select
      name="interactions-folder"
      :value="access.state.choice"
      :disabled="access.status.disabled"
      @change="access.choose(($event.target as HTMLSelectElement).value as ActivationChoice)"
    >
      <option
        v-for="choice in ACTIVATION_CHOICES"
        :key="choice"
        :value="choice"
        :disabled="access.status.limited && choice !== 'off' && choice !== access.state.choice"
      >
        {{ label(choice, access.state.globalDefault) }}
      </option>
    </select>
    <span role="status" :data-state="access.status.word">{{ t.interactionAccess.state[access.status.word] }}</span>
  </SettingsRow>
</template>
