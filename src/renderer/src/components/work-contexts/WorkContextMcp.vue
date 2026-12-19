<script setup lang="ts">
/**
 * Lokaler MCP-Zugang in der Rechteansicht (M15, Ticket 69; Clickdummy „Freigaben verwalten“):
 * eine mit Zugang gestartete Terminal-Session neu aktivieren (jede andere: „Erst mit neuem Start“),
 * Zustand als Wort, eine verbundene Bindung für diesen Stand freigeben oder widerrufen.
 */
import { computed, onMounted, ref } from 'vue'
import { useBaseTextCopy } from '../../composables/use-base-text-copy'
import { useMessages } from '../../composables/use-i18n'
import { useSessionsStore } from '../../stores/sessions'
import { useWorkContextMcpStore } from '../../stores/work-context-mcp'
import { mcpCandidates, mcpRows } from '../../work-contexts/mcp'
import { sessionTitle } from '../../../../shared/session-title'
import type { Session } from '../../../../shared/session'
import WorkContextMcpRow from './WorkContextMcpRow.vue'

const props = defineProps<{ id: string }>()

const t = useMessages()
const words = computed(() => t.value.workContextMcp)
const mcp = useWorkContextMcpStore()
const sessions = useSessionsStore()
const all = computed(() => sessions.sessions ?? [])
const rows = computed(() => mcpRows(mcp.bindings, all.value))
const candidates = computed(() => mcpCandidates(mcp.bindings, all.value))
const chosen = ref('')
const picked = computed(() => candidates.value.find((item) => item.session.id === chosen.value) ?? candidates.value[0])

// Noch nicht aktiviert: Der Agent hat keine Werkzeuge, es bleibt der Textweg.
const text = useBaseTextCopy(() => props.id)
const title = (session: Session | undefined, id: string) =>
  session ? sessionTitle(session, words.value.untitled) : `${words.value.untitled} · ${id.slice(0, 8)}`

async function activate(): Promise<void> {
  const session = picked.value?.session.id
  if (session && (await mcp.activate(session))) chosen.value = ''
}

onMounted(() => {
  mcp.follow()
  void mcp.load()
})
</script>

<template>
  <section class="mcp">
    <h3>{{ words.title }}</h3>
    <div class="activate">
      <select v-model="chosen" :aria-label="words.session" :disabled="!candidates.length">
        <option v-if="!candidates.length" value="">{{ words.noSessions }}</option>
        <option v-for="{ session } in candidates" :key="session.id" :value="session.id">
          {{ title(session, session.id) }}
        </option>
      </select>
      <span v-if="picked && !picked.ready" class="needs-start" role="status">{{ words.failures['needs-start'] }}</span>
      <button v-else type="button" class="button small" :disabled="!picked || mcp.busy" @click="activate">
        {{ words.activate }}
      </button>
      <template v-if="picked">
        <button type="button" class="button small copy" @click="text.copy">{{ words.copyText }}</button>
        <span v-if="text.state.value" class="copy-state" role="status">{{ words.copyStates[text.state.value] }}</span>
      </template>
    </div>
    <p v-if="mcp.failure" class="notice" role="status">{{ words.failures[mcp.failure] }}</p>
    <ul v-if="rows.length">
      <WorkContextMcpRow
        v-for="row in rows"
        :id="id"
        :key="row.binding.id"
        :row="row"
        :name="title(row.session, row.binding.session)"
      />
    </ul>
  </section>
</template>

<style scoped>
.needs-start {
  color: var(--muted);
  font-size: var(--text-s);
}

.mcp {
  display: grid;
  gap: 6px;
}

.mcp h3 {
  margin: 0;
  font-size: var(--text-base);
}

.activate {
  display: flex;
  gap: 8px;
  align-items: center;
}

.mcp ul {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
