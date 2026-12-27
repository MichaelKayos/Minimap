<script setup lang="ts">
/**
 * Das Bedienelement eines einstellbaren Werts der Abbildung (cli-aufrufe/31): Schalter, Wahl des Modus mit den Modi des
 * Wegs (Q41), sonst ein Textfeld (Listen, JSON; die Nutzerregeln von Turn-`full` als leeres Feld mit dem Wort), dazu
 * „Entfernen“. Jede Änderung geht sofort hinaus (Q21, Q36).
 */
import { computed } from 'vue'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import {
  isUserRules,
  modeName,
  modesOf,
  profileEditor,
  valueText,
  type ProfileRowView
} from '../../settings/profile-view'

export type ProfileValue = 'present' | 'absent' | { value: string }

const props = defineProps<{
  row: ProfileRowView
  /** Zur Zeile mit Shell die ohne: ihre Form, wo die Zeile mit Shell ohne Wert ist (Q42). */
  twin?: ProfileRowView | undefined
  pathId: string
  label: string
  invalid: boolean
}>()
const emit = defineEmits<{ save: [value: ProfileValue] }>()
const t = useCliCallMessages()
const words = computed(() => t.value.cliCalls.view)

const absent = computed(() => props.row.value === 'absent')
/** Entfernt hat der Nutzer; eine Zeile ohne Vorgabe (mit Shell, Q42) bleibt ein leeres Feld zum Setzen. */
const removed = computed(() => absent.value && props.row.default !== 'absent')
/** Ein entfernter Modus ist ein leeres Feld wie jeder entfernte Wert. */
const editor = computed(() => {
  const kind = profileEditor(props.row, props.twin)
  return kind === 'mode' && absent.value ? 'text' : kind
})
const userRules = computed(() => isUserRules(props.row.value))
const text = computed(() => valueText(props.row.value) ?? '')
const modes = computed(() => modesOf(props.pathId, text.value))

const modeWords = computed(() => ({ ...t.value.sessionDialogs.newSession, modes: words.value.modes }))

const typed = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value
const checked = (event: Event) => (event.target as HTMLInputElement).checked
</script>

<template>
  <input
    v-if="editor === 'switch'"
    type="checkbox"
    :aria-label="label"
    :checked="row.value === 'present'"
    @change="emit('save', checked($event) ? 'present' : 'absent')"
  />
  <select
    v-else-if="editor === 'mode'"
    :aria-label="label"
    :value="text"
    @change="emit('save', { value: typed($event) })"
  >
    <option v-for="id in modes" :key="id" :value="id">{{ modeName(modeWords, pathId, id) }}</option>
  </select>
  <input
    v-else
    class="call-profile-input"
    :aria-label="label"
    :aria-invalid="invalid || undefined"
    :disabled="removed"
    :value="text"
    :placeholder="userRules ? words.userRules : undefined"
    spellcheck="false"
    @change="emit('save', { value: typed($event) })"
  />
  <button v-if="editor !== 'switch' && !absent" class="button quiet" type="button" @click="emit('save', 'absent')">
    {{ words.remove }}
  </button>
</template>

<style scoped>
.call-profile-input {
  width: 220px;
  max-width: 100%;
  font: var(--text-s) / 1.4 var(--mono);
}
</style>
