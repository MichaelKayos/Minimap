<script setup lang="ts">
/** Was nicht geklappt hat, mit dem Weg, es noch einmal zu versuchen. Text und Auswahl bleiben stehen. */
import { texte } from './texte'

defineProps<{ text: string }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="failed" role="alert">
    <span>{{ text }}</span>
    <button type="button" class="button" @click="$emit('retry')">{{ texte.retry }}</button>
  </div>
</template>

<style scoped>
.failed {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 16px;
  color: var(--red);
  font-size: var(--text-m);
  background: var(--red-bg);
  border-top: 1px solid var(--red-line);
}
</style>
