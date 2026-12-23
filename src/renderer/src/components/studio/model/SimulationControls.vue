<script setup lang="ts">
import { useModelRules } from '../../../composables/use-model-rules'
defineProps<{ waiting: boolean; done: boolean; cancelable: boolean }>()
const emit = defineEmits<{ answer: [yes: boolean]; advance: [all: boolean]; cancel: [] }>()
const t = useModelRules()
</script>
<template>
  <div class="line">
    <template v-if="waiting">
      <button type="button" @click="emit('answer', true)">{{ t.allow }}</button>
      <button type="button" @click="emit('answer', false)">{{ t.deny }}</button>
    </template>
    <template v-else>
      <button type="button" @click="emit('advance', true)">{{ done ? t.restart : t.run }}</button>
      <button type="button" @click="emit('advance', false)">{{ t.next }}</button>
    </template>
    <button v-if="cancelable" type="button" @click="emit('cancel')">{{ t.cancel }}</button>
  </div>
</template>
