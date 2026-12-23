<script setup lang="ts">
// Ruhige Zeile unter den Knöpfen des Eingabefelds: was für die ganze Session gilt, als Wort. Die Erlaubnis „Für diese
// Session erlauben“ (G15), je Werkzeug mit seinem Namen (ollama-integration/11), dazu bei Ollama
// (ollama-integration/08) „Nur Chat“ für ein Modell ohne Werkzeuge (G6), die Tokens des letzten Laufs und „lokal“ statt
// Kosten (G21).
import { computed, toRef } from 'vue'
import { targets } from '../../../../shared/provider-settings'
import type { NativeGrant } from '../../../../shared/sessions/native-grants'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useOllamaTools } from '../../composables/use-ollama-tools'
import type { RunTokens } from '../../sessions/native-run-tokens'

// `tools` ohne Vorgabe wäre als Boolean `false` statt „unbekannt“.
const props = withDefaults(
  defineProps<{
    grants: readonly NativeGrant[]
    tokens?: RunTokens | undefined
    providerId?: string | undefined
    /** Das Modell der Session (G22), vor dem ersten Lauf das des Entwurfs. */
    model?: string | undefined
    /** Ob das Modell Werkzeuge kann, aus der Laufkonfiguration (G37); vor dem ersten Lauf fehlt es. */
    tools?: boolean | undefined
  }>(),
  { tools: undefined }
)
const messages = useMessages()
const ollama = computed(() => props.providerId === targets.ollama.instanceId)
// Das Wissen des Fensters nur, solange die Session keinen Lauf mit Angabe hat (G37).
const ask = computed(() => ollama.value && props.tools === undefined)
const known = useOllamaTools(ask, toRef(props, 'model'))
const chatOnly = computed(() => ollama.value && (props.tools ?? known.value) === false)
// Ein erlaubtes Werkzeug mit seinem Namen (ollama-integration/11).
function grantWord(grant: NativeGrant): string {
  const granted = messages.value.nativeDecision.granted
  return grant.kind === 'tool' ? granted.tool(grant.name) : granted[grant.kind]
}
const count = (value: number) => value.toLocaleString(currentLocale())
const words = computed(() => {
  const facts = messages.value.nativeOptions.facts
  const tokens = props.tokens && facts.tokens(count(props.tokens.inputTokens), count(props.tokens.outputTokens))
  return [
    chatOnly.value ? facts.chatOnly : '',
    ...props.grants.map((grant) => grantWord(grant)),
    tokens ?? '',
    ollama.value ? facts.local : ''
  ].filter(Boolean)
})
</script>

<template>
  <p v-if="words.length" class="session-words">
    <span v-for="word in words" :key="word">{{ word }}</span>
  </p>
</template>

<style scoped>
.session-words {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 2px 10px;
  margin: 4px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
