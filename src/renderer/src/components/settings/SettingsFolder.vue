<script setup lang="ts">
/**
 * Gruppe „Dieser Ordner“ der Seite Einstellungen (app-rahmen/75, Entscheidung 24): Verweise
 * auf die Einstellungen der Inbox, des Autopiloten und des Workflows; deren Felder bleiben,
 * wo sie sind. Gilt für den geöffneten Ordner (Entscheidung 25).
 */
import { useMessages } from '../../composables/use-i18n'
import { useSettingsLinks } from '../../composables/use-settings-links'

const t = useMessages()
const links = useSettingsLinks()
</script>

<template>
  <ul class="settings-links">
    <li>
      <button type="button" class="button" data-link="inbox" @click="links.inbox()">
        {{ t.inbox.delivery.settings.title }}
      </button>
    </li>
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
