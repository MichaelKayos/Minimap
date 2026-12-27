<script setup lang="ts">
/**
 * Eine Zeile eines Profils im Block „Profile“ (cli-aufrufe/31, aus dem Clickdummy 30): Name, Flag, im festen Profil
 * der Wert mit Shell lesend darunter (einstellbar ist die Zeile mit Shell eine eigene, Q42), die eine Zeile mit der Folge, wo eine Abweichung lockert (Q36: keine Rückfrage), Zustand oder Grund
 * als Wort, Bedienelement (`ProviderCallProfileEditor`) und „Zurücksetzen“. Im festen Profil und ohne Weg (Ollama) nur
 * lesend; „fest“ steht dann einmal am Profil.
 */
import { computed } from 'vue'
import { cliCallPath } from '../../../../shared/cli-calls/catalog'
import type { CliCallReason } from '../../../../shared/cli-calls/types'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import { entryName } from '../../settings/call-view'
import { isUserRules, rowState, valueText, type EntryLine, type ProfileRowView } from '../../settings/profile-view'
import ProviderCallProfileEditor, { type ProfileValue } from './ProviderCallProfileEditor.vue'

const props = defineProps<{
  line: EntryLine
  pathId?: string | undefined
  /** Das ganze Profil ist fest: kein Wort je Zeile. */
  locked: boolean
  refused?: CliCallReason | 'unsaved' | undefined
}>()
const emit = defineEmits<{ save: [value: ProfileValue]; reset: [] }>()
const t = useCliCallMessages()
const words = computed(() => t.value.cliCalls.view)

const row = computed(() => props.line.row)
const label = computed(
  () => (t.value.cliCalls.entries as Record<string, string>)[row.value.label ?? row.value.entry] ?? row.value.entry
)
const flag = computed(() => {
  const entry = props.pathId
    ? cliCallPath(props.pathId)?.entries.find((item) => item.id === row.value.entry)
    : undefined
  return entry && entryName(entry)
})
const word = computed(() =>
  props.refused ? words.value.reasons[props.refused] : words.value.states[rowState(row.value)]
)

/** Der Wert als Text; Entferntes und Nutzerregeln als Wort. */
function shown(value: ProfileRowView['value']): string {
  if (isUserRules(value)) return words.value.userRules
  if (value === 'absent') return words.value.states.removed
  return valueText(value) ?? ''
}
/** Lesend steht der Wert rechts, ein langer (JSON der Sandbox) unter dem Namen; einstellbar das Bedienelement. */
const fixed = computed(() => {
  if (row.value.state !== 'locked' && props.pathId) return undefined
  const text = shown(row.value.value)
  return { text, long: text.length > 32 }
})
const twin = computed(() => props.line.shell && shown(props.line.shell.value))
const loosens = computed(() => row.value.loosens && t.value.cliCalls.loosens[row.value.loosens])
</script>

<template>
  <div
    class="settings-row call-profile-row"
    role="group"
    :aria-label="label"
    :data-entry="row.entry"
    :data-shell="row.shell || undefined"
    :data-state="row.state"
  >
    <span class="settings-row-label">
      <span>{{ label }}</span>
      <code v-if="flag" class="call-name">{{ flag }}</code>
      <small v-if="twin !== undefined" class="settings-row-scope call-profile-shell"
        >{{ words.withShell }}: <code>{{ twin }}</code></small
      >
      <small v-else-if="row.shell" class="settings-row-scope">{{ words.withShell }}</small>
      <small v-if="loosens" class="settings-row-scope settings-row-note" data-loosens>{{ loosens }}</small>
      <code v-if="fixed?.long" class="call-profile-value">{{ fixed.text }}</code>
    </span>
    <span class="settings-row-control call-profile-control">
      <span v-if="!locked" class="state" :class="{ error: refused }" role="status">{{ word }}</span>
      <template v-if="fixed">
        <code v-if="!fixed.long" class="call-profile-value">{{ fixed.text }}</code>
      </template>
      <ProviderCallProfileEditor
        v-else-if="pathId"
        :row="row"
        :twin="line.twin"
        :path-id="pathId"
        :label="label"
        :invalid="!!refused"
        @save="(value) => emit('save', value)"
      />
      <button v-if="row.state === 'changed'" class="button quiet" type="button" @click="emit('reset')">
        {{ words.reset }}
      </button>
    </span>
  </div>
</template>

<style scoped>
/* Die Zeilen eines Profils rücken unter seinen Namen ein; die letzte trägt keine eigene Linie. */
.call-profile-row {
  padding-left: 16px;
}

.call-profile-row:last-child {
  border-bottom: 0;
}

.call-name {
  color: var(--muted);
  font: var(--text-s) / 1.4 var(--mono);
  font-weight: 400;
  overflow-wrap: anywhere;
}

.call-profile-shell code {
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.call-profile-control {
  flex-wrap: wrap;
}

.call-profile-value {
  min-width: 0;
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.settings-row-control .call-profile-value {
  text-align: right;
}
</style>
