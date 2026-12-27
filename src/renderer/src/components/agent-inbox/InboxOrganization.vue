<script setup lang="ts">
/**
 * Die Rückkehr in die Inbox als Zeilen der Seite Einstellungen, unter Inbox › Nachrichten (app-rahmen/87):
 * Rückkehrübersicht und Archivieren inaktiver Verläufe. Geschrieben wird erst, wenn das Gedächtnis geladen ist.
 */
import { useMessages } from '../../composables/use-i18n'
import { useInboxViewStore } from '../../stores/inbox-view'
import SettingsRow from '../settings/SettingsRow.vue'

const t = useMessages()
const memory = useInboxViewStore()
const choices = [0, 30, 90, 180] as const
function select(event: Event) {
  const field = event.target
  if (!(field instanceof HTMLSelectElement)) return
  const days = choices.find((value) => value === Number(field.value))
  if (days !== undefined) memory.update({ kind: 'archiveDays', days })
}
</script>
<template>
  <SettingsRow :label="t.inbox.view.overview" setting="overview">
    <input
      type="checkbox"
      name="overview"
      :disabled="!memory.ready"
      :checked="!!memory.preferences.overview"
      @change="memory.configure({ overview: !memory.preferences.overview })"
    />
  </SettingsRow>
  <SettingsRow :label="t.inbox.view.archiveIdle" setting="archive">
    <select name="archive" :disabled="!memory.ready" :value="memory.state.archiveDays ?? 0" @change="select">
      <option v-for="days in choices" :key="days" :value="days">
        {{ days ? t.inbox.view.days(days) : t.inbox.view.never }}
      </option>
    </select>
  </SettingsRow>
</template>
