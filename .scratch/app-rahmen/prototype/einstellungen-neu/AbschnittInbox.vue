<script setup lang="ts">
/**
 * Die Abschnitte der Gruppe „Inbox“ (app-rahmen/83, Entscheidungen 1 und 6): die echten Teile der Inbox-Einstellungen,
 * je Abschnitt ein Zuhause. Neu sind die Dichte als Zeile ohne die Breitenregler und die Grenzen als Zahlenfelder, die
 * beim Verlassen gelten; Pausieren und Notstopp stehen hier nicht. In „Verbindungen“ blendet der Clickdummy die
 * Zugriffe aus, die schon unter „Kommunikation“ stehen; beim Bau verliert `InboxConnections.vue` sie. Vier Abschnitte
 * (Entscheidung 13): Benachrichtigungen stehen unter Nachrichten, Diagnose unter Verbindungen; Projekt einrichten und
 * Migration gehören zur Inbox selbst, Austausch und globale Vorlagen zu Allgemein.
 */
import { computed, onMounted, ref } from 'vue'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useInboxDelivery } from '@src/renderer/src/stores/inbox-delivery'
import { useInboxViewStore } from '@src/renderer/src/stores/inbox-view'
import InboxAlerts from '@src/renderer/src/components/agent-inbox/InboxAlerts.vue'
import InboxCommunicationSettings from '@src/renderer/src/components/agent-inbox/InboxCommunicationSettings.vue'
import InboxConnections from '@src/renderer/src/components/agent-inbox/InboxConnections.vue'
import InboxDiagnosis from '@src/renderer/src/components/agent-inbox/InboxDiagnosis.vue'
import InboxOrganization from '@src/renderer/src/components/agent-inbox/InboxOrganization.vue'
import '@src/renderer/src/components/agent-inbox/inbox-view.css'
import type { SectionId } from './abschnitte'
import SettingsRow from './SettingsRow.vue'
import { toggled, validField } from './speichern'
import { words } from './texte'

defineProps<{ section: SectionId }>()
const t = useMessages()
const w = computed(() => words())
const memory = useInboxViewStore()
const delivery = useInboxDelivery()
const settings = computed(() => delivery.snapshot.settings)

/** Hintergrundbetrieb als Zeile, mit „Ordner“ statt „Umgebung“ und ohne den Satz darunter (Entscheidungen 6 und 8). */
const inbox = useInboxStore()
const background = ref<'on' | 'off' | 'unavailable'>()
const busy = ref(false)
async function runInBackground(next?: boolean): Promise<void> {
  if (busy.value) return
  busy.value = true
  const status = await inbox.background(next)
  background.value = status === 'on' || status === 'unavailable' ? status : 'off'
  busy.value = false
}
onMounted(() => void runInBackground())

const limits = [
  { key: 'concurrent', min: 1, max: 32 },
  { key: 'activations', min: 1, max: 100 },
  { key: 'delegations', min: 0, max: 100 },
  { key: 'turnMinutes', min: 1, max: 1440 },
  { key: 'chainMinutes', min: 1, max: 1440 },
  { key: 'hourly', min: 1, max: 1000, optional: true },
  { key: 'perAgent', min: 1, max: 1000, optional: true },
  { key: 'activeChains', min: 1, max: 100, optional: true },
  { key: 'queue', min: 1, max: 1000, optional: true }
] as const
type LimitKey = (typeof limits)[number]['key']
const shown = (key: LimitKey): number | '' => settings.value[key] || ''

/** Eine Grenze gilt beim Verlassen des Feldes, wenn sie gültig ist (Entscheidung 4); sonst nennt die Zeile den Bereich. */
const invalid = ref<ReadonlySet<string>>(new Set())
function setLimit(key: LimitKey, event: Event): void {
  const field = validField(event)
  invalid.value = toggled(invalid.value, key, !field)
  if (!field) return
  const next = { ...settings.value, [key]: field.valueAsNumber }
  // Eine leere freie Grenze heißt „Ohne Grenze“.
  if (field.value === '') delete next[key]
  void delivery.configure(next)
}
</script>

<template>
  <template v-if="section === 'inbox-messages'">
    <SettingsRow :label="w.density" setting="density" group>
      <span class="segmented" role="group" :aria-label="w.density">
        <button
          v-for="name in ['standard', 'compact'] as const"
          :key="name"
          type="button"
          :aria-pressed="memory.preferences.compact === (name === 'compact')"
          @click="memory.configure({ compact: name === 'compact' })"
        >
          {{ t.inbox.view[name] }}
        </button>
      </span>
    </SettingsRow>
    <InboxOrganization />
    <div data-setting="alerts"><InboxAlerts /></div>
    <h2>{{ w.backgroundTitle }}</h2>
    <SettingsRow :label="w.background" setting="background">
      <span v-if="background === 'unavailable'" class="state">{{ w.backgroundMissing }}</span>
      <input
        type="checkbox"
        :checked="background === 'on'"
        :disabled="busy || background === 'unavailable'"
        @change="runInBackground(background !== 'on')"
      />
    </SettingsRow>
  </template>
  <template v-else-if="section === 'inbox-limits'">
    <div data-setting="limits">
      <SettingsRow
        v-for="limit in limits"
        :key="limit.key"
        :label="t.inbox.delivery.settings.fields[limit.key]"
        :setting="`limit-${limit.key}`"
      >
        <span v-if="invalid.has(limit.key)" class="state error">{{ w.range(limit.min, limit.max) }}</span>
        <input
          type="number"
          :required="!('optional' in limit)"
          :min="limit.min"
          :max="limit.max"
          :value="shown(limit.key)"
          :placeholder="'optional' in limit ? w.noLimit : undefined"
          @change="setLimit(limit.key, $event)"
        />
      </SettingsRow>
    </div>
  </template>
  <div v-else-if="section === 'inbox-rights'" data-setting="trust">
    <InboxCommunicationSettings />
  </div>
  <div v-else-if="section === 'inbox-mcp'" class="inbox-mcp inbox-diagnosis-draft">
    <InboxConnections />
    <div data-setting="diagnosis"><InboxDiagnosis /></div>
  </div>
</template>

<style>
/* Die Zugriffe stehen unter „Kommunikation“ (Entscheidung 6). */
.inbox-mcp > .inbox-access {
  display: none;
}
/* „Unbekannt“ ist kein „braucht dich“ (DESIGN.md, The Colour Is State). */
.inbox-diagnosis-draft .warning {
  color: var(--muted);
}
</style>
