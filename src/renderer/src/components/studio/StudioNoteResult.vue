<script setup lang="ts">
/**
 * Die Agentennotiz an der Rückmeldung (design-studio/18, N3, N4, Clickdummy
 * C11): aus welchem Auftrag, Änderung, Dateien, was offen ist und was der
 * Agent über seine Prüfung schreibt; daneben die Prüfung als Wort der App.
 * Ohne Angaben „Keine Agentennotiz“. Der Chat zeigt nur Lauf und Ende.
 * Belege aus dem Prüftab (design-studio/20, N4) je mit Herkunft, Zeit und Viewport.
 */
import { computed } from 'vue'
import { AGENT_FIELDS } from '../../../../shared/studio/handoff-result'
import { useMessages } from '../../composables/use-i18n'
import { useStudioHandoffsStore } from '../../stores/studio-handoffs'
import StudioCheckEvidence from './StudioCheckEvidence.vue'

const props = defineProps<{ noteId: string }>()
const handoffs = useStudioHandoffsStore()
const t = useMessages()

const words = computed(() => t.value.studio.handoff)

const result = computed(() => handoffs.results.get(props.noteId))
const lines = computed(() => {
  const agent = result.value?.agent
  if (!agent) return []
  return AGENT_FIELDS.flatMap((field) => {
    const value = agent[field]
    return value ? [{ field, label: words.value.result[field], value }] : []
  })
})
</script>

<template>
  <div v-if="result" class="agent-note" data-agent-note>
    <span class="who">{{ words.agentNote(result.handoff) }}</span>
    <template v-if="result.agent">
      <span v-for="line in lines" :key="line.field" :class="{ mono: line.field === 'files' }" :data-field="line.field">
        {{ line.label }}: {{ line.value }}
      </span>
      <p v-if="result.agent.text" class="text">{{ result.agent.text }}</p>
      <span class="checked" data-agent-checked>{{ result.checkedInTab ? words.checked.tab : words.checked.none }}</span>
    </template>
    <span v-else class="none" data-agent-none>{{ words.noAgentNote }}</span>
    <StudioCheckEvidence v-if="result.checks.length" :checks="result.checks" />
  </div>
</template>

<style scoped>
.agent-note {
  display: grid;
  gap: 4px;
  padding: 8px 10px;
  font-size: var(--text-m);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow-wrap: anywhere;
}

.who {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.mono {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.text {
  margin: 0;
  white-space: pre-wrap;
}

/* N4, N7: die Prüfung als Wort, neutral; Amber und Blau bleiben dem Session-Status. */
.checked {
  color: var(--text);
  font-weight: 600;
}

.none {
  color: var(--muted);
}
</style>
