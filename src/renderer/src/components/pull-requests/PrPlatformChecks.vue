<script setup lang="ts">
/** Die Checks der Plattform, für GitHub und Azure DevOps gleich (azure-devops/07). */
import { computed } from 'vue'
import type { PlatformCheck } from '../../../../shared/pr-checks'
import { usePrMessages } from '../../composables/use-pr-messages'

defineProps<{ checks: readonly PlatformCheck[] }>()
const messages = usePrMessages()
const words = computed(() => messages.value.prChecks)
const calm: readonly PlatformCheck['state'][] = ['passed', 'skipped', 'not-applicable']
const tone = ({ state }: PlatformCheck) =>
  state === 'running' ? 'running' : calm.includes(state) ? undefined : 'attention'
function state({ required, state }: PlatformCheck) {
  const duty = required === undefined ? undefined : required ? words.value.required : words.value.optional
  return [duty, words.value.states[state]].filter(Boolean).join(' · ')
}
</script>
<template>
  <ul>
    <li v-for="(check, index) in checks" :key="index">
      <span>{{ check.name }}</span>
      <span :class="tone(check)">{{ state(check) }}</span>
    </li>
  </ul>
</template>
<style scoped>
ul {
  list-style: none;
  padding: 0;
}
li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--line);
  padding: 8px 0;
}
.running {
  color: var(--blue);
}
.attention {
  color: var(--amber);
}
</style>
