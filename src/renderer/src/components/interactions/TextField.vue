<script setup lang="ts">
/**
 * Das Blatt „Text“ (agent-driven-interactions/43, 45): ein mehrzeiliges Feld, mit `singleLine` ein einzeiliges.
 * Jede Eingabe ist nur lokale Auswahl des Blatts (`pick`); gesendet wird über die Aktionen des Rahmens. Der Text
 * liegt im Hauptprozess, nicht in der Komponente: Ein Wechsel zwischen Session und Übersicht verliert ihn nicht.
 * Er wird nur als Text gezeigt. Solange das Feld den Fokus hat, überschreibt ein neu gelesener Stand den getippten
 * Text nicht (jede Auswahl meldet `interactions.changed`, das Lesen kann einen älteren Stand liefern).
 */
import { LINE_MAX, TEXT_MAX } from '../../../../shared/interactions/quick/compose-text'
import { useFieldText } from '../../composables/use-field-text'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  label: string
  value?: string | undefined
  optional?: boolean | undefined
  singleLine?: boolean | undefined
  disabled?: boolean
}>()
const emit = defineEmits<{ pick: [value: string] }>()

const t = useMessages()
const { id, text, focused } = useFieldText(() => props.value)

function typed(event: Event): void {
  const field = event.target
  if (!(field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement)) return
  text.value = field.value
  if (!props.disabled) emit('pick', field.value)
}
</script>

<template>
  <div class="text-field" data-test="leaf-text">
    <label :for="id" dir="auto">
      {{ label }}<span v-if="optional" class="quiet"> · {{ t.interactions.compose.optional }}</span>
    </label>
    <input
      v-if="singleLine"
      :id="id"
      type="text"
      dir="auto"
      :maxlength="LINE_MAX"
      :value="text"
      :required="!optional"
      :disabled="disabled"
      @input="typed"
      @focus="focused = true"
      @blur="focused = false"
    />
    <textarea
      v-else
      :id="id"
      rows="2"
      dir="auto"
      :maxlength="TEXT_MAX"
      :value="text"
      :required="!optional"
      :disabled="disabled"
      @input="typed"
      @focus="focused = true"
      @blur="focused = false"
    />
  </div>
</template>

<style scoped>
.text-field {
  display: grid;
  gap: 4px;
  min-width: 0;
}

textarea,
input {
  width: 100%;
  box-sizing: border-box;
}

textarea {
  resize: vertical;
}

.quiet {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
