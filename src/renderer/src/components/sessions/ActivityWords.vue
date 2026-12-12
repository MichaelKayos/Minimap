<script setup lang="ts">
/**
 * Zahl und Wort je Status, jedes in seiner Farbe und durch „·“ getrennt:
 * „1 braucht dich · 2 laufen“. Für den Tooltip im Session-Baum.
 */
import type { SessionStatus } from '../../../../shared/session'
import { statusClass, statusCountWord } from '../../sessions/status'

defineProps<{ counts: readonly { status: SessionStatus; count: number }[] }>()
</script>

<template>
  <template v-for="({ status, count }, index) in counts" :key="status"
    ><template v-if="index"> · </template
    ><span :class="statusClass(status)" class="status-word"
      >{{ count }} {{ statusCountWord(status, count) }}</span
    ></template
  >
</template>
