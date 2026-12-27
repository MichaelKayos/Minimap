<script setup lang="ts">
/**
 * Die aufgeklappten Details eines Servers (mcp-server/07 aus dem Clickdummy 02, Q4, Q5, Q25): die Werkzeuge (nur
 * lesend), die verbundenen Clients mit „Verbindungen trennen“ und die letzten Aufrufe (`McpCallList.vue`). `studio`
 * zeigt nur seine Werkzeuge: Er läuft intern und wird nicht überwacht.
 */
import { computed } from 'vue'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { clientLabel, clockTime, type McpServerRowView } from '../../settings/mcp-server-rows'
import McpCallList from './McpCallList.vue'

const props = defineProps<{ server: McpServerRowView }>()
const emit = defineEmits<{ disconnect: [] }>()

const t = useMessages()
const words = computed(() => t.value.mcpServer.server)
const internal = computed(() => props.server.path === undefined)
const since = (at: number): string => words.value.since(clockTime(at, currentLanguage(), false))
</script>

<template>
  <div class="details">
    <h4>{{ words.tools }}</h4>
    <p v-if="server.tools.length" class="tools">{{ server.tools.join(' · ') }}</p>
    <p v-else class="settings-empty">{{ words.noTools }}</p>
    <template v-if="!internal">
      <div class="details-head">
        <h4>{{ words.connected }}</h4>
        <button v-if="server.clients.length" type="button" class="button quiet" @click="emit('disconnect')">
          {{ words.disconnect }}
        </button>
      </div>
      <ul v-if="server.clients.length" class="clients">
        <li v-for="client in server.clients" :key="client.id">
          <span class="client-name">{{ clientLabel(client, words.unknownClient) }}</span>
          <span class="client-meta">{{ since(client.since) }} · {{ words.calls(client.calls) }}</span>
        </li>
      </ul>
      <p v-else class="settings-empty">{{ words.noClients }}</p>
      <h4>{{ words.recent }}</h4>
      <McpCallList v-if="server.calls.length" :calls="server.calls" />
      <p v-else class="settings-empty">{{ words.noCalls }}</p>
    </template>
  </div>
</template>

<style scoped>
.details {
  grid-column: 1 / -1;
  padding: 0 0 12px 24px;
}

h4 {
  margin: 10px 0 4px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

/* Schmal rückt „Verbindungen trennen“ unter die Überschrift. */
.details-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0 8px;
}

.tools {
  margin: 0;
  font: var(--text-s) / 1.6 var(--mono);
  overflow-wrap: anywhere;
}

.clients {
  display: grid;
  gap: 2px;
  max-height: 160px;
  margin: 0;
  padding: 0;
  overflow: auto;
  list-style: none;
}

.clients li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 12px;
}

.client-name {
  min-width: 0;
  overflow-wrap: anywhere;
}

.client-meta {
  color: var(--muted);
  white-space: nowrap;
}

@container (max-width: 520px) {
  .details {
    padding-left: 0;
  }
}
</style>
