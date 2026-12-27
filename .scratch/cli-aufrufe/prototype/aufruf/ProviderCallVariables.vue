<script setup lang="ts">
/**
 * „Zusatzvariablen“ eines Wegs (cli-aufrufe/09, Q8, Q14): Name und Wert je Zeile mit „geheim“, „Hinzufügen“,
 * „Entfernen“, „Übernehmen“ und „Zurücksetzen“. Ein geheimer Wert steht nie lesbar da. Darunter Minimaps eigene
 * Variablen, gekürzt und „fest“, und was der Prozess von der Umgebung erbt. Ein abgewiesenes Speichern nennt seinen
 * Grund als Wort an der Zeile, die ihn auslöst (`variableProblem`), gespeichert wird nichts.
 */
import { computed, ref, useId, watch } from 'vue'
import { variableProblem } from '@src/shared/cli-calls/compose'
import type { ExtraVariable } from '@src/shared/cli-calls/types'
import { api } from '@src/renderer/src/app/api'
import { useCallWords } from './texte'

interface FixedVariable {
  name: string
  value: string
}
interface Row {
  name: string
  value: string
  secret: boolean
}

const props = defineProps<{
  pathId: string
  env: readonly ExtraVariable[]
  fixed: readonly FixedVariable[]
  inherits: 'all' | 'none' | string[]
}>()
const words = useCallWords()
const id = useId()
const rows = ref<Row[]>([])
const refused = ref<keyof typeof words.value.reasons>()
/** Nach einem abgewiesenen Speichern: die Zeilen mit diesem Grund. */
const marked = ref<number[]>([])

const fromSaved = (env: readonly ExtraVariable[]): Row[] =>
  env.map(({ name, value, secret }) => ({ name, value, secret: !!secret }))
// Nur ein anderer gespeicherter Stand ersetzt die Zeilen; ein Neuladen der Vorschau mit gleichem Inhalt nicht.
watch(
  () => JSON.stringify(props.env),
  () => {
    rows.value = fromSaved(props.env)
    touched()
  },
  { immediate: true }
)

const asVariables = (list: readonly Row[]): ExtraVariable[] =>
  list
    .filter((row) => row.name || row.value)
    .map(({ name, value, secret }) => ({ name, value, ...(secret && { secret: true as const }) }))
const dirty = computed(() => JSON.stringify(asVariables(rows.value)) !== JSON.stringify(asVariables(fromSaved(props.env))))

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
  const variables = asVariables(rows.value)
  const reply = variables.length
    ? await api.cliCalls.setOverride({ path: props.pathId, change: { part: 'env', variables } })
    : await api.cliCalls.resetOverride({ scope: 'env', path: props.pathId })
  if (!('reason' in reply)) return
  refused.value = reply.reason
  marked.value = rows.value.flatMap((row, index) => (variableProblem(row) === reply.reason ? [index] : []))
}

async function reset(): Promise<void> {
  touched()
  await api.cliCalls.resetOverride({ scope: 'env', path: props.pathId })
}

const inheritsWord = computed(() => {
  if (props.inherits === 'all') return words.value.inheritsAll
  if (props.inherits === 'none') return words.value.inheritsNone
  return String(props.inherits.length)
})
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
      :data-invalid="marked.includes(index) ? '' : undefined"
    >
      <input
        v-model="row.name"
        class="call-variable-name"
        :name="`${id}-name-${index}`"
        :aria-label="words.name"
        :aria-invalid="marked.includes(index) ? 'true' : undefined"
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
        spellcheck="false"
        autocomplete="off"
        @input="touched"
      />
      <label class="call-variable-secret">
        <input v-model="row.secret" type="checkbox" :name="`${id}-secret-${index}`" @change="touched" />
        {{ words.secret }}
      </label>
      <span v-if="marked.includes(index) && refused" class="state error" role="status">{{ words.reasons[refused] }}</span>
      <button class="button quiet" type="button" @click="remove(index)">{{ words.remove }}</button>
    </div>
    <div class="call-variables-actions">
      <button class="button" type="button" @click="add">{{ words.add }}</button>
      <span v-if="refused && !marked.length" class="state error" role="status">{{ words.reasons[refused] }}</span>
      <button class="button" type="submit" :disabled="!dirty">{{ words.apply }}</button>
      <button v-if="env.length" class="button quiet" type="button" @click="reset">{{ words.reset }}</button>
    </div>
  </form>

  <ul v-if="fixed.length" class="call-fixed-variables">
    <li v-for="variable in fixed" :key="variable.name">
      <code class="call-fixed-name">{{ variable.name }}</code>
      <code class="call-fixed-value">{{ variable.value }}</code>
      <span class="state">{{ words.states.fixed }}</span>
    </li>
  </ul>
  <details v-if="Array.isArray(inherits)" class="call-inherits">
    <summary>{{ words.inherits }} · {{ inheritsWord }}</summary>
    <code>{{ inherits.join(' ') }}</code>
  </details>
  <p v-else class="call-inherits-line">
    <span>{{ words.inherits }}</span><span class="state">{{ inheritsWord }}</span>
  </p>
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

.call-fixed-variables {
  display: grid;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--line);
}

.call-fixed-variables li {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto;
  align-items: baseline;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
}

.call-fixed-variables code,
.call-inherits code {
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.call-fixed-value {
  color: var(--muted);
}

.call-inherits {
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}

.call-inherits summary {
  cursor: pointer;
  color: var(--muted);
}

.call-inherits code {
  display: block;
  padding-top: 6px;
  color: var(--muted);
}

.call-inherits-line {
  display: flex;
  justify-content: space-between;
  margin: 0;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
}
</style>
