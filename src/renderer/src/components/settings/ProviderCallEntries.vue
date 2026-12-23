<script setup lang="ts">
/**
 * „Werte“ im Teil „Aufruf“ (cli-aufrufe/10, Q4): je Richtlinieneintrag des Wegs Name, Flag, Zustand als Wort
 * („Vorgabe“, „geändert“, „entfernt“), ändern, entfernen, „Zurücksetzen“; jede Änderung speichert sofort (Q21).
 * Darunter die festen Werte (Protokoll und von jedem Profil fest gesetzt „fest“, etwa der Modus auf `--bg` (Q28),
 * Werte je Aufruf „je Aufruf“), nur lesend: zugeklappt, auf einem Weg ohne einstellbaren Eintrag offen (Q19). Wo ein
 * Wert die Isolation lockert, steht genau eine Zeile mit der Folge; beim abgesicherten Modus der Satz, den die App
 * schon hat. Ein abgewiesener Wert behält seinen Grund als Wort, gespeichert wird nichts.
 */
import { computed, reactive } from 'vue'
import { cliCallPath } from '../../../../shared/cli-calls/catalog'
import type { CallEntry, CallValue, CallValues } from '../../../../shared/cli-calls/types'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import {
  editorOf,
  entryName,
  entryState,
  fixedState,
  looseningOf,
  settablePath,
  textOf
} from '../../settings/call-view'
import { useCliCallsStore } from '../../stores/cli-calls'
import ProviderCallEntry, { type EntryRow, type EntryValue } from './ProviderCallEntry.vue'
import ProviderCallFixed from './ProviderCallFixed.vue'

const props = defineProps<{ pathId: string; overrides: CallValues; locked: ReadonlySet<string> }>()
const t = useCliCallMessages()
const words = computed(() => t.value.cliCalls.view)
const store = useCliCallsStore()
/** Der Grund je Eintrag, bis ein Wert gespeichert ist. */
const refused = reactive<Record<string, keyof typeof words.value.reasons>>({})

const path = computed(() => cliCallPath(props.pathId))
const entries = computed(() => path.value?.entries ?? [])
const readOnly = computed(() => !!path.value && !settablePath(path.value))
const policy = computed(() => entries.value.filter((entry) => entry.role === 'policy'))
const fixed = computed(() => entries.value.filter((entry) => entry.role !== 'policy' && entry.kind !== 'env'))

const label = (entry: CallEntry) => t.value.cliCalls.entries[entry.label]
const effective = (entry: CallEntry): CallValue => props.overrides[entry.id] ?? entry.default

/** Die Folge einer Lockerung, sonst beim abgesicherten Modus der Satz, den die App schon hat. */
function noteOf(entry: CallEntry, value: CallValue): string | undefined {
  const key = looseningOf(entry, props.overrides[entry.id])
  if (key) return words.value.consequences[key]
  return entry.label === 'safe-mode' && value === 'present' ? t.value.providerSettings.claudeSafeModeNote : undefined
}

/** Alles, was eine Zeile zeigt, vorab: die Vorlage bindet nur noch. */
const rows = computed(() =>
  policy.value.map((entry): EntryRow => {
    const value = effective(entry)
    const reason = refused[entry.id]
    const state = entryState(props.overrides[entry.id])
    return {
      entry,
      label: label(entry),
      name: entryName(entry),
      note: noteOf(entry, value),
      state,
      word: reason ? words.value.reasons[reason] : words.value.states[state],
      error: reason !== undefined,
      editor: editorOf(entry),
      absent: value === 'absent',
      present: value === 'present',
      text: value === 'absent' ? '' : textOf(value),
      changed: props.overrides[entry.id] !== undefined
    }
  })
)

/** Die festen Werte mit Zustand; je Aufruf gesetzte Werte zeigen ihren Platzhalter. */
const fixedRows = computed(() =>
  fixed.value.map((entry) => {
    const state = fixedState(entry, props.locked)
    const value = fixedValue(entry)
    return {
      id: entry.id,
      label: label(entry),
      call: value ? entryName(entry) + ' ' + value : entryName(entry),
      state,
      word: words.value.states[state]
    }
  })
)

function fixedValue(entry: CallEntry): string {
  if (entry.role === 'call' || entry.perCall) return '<' + entry.id + '>'
  return typeof entry.default === 'object' ? textOf(entry.default) || "''" : ''
}

/** Ein Haken oder ein Text; Listen ändert der Teil nicht. */
async function save(entry: CallEntry, value: EntryValue): Promise<void> {
  delete refused[entry.id]
  const same = JSON.stringify(value) === JSON.stringify(entry.default)
  const reply = same
    ? await store.reset({ scope: 'entry', path: props.pathId, entry: entry.id })
    : await store.setEntry(props.pathId, entry.id, value)
  if ('reason' in reply) refused[entry.id] = reply.reason
}

async function reset(entry: CallEntry): Promise<void> {
  delete refused[entry.id]
  const reply = await store.reset({ scope: 'entry', path: props.pathId, entry: entry.id })
  if ('reason' in reply) refused[entry.id] = reply.reason
}
</script>

<template>
  <h2 v-if="rows.length || fixedRows.length" data-setting="call-values">{{ words.values }}</h2>
  <ProviderCallEntry
    v-for="row in rows"
    :key="row.entry.id"
    :row="row"
    @save="(value) => save(row.entry, value)"
    @reset="reset(row.entry)"
  />
  <ProviderCallFixed v-if="fixedRows.length" :rows="fixedRows" :open="readOnly" />
</template>

<!-- Probe testarchitektur/99, wird nicht gemergt. -->
