<script setup lang="ts">
/** Der Status einer Session in einer Kostentabelle (kosten/06, 07): Punkt und Wort wie in der App. */
import type { SessionStatus } from '../../../../shared/session'
import { sessionStatusWord, statusClass } from '../../sessions/status'

defineProps<{ status?: SessionStatus | undefined }>()
</script>

<template>
  <span v-if="status" class="cost-status" :class="statusClass(status)">
    <span class="status-dot" aria-hidden="true"></span> {{ sessionStatusWord(status) }}
  </span>
</template>

<style scoped>
.cost-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
</style>
