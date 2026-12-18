<script setup lang="ts">
import { computed } from 'vue'
import { AGENT_PROVIDER_IDS, type AgentProviderId, type ProviderCheckState } from '../../../../shared/agent-provider'
import { useStartupStore } from '../../stores/startup'
import { useMessages } from '../../composables/use-i18n'

const startup = useStartupStore()
const t = useMessages()
const words = computed(() => t.value.providerSettings)
const cliCommands: Record<AgentProviderId, string> = { claude: 'claude', gemini: 'agy' }

function commandFor(id: AgentProviderId, state: ProviderCheckState | undefined): string | undefined {
  if (id === 'gemini' && state === 'signed-out') return words.value.agyLogin
  if (id === 'claude' && startup.problem) return startup.problem.fix.command || words.value.claudeInstall
  return undefined
}

function hintFor(id: AgentProviderId, state: ProviderCheckState | undefined): string | undefined {
  if (state === 'signed-out' || state === 'unavailable') {
    return t.value.sessionDialogs.newSession.providerHints[id][state]
  }
  return undefined
}

function rowFor(id: AgentProviderId) {
  const entry = startup.providers.find((item) => item.id === id)
  const state: ProviderCheckState | undefined =
    entry?.state ?? startup.providerState(id) ?? (startup.checking ? 'checking' : undefined)
  return {
    id,
    label: id === 'claude' ? words.value.claude : words.value.gemini,
    cli: cliCommands[id],
    state,
    stateLabel: state ? t.value.sessionDialogs.newSession.providerStates[state] : words.value.idle,
    version: entry?.version,
    hint: hintFor(id, state),
    command: commandFor(id, state)
  }
}

const cliRows = computed(() => AGENT_PROVIDER_IDS.map(rowFor))
</script>
<template>
  <details class="cli-status" open>
    <summary>{{ words.cliOverview }}</summary>
    <div class="stack">
      <ul class="cli-list">
        <li v-for="row in cliRows" :key="row.id" class="cli-item" :data-provider="row.id">
          <div class="cli-line">
            <span class="cli-name">{{ row.label }} <code class="cli-cmd">{{ row.cli }}</code></span>
            <span class="cli-state"
              >{{ row.stateLabel
              }}<template v-if="row.version"> · {{ words.version }} {{ row.version }}</template></span
            >
          </div>
          <small v-if="row.hint" class="cli-hint">{{ row.hint }}</small>
          <code v-if="row.command">{{ row.command }}</code>
        </li>
      </ul>
      <div>
        <button class="button cli-recheck" type="button" :disabled="startup.checking" @click="startup.recheck()">
          {{ words.check }}
        </button>
      </div>
    </div>
  </details>
</template>
<style scoped>
summary {
  cursor: pointer;
  line-height: 1.55;
}
.stack {
  display: grid;
  gap: 8px;
  padding: 8px 0 2px 17px;
  overflow-wrap: anywhere;
}
small {
  color: var(--muted);
  font-size: var(--text-s);
}
code {
  display: block;
  user-select: text;
  padding: 6px 0;
}
.cli-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.cli-item {
  display: grid;
  gap: 4px;
  padding: 8px 10px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}
.cli-line {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}
.cli-cmd {
  display: inline;
  padding: 0 4px;
  font-family: var(--mono);
  font-size: var(--text-s);
  color: var(--muted);
}
.cli-state {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
