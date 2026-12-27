<script setup lang="ts">
/**
 * Eine Zeile des Dialogs „Preise konfigurieren“ (kosten/08): das Modell mit seinem
 * Zustand als Wort (eigene Werte, Preis unbekannt), fünf Felder je Million Tokens und
 * „Eingebaute Werte“. Ein Feld mit eigenem Wert ist hervorgehoben, ein ungültiges
 * trägt `aria-invalid`.
 */
import { computed } from 'vue'
import { TOKEN_PRICE_KINDS, type TokenPriceKind } from '../../../../shared/costs/price-edit'
import { useMessages } from '../../composables/use-i18n'
import { canReset, fieldOf, formatPrice, isOwnValue, type PriceField, type PriceRow } from '../../costs/price-form'

const props = defineProps<{
  row: PriceRow
  fields: Record<TokenPriceKind, string>
  invalid: ReadonlySet<PriceField>
  highlighted: boolean
  disabled: boolean
  /** Die Meldung, auf die ein ungültiges Feld verweist. */
  messageId: string
}>()
const emit = defineEmits<{ change: [kind: TokenPriceKind, text: string]; reset: [] }>()
const t = useMessages()

const note = computed(() => {
  const texts = t.value.costPrices.row
  if (props.row.own) return texts.own
  if (!props.row.builtIn) return props.row.initial ? texts.noBuiltIn : texts.unknown
  return ''
})

const builtInText = (kind: TokenPriceKind) => formatPrice(props.row.builtIn?.[kind])
const hint = (kind: TokenPriceKind) =>
  props.row.builtIn ? t.value.costPrices.builtInValue(builtInText(kind)) : t.value.costPrices.noBuiltInValue
const isInvalid = (kind: TokenPriceKind) => props.invalid.has(fieldOf(props.row.model, kind))
const resettable = computed(() => canReset(props.row, props.fields))
</script>

<template>
  <tr :class="{ highlighted }" :data-model="row.model">
    <th scope="row">
      <span class="model">{{ row.model }}</span>
      <span v-if="note" class="row-note">{{ note }}</span>
    </th>
    <td v-for="kind in TOKEN_PRICE_KINDS" :key="kind" class="number">
      <input
        type="text"
        inputmode="decimal"
        autocomplete="off"
        spellcheck="false"
        :value="fields[kind]"
        :placeholder="builtInText(kind) || '–'"
        :title="hint(kind)"
        :class="{ own: isOwnValue(row, kind, fields[kind]) }"
        :aria-label="t.costPrices.field(row.model, t.costPrices.columns[kind])"
        :aria-invalid="isInvalid(kind) ? 'true' : undefined"
        :aria-describedby="isInvalid(kind) ? messageId : undefined"
        :readonly="disabled"
        @input="emit('change', kind, ($event.target as HTMLInputElement).value)"
      />
    </td>
    <td>
      <button
        type="button"
        class="button quiet reset"
        :aria-label="t.costPrices.resetModel(row.model)"
        :disabled="disabled || !resettable"
        @click="emit('reset')"
      >
        {{ t.costPrices.reset }}
      </button>
    </td>
  </tr>
</template>

<style scoped>
th,
td {
  padding: 5px 6px;
  border-bottom: 1px solid var(--line);
  text-align: left;
  vertical-align: middle;
}

th {
  font-weight: 400;
}

/* Die Felder stehen rechts, bündig mit ihren Köpfen. */
.number {
  text-align: right;
}

.model {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.row-note {
  display: block;
  color: var(--muted);
  font-size: var(--text-s);
}

.highlighted :is(th, td) {
  background: var(--selected);
}

input {
  width: 76px;
  text-align: right;
}

input.own {
  border-color: var(--line-accent);
}

input[aria-invalid='true'] {
  background: var(--red-bg);
}

.reset {
  white-space: nowrap;
}
</style>
