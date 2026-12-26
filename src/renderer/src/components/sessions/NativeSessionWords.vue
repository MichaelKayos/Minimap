<script setup lang="ts">
// Ruhige Zeile unter den Knöpfen des Eingabefelds: was für die ganze Session gilt, als Wort. Die Erlaubnis „Für diese
// Session erlauben“ (G15), je Werkzeug mit seinem Namen (ollama-integration/11), dazu bei Ollama
// (ollama-integration/08) „Nur Chat“ für ein Modell ohne Werkzeuge (G6), die Tokens des letzten Laufs und „lokal“ statt
// Kosten (G21).
import { computed, toRef } from 'vue'
import { targets } from '../../../../shared/provider-settings'
import { allowsAll, type NativeGrant } from '../../../../shared/sessions/native-grants'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useOllamaTools } from '../../composables/use-ollama-tools'
import { isCloudModel } from '../../sessions/ollama-cloud'
import { isCloudName } from '../../../../shared/sessions/ollama'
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
    /** Das Modell läuft in der Cloud, aus der Laufkonfiguration; sonst entscheidet, was das Fenster weiß. */
    cloud?: true | undefined
  }>(),
  { tools: undefined, cloud: undefined }
)
defineEmits<{ 'ask-again': [] }>()
const messages = useMessages()
const ollama = computed(() => props.providerId === targets.ollama.instanceId)
// Das Wissen des Fensters nur, solange die Session keinen Lauf mit Angabe hat (G37).
const ask = computed(() => ollama.value && props.tools === undefined)
const known = useOllamaTools(ask, toRef(props, 'model'))
const chatOnly = computed(() => ollama.value && (props.tools ?? known.value) === false)
/** Ein Befehl für die Zeile: seine erste Zeile, höchstens 40 Zeichen. */
function shortCommand(command: string): string {
  const [first = ''] = command.trim().split('\n')
  const cut = first.slice(0, 40).trimEnd()
  return cut === command.trim() ? cut : cut + ' …'
}
// Vor der Antwort des Servers zählt der Name; sie füllt `known` und damit auch, was `isCloudModel` weiß.
const cloud = computed(() => {
  if (props.cloud || !props.model) return props.cloud === true
  return known.value === undefined ? isCloudName(props.model) : isCloudModel(props.model)
})
// Ein erlaubtes Werkzeug mit seinem Namen (ollama-integration/11), ein Befehl mit seinem Anfang.
function grantWord(grant: NativeGrant): string {
  const granted = messages.value.nativeDecision.granted
  if (grant.kind === 'all') return granted.all
  if (grant.kind === 'tool') return granted.tool(grant.name)
  return grant.kind === 'command' ? granted.command(shortCommand(grant.command)) : granted.file
}
// Ab zwei Befehlen nur ihre Zahl: Die Zeile wächst nicht mit jeder Erlaubnis.
const grantWords = computed(() => {
  const commands = props.grants.filter(({ kind }) => kind === 'command').length
  if (commands < 2) return props.grants.map((grant) => grantWord(grant))
  const others = props.grants.filter(({ kind }) => kind !== 'command').map((grant) => grantWord(grant))
  return [...others, messages.value.nativeDecision.granted.commands(commands)]
})
const count = (value: number) => value.toLocaleString(currentLocale())
const words = computed(() => {
  const facts = messages.value.nativeOptions.facts
  const tokens = props.tokens && facts.tokens(count(props.tokens.inputTokens), count(props.tokens.outputTokens))
  return [
    chatOnly.value ? facts.chatOnly : '',
    ...grantWords.value,
    tokens ?? '',
    ollama.value ? (cloud.value ? facts.cloud : facts.local) : ''
  ].filter(Boolean)
})
</script>

<template>
  <p v-if="words.length" class="session-words">
    <span v-for="word in words" :key="word">{{ word }}</span>
    <button v-if="allowsAll(grants)" type="button" class="button quiet" @click="$emit('ask-again')">
      {{ messages.nativeDecision.askAgain }}
    </button>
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
