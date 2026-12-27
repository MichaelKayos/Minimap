<script setup lang="ts">
import { computed } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { Turn } from '../../../../shared/harness/turns'
import { formatUsd } from '../../costs/format'
import type { pricesFor } from '../../../../shared/harness/metrics'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const props = defineProps<{ turn: Turn; estimate: ReturnType<typeof pricesFor> }>()
const lines = computed(() => [
  { label: c.value.input, count: props.turn.inputTokens, usd: props.estimate?.input },
  { label: c.value.output, count: props.turn.outputTokens, usd: props.estimate?.output }
])
const total = computed(() => (props.turn.inputTokens ?? 0) + (props.turn.outputTokens ?? 0))
</script>
<template>
  <section>
    <h3>{{ turn.model || turn.provider }} · {{ c.tokens }}</h3>
    <div v-for="line in lines" :key="line.label">
      <div class="measure">
        <span>{{ line.label }} · {{ line.count ?? c.unknown }}</span
        ><strong v-if="line.usd != null">≈ {{ formatUsd(line.usd) }}</strong>
      </div>
      <span v-if="line.count != null && total" class="rail"
        ><i :style="{ width: (100 * line.count) / total + '%' }"
      /></span>
    </div>
    <h3>{{ c.reported }}</h3>
    <div v-for="item in turn.meter?.models" :key="item.model" class="measure">
      <span>{{ item.model }}</span><b>{{ formatUsd(item.costUSD) }}</b>
    </div>
    <div class="measure">
      <strong>{{ c.total }}</strong><strong>{{ turn.costUSD == null ? c.noCost : formatUsd(turn.costUSD) }}</strong>
    </div>
    <p class="caption">{{ c.costHint }}</p>
  </section>
</template>
