<script setup lang="ts">
import type { NativeBlock } from '../../../../shared/sessions/native-blocks'

defineProps<{ block: Extract<NativeBlock, { type: 'unsupported' }> }>()
</script>
<template>
  <p data-find-text dir="auto">{{ block.alt }}</p>
</template>
<style scoped>
p {
  white-space: pre-wrap;
  margin: 0;
}
</style>
