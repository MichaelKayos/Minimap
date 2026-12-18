<script setup lang="ts">
/**
 * Gruppe „Dieser Ordner“ der Seite Einstellungen (app-rahmen/75, Entscheidung 24): Verweise
 * auf die Einstellungen des Autopiloten und des Workflows; deren Felder bleiben, wo sie sind.
 * Gilt für den geöffneten Ordner (Entscheidung 25). Erweiterungen bringen je einen eigenen
 * Listeneintrag mit (erweiterungen/05), vor Autopilot und Workflow (die Inbox: `InboxSettingsLink.vue`).
 */
import { useMessages } from '../../composables/use-i18n'
import { useSettingsLinks } from '../../composables/use-settings-links'
import { usePluginSlotsStore } from '../../stores/plugin-slots'

const t = useMessages()
const links = useSettingsLinks()
const slots = usePluginSlotsStore()
</script>

<template>
  <ul class="settings-links">
    <component :is="link" v-for="(link, index) in slots.folderSettings" :key="index" />
    <li>
      <button type="button" class="button" data-link="autopilot" aria-haspopup="dialog" @click="links.autopilot()">
        {{ t.settingsPage.autopilot }}
      </button>
    </li>
    <li>
      <button type="button" class="button" data-link="workflow" aria-haspopup="dialog" @click="links.workflow()">
        {{ t.workflow.config.title }}
      </button>
    </li>
  </ul>
</template>
