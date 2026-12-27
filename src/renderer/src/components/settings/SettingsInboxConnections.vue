<script setup lang="ts">
/**
 * Inbox › Verbindungen und Diagnose auf der Seite Einstellungen (app-rahmen/87, Plan Entscheidungen 6 und 13): der
 * Verweis auf die Gruppe „MCP-Server“, wo die MCP-Konfiguration der Inbox seit mcp-server/09 steht (Q28), und die
 * Diagnose. Die Zugriffe stehen unter Kommunikation.
 */
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import InboxDiagnosis from '../agent-inbox/InboxDiagnosis.vue'

const t = useMessages()
const actions = useSidebarActions()
</script>

<template>
  <p class="settings-line">
    <button type="button" class="button" data-link="mcp-server" @click="actions.settings('mcp-server')">
      {{ t.inbox.view.mcpSettings }}
    </button>
  </p>
  <div data-setting="diagnosis"><InboxDiagnosis /></div>
</template>
