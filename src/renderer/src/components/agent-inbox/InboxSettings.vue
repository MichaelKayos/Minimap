<script setup lang="ts">
import { defineAsyncComponent as lazy, type Component } from 'vue'
import type { SectionId } from '../../settings/settings-sections'

const sections: Record<Extract<SectionId, `inbox-${string}`>, Component> = {
  // Inbox › Nachrichten (app-rahmen/87)
  'inbox-messages': lazy(() => import('../settings/SettingsInboxMessages.vue')),

  // Inbox › Ausführung (app-rahmen/87)
  'inbox-execution': lazy(() => import('../settings/SettingsInboxExecution.vue')),

  // Inbox › Kommunikation (app-rahmen/87)
  'inbox-communication': lazy(() => import('../settings/SettingsInboxCommunication.vue')),

  // Inbox › Verbindungen und Diagnose (app-rahmen/87)
  'inbox-connections': lazy(() => import('../settings/SettingsInboxConnections.vue'))
}
defineProps<{ section: keyof typeof sections }>()
</script>
<template><component :is="sections[section]" /></template>
