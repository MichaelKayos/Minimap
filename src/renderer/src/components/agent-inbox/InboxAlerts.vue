<script setup lang="ts">
/**
 * Die Desktop-Benachrichtigungen der Inbox als Zeilen der Seite Einstellungen, unter Inbox › Nachrichten
 * (app-rahmen/87, Plan Entscheidung 15): ein Haken für alle, die Ruhezeit (agent-inbox/57), darunter die Ereignisse als
 * Unterüberschrift. Geschrieben wird erst, wenn das Gedächtnis der Inbox geladen ist.
 */
import { computed } from 'vue'
import * as v from 'valibot'
import { defaultQuietHours, quietHours, type QuietHours } from '../../../../shared/agent-inbox/quiet-hours'
import { noticeKinds, type NoticeKind } from '../../../../shared/agent-inbox/view-memory'
import { useMessages } from '../../composables/use-i18n'
import { useInboxViewStore } from '../../stores/inbox-view'
import SettingsRow from '../settings/SettingsRow.vue'

const messages = useMessages()
const labels = computed(() => messages.value.inboxAlerts)
const memory = useInboxViewStore()
const options = computed(() => memory.state.notices ?? { enabled: false, kinds: [...noticeKinds] })

const quiet = computed(() => memory.state.quiet ?? defaultQuietHours)
const quietOff = computed(() => !memory.ready || !options.value.enabled)

function setQuiet(change: Partial<QuietHours>) {
  const next = v.safeParse(quietHours, { ...quiet.value, ...change })
  // Ein geleertes Zeitfeld schreibt nichts.
  if (next.success) memory.update({ kind: 'quiet', value: next.output })
}
const copy = () => ({ ...options.value, kinds: [...options.value.kinds] })
const timeOf = (event: Event) => (event.target instanceof HTMLInputElement ? event.target.value : '')

function toggle(kind?: NoticeKind) {
  const { enabled, kinds } = options.value
  if (!kind) {
    memory.update({ kind: 'notices', value: { ...copy(), enabled: !enabled } })
    return
  }
  const next = kinds.includes(kind) ? kinds.filter((item) => item !== kind) : [...kinds, kind]
  memory.update({ kind: 'notices', value: { ...copy(), kinds: next } })
}
</script>
<template>
  <SettingsRow :label="labels.enabled" setting="alerts">
    <input type="checkbox" name="alerts" :checked="options.enabled" :disabled="!memory.ready" @change="toggle()" />
  </SettingsRow>
  <SettingsRow :label="labels.quiet" setting="quiet">
    <input
      type="checkbox"
      name="quiet"
      :checked="quiet.enabled"
      :disabled="quietOff"
      @change="setQuiet({ enabled: !quiet.enabled })"
    />
  </SettingsRow>
  <template v-if="quiet.enabled">
    <SettingsRow v-for="edge in ['from', 'to'] as const" :key="edge" :label="labels[edge]" :setting="`quiet-${edge}`">
      <input
        type="time"
        :name="`quiet-${edge}`"
        :value="quiet[edge]"
        :disabled="quietOff"
        @change="setQuiet({ [edge]: timeOf($event) })"
      />
    </SettingsRow>
  </template>
  <h2>{{ labels.events }}</h2>
  <SettingsRow v-for="kind in noticeKinds" :key="kind" :label="labels.kinds[kind]" :setting="`alerts-${kind}`">
    <input
      type="checkbox"
      :name="`alerts-${kind}`"
      :checked="options.kinds.includes(kind)"
      :disabled="!memory.ready || !options.enabled"
      @change="toggle(kind)"
    />
  </SettingsRow>
  <p v-if="memory.failed" class="state error" role="alert">{{ labels.failed }}</p>
</template>
