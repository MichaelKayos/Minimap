<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
defineProps<{ choices: string[] | undefined; locked: boolean }>()
const text = defineModel<string>({ required: true })
const t = useMessages()
</script>
<template>
  <select v-if="choices" v-model="text" :aria-label="t.nativeDecision.reply" :disabled="locked">
    <option disabled value="">{{ t.nativeOptions.choose }}</option>
    <option v-for="choice in choices" :key="choice" :value="choice">{{ choice }}</option>
  </select>
  <textarea v-else v-model="text" :aria-label="t.nativeDecision.reply" :disabled="locked" maxlength="4096" />
</template>
<style scoped>
select,
textarea {
  min-width: 0;
  max-width: 100%;
}
</style>
