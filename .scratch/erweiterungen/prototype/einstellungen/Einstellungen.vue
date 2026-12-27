<script setup lang="ts">
/**
 * Der Clickdummy erweiterungen/06: das echte Fenster der App (`App.vue`) mit der echten Seite Einstellungen und ihrer
 * Gruppe „Erweiterungen“ (seit 07 in `SETTINGS_GROUPS`). Der Rahmen hängt die Liste aus `src/`
 * (`SettingsExtensions.vue`) mit den erfundenen Daten per Teleport in die Gruppe und blendet dort die echte Liste aus,
 * die nur die Kern-Erweiterungen kennt; dazu die Vertrauensfrage (`ExtensionTrustDialog.vue`, seit 11 in `src/`). Die
 * leise Meldung geht über den echten Weg der Hinweise des Hauptprozesses (`receiveNotice`) in den Stapel unten rechts.
 */
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import App from '@src/renderer/src/App.vue'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { currentLanguage, useMessages } from '@src/renderer/src/composables/use-i18n'
import { receiveNotice } from '@src/renderer/src/frame/window-notices'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useClickdummy } from '@clickdummy/kit'
import SettingsExtensions from '@src/renderer/src/components/extensions/SettingsExtensions.vue'
import {
  awaitingTrust,
  localized,
  type ExtensionEntry,
  type SettingField
} from '@src/renderer/src/extensions/extension-view'
import { revokeTrust, setEnabled, trustAll } from './daten'
import ExtensionTrustDialog from '@src/renderer/src/components/extensions/ExtensionTrustDialog.vue'
import { asksTrust, entriesFor, onGrid } from './zustaende'

const { state, isOn, load, record } = useClickdummy()
const messages = useMessages()
const t = computed(() => messages.value.extensions)
const environments = useEnvironmentStore()
const actions = useSidebarActions()

const entries = ref<ExtensionEntry[]>([])
const developer = ref(false)
const asking = ref(false)
const target = shallowRef<HTMLElement | null>(null)
const folder = computed(() => environments.environment?.name ?? '')
const waiting = computed(() => awaitingTrust(entries.value))

// Die Seite hängt aus, sobald man sie verlässt: Das Ziel des Teleports folgt dem DOM.
const observer = new MutationObserver(() => {
  target.value = document.getElementById('settings-extensions')
})
observer.observe(document.body, { childList: true, subtree: true })
onBeforeUnmount(() => observer.disconnect())

/** Wartet, bis das Fenster der Umgebung steht; davor geht kein Sprung. */
async function ready(): Promise<void> {
  for (let tries = 0; tries < 200 && !document.querySelector('.environment'); tries++) {
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
}

/** Rollt die neue Gruppe nach oben und gibt ihrer Überschrift den Fokus, wie ein Sprung aus der Gliederung. */
async function showGroup(): Promise<void> {
  for (let tries = 0; tries < 200 && !document.getElementById('settings-extensions'); tries++) {
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  document.getElementById('settings-extensions')?.scrollIntoView({ block: 'start' })
  document.getElementById('settings-extensions-heading')?.focus({ preventScroll: true })
}

watch(
  state,
  async (name) => {
    entries.value = entriesFor(name, isOn, load)
    developer.value = name === 'entwickler'
    asking.value = asksTrust.has(name)
    await ready()
    if (onGrid.has(name)) await actions.leaveSettings()
    else await actions.settings()
    await nextTick()
    const victim = entries.value.find((entry) => entry.state.kind === 'failed' && entry.state.reason === 'crashed')
    if (name === 'abgestuerzt' && victim)
      receiveNotice({ message: t.value.crashNotice(localized(victim.name, currentLanguage()).text), calm: true })
    if (name === 'abgesichert') receiveNotice({ message: t.value.safeMode.notice, calm: true })
    if (!onGrid.has(name)) await showGroup()
    if (name === 'entwickler') document.querySelector('[data-origin="developer"]')?.scrollIntoView({ block: 'end' })
  },
  { immediate: true }
)

// Was die App schreiben würde, steht im Protokoll des Panels; die Kanäle sind Vorschläge für 07 und 11.
function toggle(id: string, on: boolean): void {
  entries.value = setEnabled(entries.value, id, on)
  record({ channel: 'extensions.set-enabled', payload: { id, on } })
}

function setting(id: string, key: string, value: boolean | string | number): void {
  const update = (field: SettingField): SettingField => (field.key === key ? ({ ...field, value } as SettingField) : field)
  entries.value = entries.value.map((entry) =>
    entry.id === id && entry.settings ? { ...entry, settings: entry.settings.map(update) } : entry
  )
  record({ channel: 'extensions.set-setting', payload: { key: `${id}.${key}`, value } })
}

function answer(trust: boolean): void {
  asking.value = false
  if (!trust) return
  record({ channel: 'extensions.trust', payload: { folder: folder.value, ids: waiting.value.map(({ id }) => id) } })
  entries.value = trustAll(entries.value)
}

function revoke(): void {
  entries.value = revokeTrust(entries.value)
  record({ channel: 'extensions.revoke-trust', payload: { folder: folder.value } })
}

/** Seit 13: „Neu laden“ nur im Entwicklungsordner; hier liegt der Ordner dieses Fensters darin. */
const inDevelopment = (list: ExtensionEntry[]): ExtensionEntry[] =>
  list.map((one) => (one.origin === 'folder' ? { ...one, development: true } : one))

function restart(): void {
  record({ channel: 'app.restart', payload: { safeMode: false } })
  state.value = 'liste'
}
</script>

<template>
  <App />
  <Teleport v-if="target" :to="target">
    <SettingsExtensions
      :key="state"
      v-model:developer="developer"
      class="clickdummy-list"
      :entries="developer ? inDevelopment(entries) : entries"
      :safe-mode="state === 'abgesichert'"
      with-developer
      developer-folder="~/code/minimap/.minimap/extensions/kosten"
      here
      :initially-open="state === 'einstellungen' ? 'kosten' : undefined"
      @toggle="toggle"
      @setting="setting"
      @reload="(id) => record({ channel: 'extensions.reload', payload: { id } })"
      @trust="asking = true"
      @revoke-trust="revoke"
      @restart="restart"
      @choose-folder="record({ channel: 'extension-development.choose-folder', payload: {} })"
      @new-extension="(id: string) => record({ channel: 'new-session (Vorlage „Neue Erweiterung“)', payload: { id } })"
    />
  </Teleport>
  <ExtensionTrustDialog v-if="asking && waiting.length" :folder="folder" :entries="waiting" @answer="answer" />
</template>

<style>
/* Die echte Liste kennt nur die Kern-Erweiterungen; der Clickdummy zeigt seine erfundenen. */
#settings-extensions > .extensions:not(.clickdummy-list) {
  display: none;
}
</style>
