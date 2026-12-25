<script setup lang="ts">
/**
 * Entwurf für G4 des Plans „App-Rahmen als reine Hülle“ (Entscheidungen 8 und 25): Einstellungen › Erweiterungen mit
 * den festen Kernbereichen als Zeilen. Vier Zustände: `heute` (die echte Liste mit der Zeile „Immer an“), `zeilen`
 * (jede feste Kern-Erweiterung als Zeile in der Liste), `gruppe` (die festen unter der Überschrift „Immer an“) und
 * `eingeklappt` (dieselbe Gruppe, zu, mit ihrer Zahl).
 * Liste und Zeile sind die Komponenten der App; neu ist nur, welche Einträge sie bekommen und die zweite Liste.
 */
import { computed, ref } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import ExtensionRow from '@src/renderer/src/components/extensions/ExtensionRow.vue'
import SettingsExtensions from '@src/renderer/src/components/extensions/SettingsExtensions.vue'
import '@src/renderer/src/components/settings/settings-page.css'
import { useExtensionList } from '@src/renderer/src/composables/use-extension-list'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import type { ExtensionEntry } from '@src/renderer/src/extensions/extension-view'
import { sectionTitle } from '@src/renderer/src/settings/settings-sections'
import { manyUserEntries, plannedFixed, withFailedSessions } from './eintraege'

const { state, load, isOn } = useClickdummy()
const { entries: today, origins } = useExtensionList()
const messages = useMessages()
const t = computed(() => messages.value.extensions)

/** Was der Nutzer im Clickdummy umgeschaltet hat; die App schriebe es in die Einstellungen. */
const switched = ref(new Map<string, boolean>())
const toggle = (id: string, on: boolean): void => {
  switched.value = new Map(switched.value).set(id, on)
}
const withSwitches = (list: readonly ExtensionEntry[]): ExtensionEntry[] =>
  list.map((entry) => {
    const on = switched.value.get(entry.id)
    return on === undefined || entry.fixed ? entry : { ...entry, state: { kind: on ? 'on' : 'off' } }
  })

const planned = computed(() => state.value !== 'heute')
/** Die Variante mit eigener Überschrift für die festen: Sie steht im Abschnitt „Eingebaut“, vor den Orten der Nutzer. */
const grouped = computed(() => state.value === 'gruppe' || state.value === 'eingeklappt')
const fixedEntries = computed(() => {
  const all = [...today.value.filter((entry) => entry.fixed), ...(planned.value ? plannedFixed : [])]
  // Dieselbe Ordnung wie in der Liste der App (nach der Kennung), damit die Varianten vergleichbar bleiben.
  const sorted = all.toSorted((a, b) => a.id.localeCompare(b.id))
  return isOn('fehlgeschlagen') ? withFailedSessions(sorted) : sorted
})
/** Ist eine feste fehlgeschlagen, klappt die Gruppe auf und nennt die Zahl (Entscheidung 47). */
const failedFixed = computed(() => fixedEntries.value.filter((entry) => entry.state.kind === 'failed').length)
const switchableEntries = computed(() =>
  withSwitches([...today.value.filter((entry) => !entry.fixed), ...(load ? manyUserEntries : [])])
)
/** Was die Liste der App bekommt: heute ihr Stand, in `zeilen` alles, mit eigener Gruppe nur die schaltbaren. */
const listed = computed(() => {
  if (state.value === 'heute') return withSwitches([...today.value, ...(load ? manyUserEntries : [])])
  if (grouped.value) return switchableEntries.value
  const core = (entry: ExtensionEntry): boolean => entry.origin === 'core'
  return [
    ...fixedEntries.value,
    ...switchableEntries.value.filter(core),
    ...switchableEntries.value.filter((entry) => !core(entry))
  ]
})
const opened = ref(new Set<string>())
const setOpen = (id: string, open: boolean): void => {
  const next = new Set(opened.value)
  if (open) next.add(id)
  else next.delete(id)
  opened.value = next
}
</script>

<template>
  <div class="app-frame">
    <div class="app-view lined">
      <section class="settings-page" :class="{ planned }" :data-state="state">
        <div class="settings-page-inner">
          <header class="settings-page-head">
            <h1>{{ sectionTitle(messages.settingsPage, 'extensions') }}</h1>
          </header>
          <SettingsExtensions :entries="listed" :origins="grouped ? ['core'] : origins" @toggle="toggle" />
          <details v-if="grouped" class="always-on" :open="state === 'gruppe' || failedFixed > 0">
            <summary>
              <h3>{{ t.fixed }}</h3>
              <span class="count">{{ fixedEntries.length }}</span>
              <span v-if="failedFixed" class="count" role="status">· {{ t.failedCount(failedFixed) }}</span>
            </summary>
            <ul class="switch-list">
              <ExtensionRow
                v-for="entry in fixedEntries"
                :key="entry.id"
                :entry="entry"
                :open="opened.has(entry.id)"
                @update:open="(open) => setOpen(entry.id, open)"
              />
            </ul>
          </details>
          <SettingsExtensions v-if="grouped" :entries="listed" :origins="['user', 'folder']" @toggle="toggle" />
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* Die Zeile „Immer an: Sessions · Terminal …“ entfällt, sobald die festen Kernbereiche eigene Zeilen haben. */
.planned :deep(.fixed) {
  display: none;
}

.always-on summary {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 16px 0 4px;
  cursor: pointer;
}

.always-on h3 {
  margin: 0;
}

.count {
  color: var(--muted);
}
</style>
