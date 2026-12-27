<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import InboxExchange from './InboxExchange.vue'

const t = useMessages()
</script>
<template>
  <h2 class="with-action" data-setting="inbox-exchange">
    {{ t.inboxExchange.heading }}<span class="scope">{{ t.settingsPage.allFolders }}</span>
  </h2>
  <InboxExchange />
</template>
