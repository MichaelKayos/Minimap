<script setup lang="ts">
/**
 * Eine Zeile unter „Werte“ (cli-aufrufe/10, Q4): Name, Flag, Zustand oder Grund als Wort, der Schalter oder das
 * Textfeld, „Entfernen“ und „Zurücksetzen“. Was sie zeigt, rechnet `ProviderCallEntries` vorab.
 */
import { computed, useId } from 'vue'
import type { CallEntry } from '../../../../shared/cli-calls/types'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'

export type EntryValue = 'present' | 'absent' | { value: string }

export interface EntryRow {
  entry: CallEntry
  label: string
  name: string
  note: string | undefined
  state: 'default' | 'changed' | 'removed'
  word: string
  error: boolean
  editor: 'switch' | 'boolean' | 'text'
  absent: boolean
  present: boolean
  text: string
  changed: boolean
}

const props = defineProps<{ row: EntryRow }>()
const emit = defineEmits<{ save: [value: EntryValue]; reset: [] }>()
const t = useCliCallMessages()
const words = computed(() => t.value.cliCalls.view)
const id = useId()
const name = computed(() => `call-${props.row.entry.id}`)
const removable = computed(() => props.row.editor !== 'switch' && !props.row.absent)

const checked = (event: Event) => (event.target as HTMLInputElement).checked
const typed = (event: Event) => (event.target as HTMLInputElement).value
</script>

<template>
  <div class="settings-row call-entry" role="group" :aria-labelledby="id" :data-setting="name" :data-state="row.state">
    <span class="settings-row-label">
      <span :id="id">{{ row.label }}</span>
      <code class="call-name">{{ row.name }}</code>
      <small v-if="row.note" class="settings-row-scope settings-row-note">{{ row.note }}</small>
    </span>
    <span class="settings-row-control call-entry-control">
      <span class="state" :class="{ error: row.error }" role="status">{{ row.word }}</span>
      <input
        v-if="row.editor === 'switch'"
        type="checkbox"
        :name="name"
        :aria-label="row.label"
        :checked="row.present"
        @change="emit('save', checked($event) ? 'present' : 'absent')"
      />
      <input
        v-else-if="row.editor === 'boolean'"
        type="checkbox"
        :name="name"
        :aria-label="row.label"
        :disabled="row.absent"
        :checked="row.text === 'true'"
        @change="emit('save', { value: String(checked($event)) })"
      />
      <input
        v-else
        class="call-value"
        :name="name"
        :aria-label="row.label"
        :aria-invalid="row.error || undefined"
        :disabled="row.absent"
        :value="row.text"
        :placeholder="row.absent ? undefined : `''`"
        spellcheck="false"
        @change="emit('save', { value: typed($event) })"
      />
      <button v-if="removable" class="button quiet" type="button" @click="emit('save', 'absent')">
        {{ words.remove }}
      </button>
      <button v-if="row.changed" class="button quiet" type="button" @click="emit('reset')">
        {{ words.reset }}
      </button>
    </span>
  </div>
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
</style>
