<script setup lang="ts">
/**
 * Abschnitt „Dokumente“ der Seite Einstellungen (app-rahmen/85, Entwurf aus app-rahmen/83): die Lesedarstellung in
 * Zeilen (`ReaderFields.vue`, geteilt mit dem Dialog „Aa“) mit „Lesedarstellung zurücksetzen“ und danach einige
 * Sekunden „Zurückgesetzt · Rückgängig“, die Aufbewahrung der Lokalen Historie ohne „Übernehmen“ (ein Haken gilt
 * sofort, eine Zahl beim Verlassen, wenn sie gültig ist; Entscheidung 4) und die Freigaben externer Bilder des
 * geöffneten Ordners. Die Geltung steht an den Unterüberschriften (Entscheidung 16). Alles folgt Änderungen von außen.
 */
import { computed, nextTick, useTemplateRef } from 'vue'
import { imageGrants, withImageDecision } from '../../../../shared/external-image'
import { HISTORY_LIMITS } from '../../../../shared/markdown-history-policy'
import { useMessages } from '../../composables/use-i18n'
import { useReaderReset } from '../../composables/use-reader-reset'
import { useEnvironmentStore } from '../../stores/environment'
import { useSettingsStore } from '../../stores/settings'
import ReaderFields from '../preview/ReaderFields.vue'
import SettingsNumber from './SettingsNumber.vue'
import SettingsRow from './SettingsRow.vue'

const t = useMessages()
const words = computed(() => t.value.settingsPage)
const history = computed(() => t.value.files.history)
const settings = useSettingsStore()
const environment = useEnvironmentStore()

/** Nach dem Zurücksetzen bekommt „Rückgängig“ den Fokus, danach wieder „Zurücksetzen“. */
const { done: resetDone, reset, undo } = useReaderReset()
const resetButton = useTemplateRef<HTMLButtonElement>('reset-button')
const undoButton = useTemplateRef<HTMLButtonElement>('undo-button')
async function resetReader(): Promise<void> {
  reset()
  await nextTick()
  undoButton.value?.focus()
}
async function undoReset(): Promise<void> {
  undo()
  await nextTick()
  resetButton.value?.focus()
}

/** Die Aufbewahrung, wie sie gespeichert ist; jede Zeile schreibt ihren Teil. */
const policy = computed(() => settings.values.markdownHistory)
const limits = (Object.keys(HISTORY_LIMITS) as (keyof typeof HISTORY_LIMITS)[]).map((key) => ({
  key,
  max: HISTORY_LIMITS[key],
  // Die Kennung, unter der der Filterindex die Zeile findet (`settings/setting-entries.ts`).
  setting: `history-${key.toLowerCase()}`
}))
function writePolicy(change: Partial<typeof policy.value>): void {
  settings.set('markdownHistory', { ...policy.value, ...change })
}

const folder = computed(() => environment.environment?.path)
const grants = computed(() => (folder.value ? imageGrants(settings.values.markdownImageAccess, folder.value) : []))
/** Wie „Widerrufen“ am Bild: Ein danach geladenes Bild fragt wieder; der letzte Host nimmt den Ordner heraus. */
function remove(host: string): void {
  if (!folder.value) return
  settings.set(
    'markdownImageAccess',
    withImageDecision(settings.values.markdownImageAccess, folder.value, host, undefined)
  )
}
</script>

<template>
  <h2 class="with-action" data-setting="reader">
    {{ t.files.reader.title }}
    <span class="heading-end">
      <template v-if="resetDone">
        <span class="state" role="status">{{ words.resetDone }}</span>
        <button ref="undo-button" type="button" class="button quiet" @click="undoReset">{{ words.undo }}</button>
      </template>
      <button v-else ref="reset-button" type="button" class="button quiet" @click="resetReader">
        {{ words.resetReader }}
      </button>
      <span class="scope">{{ words.allFolders }}</span>
    </span>
  </h2>
  <ReaderFields rows data-setting="reader-fields" />

  <h2 class="with-action" data-setting="history">
    {{ history.title }}<span class="scope">{{ words.allFolders }}</span>
  </h2>
  <SettingsRow :label="history.enabled" setting="history-enabled">
    <input
      type="checkbox"
      name="history-enabled"
      :checked="policy.enabled"
      @change="writePolicy({ enabled: ($event.target as HTMLInputElement).checked })"
    />
  </SettingsRow>
  <SettingsNumber
    v-for="limit in limits"
    :key="limit.key"
    :label="history[limit.key]"
    :setting="limit.setting"
    :model-value="policy[limit.key]"
    :min="1"
    :max="limit.max"
    :disabled="!policy.enabled"
    @update:model-value="writePolicy({ [limit.key]: $event })"
  />

  <h2 class="with-action" data-setting="images">
    {{ words.images }}<span class="scope">{{ words.folderScope }}</span>
  </h2>
  <p v-if="!grants.length" class="settings-empty">{{ words.noImages }}</p>
  <SettingsRow v-for="grant in grants" :key="grant.host" :label="grant.host" :setting="`image-${grant.host}`" group>
    <span class="state">{{ words.decisions[grant.decision] }}</span>
    <button type="button" class="button quiet" :aria-label="words.removeHost(grant.host)" @click="remove(grant.host)">
      {{ words.remove }}
    </button>
  </SettingsRow>
</template>

<style scoped>
.settings-empty {
  padding: 12px 0 0;
}
</style>
