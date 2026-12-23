<script setup lang="ts">
/**
 * „Werte“ im Teil „Aufruf“ (cli-aufrufe/09, Q4): je Richtlinieneintrag des Wegs Name, Flag, Zustand als Wort
 * („Vorgabe“, „geändert“, „entfernt“), ändern, entfernen, „Zurücksetzen“. Darunter zugeklappt die festen Werte
 * (Protokoll „fest“, Werte je Aufruf „je Aufruf“), nur lesend. Wo ein Wert die Isolation lockert, steht genau eine
 * Zeile mit der Folge; beim abgesicherten Modus der Satz, den die App schon hat. Ein abgewiesener Wert behält seinen
 * Grund als Wort, gespeichert wird nichts.
 */
import { computed, reactive, useId } from 'vue'
import { cliCallPath } from '@src/shared/cli-calls/catalog'
import type { CallEntry, CallValue, CallValues } from '@src/shared/cli-calls/types'
import { api } from '@src/renderer/src/app/api'
import { useCliCallMessages } from '@src/renderer/src/composables/use-cli-call-messages'
import { editorOf, entryName, entryState, looseningOf, textOf } from './call-view'
import { useCallWords } from './texte'

const props = defineProps<{ pathId: string; overrides: CallValues }>()
const t = useCliCallMessages()
const words = useCallWords()
const id = useId()
/** Der Grund je Eintrag, bis ein Wert gespeichert ist. */
const refused = reactive<Record<string, keyof typeof words.value.reasons>>({})

const entries = computed(() => cliCallPath(props.pathId)?.entries ?? [])
const policy = computed(() => entries.value.filter((entry) => entry.role === 'policy'))
const fixed = computed(() => entries.value.filter((entry) => entry.role !== 'policy' && entry.kind !== 'env'))

const label = (entry: CallEntry) => t.value.cliCalls.entries[entry.label]
const effective = (entry: CallEntry): CallValue => props.overrides[entry.id] ?? entry.default
const consequence = (entry: CallEntry) => {
  const key = looseningOf(entry, props.overrides[entry.id])
  return key ? words.value.consequences[key as keyof typeof words.value.consequences] : undefined
}
const safeModeNote = (entry: CallEntry) =>
  entry.label === 'safe-mode' && effective(entry) === 'present' ? t.value.providerSettings.claudeSafeModeNote : undefined
const stateWord = (entry: CallEntry) => words.value.states[entryState(props.overrides[entry.id])]

function fixedValue(entry: CallEntry): string {
  if (entry.role === 'call' || entry.perCall) return '<' + entry.id + '>'
  return typeof entry.default === 'object' ? textOf(entry.default) || "''" : ''
}

/** Ein Haken oder ein Text; Listen ändert der Teil nicht. */
async function save(entry: CallEntry, value: 'present' | 'absent' | { value: string }): Promise<void> {
  delete refused[entry.id]
  const same = JSON.stringify(value) === JSON.stringify(entry.default)
  const reply = same
    ? await api.cliCalls.resetOverride({ scope: 'entry', path: props.pathId, entry: entry.id })
    : await api.cliCalls.setOverride({ path: props.pathId, change: { part: 'entry', entry: entry.id, value } })
  if ('reason' in reply) refused[entry.id] = reply.reason
}

async function reset(entry: CallEntry): Promise<void> {
  delete refused[entry.id]
  await api.cliCalls.resetOverride({ scope: 'entry', path: props.pathId, entry: entry.id })
}

const checked = (event: Event) => (event.target as HTMLInputElement).checked
const typed = (event: Event) => (event.target as HTMLInputElement).value
</script>

<template>
  <h2 v-if="policy.length || fixed.length" data-setting="call-values">{{ words.values }}</h2>
  <div
    v-for="entry in policy"
    :key="entry.id"
    class="settings-row call-entry"
    role="group"
    :aria-labelledby="`${id}-${entry.id}`"
    :data-setting="`call-${entry.id}`"
    :data-state="entryState(overrides[entry.id])"
  >
    <span class="settings-row-label">
      <span :id="`${id}-${entry.id}`">{{ label(entry) }}</span>
      <code class="call-name">{{ entryName(entry) }}</code>
      <small v-if="consequence(entry) ?? safeModeNote(entry)" class="settings-row-scope settings-row-note">{{
        consequence(entry) ?? safeModeNote(entry)
      }}</small>
    </span>
    <span class="settings-row-control call-entry-control">
      <span class="state" :class="{ error: refused[entry.id] }" role="status">{{
        refused[entry.id] ? words.reasons[refused[entry.id]!] : stateWord(entry)
      }}</span>
      <input
        v-if="editorOf(entry) === 'switch'"
        type="checkbox"
        :name="`call-${entry.id}`"
        :aria-label="label(entry)"
        :checked="effective(entry) === 'present'"
        @change="save(entry, checked($event) ? 'present' : 'absent')"
      />
      <template v-else>
        <input
          v-if="editorOf(entry) === 'boolean'"
          type="checkbox"
          :name="`call-${entry.id}`"
          :aria-label="label(entry)"
          :disabled="effective(entry) === 'absent'"
          :checked="textOf(effective(entry)) === 'true'"
          @change="save(entry, { value: checked($event) ? 'true' : 'false' })"
        />
        <input
          v-else
          class="call-value"
          :name="`call-${entry.id}`"
          :aria-label="label(entry)"
          :aria-invalid="refused[entry.id] ? 'true' : undefined"
          :disabled="effective(entry) === 'absent'"
          :value="effective(entry) === 'absent' ? '' : textOf(effective(entry))"
          :placeholder="effective(entry) === 'absent' ? undefined : `''`"
          spellcheck="false"
          @change="save(entry, { value: typed($event) })"
        />
        <button v-if="effective(entry) !== 'absent'" class="button quiet" type="button" @click="save(entry, 'absent')">
          {{ words.remove }}
        </button>
      </template>
      <button v-if="overrides[entry.id] !== undefined" class="button quiet" type="button" @click="reset(entry)">
        {{ words.reset }}
      </button>
    </span>
  </div>

  <details v-if="fixed.length" class="call-fixed">
    <summary>{{ words.fixedValues }} · {{ fixed.length }}</summary>
    <ul>
      <li v-for="entry in fixed" :key="entry.id">
        <span class="call-fixed-label">
          <span>{{ label(entry) }}</span>
          <code class="call-name">{{ entryName(entry) }}<template v-if="fixedValue(entry)"> {{ fixedValue(entry) }}</template></code>
        </span>
        <span class="state">{{ entry.role === 'call' || entry.perCall ? words.states.perCall : words.states.fixed }}</span>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.call-name {
  color: var(--muted);
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.call-entry-control {
  flex-wrap: wrap;
}

.call-value {
  width: 180px;
  max-width: 100%;
  font-family: var(--mono);
}

.call-fixed {
  margin-top: 10px;
}

.call-fixed summary {
  cursor: pointer;
  padding: 6px 0;
  color: var(--muted);
}

.call-fixed ul {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.call-fixed li {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 4px 16px;
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
}

.call-fixed-label {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.call-fixed .state {
  flex-shrink: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
