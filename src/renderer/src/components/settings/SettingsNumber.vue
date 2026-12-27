<script setup lang="ts">
/**
 * Ein Zahlenfeld als Zeile der Seite Einstellungen (app-rahmen/84; Critique Runde 2, F3): Der Wert gilt beim Verlassen
 * des Feldes oder mit Enter, wenn er eine ganze Zahl im Bereich ist. Sonst trägt das Feld `aria-invalid`, die Zeile
 * nennt den Bereich als Wort, und `update:modelValue` bleibt aus: Geschrieben wird nichts. Eine Änderung von außen
 * nimmt das Feld an und gilt wieder als gültig. Ein freies Feld (`optional`, app-rahmen/87) darf leer bleiben: Es heißt
 * „Ohne Grenze“, und `clear` meldet das Leeren. Unlesbares wie „5e“ (`validity.badInput`) ist nicht leer: Es nennt den
 * Bereich und schreibt oder löscht nichts.
 */
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { rangeWord, readOptionalSettingNumber, readSettingNumber } from '../../settings/setting-number'
import SettingsRow from './SettingsRow.vue'

const props = defineProps<{
  label: string
  setting: string
  modelValue: number | undefined
  min: number
  max: number
  scope?: 'folder' | 'all' | undefined
  /** Gesperrt, solange die Einstellung nicht gilt (Lokale Historie aus, app-rahmen/85). */
  disabled?: boolean
  /** Leer erlaubt: „Ohne Grenze“. */
  optional?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: number]; clear: [] }>()
const t = useMessages()
/** Vue liest ein Feld `type="number"` als Zahl, leer als Text. */
const text = ref<string | number>(props.modelValue ?? '')
const invalid = ref(false)
const range = computed(() => rangeWord(t.value.settingsPage, props.min, props.max))

watch(
  () => props.modelValue,
  (value) => {
    text.value = value ?? ''
    invalid.value = false
  }
)

function commit(event: Event): void {
  const typed = String(text.value)
  // „5e“ liest das Feld als leer; nur `validity.badInput` sagt, dass es nicht leer ist.
  const badInput = (event.target as HTMLInputElement).validity?.badInput ?? false
  const read = props.optional
    ? readOptionalSettingNumber(typed, props.min, props.max, badInput)
    : readSettingNumber(typed, props.min, props.max, badInput)
  invalid.value = 'reason' in read
  if ('reason' in read || read.value === props.modelValue) return
  if (read.value === undefined) emit('clear')
  else emit('update:modelValue', read.value)
}
</script>

<template>
  <SettingsRow :label="label" :setting="setting" :scope="scope">
    <span v-if="invalid" class="state error">{{ range }}</span>
    <input
      v-model="text"
      type="number"
      inputmode="numeric"
      :name="setting"
      :min="min"
      :max="max"
      step="1"
      :disabled="disabled"
      :placeholder="optional ? t.settingsPage.noLimit : undefined"
      :aria-invalid="invalid ? 'true' : undefined"
      @change="commit"
      @keydown.enter="commit"
    />
  </SettingsRow>
</template>
