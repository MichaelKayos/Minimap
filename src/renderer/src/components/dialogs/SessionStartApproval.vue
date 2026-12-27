<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
defineProps<{ incompatible: boolean; label: string; invalid: boolean }>()
const confirmed = defineModel<boolean>({ required: true })
const t = useMessages()
</script>
<template>
  <p v-if="incompatible" class="failure" role="alert">{{ t.providerSettings.incompatibleTemplate }}</p>
  <small v-else-if="invalid" role="alert">{{ t.providerSettings.blocked }}</small>
  <label v-else-if="label" class="move-ticket">
    <input v-model="confirmed" type="checkbox" />
    {{ label }}
  </label>
</template>
<style scoped>
.failure {
  color: var(--red);
  margin: 0;
}
.move-ticket {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
