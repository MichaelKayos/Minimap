<script setup lang="ts">
/**
 * Ein Server im Abschnitt *Server* (mcp-server/07 aus dem Clickdummy 02, Q2, Q4, Q5, Q25, Q27): Schalter mit Namen und
 * Pfad am Endpunkt, Zustand als Wort mit Zahl der Clients und Aufrufe, „Details“ zum Aufklappen
 * (`McpServerDetails.vue`). `studio` steht ohne Schalter und Pfad als *nur intern*. Spalten wie `ExtensionRow.vue`.
 */
import { computed, useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { statusParts, type McpServerRowView } from '../../settings/mcp-server-rows'
import StatusParts from '../ui/StatusParts.vue'
import McpServerDetails from './McpServerDetails.vue'

const props = defineProps<{ server: McpServerRowView; open: boolean; endpointRunning: boolean }>()
const emit = defineEmits<{ toggle: [on: boolean]; disconnect: []; 'update:open': [open: boolean] }>()

const t = useMessages()
const words = computed(() => t.value.mcpServer.server)
const statusId = useId()
const detailsId = useId()
const internal = computed(() => props.server.path === undefined)
const name = computed(() => t.value.mcpServer.servers[props.server.id])

/** Der Zustand als Wort; die Zahlen nur, solange der Endpunkt läuft und der Server an ist. */
const status = computed(() =>
  statusParts(props.server, props.endpointRunning).map((part) =>
    part.kind === 'clients' || part.kind === 'calls' ? words.value[part.kind](part.count) : words.value[part.kind]
  )
)

function toggle(event: Event): void {
  const box = event.target as HTMLInputElement
  emit('toggle', box.checked)
  box.checked = props.server.enabled
}
</script>

<template>
  <li class="server-row switch-row" :data-server="server.id" :data-enabled="server.enabled">
    <div class="line switch-line">
      <label class="who inline-content">
        <input
          v-if="!internal"
          type="checkbox"
          :name="`mcp-server-${server.id}`"
          :checked="server.enabled"
          :aria-label="words.enable(name)"
          :aria-describedby="statusId"
          @change="toggle"
        />
        <span v-else class="no-switch" aria-hidden="true" />
        <span class="names">
          <span class="name">{{ name }}</span>
          <span v-if="server.path" class="meta">{{ server.path }}</span>
        </span>
      </label>
      <span :id="statusId" class="state"><StatusParts :parts="status" /></span>
      <span class="actions">
        <button
          type="button"
          class="button quiet"
          :aria-expanded="open"
          :aria-controls="detailsId"
          :aria-label="words.detailsOf(name)"
          @click="emit('update:open', !open)"
        >
          {{ words.details }}
        </button>
      </span>
    </div>
    <McpServerDetails v-if="open" :id="detailsId" :server="server" @disconnect="emit('disconnect')" />
  </li>
</template>

<style scoped>
/* Zeile und Spalten setzt `switch-list` in settings-page.css, wie bei den Erweiterungen. */
.who input {
  margin: 0;
}

.no-switch {
  flex-shrink: 0;
  width: 14px;
}

.state {
  max-width: 30ch;
  color: var(--muted);
  text-align: right;
}

.actions {
  display: flex;
  justify-content: flex-end;
}

@container (max-width: 520px) {
  .actions {
    grid-column: 1 / -1;
    justify-content: flex-start;
    padding-left: 24px;
  }
}
</style>
<style scoped src="../ui/item-names.css"></style>
