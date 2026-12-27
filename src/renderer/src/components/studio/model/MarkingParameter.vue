<script setup lang="ts">
import { markingFields } from '../../../../../shared/studio/marking-contract'
import { THRESHOLDS } from '../../../../../shared/studio/marking-rule'
import type { ProductModel } from '../../../../../shared/studio/product-model'
import { useProductMessages } from '../../../composables/use-product-messages'
import { useModelRules } from '../../../composables/use-model-rules'

defineProps<{
  copy: ProductModel['copy']
  pendingGap: number | undefined
  gapInvalid: boolean
  incompatible: boolean
}>()
const emit = defineEmits<{ gap: [value: number] }>()
const t = useProductMessages()
const ruleText = useModelRules()
</script>
<template>
  <header>
    <div>
      <h3>{{ t.decision }}</h3>
      <span>{{ t.ruleHelp }}</span>
    </div>
    <button v-if="!copy" type="button" class="button" @click="emit('gap', THRESHOLDS.gap)">{{ t.makeCopy }}</button>
    <label v-else
      >{{ t.minimum
      }}<input
        v-bind="markingFields.gap"
        :aria-invalid="gapInvalid"
        :disabled="incompatible"
        :value="pendingGap ?? copy.gap"
        @input="emit('gap', ($event.target as HTMLInputElement).valueAsNumber)"
    /></label>
  </header>
  <p v-if="incompatible" role="alert">{{ t.incompatible }}</p>
  <p v-if="gapInvalid" role="alert">{{ ruleText.explanation.invalidGap }}</p>
</template>
<style scoped>
header,
label {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
h3 {
  margin: 0 0 4px;
}
header > div {
  margin-right: auto;
}
span {
  font-size: var(--text-s);
  color: var(--muted);
}
input {
  max-width: 84px;
}
</style>
