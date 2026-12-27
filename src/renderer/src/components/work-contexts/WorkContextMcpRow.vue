<script setup lang="ts">
/**
 * Eine Bindung des lokalen MCP-Zugangs (M15, Ticket 69): Session und Zustand als Wort, dazu nur die
 * Aktionen, die dieser Zustand zulässt.
 */
import { computed } from 'vue'
import { useBaseTextCopy } from '../../composables/use-base-text-copy'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextMcpStore } from '../../stores/work-context-mcp'
import type { mcpRows } from '../../work-contexts/mcp'

const props = defineProps<{ id: string; row: ReturnType<typeof mcpRows>[number]; name: string }>()

const t = useMessages()
const words = computed(() => t.value.workContextMcp)
const mcp = useWorkContextMcpStore()
const binding = computed(() => props.row.binding.id)
// Ohne verbundene Bindung hat der Agent keine Werkzeuge: Es bleibt der Textweg.
const text = useBaseTextCopy(() => props.id)
</script>

<template>
  <li :data-state="row.binding.state">
    <span> {{ name }} · <strong>{{ words.states[row.binding.state] }}</strong> </span>
    <button v-if="row.grant" type="button" class="button small" :disabled="mcp.busy" @click="mcp.grant(id, binding)">
      {{ words.grant }}
    </button>
    <button
      v-if="row.revoke"
      type="button"
      class="button small"
      :disabled="mcp.busy"
      :aria-label="words.revokeFor(name)"
      @click="mcp.revoke(binding)"
    >
      {{ words.revoke }}
    </button>
    <template v-if="row.binding.state !== 'connected'">
      <button type="button" class="button small copy" @click="text.copy">{{ words.copyText }}</button>
      <span v-if="text.state.value" role="status">{{ words.copyStates[text.state.value] }}</span>
    </template>
  </li>
</template>

<style scoped>
li {
  display: flex;
  gap: 10px;
  align-items: center;
  color: var(--muted);
  font-size: var(--text-s);
}

strong {
  color: var(--text);
  font-weight: inherit;
}
</style>
