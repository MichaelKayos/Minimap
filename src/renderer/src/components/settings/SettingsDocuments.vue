<script setup lang="ts">
/**
 * Gruppe „Dokumente“ der Seite Einstellungen (app-rahmen/75): Lesedarstellung und
 * Aufbewahrung der Lokalen Historie mit denselben Feldern wie ihre Dialoge (Entscheidung
 * 21), dazu die Freigaben externer Bilder des geöffneten Ordners (Entscheidung 23, 25).
 */
import { computed } from 'vue'
import { imageGrants, withImageDecision } from '../../../../shared/external-image'
import { readerDefaults } from '../../../../shared/settings'
import { useMessages } from '../../composables/use-i18n'
import { useEnvironmentStore } from '../../stores/environment'
import { useSettingsStore } from '../../stores/settings'
import HistoryRetention from '../preview/HistoryRetention.vue'
import ReaderFields from '../preview/ReaderFields.vue'

const t = useMessages()
const settings = useSettingsStore()
const environment = useEnvironmentStore()

const folder = computed(() => environment.environment?.path)
const grants = computed(() => (folder.value ? imageGrants(settings.values.markdownImageAccess, folder.value) : []))

/** Wie „Widerrufen“ am Bild: Ein danach geladenes Bild fragt wieder. */
function remove(host: string): void {
  if (!folder.value) return
  settings.set(
    'markdownImageAccess',
    withImageDecision(settings.values.markdownImageAccess, folder.value, host, undefined)
  )
}
</script>

<template>
  <h3>{{ t.files.reader.title }}</h3>
  <ReaderFields class="settings-fields" />
  <button type="button" class="button quiet reset" @click="settings.set('markdownReader', readerDefaults())">
    {{ t.files.reader.reset }}
  </button>
  <h3>{{ t.files.history.title }}</h3>
  <HistoryRetention class="settings-retention" />
  <h3>{{ t.settingsPage.images }}</h3>
  <p v-if="!grants.length" class="settings-empty">{{ t.settingsPage.noImages }}</p>
  <ul v-else class="image-grants">
    <li v-for="grant in grants" :key="grant.host">
      <bdi class="host">{{ grant.host }}</bdi>
      <span class="decision">{{ t.settingsPage.decisions[grant.decision] }}</span>
      <button
        type="button"
        class="button quiet"
        :aria-label="t.settingsPage.removeHost(grant.host)"
        @click="remove(grant.host)"
      >
        {{ t.settingsPage.remove }}
      </button>
    </li>
  </ul>
</template>
