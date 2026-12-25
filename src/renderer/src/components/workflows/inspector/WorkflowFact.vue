<script setup lang="ts">
import { computed, useId } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { FACT_KINDS, factField, newFact, writeFact, type FactDraft, type FactKind } from '../../../workflows/facts'

/** Eine geprüfte Bedingung: ihre Art und ihr Wert (workflows/73). */
const props = defineProps<{ fact: FactDraft; labels: readonly { readonly value: string }[] }>()
const emit = defineEmits<{ change: [fact: FactDraft]; remove: [] }>()
const t = useMessages()
const l = computed(() => t.value.workflows.canvas.fields.facts)
const list = useId()

const field = computed(() => factField(props.fact, l.value))
const known = computed(() => (props.fact.kind === 'label' ? props.labels : []))
const write = (raw: string) => emit('change', writeFact(props.fact, raw.trim()))
</script>
<template>
  <div class="fact">
    <label class="field">
      <span class="caption">{{ l.condition }}</span>
      <select
        data-field="fact-kind"
        :value="fact.kind"
        @change="emit('change', newFact(($event.target as HTMLSelectElement).value as FactKind))"
      >
        <option v-for="kind in FACT_KINDS" :key="kind" :value="kind">{{ l.kinds[kind] }}</option>
      </select>
    </label>
    <label v-if="field" class="field">
      <span class="caption">{{ field.caption }}</span>
      <select
        v-if="field.options"
        data-field="fact-value"
        :value="field.value"
        @change="write(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option>
      </select>
      <input
        v-else
        data-field="fact-value"
        :value="field.value"
        :list="known.length ? list : undefined"
        @change="write(($event.target as HTMLInputElement).value)"
      />
      <datalist v-if="known.length" :id="list">
        <option v-for="option in known" :key="option.value" :value="option.value" />
      </datalist>
    </label>
    <button type="button" class="button quiet" @click="emit('remove')">{{ l.remove }}</button>
  </div>
</template>
<style scoped>
.fact {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
</style>
