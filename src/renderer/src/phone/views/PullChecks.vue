<script setup lang="ts">
/** Die Prüfungen der Plattform mit Ergebnis und Dauer. */
import type { RemotePullView } from '../../../../shared/remote/pulls'
import { useRemoteText } from '../composables/use-remote-text'
import { durationWord } from '../pull-words'

defineProps<{ checks: RemotePullView['view']['checks'] }>()
const t = useRemoteText()
</script>

<template>
  <p v-if="!checks?.length" class="empty">{{ checks ? t.pulls.noChecks : t.pulls.notRead }}</p>
  <ul v-else class="rows">
    <li v-for="(check, index) in checks" :key="index">
      <span class="name">{{ check.name }}</span>
      <span class="result"
        ><span :class="{ bad: check.state === 'failed' }">{{ t.pulls.check[check.state] }}</span
        ><template v-if="check.ms !== undefined"> · {{ durationWord(check.ms) }}</template></span
      >
    </li>
  </ul>
</template>

<style scoped>
.rows {
  margin-top: 6px;
}

li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 12px;
  padding: 11px 0;
}

.name {
  min-width: 0;
  overflow-wrap: anywhere;
}

.result {
  color: var(--muted);
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}
</style>
