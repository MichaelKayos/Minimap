<script setup lang="ts">
import { computed } from 'vue'
import type { ProductModel, ProductView } from '../../../../../shared/studio/product-model'
import { useProductMessages } from '../../../composables/use-product-messages'
const props = defineProps<{
  active: ProductView['active']
  copy: ProductModel['copy']
  incompatible: boolean
  disabled: boolean
  dirty: boolean
}>()
const emit = defineEmits<{ select: [value: boolean] }>()
const t = useProductMessages()
const activeLabel = computed(() => {
  const current = props.active
  return current
    ? t.value.copy + ' · ' + t.value.version + ' ' + current.revision + ' · ' + t.value.minimum + ' ' + current.gap
    : t.value.original
})
</script>
<template>
  <footer>
    <span>{{ t.active }} · {{ activeLabel }}</span>
    <button
      v-if="copy && !incompatible"
      class="button"
      type="button"
      :disabled="disabled"
      @click="emit('select', true)"
    >
      {{ t.activate }}
    </button>
    <button v-if="active" class="button" type="button" @click="emit('select', false)">{{ t.reset }}</button>
    <small v-if="copy && dirty">{{ t.saveFirst }}</small>
  </footer>
</template>
<style scoped>
footer {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
footer span {
  margin-right: auto;
}
span,
small {
  font-size: var(--text-s);
  color: var(--muted);
}
</style>
