<script setup lang="ts">
import { useObjectMessages } from '../../../composables/use-object-messages'
defineProps<{ invalid: boolean }>()
const emit = defineEmits<{ cancel: [] }>()
const t = useObjectMessages()
</script>
<template>
  <footer>
    <button type="submit" :disabled="invalid">{{ t.save }}</button>
    <button type="button" @click="emit('cancel')">{{ t.cancel }}</button>
  </footer>
</template>
