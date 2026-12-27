<script setup lang="ts">
/**
 * Inbox › Nachrichten auf der Seite Einstellungen (app-rahmen/87, Plan Entscheidungen 6, 8, 13 und 15; Entwurf
 * `AbschnittInbox.vue`): Dichte, Rückkehr, Desktop-Benachrichtigungen und der Hintergrundbetrieb als Zeilen. Ohne
 * Breitenregler, die stehen unter „Ansicht und Filter“ der Inbox. Geschrieben wird erst, wenn das Gedächtnis der Inbox geladen ist,
 * sonst überschriebe der Anfangszustand die gespeicherten Vorlieben.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useInboxViewStore } from '../../stores/inbox-view'
import InboxAlerts from '../agent-inbox/InboxAlerts.vue'
import InboxBackground from '../agent-inbox/InboxBackground.vue'
import InboxOrganization from '../agent-inbox/InboxOrganization.vue'
import SettingsRow from './SettingsRow.vue'

const t = useMessages()
const words = computed(() => t.value.inbox.view)
const memory = useInboxViewStore()
</script>

<template>
  <SettingsRow :label="t.settingsPage.density" setting="density" group>
    <span class="segmented" role="group" :aria-label="t.settingsPage.density">
      <button
        v-for="name in ['standard', 'compact'] as const"
        :key="name"
        type="button"
        :data-density="name"
        :disabled="!memory.ready"
        :aria-pressed="memory.preferences.compact === (name === 'compact')"
        @click="memory.configure({ compact: name === 'compact' })"
      >
        {{ words[name] }}
      </button>
    </span>
  </SettingsRow>
  <InboxOrganization />

  <InboxAlerts />

  <h2>{{ t.settingsPage.backgroundTitle }}</h2>
  <InboxBackground />
</template>
