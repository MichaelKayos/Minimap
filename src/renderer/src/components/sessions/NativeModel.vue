<script setup lang="ts">
import { computed, ref } from 'vue'
import type { NativeDraft } from '../../../../shared/contract/native'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import { selectModel } from '../../sessions/native-options'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ pending: boolean; capabilities: NativeCapabilities }>()
const options = defineModel<NativeDraft['options']>({ required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const model = computed(() => props.capabilities.models.find((item) => item.id === options.value.model))
const adjustment = ref<'adjusted' | 'unset'>()
function choose(event: Event) {
  const field = event.target
  if (!(field instanceof HTMLSelectElement)) return
  const item = props.capabilities.models.find((entry) => entry.id === field.value)
  if (!item) return
  const selected = selectModel(item, options.value.effort)
  adjustment.value = selected.adjusted ? (selected.effort ? 'adjusted' : 'unset') : undefined
  options.value = { ...options.value, model: selected.model, effort: selected.effort }
}
</script>
<template>
  <p v-if="pending">{{ t.pending }}</p>
  <label class="field"
    ><span class="caption">{{ t.model }}</span>
    <select :value="options.model" @change="choose">
      <option v-for="item in capabilities.models" :key="item.id" :value="item.id">{{ item.id }}</option>
    </select></label
  >
  <label class="field"
    ><span class="caption">{{ t.effort }}</span>
    <select v-model="options.effort" :disabled="!model?.efforts.length" @change="adjustment = undefined">
      <option v-if="!model?.defaultEffort" :value="null">{{ t.unknown }}</option>
      <option v-for="effort in model?.efforts" :key="effort" :value="effort">{{ effort }}</option>
    </select></label
  >
  <p v-if="adjustment" role="status">{{ t[adjustment] }}</p>
</template>
<style scoped>
select {
  min-width: 0;
  width: 100%;
}
p {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
