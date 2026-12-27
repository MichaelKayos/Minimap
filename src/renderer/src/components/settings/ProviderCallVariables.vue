<script setup lang="ts">
/**
 * „Zusatzvariablen“ eines Wegs (cli-aufrufe/10, Q8, Q14, Q21, Q22): Name und Wert je Zeile mit „geheim“,
 * „Hinzufügen“, „Entfernen“, „Übernehmen“ und „Zurücksetzen“; gespeichert wird erst mit „Übernehmen“. Den Wert einer
 * geheimen Variable bekommt das Fenster nie: Die Zeile zeigt nur „gesetzt“, ein eingetippter Wert ersetzt ihn, ein
 * leeres Feld behält ihn. Darunter Minimaps eigene Variablen, gekürzt und „fest“, und was der Prozess von der Umgebung
 * erbt. Ein abgewiesenes Speichern nennt seinen Grund als Wort an der Zeile, die ihn auslöst (`variableProblem`),
 * gespeichert wird nichts; eine Variable mit einer Vorlagenvariable, die der Weg nicht kennt, trägt den Grund der
 * Vorschau (Q26).
 */
import { computed, ref, useId, watch } from 'vue'
import { variableProblem } from '../../../../shared/cli-calls/compose'
import type { CliCallReason } from '../../../../shared/cli-calls/types'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import { rowsOf, variablesOf, type ShownVariable, type VariableRow } from '../../settings/call-view'
import { useCliCallsStore } from '../../stores/cli-calls'
import ProviderCallInherits from './ProviderCallInherits.vue'

interface FixedVariable {
  name: string
  value: string
}
type Reason = CliCallReason | 'unsaved'

const props = defineProps<{
  pathId: string
  env: readonly ShownVariable[]
  fixed: readonly FixedVariable[]
  inherits: 'all' | 'none' | string[]
  unavailable?: { reason: CliCallReason; env: string[] } | undefined
}>()
const t = useCliCallMessages()
const words = computed(() => t.value.cliCalls.view)
const store = useCliCallsStore()
const id = useId()
const rows = ref<VariableRow[]>([])
const refused = ref<Reason>()
/** Nach einem abgewiesenen Speichern: die Zeilen mit diesem Grund. */
const marked = ref<number[]>([])

// Nur ein anderer gespeicherter Stand ersetzt die Zeilen; ein Neuladen der Vorschau mit gleichem Inhalt nicht.
watch(
  () => JSON.stringify(props.env),
  () => {
    rows.value = rowsOf(props.env)
    touched()
  },
  { immediate: true }
)

const dirty = computed(() => JSON.stringify(variablesOf(rows.value)) !== JSON.stringify(variablesOf(rowsOf(props.env))))

/** Der Grund an einer Zeile: nach dem Speichern der abgewiesene, sonst der der Vorschau (Q26). */
function reasonAt(row: VariableRow, index: number): Reason | undefined {
  if (marked.value.includes(index)) return refused.value
  return props.unavailable?.env.includes(row.name) && !dirty.value ? props.unavailable.reason : undefined
}

/** Der Grund einer Zeile als Wort, sonst nichts. */
function reasonWord(row: VariableRow, index: number): string | undefined {
  const reason = reasonAt(row, index)
  return reason && words.value.reasons[reason]
}

/** Ein gespeicherter geheimer Wert kommt nie ins Fenster (Q22): das Feld nennt nur, ob er gesetzt ist. */
function secretHint(row: VariableRow): string | undefined {
  if (!row.keep || !row.secret) return undefined
  return row.set ? words.value.secretSet : words.value.secretUnset
}

function touched(): void {
  refused.value = undefined
  marked.value = []
}

function add(): void {
  rows.value.push({ name: '', value: '', secret: false })
}

function remove(index: number): void {
  rows.value.splice(index, 1)
  touched()
}

async function apply(): Promise<void> {
  touched()
  const reply = await store.setVariables(props.pathId, variablesOf(rows.value))
  if (!('reason' in reply)) return
  refused.value = reply.reason
  marked.value = rows.value.flatMap((row, index) => (variableProblem(row) === reply.reason ? [index] : []))
}

async function reset(): Promise<void> {
  touched()
  const reply = await store.reset({ scope: 'env', path: props.pathId })
  if ('reason' in reply) refused.value = reply.reason
}
</script>

<template>
  <h2 data-setting="call-variables">{{ words.variables }}</h2>
  <form class="call-variables" @submit.prevent="apply">
    <div
      v-for="(row, index) in rows"
      :key="index"
      class="call-variable"
      role="group"
      :aria-label="row.name || words.name"
      :data-invalid="reasonWord(row, index) === undefined ? undefined : ''"
    >
      <input
        v-model="row.name"
        class="call-variable-name"
        :name="`${id}-name-${index}`"
        :aria-label="words.name"
        :aria-invalid="reasonWord(row, index) !== undefined || undefined"
        spellcheck="false"
        autocomplete="off"
        @input="touched"
      />
      <input
        v-model="row.value"
        class="call-variable-value"
        :type="row.secret ? 'password' : 'text'"
        :name="`${id}-value-${index}`"
        :aria-label="words.value"
        :placeholder="secretHint(row)"
        spellcheck="false"
        autocomplete="off"
        @input="touched"
      />
      <label class="call-variable-secret">
        <input v-model="row.secret" type="checkbox" :name="`${id}-secret-${index}`" @change="touched" />
        {{ words.secret }}
      </label>
      <span v-if="reasonWord(row, index)" class="state error" role="status">{{ reasonWord(row, index) }}</span>
      <button class="button quiet" type="button" @click="remove(index)">{{ words.remove }}</button>
    </div>
    <div class="call-variables-actions">
      <button class="button" type="button" @click="add">{{ words.add }}</button>
      <span v-if="refused && !marked.length" class="state error" role="status">{{ words.reasons[refused] }}</span>
      <button class="button" type="submit" :disabled="!dirty">{{ words.apply }}</button>
      <button v-if="env.length" class="button quiet" type="button" @click="reset">{{ words.reset }}</button>
    </div>
  </form>

  <ProviderCallInherits :fixed="fixed" :inherits="inherits" />
</template>

<style scoped>
.call-variables {
  display: grid;
  gap: 6px;
  padding: 10px 0 4px;
}

.call-variable {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto auto;
  align-items: center;
  gap: 6px 8px;
}

.call-variable[data-invalid] {
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto auto auto;
}

.call-variable input:not([type='checkbox']) {
  min-width: 0;
  font-family: var(--mono);
}

.call-variable-secret {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  font-size: var(--text-s);
}

@container settings (max-width: 520px) {
  .call-variable,
  .call-variable[data-invalid] {
    grid-template-columns: minmax(0, 1fr) auto;
  }
}

.call-variables-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-top: 4px;
}

.state {
  color: var(--muted);
  font-size: var(--text-s);
}

.state.error {
  color: var(--red);
}

input[aria-invalid='true'] {
  border-color: var(--red);
}
</style>
