<script setup lang="ts">
/**
 * Eine Auswahl aus nativen Optionsfeldern (agent-driven-interactions/11): der Baustein choice und das Blatt
 * „Auswahl“ im Compose-Baum. Pfeiltasten und Ziffern wählen eine sichtbare Option; gewählt wird nur, gesendet
 * nie. Die Empfehlung steht als Wort an ihrer Option und ist keine Vorauswahl. Der Wert liegt beim Aufrufer.
 */
import { computed, useId } from 'vue'
import type { QuickOption } from '../../../../shared/interactions/quick/quick-type'
import { useMessages } from '../../composables/use-i18n'
import { optionOfDigit } from '../../interactions/block-keys'

/** `legend`: die Beschriftung der Gruppe; `hidden`, wenn sie schon als Überschrift im Rahmen steht. */
const props = defineProps<{
  legend: string
  legendHidden?: boolean
  options: readonly QuickOption[]
  value?: string | undefined
  recommendedId?: string | undefined
  optional?: boolean | undefined
  disabled?: boolean
}>()
const emit = defineEmits<{ pick: [optionId: string] }>()

const t = useMessages()
const picked = computed({
  get: () => props.value,
  set: (optionId) => optionId && !props.disabled && emit('pick', optionId)
})
/** Eigener Gruppenname je Feld: Karte im Chat und Übersicht können dieselbe Frage zugleich zeigen. */
const group = useId()

function digit(event: KeyboardEvent): void {
  const option = optionOfDigit(event, props.options)
  if (!option || props.disabled) return
  event.preventDefault()
  picked.value = option.id
  const field = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
  field?.querySelector<HTMLInputElement>(`input[value="${CSS.escape(option.id)}"]`)?.focus()
}
</script>

<template>
  <fieldset class="choice-field" :disabled="disabled" @keydown="digit">
    <legend :class="{ 'visually-hidden': legendHidden }" dir="auto">
      {{ legend }}<span v-if="optional" class="optional"> · {{ t.interactions.compose.optional }}</span>
    </legend>
    <label v-for="(option, index) in options" :key="option.id" class="option" :class="{ chosen: option.id === value }">
      <input v-model="picked" type="radio" :name="group" :value="option.id" />
      <span class="digit" aria-hidden="true">{{ index < 9 ? index + 1 : '' }}</span>
      <span class="text">
        <span class="label" dir="auto">{{ option.label }}</span>
        <span v-if="option.id === recommendedId" class="recommended">{{ t.interactions.recommended }}</span>
        <span v-if="option.description" class="description" dir="auto">{{ option.description }}</span>
      </span>
    </label>
  </fieldset>
</template>

<style scoped>
.choice-field {
  display: grid;
  gap: 6px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.option {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr);
  align-items: start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.option:hover {
  border-color: var(--line-hover);
}

.option.chosen {
  border-color: var(--line-accent);
  background: var(--selected);
}

.choice-field:disabled .option {
  cursor: default;
}

.option input {
  margin: 2px 0 0;
}

.digit {
  min-width: 1ch;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.text {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 8px;
  min-width: 0;
  overflow-wrap: anywhere;
}

legend {
  margin-bottom: 4px;
  padding: 0;
}

.optional,
.recommended {
  color: var(--muted);
  font-size: var(--text-s);
}

.description {
  flex-basis: 100%;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
