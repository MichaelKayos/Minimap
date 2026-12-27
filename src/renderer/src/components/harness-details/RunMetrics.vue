<script setup lang="ts">
import { computed } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import { currentLocale } from '../../composables/use-i18n'
import type { Turn } from '../../../../shared/harness/turns'
import { clockTime, formatElapsed } from './run-time'
import { duration } from '../../../../shared/harness/metrics'
import { formatUsd } from '../../costs/format'
const props = defineProps<{ turn: Turn; estimate: number | undefined }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const elapsed = computed(() => {
  const value = duration(props.turn)
  return value == null ? c.value.unknown : formatElapsed(value, currentLocale(), c.value)
})
const amount = computed(() => props.turn.costUSD ?? props.estimate)
const basis = computed(() => (props.turn.costUSD != null ? c.value.reported : c.value.estimate))
</script>
<template>
  <dl>
    <div>
      <dt>{{ c.started }}</dt>
      <dd>{{ clockTime(turn.at, currentLocale()) || c.unknown }}</dd>
    </div>
    <div>
      <dt>{{ c.ended }}</dt>
      <dd>{{ clockTime(turn.endedAt, currentLocale()) || c.unknown }}</dd>
    </div>
    <div>
      <dt>{{ c.duration }}</dt>
      <dd>{{ elapsed }}</dd>
    </div>
    <div>
      <dt>{{ c.cost }}</dt>
      <dd>{{ amount != null ? formatUsd(amount) : c.unknown }}</dd>
    </div>
  </dl>
  <p>{{ amount != null ? basis : c.noCost }}</p>
</template>
<style scoped>
dl {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin: 12px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
dt,
p {
  color: var(--muted);
}
dd {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
p {
  margin: 6px 0 20px;
  font-size: 12px;
}
@container (max-width:610px) {
  dl {
    gap: 4px 8px;
    margin: 6px 0 0;
    padding-top: 6px;
  }
  dd {
    font-size: 12px;
  }
  p {
    margin: 4px 0;
  }
  dl div:nth-child(2) {
    display: none;
  }
  dl {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
