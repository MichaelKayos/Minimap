<script lang="ts">
import { shallowRef } from 'vue'
import type { readerDefaults as defaults } from '@src/shared/settings'
type MarkdownReader = ReturnType<typeof defaults>
/** Der Stand vor „Zurücksetzen“, über ein Neuzeichnen des Abschnitts hinweg (das Setzen zeichnet ihn neu). */
const before = shallowRef<{ reader: MarkdownReader | undefined }>()
let undoTimer: ReturnType<typeof setTimeout> | undefined
</script>

<script setup lang="ts">
/**
 * Abschnitt „Dokumente“ (app-rahmen/83): die echte Lesedarstellung (`ReaderFields.vue`) in Zeilen, „Lesedarstellung
 * zurücksetzen“ in ihrer Überschrift, die Aufbewahrung der Lokalen Historie ohne „Übernehmen“ (gilt beim Verlassen
 * eines gültigen Feldes, Entscheidung 4) und die Freigaben externer Bilder, mit „Dieser Ordner“ einmal in ihrer Überschrift.
 */
import { computed, ref, watch } from 'vue'
import { imageGrants, withImageDecision } from '@src/shared/external-image'
import { readerDefaults } from '@src/shared/settings'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import ReaderFields from '@src/renderer/src/components/preview/ReaderFields.vue'
import SettingsRow from './SettingsRow.vue'
import { toggled, validField } from './speichern'
import { words } from './texte'

const t = useMessages()
const w = computed(() => words())
const settings = useSettingsStore()
const environment = useEnvironmentStore()
const history = computed(() => t.value.files.history)

const folder = computed(() => environment.environment?.path)
/** Natürlich sortiert: bilder-2 vor bilder-10. */
const grants = computed(() =>
  (folder.value ? imageGrants(settings.values.markdownImageAccess, folder.value) : []).toSorted((a, b) =>
    a.host.localeCompare(b.host, undefined, { numeric: true })
  )
)

/** „Zurücksetzen“ gilt sofort; einige Sekunden lang steht „Rückgängig“ daneben (Critique Runde 2, F27). */
function resetReader(): void {
  const current = settings.values.markdownReader
  before.value = { reader: current && { ...current } }
  settings.set('markdownReader', readerDefaults())
  clearTimeout(undoTimer)
  undoTimer = setTimeout(() => (before.value = undefined), 8000)
}
function undoReset(): void {
  if (before.value?.reader) settings.set('markdownReader', before.value.reader)
  before.value = undefined
}

function remove(host: string): void {
  if (!folder.value) return
  settings.set(
    'markdownImageAccess',
    withImageDecision(settings.values.markdownImageAccess, folder.value, host, undefined)
  )
}

/** Die Aufbewahrung: Ein Haken gilt sofort, eine Zahl beim Verlassen des Feldes, wenn sie gültig ist. */
const policy = ref({ ...settings.values.markdownHistory })
watch(
  () => settings.values.markdownHistory,
  (stored) => (policy.value = { ...stored })
)
const invalid = ref<ReadonlySet<string>>(new Set())
function commit(key?: string, event?: Event): void {
  if (key && event) {
    const field = validField(event)
    invalid.value = toggled(invalid.value, key, !field)
    if (!field) return
  }
  settings.set('markdownHistory', { ...policy.value })
}
const limits = [
  { key: 'days', max: 3650 },
  { key: 'perFile', max: 500 },
  { key: 'mib', max: 4096 }
] as const
</script>

<template>
  <h2 class="with-action" data-setting="reader">
    {{ t.files.reader.title }}
    <span class="heading-end">
      <template v-if="before">
        <span class="state" role="status">{{ w.resetDone }}</span>
        <button type="button" class="button quiet" @click="undoReset">{{ w.undo }}</button>
      </template>
      <button v-else type="button" class="button quiet" @click="resetReader">{{ w.resetReader }}</button>
      <span class="scope">{{ w.allFolders }}</span>
    </span>
  </h2>
  <ReaderFields class="settings-reader" data-setting="reader-fields" />

  <h2 class="with-action" data-setting="history">
    {{ t.files.history.title }}<span class="scope">{{ w.allFolders }}</span>
  </h2>
  <SettingsRow :label="history.enabled" setting="history-enabled">
    <input v-model="policy.enabled" type="checkbox" @change="commit()" />
  </SettingsRow>
  <SettingsRow v-for="limit in limits" :key="limit.key" :label="history[limit.key]" :setting="`history-${limit.key}`">
    <span v-if="invalid.has(limit.key)" class="state error">{{ w.range(1, limit.max) }}</span>
    <input
      v-model.number="policy[limit.key]"
      type="number"
      required
      min="1"
      :max="limit.max"
      :disabled="!policy.enabled"
      @change="commit(limit.key, $event)"
    />
  </SettingsRow>

  <h2 class="with-action" data-setting="images">
    {{ t.settingsPage.images }}<span class="scope">{{ w.folderScope }}</span>
  </h2>
  <p v-if="!grants.length" class="settings-empty">{{ t.settingsPage.noImages }}</p>
  <SettingsRow v-for="grant in grants" :key="grant.host" :label="grant.host" :setting="`image-${grant.host}`" group>
    <span class="state">{{ t.settingsPage.decisions[grant.decision] }}</span>
    <button type="button" class="button quiet" :aria-label="t.settingsPage.removeHost(grant.host)" @click="remove(grant.host)">
      {{ t.settingsPage.remove }}
    </button>
  </SettingsRow>
</template>
