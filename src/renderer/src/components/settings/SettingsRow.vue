<script setup lang="ts">
/**
 * Eine Zeile der Seite Einstellungen (app-rahmen/84, Entscheidungen 2 und 16; Entwurf aus app-rahmen/83): Beschriftung
 * links, Bedienelement rechts, eine Linie zur nächsten Zeile, wie die Zeilen der Inbox-Einstellungen. `setting` ist
 * die Kennung, zu der ein Treffer des Filters springt (`settings/setting-entries.ts`). `scope` setzt die Geltung als
 * Wort unter die Beschriftung, nur wo zwei gleich beschriftete Zeilen sich allein darin unterscheiden. Mit einem
 * Bedienelement ist die Zeile ein `label`; mit mehreren (`group`) eine Gruppe mit Namen. `note` setzt eine Folge der
 * Wahl als einen Satz unter die Beschriftung, nur wo sie nicht offensichtlich ist (`claudeSafeMode`). Schmal
 * (Container unter 520 px) stapelt `settings-page.css` die Zeilen; ein Haken bleibt neben seiner Beschriftung.
 */
import { computed, useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  label: string
  setting: string
  scope?: 'folder' | 'all' | undefined
  group?: boolean
  note?: string
}>()
const t = useMessages()
const id = useId()
const scopeWord = computed(() => {
  if (props.scope === 'folder') return t.value.settingsPage.folderScope
  return props.scope === 'all' ? t.value.settingsPage.allFolders : ''
})
</script>

<template>
  <div v-if="group" class="settings-row" role="group" :aria-labelledby="id" :data-setting="setting">
    <span class="settings-row-label"
      ><span :id="id">{{ label }}</span><small v-if="scopeWord" class="settings-row-scope">{{ scopeWord }}</small></span
    >
    <span class="settings-row-control"><slot /></span>
  </div>
  <label v-else class="settings-row" :data-setting="setting">
    <span class="settings-row-label"
      ><span>{{ label }}</span><small v-if="scopeWord" class="settings-row-scope">{{ scopeWord }}</small
      ><small v-if="note" class="settings-row-scope settings-row-note">{{ note }}</small></span
    >
    <span class="settings-row-control"><slot /></span>
  </label>
</template>
