<script setup lang="ts">
/**
 * Eine Zeile der Seite Einstellungen (app-rahmen/83, Entscheidungen 2 und 3): Beschriftung links, Bedienelement rechts,
 * eine Linie zur nächsten Zeile, wie die Zeilen der Inbox-Einstellungen. `scope` setzt die Geltung als Wort unter die
 * Beschriftung. Mit einem Bedienelement ist die Zeile ein `label`; mit mehreren (`group`) eine Gruppe mit Namen.
 * Schmal stapelt eine Container Query alle Zeilen gleich.
 */
import { computed, useId } from 'vue'
import { words } from './texte'

/** `scope`: „folder“ setzt „Dieser Ordner“, „all“ „Alle Ordner“ unter die Beschriftung; nur in gemischten Abschnitten. */
const props = defineProps<{ label: string; setting: string; scope?: 'folder' | 'all'; group?: boolean }>()
const id = useId()
const scope = computed(() =>
  props.scope === 'folder' ? words().folderScope : props.scope === 'all' ? words().allFolders : ''
)
</script>

<template>
  <div v-if="group" class="settings-row" role="group" :aria-labelledby="id" :data-setting="setting">
    <span class="settings-row-label"
      ><span :id="id">{{ label }}</span
      ><small v-if="scope" class="settings-row-scope">{{ scope }}</small></span
    >
    <span class="settings-row-control"><slot /></span>
  </div>
  <label v-else class="settings-row" :data-setting="setting">
    <span class="settings-row-label"
      ><span>{{ label }}</span
      ><small v-if="scope" class="settings-row-scope">{{ scope }}</small></span
    >
    <span class="settings-row-control"><slot /></span>
  </label>
</template>
