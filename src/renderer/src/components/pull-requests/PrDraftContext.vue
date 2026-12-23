<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextsStore } from '../../stores/work-contexts'
defineProps<{ locked: boolean }>()
const selected = defineModel<string>({ required: true })
const messages = useMessages()
const contexts = useWorkContextsStore()
const activeContexts = computed(() => contexts.contexts.filter((row) => !row.state || row.state === 'active'))
</script>
<template>
  <label
    >{{ messages.workContexts.title }}
    <select v-model="selected" :disabled="locked">
      <option value="">{{ messages.workContexts.newContext }}</option>
      <option v-for="c in activeContexts" :key="c.id" :value="c.id">
        {{ c.title }}
      </option>
    </select></label
  >
</template>
<style scoped>
label {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
select {
  min-width: 0;
  max-width: 100%;
  flex: 1;
}
</style>
