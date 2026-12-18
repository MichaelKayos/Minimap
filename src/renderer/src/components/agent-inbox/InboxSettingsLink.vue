<script setup lang="ts">
/**
 * Der Verweis der Inbox in der Gruppe „Dieser Ordner“ der Einstellungen (app-rahmen/75, Entscheidung 24): öffnet
 * die Seite Inbox mit dem Reiter Einstellungen. Ein Beitrag zu `folderSettings` (erweiterungen/05, 08).
 */
import { useMessages } from '../../composables/use-i18n'
import { useInboxSidebar } from '../../composables/use-inbox-sidebar'

const t = useMessages()
const inbox = useInboxSidebar()
</script>

<template>
  <li>
    <button type="button" class="button" data-link="inbox" @click="inbox.openInboxSettings()">
      {{ t.inbox.delivery.settings.title }}
    </button>
  </li>
</template>
